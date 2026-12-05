import fs from 'fs';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Candidate from '../models/Candidate.js';
import ResumeVersion from '../models/ResumeVersion.js';
import { repositoryPath } from '../services/repositoryEvidence.service.js';
import { estimateCandidateExperience } from '../config/scoringRubric.js';
import { recordScope, assertAccess, assertFound, httpError } from '../services/access.service.js';
import { memoryWorkflowRuns } from '../workflows/recruitment.workflow.js';
import WorkflowRun from '../models/WorkflowRun.js';
import { extractTextFromPDF } from '../services/pdf.service.js';

// In-memory fallback caches if MongoDB is offline
const memoryCandidates = new Map();
const memoryResumeVersions = new Map();

/**
 * Computes difference between two parsed profiles or version snapshots
 */
export function computeVersionDiff(v1Profile, v2Profile) {
  const p1Skills = (v1Profile?.skillsListed || []).map(s => String(s).trim().toLowerCase());
  const p2Skills = (v2Profile?.skillsListed || []).map(s => String(s).trim().toLowerCase());

  const addedSkills = (v2Profile?.skillsListed || []).filter(
    s => !p1Skills.includes(String(s).trim().toLowerCase())
  );
  const removedSkills = (v1Profile?.skillsListed || []).filter(
    s => !p2Skills.includes(String(s).trim().toLowerCase())
  );
  const retainedSkills = (v2Profile?.skillsListed || []).filter(
    s => p1Skills.includes(String(s).trim().toLowerCase())
  );

  const v1Companies = (v1Profile?.experience || []).map(e => e.company?.toLowerCase()).filter(Boolean);
  const v2Companies = (v2Profile?.experience || []).map(e => e.company?.toLowerCase()).filter(Boolean);

  const addedCompanies = (v2Profile?.experience || [])
    .map(e => e.company)
    .filter(c => c && !v1Companies.includes(c.toLowerCase()));

  return {
    skills: {
      added: addedSkills,
      removed: removedSkills,
      retained: retainedSkills,
      netChange: addedSkills.length - removedSkills.length
    },
    experience: {
      addedCompanies,
      v1TotalRoles: (v1Profile?.experience || []).length,
      v2TotalRoles: (v2Profile?.experience || []).length
    },
    projects: {
      v1TotalProjects: (v1Profile?.projects || []).length,
      v2TotalProjects: (v2Profile?.projects || []).length
    }
  };
}

async function runsForVersions(user, versions) {
  const scope = await recordScope(user);
  const ids = versions.flatMap(v => [String(v._id), v._id]);
  const query = { ...scope.filter, status: 'completed', $or: [
    { resumeVersionId: { $in: ids } },
    { resumeVersionId: null, 'candidateId.activeVersionId': { $in: ids } }
  ] };
  const runs = mongoose.connection.readyState === 1 ? await WorkflowRun.find(query).sort({ createdAt: -1 }).lean()
    : [...memoryWorkflowRuns.values()].reverse().filter(r => scope.includes(r) && r.status === 'completed');
  return version => runs.filter(r =>
    String(r.resumeVersionId || r.candidateId?.activeVersionId) === String(version._id) &&
    String(r.candidateId?._id || r.candidateId) === String(version.candidateId));
}

function versionProfile(version, runs) {
  return version.parsedProfile ?? runs.map(run => run.stages?.find(s => s.key === 'resumeParser' && s.status === 'success')?.output)
    .find(Boolean) ?? null;
}

async function currentProfile(user, candidate) {
  if (candidate.parsedProfile || !candidate.activeVersionId) return candidate.parsedProfile ?? null;
  const version = await getVersion(candidate._id, candidate.activeVersionId);
  if (version.parsedProfile) return version.parsedProfile;
  const matches = await runsForVersions(user, [version]);
  return versionProfile(version, matches(version));
}

/**
 * POST /api/candidates/upload
 * Handles resume PDF upload with versioning support.
 * Accepts optional query/body parameter: strategy = 'new_version' | 'replace' | 'initial'
 * and optional existingCandidateId.
 */
export async function uploadCandidate(req, res, next) {
  try {
    if (!req.file) {
      const error = new Error('No PDF file uploaded. Please attach a resume PDF.');
      error.statusCode = 400;
      error.code = 'NO_FILE_PROVIDED';
      error.isPublic = true;
      throw error;
    }

    const strategy = req.body.strategy || req.query.strategy || 'new_version';
    const targetCandidateId = req.body.candidateId || req.query.candidateId || null;

    let rawText, pageCount, charCount;
    let fileHash = '';

    try {
      const fileBuffer = fs.readFileSync(req.file.path);
      fileHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

      const extraction = await extractTextFromPDF(req.file.path);
      rawText = extraction.rawText;
      pageCount = extraction.pageCount;
      charCount = extraction.charCount;
    } finally {
      // Clean up uploaded temporary PDF file immediately
      fs.unlink(req.file.path, (unlinkErr) => {
        if (unlinkErr && unlinkErr.code !== 'ENOENT') {
          console.warn(`[Upload Cleanup] Failed to delete temp upload file ${req.file.path}:`, unlinkErr.message);
        }
      });
    }

    const db = mongoose.connection.readyState === 1;
    const existing = targetCandidateId ? await scopedCandidate(req.user, targetCandidateId) : null;
    const jobId = req.body.jobId || existing?.jobId || null;
    const organizationId = req.user.organizationId;
    await assertAccess(req.user, { jobId, organizationId }, 'job');
    if (existing && (existing.jobId || null) !== jobId) {
      throw httpError(409, 'JOB_MISMATCH', 'Select the job associated with this candidate.');
    }
    if (existing && !['new_version', 'replace'].includes(strategy)) {
      throw httpError(400, 'INVALID_STRATEGY', 'Select a revision upload strategy.');
    }
    const data = { fileName: req.file.originalname, filePath: req.file.path, fileSize: req.file.size,
      rawText, pageCount, charCount, parsedProfile: null };
    const candidateId = existing?._id || new mongoose.Types.ObjectId();
    const versionId = new mongoose.Types.ObjectId();
    const versionNumber = existing ? (existing.totalVersions || 1) + 1 : 1;
    const active = { ...data, organizationId, jobId, totalVersions: versionNumber, activeVersionId: versionId };
    if (req.body.repositoryUrl && !repositoryPath(req.body.repositoryUrl)) {
      throw httpError(400, 'INVALID_REPOSITORY', 'Enter a GitHub repository URL including the owner and repository name.');
    }
    const version = { ...data, _id: versionId, candidateId, versionNumber, fileHash, repositoryUrl: req.body.repositoryUrl || null,
      strategyApplied: existing ? strategy : 'initial', status: 'active' };
    let savedCandidate, savedVersion;
    if (db) {
      // Publish an already-written immutable revision by atomically switching the candidate pointer.
      savedVersion = await ResumeVersion.create(version);
      try {
        savedCandidate = existing
          ? await Candidate.findOneAndUpdate({ _id: candidateId, activeVersionId: existing.activeVersionId ?? null },
            { $set: active }, { new: true })
          : await Candidate.create({ _id: candidateId, ...active });
        if (!savedCandidate) throw httpError(409, 'VERSION_CONFLICT', 'A revision was uploaded concurrently. Refresh and retry.');
      } catch (error) {
        await ResumeVersion.deleteOne({ _id: versionId });
        throw error;
      }
      if (existing?.activeVersionId) await ResumeVersion.updateOne({ _id: existing.activeVersionId }, { status: 'superseded' });
    } else {
      if (existing && memoryCandidates.get(String(candidateId))?.activeVersionId !== existing.activeVersionId) {
        throw httpError(409, 'VERSION_CONFLICT', 'A revision was uploaded concurrently. Refresh and retry.');
      }
      if (existing?.activeVersionId) {
        const previous = memoryResumeVersions.get(String(existing.activeVersionId));
        if (previous) previous.status = 'superseded';
      }
      savedVersion = { ...version, _id: String(versionId), candidateId: String(candidateId), createdAt: new Date() };
      savedCandidate = { candidateCode: 'CAN-' + String(candidateId).slice(-6), ...existing, ...active,
        _id: String(candidateId), activeVersionId: String(versionId), createdAt: existing?.createdAt || new Date() };
      memoryResumeVersions.set(String(versionId), savedVersion);
      memoryCandidates.set(String(candidateId), savedCandidate);
    }
    return res.status(201).json({
      candidateId: savedCandidate._id.toString(),
      versionId: savedVersion ? savedVersion._id.toString() : null,
      versionNumber,
      strategyApplied: savedVersion.strategyApplied,
      fileName: savedCandidate.fileName,
      pageCount: savedCandidate.pageCount,
      charCount: savedCandidate.charCount,
      rawTextPreview: rawText.substring(0, 350) + (rawText.length > 350 ? '...' : ''),
      rawText
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/candidates/:id
 * Fetches candidate profile and active version metadata.
 */
export async function getCandidateById(req, res, next) {
  try {
    const { id } = req.params;
    const candidate = await scopedCandidate(req.user, id);

    return res.json({
      candidate: {
        _id: candidate._id.toString(),
        candidateCode: candidate.candidateCode || 'CAN-DEFAULT',
        fileName: candidate.fileName,
        pageCount: candidate.pageCount,
        charCount: candidate.charCount,
        totalVersions: candidate.totalVersions || 1,
        activeVersionId: candidate.activeVersionId ? candidate.activeVersionId.toString() : null,
        rawText: candidate.rawText,
        parsedProfile: await currentProfile(req.user, candidate),
        notes: candidate.notes || [],
        createdAt: candidate.createdAt
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/candidates/:id/versions
 * Lists all uploaded versions of a candidate.
 */
export async function getCandidateVersions(req, res, next) {
  try {
    const { id } = req.params;
    const isDbConnected = mongoose.connection.readyState === 1;

    await scopedCandidate(req.user, id);
    let versions = [];
    if (isDbConnected && mongoose.isValidObjectId(id)) {
      versions = await ResumeVersion.find({ candidateId: id }).sort({ versionNumber: -1 });
    } else {
      versions = Array.from(memoryResumeVersions.values())
        .filter(v => v.candidateId.toString() === id.toString())
        .sort((a, b) => b.versionNumber - a.versionNumber);
    }

    if (versions.some(v => !v.parsedProfile)) {
      const matches = await runsForVersions(req.user, versions);
      versions = versions.map(v => ({ ...(v.toObject ? v.toObject() : v), parsedProfile: versionProfile(v, matches(v)) }));
    }
    return res.json({ versions });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/candidates/:id/versions/:v1/compare/:v2
 * Computes comparative diff between two versions of a candidate.
 */
export async function compareCandidateVersions(req, res, next) {
  try {
    const { id, v1, v2 } = req.params;
    const isDbConnected = mongoose.connection.readyState === 1;

    await scopedCandidate(req.user, id);
    let ver1 = null;
    let ver2 = null;

    if (isDbConnected && mongoose.isValidObjectId(id)) {
      ver1 = await ResumeVersion.findOne({ candidateId: id, versionNumber: parseInt(v1, 10) });
      ver2 = await ResumeVersion.findOne({ candidateId: id, versionNumber: parseInt(v2, 10) });
    } else {
      ver1 = Array.from(memoryResumeVersions.values()).find(
        v => v.candidateId.toString() === id.toString() && v.versionNumber === parseInt(v1, 10)
      );
      ver2 = Array.from(memoryResumeVersions.values()).find(
        v => v.candidateId.toString() === id.toString() && v.versionNumber === parseInt(v2, 10)
      );
    }

    if (!ver1 || !ver2) {
      const error = new Error(`Specified versions (${v1}, ${v2}) not found for candidate ${id}`);
      error.statusCode = 404;
      error.code = 'VERSIONS_NOT_FOUND';
      error.isPublic = true;
      throw error;
    }

    const matches = await runsForVersions(req.user, [ver1, ver2]);
    const firstRuns = matches(ver1), secondRuns = matches(ver2);
    const firstProfile = versionProfile(ver1, firstRuns), secondProfile = versionProfile(ver2, secondRuns);
    const diff = firstProfile && secondProfile ? computeVersionDiff(firstProfile, secondProfile) : null;
    const rubric = r => r.finalReport.scoreAndBreakdown.rubricVersion || 'v3-original';
    let pair;
    for (const first of firstRuns.filter(r => r.finalReport?.scoreAndBreakdown)) {
      const second = secondRuns.find(r => r.finalReport?.scoreAndBreakdown && (r.jobId ?? null) === (first.jobId ?? null) &&
        r.jobDescription.trim() === first.jobDescription.trim() && rubric(r) === rubric(first));
      if (second) { pair = [first, second]; break; }
    }
    const [a, b] = (pair || []).map(r => r.finalReport.scoreAndBreakdown.totalScore);
    const scoreComparison = { version1Score: a ?? null, version2Score: b ?? null,
      scoreDelta: Number.isFinite(a) && Number.isFinite(b) ? b - a : null,
      rubricVersion: pair ? rubric(pair[0]) : null, jobId: pair?.[0].jobId ?? null,
      reason: !pair ? 'No completed evaluations with the same job description and rubric.' : null };

    return res.json({
      candidateId: id,
      version1: { versionNumber: ver1.versionNumber, fileName: ver1.fileName, createdAt: ver1.createdAt },
      version2: { versionNumber: ver2.versionNumber, fileName: ver2.fileName, createdAt: ver2.createdAt },
      diff,
      scoreComparison
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/candidates/compare?candidateA=id1&candidateB=id2&jobDescription=text
 * Head-to-head comparison between two different candidates.
 */
export async function compareCandidates(req, res, next) {
  try {
    const { candidateA, candidateB } = req.query;
    if (!candidateA || !candidateB) {
      const error = new Error('Both candidateA and candidateB query parameters are required.');
      error.statusCode = 400;
      error.code = 'MISSING_CANDIDATE_IDS';
      error.isPublic = true;
      throw error;
    }

    const [candA, candB] = await Promise.all([scopedCandidate(req.user, candidateA), scopedCandidate(req.user, candidateB)]);

    async function describe(candidate) {
      const profile = await currentProfile(req.user, candidate);
      return { id: String(candidate._id), name: profile?.name || candidate.fileName, skills: profile?.skillsListed || [],
        skillsCount: profile?.skillsListed?.length ?? null,
        experienceYears: profile ? estimateCandidateExperience(profile).totalYears : null };
    }
    const [a, b] = await Promise.all([describe(candA), describe(candB)]);
    return res.json({ comparison: { candidateA: a, candidateB: b } });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/candidates/:id/notes
 * Adds a recruiter note to a candidate profile.
 */
export async function addCandidateNote(req, res, next) {
  try {
    const { id } = req.params;
    const { content } = req.body;

    if (!content || !content.trim()) {
      const error = new Error('Note content cannot be empty.');
      error.statusCode = 400;
      error.code = 'EMPTY_NOTE_CONTENT';
      error.isPublic = true;
      throw error;
    }

    const candidate = await scopedCandidate(req.user, id);
    candidate.notes ||= [];
    candidate.notes.push({ author: req.user.name, content: content.trim(), createdAt: new Date() });
    if (candidate.save) await candidate.save();

    return res.status(201).json({
      message: 'Note added successfully',
      notes: candidate.notes
    });
  } catch (err) {
    next(err);
  }
}

export { memoryCandidates, memoryResumeVersions };

export async function scopedCandidate(user, id) {
  const candidate = mongoose.connection.readyState === 1
    ? mongoose.isValidObjectId(id) && await Candidate.findById(id) : memoryCandidates.get(String(id));
  return assertAccess(user, candidate?.filePath !== 'trial_memory' && candidate, 'candidate');
}

export async function listCandidates(req, res, next) {
  try {
    const scope = await recordScope(req.user);
    const records = mongoose.connection.readyState === 1
      ? await Candidate.find({ ...scope.filter, filePath: { $ne: 'trial_memory' } }).select('candidateCode fileName totalVersions jobId').lean()
      : [...memoryCandidates.values()].filter(c => c.filePath !== 'trial_memory' && scope.includes(c));
    res.json({ candidates: records.map(({ _id, candidateCode, fileName, totalVersions, jobId }) =>
      ({ _id, candidateCode, fileName, totalVersions, jobId })) });
  } catch (err) { next(err); }
}

export async function getVersion(candidateId, versionId) {
  const ver = mongoose.connection.readyState === 1
    ? mongoose.isValidObjectId(versionId) && await ResumeVersion.findOne({ _id: versionId, candidateId })
    : memoryResumeVersions.get(String(versionId));
  return assertFound(ver && String(ver.candidateId) === String(candidateId) && ver, 'version');
}

export async function saveVersionProfile(version, profile) {
  if (mongoose.connection.readyState === 1) {
    await ResumeVersion.updateOne({ _id: version._id, parsedProfile: null }, { parsedProfile: profile });
    const saved = await ResumeVersion.findById(version._id);
    await Candidate.updateOne({ _id: saved.candidateId, activeVersionId: saved._id }, { parsedProfile: saved.parsedProfile });
    return saved.parsedProfile;
  }
  version.parsedProfile ??= structuredClone(profile);
  const candidate = memoryCandidates.get(String(version.candidateId));
  if (String(candidate?.activeVersionId) === String(version._id)) candidate.parsedProfile = structuredClone(version.parsedProfile);
  return structuredClone(version.parsedProfile);
}
