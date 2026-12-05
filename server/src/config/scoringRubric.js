/**
 * Transparent Deterministic Scoring Rubric Configuration
 * Total Max Score: 100 points
 */
export const SCORING_RUBRIC = {
  requiredSkills: {
    weight: 40,
    name: 'Required Skills Match',
    description: 'Averaged score across mandatory job description requirements (match=1.0, partial=0.5, missing=0.0)'
  },
  preferredSkills: {
    weight: 15,
    name: 'Preferred Skills Match',
    description: 'Averaged score across nice-to-have qualifications (match=1.0, partial=0.5, missing=0.0)'
  },
  relevantExperience: {
    weight: 20,
    name: 'Relevant Industry Experience',
    description: 'Evaluation of professional software engineering experience and level fit'
  },
  relevantProjects: {
    weight: 15,
    name: 'Project Portfolio Alignment',
    description: 'Assessment of technical projects demonstrating required stack and problem solving'
  },
  educationFit: {
    weight: 10,
    name: 'Education & Academic Fit',
    description: 'Evaluation of relevant degree field (CS/STEM), academic standing, and foundational knowledge'
  }
};

/**
 * Parses required years of experience and seniority level from Job Description text.
 * @param {string} jdText
 * @returns {{ requiredYears: number, seniorityLevel: string }}
 */
export function parseJdExperienceRequirements(jdText = '') {
  const text = (jdText || '').toLowerCase();
  
  let requiredYears = 0;
  let seniorityLevel = 'entry';

  // 1. Look for explicit years patterns (e.g. "5+ years", "3-5 years", "min 5 yrs")
  const yearsMatch = text.match(/(\d+)\+?\s*(?:to|-)\s*(\d+)?\s*(?:years?|yrs?)/) ||
                     text.match(/(\d+)\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:experience|exp)/) ||
                     text.match(/(?:minimum|min|at least)\s+(\d+)\+?\s*(?:years?|yrs?)/);

  if (yearsMatch) {
    requiredYears = parseInt(yearsMatch[1], 10);
  }

  // 2. Identify Seniority Keywords
  if (text.includes('senior') || text.includes('lead') || text.includes('principal') || text.includes('staff')) {
    seniorityLevel = 'senior';
    if (requiredYears === 0) requiredYears = 5;
  } else if (text.includes('mid-level') || text.includes('intermediate') || text.includes('3+') || text.includes('4+')) {
    seniorityLevel = 'mid';
    if (requiredYears === 0) requiredYears = 3;
  } else if (text.includes('junior') || text.includes('entry') || text.includes('intern') || text.includes('apprentice') || text.includes('graduate') || text.includes('fresher')) {
    seniorityLevel = 'entry';
    if (requiredYears === 0) requiredYears = 0;
  }

  return { requiredYears, seniorityLevel };
}

export const RUBRIC_VERSION = 'v3.1';
const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];

function monthBoundary(value, end, currentMonth) {
  const text = String(value ?? '').trim().toLowerCase();
  if (end && /^(present|current|now|ongoing)$/.test(text)) return currentMonth + 1;
  const numeric = text.match(/^(0?[1-9]|1[012])\/((?:19|20)\d{2})$/);
  if (numeric) return Number(numeric[2]) * 12 + Number(numeric[1]) - 1 + Number(end);
  const iso = text.match(/^((?:19|20)\d{2})(?:-(0?[1-9]|1[012])(?:-\d{2})?)?$/);
  if (iso) return Number(iso[1]) * 12 + (iso[2] ? Number(iso[2]) - 1 + Number(end) : 0);
  const named = text.match(/^([a-z]{3})[a-z]*\.?[\s,-]+((?:19|20)\d{2})$/);
  if (named && months.includes(named[1])) return Number(named[2]) * 12 + months.indexOf(named[1]) + Number(end);
  return null;
}

function mergedMonths(periods) {
  let lastEnd = -Infinity;
  let total = 0;
  for (const [start, end] of periods.sort((a, b) => a[0] - b[0])) {
    total += Math.max(0, end - Math.max(start, lastEnd));
    lastEnd = Math.max(lastEnd, end);
  }
  return total;
}

export function estimateCandidateExperience(profile = {}, asOf = new Date()) {
  const today = new Date(asOf);
  const current = today.getUTCFullYear() * 12 + today.getUTCMonth();
  const work = [], placements = [];
  const roles = profile.experience || [];
  for (const role of roles) {
    const start = monthBoundary(role.startDate, false, current);
    const end = monthBoundary(role.endDate, true, current);
    if (start === null || end === null || end <= start || start > current) continue;
    const internship = /\b(intern(ship)?|apprentice(ship)?|trainee)\b/i.test(role.role || '');
    (internship ? placements : work).push([start, Math.min(end, current + 1)]);
  }
  const totalMonths = mergedMonths(work);
  const internshipMonths = mergedMonths(placements);
  return { totalMonths, totalYears: Math.round(totalMonths / 12 * 100) / 100,
    internshipMonths, combinedMonths: mergedMonths([...work, ...placements]),
    isStudentOrIntern: !totalMonths && internshipMonths > 0, roleCount: roles.length };
}

const normalize = text => String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
const nonSpecific = new Set([
  'ability across an and applications are as at be build building built by candidate demonstrate ',
  'demonstrated demonstrates design developed developer developing development engineer entry excellent ',
  'experience familiarity for from had hands has have implemented in include including is it junior ',
  'knowledge level looking make min minimum of on or our plus practical preferred professional ',
  'proficiency project projects proven qualifications related relevant required role seeking senior ',
  'skills software strong team technical that the this to tools understanding use uses using was we ',
  'were who with within work working years you your ',
].join('').trim().split(/\s+/));

function terms(text) {
  return (normalize(text).match(/[a-z][a-z0-9.+#-]*/g) || [])
    .map(t => t.replace(/[.-]+$/, '')).filter(t => t.length >= 2 && !nonSpecific.has(t));
}

export function calculateDeterministicScore({ requirementMatches = [], jobRequirements, profile = {}, jobDescription = '', asOf }) {
  const breakdown = [];
  let incomplete = false;
  let applicableWeight = 100;
  const add = (rubric, earned, explanation, status = 'scored') =>
    breakdown.push({ component: rubric.name, weight: rubric.weight, earned, explanation, status });
  for (const type of ['required', 'preferred']) {
    const rubric = SCORING_RUBRIC[type + 'Skills'];
    const items = new Map(requirementMatches.filter(m => m.type === type && normalize(m.requirement))
      .map(m => [normalize(m.requirement), m]));
    const declared = jobRequirements?.[type];
    const preferredSection = /(?:^|\n)\s*(?:preferred(?: qualifications| skills| requirements)?|nice[- ]to[- ]have)\s*:\s*(?!none\b|n\/a\b)(?:[-•]\s*)?[a-z]/i.test(jobDescription.trim());
    const missingAnalysis = (type === 'preferred' && preferredSection && !items.size) || (jobRequirements && !Array.isArray(declared)) ||
      (declared || []).some(req => !items.has(normalize(req)));
    if (missingAnalysis || (!items.size && (type === 'required' || incomplete))) {
      incomplete = true;
      add(rubric, null, 'Insufficient evidence: required analysis is incomplete.', 'insufficient_evidence');
    } else if (!items.size) {
      applicableWeight -= rubric.weight;
      add(rubric, null, 'No preferred requirements listed. Total is normalized across applicable weights.', 'not_applicable');
    } else {
      const sum = [...items.values()].reduce((n, m) => n + (m.status === 'match' ? 1 : m.status === 'partial' ? 0.5 : 0), 0);
      add(rubric, Math.round(10 * rubric.weight * sum / items.size) / 10,
        sum + ' of ' + items.size + ' criteria satisfied (partial matches count half).');
    }
  }

  const exp = estimateCandidateExperience(profile, asOf);
  const { requiredYears } = parseJdExperienceRequirements(jobDescription);
  const targetMonths = requiredYears ? requiredYears * 12 : 12;
  const creditedMonths = requiredYears ? exp.totalMonths : exp.combinedMonths;
  add(SCORING_RUBRIC.relevantExperience, Math.round(200 * Math.min(1, creditedMonths / targetMonths)) / 10,
    exp.totalMonths + ' dated professional months and ' + exp.internshipMonths + ' internship months. Target: ' + targetMonths + ' months.');

  const target = new Set(terms(requirementMatches.length ? requirementMatches.map(m => m.requirement).join(' ') : jobDescription));
  const evidence = new Set();
  const projects = new Set();
  for (const project of profile.projects || []) {
    const description = normalize([project.description, ...(project.highlights || [])].filter(Boolean).join(' '));
    const name = normalize(project.name);
    if (description === name || description.split(' ').length < 3 || evidence.has(description)) continue;
    if (terms(description).some(term => target.has(term))) {
      evidence.add(description);
      projects.add(name || description);
    }
  }
  add(SCORING_RUBRIC.relevantProjects, Math.min(15, projects.size * 7.5),
    projects.size + ' projects have descriptions or highlights matching this job.');
  const education = (profile.education || []).filter(e => e.degree && !/^unknown$/i.test(e.degree));
  const relevant = education.some(e => /\b(computer|software|engineering|cs)\b/i.test([e.degree, e.field].join(' ')));
  add(SCORING_RUBRIC.educationFit, relevant ? 10 : education.length ? 7.5 : 0,
    relevant ? 'Relevant degree documented.' : education.length ? 'Other degree documented.' : 'No degree documented.');

  const earned = breakdown.reduce((sum, row) => sum + (row.earned ?? 0), 0);
  return { totalScore: incomplete ? null : Math.round(100 * earned / applicableWeight), applicableWeight,
    status: incomplete ? 'insufficient_evidence' : 'scored', rubricVersion: RUBRIC_VERSION, breakdown };
}
