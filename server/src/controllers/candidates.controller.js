import fs from 'fs';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Candidate from '../models/Candidate.js';
import ResumeVersion from '../models/ResumeVersion.js';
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

    const isDbConnected = mongoose.connection.readyState === 1;
    let existingCandidate = null;

    if (targetCandidateId) {
      if (isDbConnected && mongoose.isValidObjectId(targetCandidateId)) {
        existingCandidate = await Candidate.findById(targetCandidateId);
      } else {
        existingCandidate = memoryCandidates.get(targetCandidateId);
      }
    }

    let savedCandidate;
    let savedVersion;
    let versionNumber = 1;

    if (isDbConnected) {
      if (existingCandidate && strategy === 'new_version') {
        versionNumber = (existingCandidate.totalVersions || 1) + 1;

        // Fetch previous version to compute diff
        let previousVersion = null;
        if (existingCandidate.activeVersionId) {
          previousVersion = await ResumeVersion.findById(existingCandidate.activeVersionId);
        }

        savedVersion = await ResumeVersion.create({
          candidateId: existingCandidate._id,
          versionNumber,
          fileName: req.file.originalname,
          filePath: req.file.path,
          fileSize: req.file.size,
          fileHash,
          rawText,
          pageCount,
          charCount,
          parsedProfile: null, // Fresh profile; populated upon parsing
          strategyApplied: 'new_version',
          diffFromPrevious: previousVersion ? computeVersionDiff(previousVersion.parsedProfile, null) : null,
          status: 'active'
        });

        // Archive prior version
        if (previousVersion) {
          previousVersion.status = 'superseded';
          await previousVersion.save();
        }

        existingCandidate.totalVersions = versionNumber;
        existingCandidate.activeVersionId = savedVersion._id;
        existingCandidate.fileName = req.file.originalname;
        existingCandidate.fileSize = req.file.size;
        existingCandidate.rawText = rawText;
        existingCandidate.pageCount = pageCount;
        existingCandidate.charCount = charCount;
        existingCandidate.parsedProfile = null; // Clean state: no stale arrays
        await existingCandidate.save();

        savedCandidate = existingCandidate;
      } else if (existingCandidate && strategy === 'replace') {
        // Replace active version cleanly
        versionNumber = existingCandidate.totalVersions || 1;
        savedVersion = await ResumeVersion.create({
          candidateId: existingCandidate._id,
          versionNumber,
          fileName: req.file.originalname,
          filePath: req.file.path,
          fileSize: req.file.size,
          fileHash,
          rawText,
          pageCount,
          charCount,
          parsedProfile: null,
          strategyApplied: 'replace',
          status: 'active'
        });

        existingCandidate.activeVersionId = savedVersion._id;
        existingCandidate.fileName = req.file.originalname;
        existingCandidate.fileSize = req.file.size;
        existingCandidate.rawText = rawText;
        existingCandidate.pageCount = pageCount;
        existingCandidate.charCount = charCount;
        existingCandidate.parsedProfile = null;
        await existingCandidate.save();

        savedCandidate = existingCandidate;
      } else {
        // Create initial candidate & version
        savedCandidate = await Candidate.create({
          fileName: req.file.originalname,
          filePath: req.file.path,
          fileSize: req.file.size,
          rawText,
          pageCount,
          charCount,
          totalVersions: 1
        });

        savedVersion = await ResumeVersion.create({
          candidateId: savedCandidate._id,
          versionNumber: 1,
          fileName: req.file.originalname,
          filePath: req.file.path,
          fileSize: req.file.size,
          fileHash,
          rawText,
          pageCount,
          charCount,
          parsedProfile: null,
          strategyApplied: 'initial',
          status: 'active'
        });

        savedCandidate.activeVersionId = savedVersion._id;
        await savedCandidate.save();
      }
    } else {
      // In-memory fallback
      if (existingCandidate && strategy === 'new_version') {
        versionNumber = (existingCandidate.totalVersions || 1) + 1;
        const vId = `mem_ver_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        savedVersion = {
          _id: vId,
          candidateId: existingCandidate._id,
          versionNumber,
          fileName: req.file.originalname,
          filePath: req.file.path,
          fileSize: req.file.size,
          fileHash,
          rawText,
          pageCount,
          charCount,
          parsedProfile: null,
          strategyApplied: 'new_version',
          status: 'active',
          createdAt: new Date().toISOString()
        };
        memoryResumeVersions.set(vId, savedVersion);

        existingCandidate.totalVersions = versionNumber;
        existingCandidate.activeVersionId = vId;
        existingCandidate.fileName = req.file.originalname;
        existingCandidate.fileSize = req.file.size;
        existingCandidate.rawText = rawText;
        existingCandidate.pageCount = pageCount;
        existingCandidate.charCount = charCount;
        existingCandidate.parsedProfile = null;
        savedCandidate = existingCandidate;
      } else {
        const fallbackId = `mem_cand_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        const vId = `mem_ver_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

        savedVersion = {
          _id: vId,
          candidateId: fallbackId,
          versionNumber: 1,
          fileName: req.file.originalname,
          filePath: req.file.path,
          fileSize: req.file.size,
          fileHash,
          rawText,
          pageCount,
          charCount,
          parsedProfile: null,
          strategyApplied: 'initial',
          status: 'active',
          createdAt: new Date().toISOString()
        };
        memoryResumeVersions.set(vId, savedVersion);

        savedCandidate = {
          _id: fallbackId,
          candidateCode: `CAN-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
          fileName: req.file.originalname,
          filePath: req.file.path,
          fileSize: req.file.size,
          rawText,
          pageCount,
          charCount,
          totalVersions: 1,
          activeVersionId: vId,
          parsedProfile: null,
          createdAt: new Date().toISOString()
        };
        memoryCandidates.set(fallbackId, savedCandidate);
      }
    }

    return res.status(201).json({
      candidateId: savedCandidate._id.toString(),
      versionId: savedVersion ? savedVersion._id.toString() : null,
      versionNumber,
      strategyApplied: strategy,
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
    const isDbConnected = mongoose.connection.readyState === 1;

    let candidate = null;
    if (isDbConnected && mongoose.isValidObjectId(id)) {
      candidate = await Candidate.findById(id);
    } else {
      candidate = memoryCandidates.get(id);
    }

    if (!candidate) {
      const error = new Error(`Candidate with ID ${id} not found`);
      error.statusCode = 404;
      error.code = 'CANDIDATE_NOT_FOUND';
      error.isPublic = true;
      throw error;
    }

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
        parsedProfile: candidate.parsedProfile,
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

    let versions = [];
    if (isDbConnected && mongoose.isValidObjectId(id)) {
      versions = await ResumeVersion.find({ candidateId: id }).sort({ versionNumber: -1 });
    } else {
      versions = Array.from(memoryResumeVersions.values())
        .filter(v => v.candidateId.toString() === id.toString())
        .sort((a, b) => b.versionNumber - a.versionNumber);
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

    const diff = computeVersionDiff(ver1.parsedProfile, ver2.parsedProfile);

    // Look up workflow runs for each version to compare scores
    let run1 = null;
    let run2 = null;
    if (isDbConnected) {
      run1 = await WorkflowRun.findOne({ resumeVersionId: ver1._id, status: 'completed' });
      run2 = await WorkflowRun.findOne({ resumeVersionId: ver2._id, status: 'completed' });
    }

    const scoreComparison = {
      version1Score: run1?.finalReport?.scoringBreakdown?.totalScore || null,
      version2Score: run2?.finalReport?.scoringBreakdown?.totalScore || null,
      scoreDelta: (run1 && run2)
        ? (run2.finalReport.scoringBreakdown.totalScore - run1.finalReport.scoringBreakdown.totalScore)
        : null
    };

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

    const isDbConnected = mongoose.connection.readyState === 1;
    let candA = null;
    let candB = null;

    if (isDbConnected) {
      candA = mongoose.isValidObjectId(candidateA) ? await Candidate.findById(candidateA) : null;
      candB = mongoose.isValidObjectId(candidateB) ? await Candidate.findById(candidateB) : null;
    } else {
      candA = memoryCandidates.get(candidateA);
      candB = memoryCandidates.get(candidateB);
    }

    if (!candA || !candB) {
      const error = new Error('One or both candidates could not be found.');
      error.statusCode = 404;
      error.code = 'CANDIDATE_NOT_FOUND';
      error.isPublic = true;
      throw error;
    }

    return res.json({
      comparison: {
        candidateA: {
          id: candA._id.toString(),
          name: candA.parsedProfile?.name || candA.fileName,
          skillsCount: (candA.parsedProfile?.skillsListed || []).length,
          skills: candA.parsedProfile?.skillsListed || [],
          experienceYears: (candA.parsedProfile?.experience || []).length
        },
        candidateB: {
          id: candB._id.toString(),
          name: candB.parsedProfile?.name || candB.fileName,
          skillsCount: (candB.parsedProfile?.skillsListed || []).length,
          skills: candB.parsedProfile?.skillsListed || [],
          experienceYears: (candB.parsedProfile?.experience || []).length
        }
      }
    });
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
    const { author = 'Recruiter', content } = req.body;

    if (!content || !content.trim()) {
      const error = new Error('Note content cannot be empty.');
      error.statusCode = 400;
      error.code = 'EMPTY_NOTE_CONTENT';
      error.isPublic = true;
      throw error;
    }

    const isDbConnected = mongoose.connection.readyState === 1;
    let candidate = null;

    if (isDbConnected && mongoose.isValidObjectId(id)) {
      candidate = await Candidate.findById(id);
      if (candidate) {
        candidate.notes.push({ author, content: content.trim() });
        await candidate.save();
      }
    } else {
      candidate = memoryCandidates.get(id);
      if (candidate) {
        if (!candidate.notes) candidate.notes = [];
        candidate.notes.push({ author, content: content.trim(), createdAt: new Date() });
      }
    }

    if (!candidate) {
      const error = new Error(`Candidate ${id} not found`);
      error.statusCode = 404;
      error.code = 'CANDIDATE_NOT_FOUND';
      error.isPublic = true;
      throw error;
    }

    return res.status(201).json({
      message: 'Note added successfully',
      notes: candidate.notes
    });
  } catch (err) {
    next(err);
  }
}

export { memoryCandidates, memoryResumeVersions };
