import mongoose from 'mongoose';
import { getVersion, saveVersionProfile } from '../controllers/candidates.controller.js';
import { verifyRepository } from '../services/repositoryEvidence.service.js';
import { redactCandidatePII } from '../services/piiRedaction.service.js';
import { httpError } from '../services/access.service.js';
import WorkflowRun from '../models/WorkflowRun.js';
import resumeParserAgent from '../agents/resumeParser.agent.js';
import skillsAnalysisAgent from '../agents/skillsAnalysis.agent.js';
import scoringAgent from '../agents/scoring.agent.js';
import interviewQuestionsAgent from '../agents/interviewQuestions.agent.js';
import recommendationAgent from '../agents/recommendation.agent.js';
import { assembleFinalReport } from '../report/reportAssembler.js';
import { llmService } from '../services/llm.service.js';
import { analyzeResumeIntegrity } from '../services/resumeIntegrity.service.js';
import { analyzePromptInjection, SECURITY_STATES } from '../services/promptInjection.service.js';
import { resumeIntegrityOutputSchema } from '../validators/agentSchemas.js';

// In-memory fallback cache if MongoDB is offline
export const memoryWorkflowRuns = new Map();

function unavailableIntegrity() {
  return {
    riskLevel: 'medium',
    confidence: 0,
    reviewRequired: true,
    metrics: {
      totalWords: 0,
      uniqueWordRatio: 0,
      repeatedTermRatio: 0,
      jdPhraseOverlapRatio: 0,
      unsupportedSkillRatio: 0,
      promptInjectionIndicatorCount: 0,
      genericPhraseCount: 0
    },
    flags: [
      {
        code: 'INTEGRITY_ANALYSIS_UNAVAILABLE',
        severity: 'warning',
        title: 'Integrity analysis unavailable',
        explanation: 'Resume integrity analysis could not be completed. Manual review is required.',
        evidence: [],
        affectedSkills: []
      }
    ],
    summary: 'Integrity analysis was unavailable. No low-risk conclusion should be inferred.',
    limitations: [
      'Manual review is required because automated integrity analysis was unavailable.'
    ]
  };
}

export const STAGES_CONFIG = [
  { key: 'resumeParser', name: 'Resume Parser Agent', agent: resumeParserAgent, branch: 'root' },
  { key: 'skillsAnalysis', name: 'Skills Analysis Agent', agent: skillsAnalysisAgent, branch: 'parallel_analysis_a' },
  { key: 'resumeIntegrity', name: 'Resume Integrity Engine', isCode: true, branch: 'parallel_analysis_b' },
  { key: 'scoring', name: 'Candidate Scoring Engine', agent: scoringAgent, branch: 'barrier_scoring' },
  { key: 'interviewQuestions', name: 'Interview Question Agent', agent: interviewQuestionsAgent, branch: 'downstream_questions' },
  { key: 'recommendation', name: 'Hiring Recommendation Agent', agent: recommendationAgent, branch: 'downstream_recommendation' },
  { key: 'report', name: 'Final Report Assembler', isCode: true, branch: 'report_assembler' }
];

/**
 * Timeout wrapper for promise execution
 */
export function withTimeout(promise, timeoutMs = 60000, stageName = 'Stage') {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`${stageName} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();
    })
  ]);
}

/**
 * Persists the current workflow run state to MongoDB and in-memory fallback.
 */
const pendingSaves = new WeakMap();
export async function persistWorkflowRun(runDoc) {
  if (mongoose.connection.readyState === 1 && typeof runDoc.save === 'function') {
    const previous = pendingSaves.get(runDoc) || Promise.resolve();
    const next = previous.then(async () => {
      if (runDoc.isModified('stages')) runDoc.markModified('stages');
      await runDoc.save();
    });
    pendingSaves.set(runDoc, next);
    await next;
  } else {
    const id = String(runDoc._id);
    const saved = memoryWorkflowRuns.get(id);
    if ((saved?.__v ?? 0) !== (runDoc.__v ?? 0)) throw httpError(409, 'RUN_CHANGED', 'This evaluation changed. Refresh and retry.');
    runDoc.__v = (runDoc.__v || 0) + 1;
    runDoc.updatedAt = new Date().toISOString();
    memoryWorkflowRuns.set(id, structuredClone(runDoc));
  }
}

/**
 * Fetches a workflow run by ID from MongoDB or memory cache.
 */
export async function getRunById(runId) {
  if (mongoose.connection.readyState === 1 && mongoose.isValidObjectId(runId)) {
    const doc = await WorkflowRun.findById(runId);
    return doc;
  }
  return structuredClone(memoryWorkflowRuns.get(runId.toString()) || null);
}

/**
 * Creates a new WorkflowRun record and initializes all stages to pending.
 */
export async function initializeWorkflowRun({
  candidateId,
  jobDescription,
  provider = null,
  model = null,
  resumeVersionId = null,
  versionNumber = null,
  jobId = null,
  organizationId = 'org_default',
  repositoryUrl = null,
  isTrial = false
}) {
  const initialStages = STAGES_CONFIG.map(st => ({
    key: st.key,
    name: st.name,
    branch: st.branch,
    status: 'pending',
    startedAt: null,
    endedAt: null,
    durationMs: 0,
    inputSummary: '',
    output: null,
    retries: 0,
    error: null,
    provider: null,
    model: null,
    fallbackUsed: false
  }));

  const isDbConnected = mongoose.connection.readyState === 1;
  let run;

  if (isDbConnected) {
    run = await WorkflowRun.create({
      candidateId,
      resumeVersionId, versionNumber, jobId, repositoryUrl,
      organizationId: isTrial ? 'public_trial' : organizationId, shortlistStatus: 'new',
      provider: provider || null,
      model: model || null,
      jobDescription,
      executionMode: 'parallel_dag',
      status: 'pending',
      stages: initialStages,
      resumeIntegrity: null,
      finalReport: null,
      isTrial
    });
  } else {
    const id = `mem_run_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    run = {
      _id: id,
      candidateId,
      resumeVersionId, versionNumber, jobId, repositoryUrl,
      organizationId: isTrial ? 'public_trial' : organizationId, shortlistStatus: 'new',
      provider: provider || null,
      model: model || null,
      jobDescription,
      executionMode: 'parallel_dag',
      status: 'pending',
      stages: initialStages,
      resumeIntegrity: null,
      finalReport: null,
      isTrial,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    memoryWorkflowRuns.set(id, run);
  }

  return run;
}

/**
 * Executes a single stage within the pipeline with duration timing, timeout, and trace persistence.
 */
async function executeStage({ stageConfig, state, stageIndex, run }) {
  const stageTrace = run.stages[stageIndex];
  stageTrace.status = 'running';
  stageTrace.startedAt = new Date();
  await persistWorkflowRun(run);

  const startTime = Date.now();
  let retriesCount = 0;
  let fallbackUsed = false;
  const timeoutMs = parseInt(process.env.STAGE_TIMEOUT_MS || '60000', 10);

  try {
    let output = null;

    if (stageConfig.key === 'resumeParser') {
      stageTrace.inputSummary = `Raw text: ${state.rawText.length} characters`;
      output = state.versionProfile || await withTimeout(
        stageConfig.agent.run({ rawText: state.rawText, provider: state.provider, model: state.model }),
        timeoutMs,
        'Resume Parser Agent'
      );
      if (!state.versionProfile && llmService.getLastMetadata()?.fallbackUsed) {
        throw new Error('Resume parsing requires original evidence. Retry with an available provider.');
      }
      if (run.resumeVersionId) {
        const candidateId = run.candidateId?._id || run.candidateId;
        const version = await getVersion(candidateId, run.resumeVersionId);
        output = await saveVersionProfile(version, output);
      }
      state.outputs.parser = output;
    } else if (stageConfig.key === 'skillsAnalysis') {
      stageTrace.inputSummary = `Profile: ${state.outputs.parser.name} | Target JD (${state.jobDescription.length} chars):\n${state.jobDescription}`;
      output = await withTimeout(
        stageConfig.agent.run({
          profile: state.outputs.parser,
          jobDescription: state.jobDescription,
          rawText: state.rawText,
          provider: state.provider,
          model: state.model
        }),
        timeoutMs,
        'Skills Analysis Agent'
      );
      state.outputs.skills = output;
    } else if (stageConfig.key === 'resumeIntegrity') {
      stageTrace.inputSummary = `Raw text: ${state.rawText?.length || 0} chars | Skills: ${state.outputs.skills?.skills?.length || 0} | Req Matches: ${state.outputs.skills?.requirementMatches?.length || 0}`;
      try {
        const rawIntegrityOutput = analyzeResumeIntegrity({
          rawResumeText: state.rawText,
          jobDescription: state.jobDescription,
          candidateProfile: state.outputs.parser,
          requirementMatches: state.outputs.skills?.requirementMatches || []
        });
        output = resumeIntegrityOutputSchema.parse(rawIntegrityOutput);
      } catch (err) {
        console.warn('[Workflow] Resume Integrity Analysis failed; activating safe fallback:', err.message);
        output = unavailableIntegrity();
        stageTrace.fallbackUsed = true;
        stageTrace.fallbackWarning = 'Integrity analysis unavailable. An authorized review is required.';
      }
      state.outputs.integrity = output;
      run.resumeIntegrity = output;
    } else if (stageConfig.key === 'scoring') {
      stageTrace.inputSummary = `Requirement matches: ${state.outputs.skills.requirementMatches.length} items | Target JD: ${state.jobDescription.length} chars`;
      output = await withTimeout(
        stageConfig.agent.run({
          profile: state.outputs.parser,
          skillsAnalysis: state.outputs.skills,
          asOf: run.createdAt,
          jobDescription: state.jobDescription,
          provider: state.provider,
          model: state.model
        }),
        timeoutMs,
        'Scoring Agent'
      );
      state.outputs.scoring = output;
    } else if (stageConfig.key === 'interviewQuestions') {
      const hasIntegrityRisk = state.outputs.integrity && (state.outputs.integrity.riskLevel !== 'low' || state.outputs.integrity.reviewRequired);
      stageTrace.inputSummary = `Score: ${state.outputs.scoring.totalScore}, Strengths: ${state.outputs.scoring.strengths.length}, Gaps: ${state.outputs.scoring.gaps.length}`;
      output = state.outputs.scoring.totalScore === null
        ? { technical: [], projectBased: [], gapProbing: [], behavioral: [] }
        : await withTimeout(
        stageConfig.agent.run({
          profile: state.outputs.parser,
          skillsAnalysis: state.outputs.skills,
          strengths: state.outputs.scoring.strengths,
          gaps: state.outputs.scoring.gaps,
          draftQuestions: run.draftQuestions || [],
          score: state.outputs.scoring.totalScore,
          verification: state.outputs.evidenceVerification,
          integrityFindings: hasIntegrityRisk ? state.outputs.integrity : null,
          jobDescription: state.jobDescription,
          provider: state.provider,
          model: state.model
        }),
        timeoutMs,
        'Interview Questions Agent'
      );
      if (state.outputs.scoring.totalScore !== null) {
        const matched = (state.outputs.skills.requirementMatches || []).filter(m => m.status === 'match');
        const draft = (run.draftQuestions || []).find(question => matched.some(m =>
          (state.outputs.parser.skillsListed || []).some(skill => question.includes('used ' + skill + ',') &&
            m.requirement.toLowerCase().includes(skill.toLowerCase()))));
        if (draft && !output.technical.some(q => q.question === draft)) {
          const entry = (state.outputs.parser.skillsListed || []).find(skill => draft.includes('used ' + skill + ','));
          output.technical.push({ question: draft, targetSkill: entry, difficulty: 'intermediate',
            reason: 'Follow up on a matched job requirement.', whatToLookFor: 'A concrete example and how the result was tested.' });
        }
        const finding = state.outputs.evidenceVerification?.claims?.find(c => c.status === 'supported');
        if (finding) output.projectBased.push({ question: 'The repository documents “' + finding.passage + '”. Which part did you implement and test?',
          relatedProject: finding.project, reason: 'Clarify the candidate’s contribution to documented work.', whatToLookFor: 'Specific implementation decisions and test evidence.' });
      }
      state.outputs.questions = output;
    } else if (stageConfig.key === 'recommendation') {
      const integritySummary = state.outputs.integrity ? {
        riskLevel: state.outputs.integrity.riskLevel,
        confidence: state.outputs.integrity.confidence,
        reviewRequired: state.outputs.integrity.reviewRequired,
        summary: state.outputs.integrity.summary,
        flagsCount: (state.outputs.integrity.flags || []).length,
        flagCodes: (state.outputs.integrity.flags || []).map(f => f.code)
      } : null;
      stageTrace.inputSummary = `Total score: ${state.outputs.scoring.totalScore}/100, Technical questions: ${state.outputs.questions.technical.length}`;
      output = await withTimeout(
        stageConfig.agent.run({
          profile: state.outputs.parser,
          skillsAnalysis: state.outputs.skills,
          scoring: state.outputs.scoring,
          interviewQuestions: state.outputs.questions,
          integritySummary,
          verification: state.outputs.evidenceVerification,
          jobDescription: state.jobDescription,
          provider: state.provider,
          model: state.model
        }),
        timeoutMs,
        'Recommendation Agent'
      );
      state.outputs.recommendation = output;
    } else if (stageConfig.key === 'report') {
      stageTrace.inputSummary = 'Aggregating all validated stage outputs into final report';
      stageTrace.status = 'success';
      stageTrace.endedAt = new Date();
      stageTrace.durationMs = Math.max(1, Date.now() - startTime);
      output = assembleFinalReport(state.outputs, run.stages);
      state.outputs.report = output;
      run.finalReport = output;
    }

    const meta = stageConfig.key === 'resumeParser' && state.versionProfile
      ? { provider: 'code', model: 'saved-resume-version', fallbackUsed: false }
      : (stageConfig.key === 'resumeIntegrity')
      ? { provider: 'code', model: 'deterministic-integrity-engine', fallbackUsed: Boolean(stageTrace.fallbackUsed || fallbackUsed) }
      : (stageConfig.key === 'report')
        ? { provider: 'code', model: 'deterministic-assembler', fallbackUsed: false }
        : (llmService.getLastMetadata() || {
      provider: stageConfig.isCode ? 'code' : llmService.provider,
      model: stageConfig.isCode ? 'deterministic-assembler' : llmService.modelName,
      fallbackUsed: false
    });
    stageTrace.provider = meta.provider;
    stageTrace.model = meta.model;
    stageTrace.fallbackUsed = Boolean(meta.fallbackUsed);
    if (meta.fallbackUsed && !stageConfig.isCode) {
      stageTrace.fallbackWarning = 'Synthetic mock response substituted due to live provider failure';
      if (output && typeof output === 'object' && !Array.isArray(output)) {
        output._isSyntheticMock = true;
      }
    }
    if (meta.repairedTruncation) {
      stageTrace.repairedTruncation = true;
    }

    const durationMs = Date.now() - startTime;
    stageTrace.status = 'success';
    stageTrace.endedAt = new Date();
    stageTrace.durationMs = durationMs;
    stageTrace.output = output;
    stageTrace.retries = retriesCount;
    stageTrace.error = null;

    await persistWorkflowRun(run);
    return { success: true, output };
  } catch (err) {
    const durationMs = Date.now() - startTime;
    console.error(`[Workflow] Stage ${stageConfig.key} failed:`, err.message);
    stageTrace.status = 'failed';
    stageTrace.endedAt = new Date();
    stageTrace.durationMs = durationMs;
    stageTrace.retries = retriesCount;

    const meta = (stageConfig.key === 'resumeIntegrity')
      ? { provider: 'code', model: 'deterministic-integrity-engine', fallbackUsed: Boolean(stageTrace.fallbackUsed) }
      : (stageConfig.key === 'report')
        ? { provider: 'code', model: 'deterministic-assembler', fallbackUsed: false }
        : (llmService.getLastMetadata() || {
      provider: llmService.provider,
      model: llmService.modelName,
      fallbackUsed: false
    });
    stageTrace.provider = meta.provider;
    stageTrace.model = meta.model;
    stageTrace.fallbackUsed = meta.fallbackUsed;

    let errorMsg = err.message;
    if (err.name === 'LLMProviderError' && err.status === 429 && err.retryAfterSeconds && err.retryAfterSeconds > 60) {
      const hours = Math.round(err.retryAfterSeconds / 3600);
      const timeDesc = hours > 0 ? `~${hours}h` : `${Math.round(err.retryAfterSeconds / 60)}m`;
      const providerLabel = err.provider === 'openai' ? 'OpenAI' : (err.provider === 'gemini' ? 'Gemini' : err.provider);
      errorMsg = `${providerLabel} quota limit reached; retry after ${timeDesc}`;
    }
    stageTrace.error = errorMsg;

    await persistWorkflowRun(run);
    return { success: false, error: errorMsg };
  }
}

/**
 * Main Orchestrator: Runs the recruitment workflow using a Parallel DAG.
 * Stages 2A (Skills Analysis) and 2B (Resume Integrity) execute concurrently
 * once Stage 1 (Resume Parser) finishes.
 *
 * @param {Object} params
 * @param {string} params.runId - Target run ID
 * @param {string} params.rawText - Candidate raw text
 * @param {string} params.jobDescription - Target JD
 * @param {number} [params.startFromStageIndex=0] - For retrying a specific stage
 * @param {string} [params.provider=null]
 * @param {string} [params.model=null]
 * @param {string} [params.executionMode=null]
 */
export async function executeRecruitmentWorkflow({
  runId,
  rawText,
  jobDescription,
  startFromStageIndex = 0,
  provider = null,
  model = null,
  executionMode = null
}) {
  const run = await getRunById(runId);
  if (!run) {
    throw new Error(`Workflow run ${runId} not found`);
  }

  const effectiveProvider = (typeof provider === 'string' && provider) || (typeof run.provider === 'string' && run.provider) || null;
  const effectiveModel = (typeof model === 'string' && model) || (typeof run.model === 'string' && run.model) || null;
  if (effectiveProvider && typeof run.provider !== 'string') run.provider = effectiveProvider;
  if (effectiveModel && typeof run.model !== 'string') run.model = effectiveModel;

  const isParallelEnabled = process.env.PARALLEL_EXECUTION_ENABLED !== 'false' && executionMode !== 'sequential_fallback';
  run.executionMode = isParallelEnabled ? 'parallel_dag' : 'sequential_fallback';
  run.status = 'running';

  // Deterministic Security Analysis (outside LLM control)
  const resumeSec = analyzePromptInjection(rawText || '');
  const jdSec = analyzePromptInjection(jobDescription || '');
  const severityOrder = {
    [SECURITY_STATES.CLEAN]: 0,
    [SECURITY_STATES.SUSPICIOUS]: 1,
    [SECURITY_STATES.HIGH_RISK]: 2,
    [SECURITY_STATES.BLOCKED]: 3
  };
  const combinedStatus =
    severityOrder[resumeSec.status] >= severityOrder[jdSec.status] ? resumeSec.status : jdSec.status;
  const securityAssessment = {
    status: combinedStatus,
    blocked: combinedStatus === SECURITY_STATES.BLOCKED,
    riskScore: Math.max(resumeSec.riskScore, jdSec.riskScore),
    categories: Array.from(new Set([...resumeSec.categories, ...jdSec.categories])),
    signals: [...resumeSec.signals, ...jdSec.signals],
    obfuscationDetected: resumeSec.obfuscationDetected || jdSec.obfuscationDetected,
    summary:
      combinedStatus === SECURITY_STATES.CLEAN
        ? resumeSec.summary
        : `Security ${combinedStatus}: ${Array.from(new Set([...resumeSec.categories, ...jdSec.categories])).join(', ')}`
  };
  run.securityAssessment = securityAssessment;

  await persistWorkflowRun(run);

  // Initialize shared state
  const state = {
    runId,
    candidateId: run.candidateId,
    rawText,
    versionProfile: run.resumeVersionId ? (await getVersion(run.candidateId?._id || run.candidateId, run.resumeVersionId)).parsedProfile : null,
    jobDescription,
    provider: effectiveProvider,
    model: effectiveModel,
    outputs: {
      parser: run.stages.find(s => s.key === 'resumeParser')?.output || null,
      skills: run.stages.find(s => s.key === 'skillsAnalysis')?.output ||
        { jobRequirements: { required: [], preferred: [], experienceLevel: null }, skills: [], requirementMatches: [], summary: '' },
      integrity: run.stages.find(s => s.key === 'resumeIntegrity')?.output || run.resumeIntegrity || null,
      securityAssessment,
      evidenceVerification: run.evidenceVerification || null,
      scoring: run.stages.find(s => s.key === 'scoring')?.output || null,
      questions: run.stages.find(s => s.key === 'interviewQuestions')?.output || null,
      recommendation: run.stages.find(s => s.key === 'recommendation')?.output || null,
      report: run.finalReport || null
    }
  };

  // Helper to skip subsequent stages upon upstream failure
  const markSkippedFrom = async (fromIndex, failedStageName) => {
    for (let j = fromIndex; j < STAGES_CONFIG.length; j++) {
      run.stages[j].status = 'skipped';
      run.stages[j].error = `Skipped due to upstream failure at stage "${failedStageName}"`;
    }
    run.status = 'failed';
    await persistWorkflowRun(run);
  };

  const stage = i => executeStage({ stageConfig: STAGES_CONFIG[i], state, stageIndex: i, run });
  if (startFromStageIndex === 0 && !(await stage(0)).success) {
    await markSkippedFrom(1, STAGES_CONFIG[0].name);
    return run;
  }

  if (startFromStageIndex <= 2) {
    const parser = state.outputs.parser;
    // Draft from a masked allowlist. Contact details, employers and repository passages are excluded.
    const draft = () => {
      const mask = text => redactCandidatePII(String(text), { candidateName: parser.name })
        .replace(/https?:\/\/\S+/gi, '[link]');
      run.draftQuestions = [...new Set(parser.skillsListed || [])].slice(0, 3)
        .map(skill => 'Which part of your work used ' + mask(skill).slice(0, 80) + ', and how did you test it?');
      if (!run.draftQuestions.length && parser.experience?.[0]?.role) {
        run.draftQuestions.push('In your role as ' + mask(parser.experience[0].role).slice(0, 80) + ', how did you measure the outcome of your work?');
      }
    };
    const verify = async () => {
      run.evidenceVerification = state.outputs.evidenceVerification = await verifyRepository({
        repositoryUrl: run.repositoryUrl, rawText, profile: parser
      });
    };
    const skills = () => startFromStageIndex <= 1 ? stage(1) : { success: true };
    const branches = [skills, () => stage(2), verify, draft];
    const settled = branch => Promise.resolve().then(branch).then(value => ({ ok: true, value }),
      err => ({ ok: false, error: err.message }));
    const outcomes = [];
    if (isParallelEnabled) outcomes.push(...await Promise.all(branches.map(settled)));
    else for (const branch of branches) outcomes.push(await settled(branch));
    const [skillsResult, integrityResult, evidenceResult] = outcomes;
    if (!integrityResult.value?.success) {
      run.resumeIntegrity = state.outputs.integrity = unavailableIntegrity();
      Object.assign(run.stages[2], { status: 'failed', output: run.resumeIntegrity,
        error: integrityResult.error || 'Integrity analysis unavailable.' });
    }
    if (!evidenceResult.ok) {
      run.evidenceVerification = state.outputs.evidenceVerification = { status: 'unverified', claims: [],
        repositoryUrl: run.repositoryUrl, checkedAt: new Date().toISOString(), reason: 'Repository verification unavailable.' };
    }
    if (!skillsResult.value?.success) {
      // Preserve the failed trace and allow the recruiter to retry extraction. The report holds the score.
      state.outputs.skills = { jobRequirements: { required: [], preferred: [], experienceLevel: null }, skills: [],
        requirementMatches: [], summary: 'Insufficient evidence: job requirement extraction failed.' };
    }
    await persistWorkflowRun(run);
  }

  for (let i = Math.max(3, startFromStageIndex); i < STAGES_CONFIG.length; i++) {
    if (!(await stage(i)).success) {
      await markSkippedFrom(i + 1, STAGES_CONFIG[i].name);
      return run;
    }
  }

  run.status = 'completed';
  await persistWorkflowRun(run);
  console.log(`[Workflow DAG] Run ${runId} completed successfully! Mode: ${run.executionMode}`);
  return run;
}

/**
 * Retries a failed stage reusing upstream outputs.
 */
export async function retryWorkflowStageById(runId, stageKey) {
  const run = await getRunById(runId);
  if (!run) {
    throw new Error(`Workflow run ${runId} not found`);
  }

  const stageIndex = STAGES_CONFIG.findIndex(s => s.key === stageKey);
  if (stageIndex === -1) {
    throw new Error(`Invalid stage key: ${stageKey}`);
  }

  if (run.status === 'running' || run.status === 'pending') throw httpError(409, 'RUN_BUSY', 'This run is already in progress.');
  const rawText = run.resumeVersionId
    ? (await getVersion(run.candidateId?._id || run.candidateId, run.resumeVersionId)).rawText
    : run.candidateId?.rawText;
  if (!rawText) throw httpError(409, 'SNAPSHOT_UNAVAILABLE', 'The original resume is unavailable for this historical run.');
  for (let i = stageIndex; i < run.stages.length; i++) {
    Object.assign(run.stages[i], { status: 'pending', error: null, output: null, fallbackUsed: false,
      fallbackWarning: null, repairedTruncation: false, startedAt: null, endedAt: null, durationMs: 0 });
  }
  if (stageIndex <= 2) {
    run.resumeIntegrity = null;
    run.evidenceVerification = null;
    run.draftQuestions = [];
  }
  run.finalReport = null;
  run.securityReview = null;
  run.humanReviewDecision = null;
  run.shortlistStatus = 'new';
  run.status = 'running';
  await persistWorkflowRun(run);

  setImmediate(async () => {
    try {
      await executeRecruitmentWorkflow({
        runId,
        rawText,
        jobDescription: run.jobDescription,
        startFromStageIndex: stageIndex
      });
    } catch (err) {
      run.status = 'failed';
      await persistWorkflowRun(run);
      console.error(`[Workflow] Retry for stage ${stageKey} failed:`, err);
    }
  });

  return run;
}

export default {
  STAGES_CONFIG,
  memoryWorkflowRuns,
  initializeWorkflowRun,
  executeRecruitmentWorkflow,
  retryWorkflowStageById,
  getRunById,
  persistWorkflowRun,
  withTimeout
};
