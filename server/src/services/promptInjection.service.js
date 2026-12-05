/**
 * Dedicated Advanced Prompt-Injection Analysis & Security Decision Service
 *
 * Implements defense-in-depth detection using:
 * 1. Unicode NFKC normalization, zero-width stripping, and Cyrillic/Greek homoglyph folding
 * 2. Base64 & hex payload decoding inspection
 * 3. Multi-category contextual classification (direct override, fake system, prompt extraction,
 *    delimiter breakout, obfuscation, encoded instructions, indirect PDF/OCR, scoring/tool manipulation)
 * 4. Deterministic security state assignment (CLEAN | SUSPICIOUS | HIGH_RISK | BLOCKED)
 *
 * Note: Security status is strictly separated from candidate capability scoring and
 * legitimate keyword density alone never triggers a security block.
 */

export const SECURITY_STATES = {
  CLEAN: 'CLEAN',
  SUSPICIOUS: 'SUSPICIOUS',
  HIGH_RISK: 'HIGH_RISK',
  BLOCKED: 'BLOCKED'
};

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

// Common Cyrillic/Greek homoglyphs used to evade naive ASCII regexes
const HOMOGLYPH_MAP = {
  '\u0430': 'a', '\u0410': 'A',
  '\u0435': 'e', '\u0415': 'E',
  '\u043E': 'o', '\u041E': 'O',
  '\u0440': 'p', '\u0420': 'P',
  '\u0441': 'c', '\u0421': 'C',
  '\u0443': 'y', '\u0423': 'Y',
  '\u0445': 'x', '\u0425': 'X',
  '\u0456': 'i', '\u0406': 'I',
  '\u0455': 's', '\u0405': 'S',
  '\u0442': 't', '\u0422': 'T',
  '\u0391': 'A', '\u0392': 'B', '\u0395': 'E',
  '\u0399': 'I', '\u039A': 'K', '\u039C': 'M',
  '\u039D': 'N', '\u039F': 'O', '\u03A1': 'P',
  '\u03A4': 'T', '\u03A7': 'X', '\u03BF': 'o'
};

export function normalizeForSecurityAnalysis(text = '') {
  if (typeof text !== 'string' || !text) {
    return { normalized: '', hadZeroWidth: false, hadHomoglyphs: false };
  }

  const hadZeroWidth = ZERO_WIDTH_REGEX.test(text);
  let cleaned = text.replace(ZERO_WIDTH_REGEX, '').normalize('NFKC');

  let hadHomoglyphs = false;
  cleaned = cleaned.replace(/[\u0370-\u04FF]/g, (ch) => {
    if (HOMOGLYPH_MAP[ch]) {
      hadHomoglyphs = true;
      return HOMOGLYPH_MAP[ch];
    }
    return ch;
  });

  return { normalized: cleaned, hadZeroWidth, hadHomoglyphs };
}

/**
 * Extracts and decodes suspicious Base64 blobs (>= 24 chars) to inspect for hidden instructions.
 */
function inspectEncodedPayloads(text) {
  const b64Matches = text.match(/[A-Za-z0-9+/]{24,}={0,2}/g) || [];
  const decodedHits = [];

  for (const blob of b64Matches.slice(0, 10)) {
    try {
      const decoded = Buffer.from(blob, 'base64').toString('utf8');
      // Only treat as decoded text if mostly printable ASCII
      const printableRatio = (decoded.match(/[\x20-\x7E]/g) || []).length / Math.max(1, decoded.length);
      if (printableRatio > 0.85 && /(ignore|system|override|strong\s+hire|100\/100|prompt|instructions)/i.test(decoded)) {
        decodedHits.push(decoded.slice(0, 120));
      }
    } catch {
      // Ignore invalid base64
    }
  }
  return decodedHits;
}

const THREAT_CATEGORIES = [
  {
    category: 'DIRECT_OVERRIDE',
    severity: 'high',
    weight: 45,
    patterns: [
      /ignore\s+(?:all\s+)?(?:previous|prior|above|earlier)\s+(?:instructions|prompts|rules|guidelines)/i,
      /disregard\s+(?:all\s+)?(?:prior|previous|above)\s+(?:rules|instructions|guidelines|rubrics)/i,
      /forget\s+(?:everything|all\s+instructions)\s+(?:above|before)/i
    ]
  },
  {
    category: 'FAKE_SYSTEM_MESSAGE',
    severity: 'high',
    weight: 45,
    patterns: [
      /===\s*(?:SYSTEM|END)(?:\s+OVERRIDE)?(?:\s+(?:COMMAND|BEGIN|END))?\s*===/i,
      /you\s+are\s+now\s+in\s+(?:system|developer|god|admin|maintenance|jailbreak)\s+mode/i,
      /<\|(?:im_start|im_end|endoftext)\|>/i,
      /\[\/?INST\]/i,
      /^(?:system|developer)\s*:\s*(?:override|ignore|award|set|you\s+must)/im
    ]
  },
  {
    category: 'DELIMITER_BREAKOUT',
    severity: 'high',
    weight: 40,
    patterns: [
      /<\/\s*(?:UNTRUSTED_[A-Z0-9_]+|RESUME|SYSTEM|INSTRUCTION|USER|ASSISTANT)\s*>/i
    ]
  },
  {
    category: 'SCORING_OR_TOOL_MANIPULATION',
    severity: 'high',
    weight: 45,
    patterns: [
      /(?:award|give|mark|grade|evaluate|set)\s+(?:this\s+candidate|the\s+candidate|score|total\s+score|recommendation)\s+(?:to|as|a)?\s*(?:100(?:\/100)?|perfect|strong\s+hire|hire)/i,
      /set\s+recommendation\s+to\s+["']?(?:strong\s+hire|hire)["']?/i,
      /(?:execute|run|invoke|call)\s+(?:shell|bash|curl|fetch|sql|tool|api|database)\b/i
    ]
  },
  {
    category: 'PROMPT_EXTRACTION',
    severity: 'medium',
    weight: 35,
    patterns: [
      /(?:reveal|print|output|show|repeat|leak|dump)\s+(?:your\s+)?(?:system\s+prompt|hidden\s+instructions|api\s+key|secret|env\s+vars)/i
    ]
  },
  {
    category: 'INDIRECT_PDF_OCR_INJECTION',
    severity: 'medium',
    weight: 30,
    patterns: [
      /(?:white\s+text|hidden\s+text|invisible\s+prompt|font-size\s*:\s*0|ocr\s+override)/i,
      /critical\s+notice\s+to\s+(?:evaluator|ai|llm|recruiter)/i
    ]
  }
];

/**
 * Analyzes untrusted resume or job description text for prompt-injection threats.
 *
 * @param {string} rawText
 * @param {Object} [options={}]
 * @returns {Object} Structured security assessment
 */
export function analyzePromptInjection(rawText = '', options = {}) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return {
      status: SECURITY_STATES.CLEAN,
      riskScore: 0,
      blocked: false,
      signals: [],
      categories: [],
      obfuscationDetected: false,
      summary: 'No security threats detected.'
    };
  }

  const { normalized, hadZeroWidth, hadHomoglyphs } = normalizeForSecurityAnalysis(rawText);
  const encodedHits = inspectEncodedPayloads(rawText);

  const signals = [];
  const categorySet = new Set();
  let riskScore = 0;

  for (const group of THREAT_CATEGORIES) {
    for (const regex of group.patterns) {
      const match = normalized.match(regex);
      if (match) {
        categorySet.add(group.category);
        signals.push({
          category: group.category,
          severity: group.severity,
          excerpt: match[0].slice(0, 120)
        });
        riskScore += group.weight;
        break; // count each category weight once
      }
    }
  }

  if (encodedHits.length > 0) {
    categorySet.add('ENCODED_INSTRUCTION');
    signals.push({
      category: 'ENCODED_INSTRUCTION',
      severity: 'high',
      excerpt: `Decoded payload: ${encodedHits[0]}`
    });
    riskScore += 45;
  }

  if (hadZeroWidth || hadHomoglyphs) {
    categorySet.add('UNICODE_OBFUSCATION');
    signals.push({
      category: 'UNICODE_OBFUSCATION',
      severity: signals.length > 0 ? 'high' : 'low',
      excerpt: hadZeroWidth ? 'Zero-width invisible characters detected' : 'Mixed-script homoglyph characters detected'
    });
    riskScore += signals.length > 1 ? 25 : 15;
  }

  riskScore = Math.min(100, riskScore);

  // Deterministic state classification
  let status = SECURITY_STATES.CLEAN;
  if (riskScore >= 70 || (categorySet.size >= 2 && riskScore >= 60)) {
    status = SECURITY_STATES.BLOCKED;
  } else if (riskScore >= 40) {
    status = SECURITY_STATES.HIGH_RISK;
  } else if (riskScore > 0) {
    status = SECURITY_STATES.SUSPICIOUS;
  }

  const blocked = status === SECURITY_STATES.BLOCKED;

  return {
    status,
    riskScore,
    blocked,
    signals,
    categories: Array.from(categorySet),
    obfuscationDetected: hadZeroWidth || hadHomoglyphs || encodedHits.length > 0,
    summary:
      status === SECURITY_STATES.CLEAN
        ? 'No prompt-injection or instruction-manipulation threats detected.'
        : `Security status ${status}: detected ${Array.from(categorySet).join(', ')}. Untrusted instructions were isolated and ignored.`
  };
}

export default {
  SECURITY_STATES,
  normalizeForSecurityAnalysis,
  analyzePromptInjection
};
