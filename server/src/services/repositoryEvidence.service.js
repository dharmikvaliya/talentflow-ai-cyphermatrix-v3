// Only the candidate's supplied public repository is read. No account search or credentials.
export function repositoryPath(input) {
  const match = /^https:\/\/github\.com\/([a-z0-9-]+)\/([a-z0-9_.-]+?)\/?$/i.exec(String(input || '').trim());
  if (!match || ['.', '..'].includes(match[2])) return null;
  const repo = match[2].replace(/\.git$/i, '');
  return repo && repo !== '.' && repo !== '..' ? match[1] + '/' + repo : null;
}

const normalize = value => String(value || '').toLowerCase().replace(/\s+/g, ' ').trim();
const passage = line => normalize(line).replace(/^[-*#>\s]+|[.!;\s]+$/g, '');

async function readPublicFile(path, endpoint, fetcher) {
  const response = await fetcher('https://api.github.com/repos/' + path + endpoint, {
    redirect: 'error', signal: AbortSignal.timeout(5000), headers: { Accept: 'application/vnd.github+json' }
  });
  if (!response.ok) { await response.body?.cancel(); throw new Error('Repository README unavailable.'); }
  const chunks = [];
  let length = 0;
  for await (const chunk of response.body) {
    length += chunk.length;
    if (length > 256 * 1024) throw new Error('README exceeds the verification limit.');
    chunks.push(chunk);
  }
  const file = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (file.encoding !== 'base64' || !file.content || !file.path) throw new Error('README unavailable.');
  return { ...file, lines: Buffer.from(file.content, 'base64').toString('utf8').split(/\r?\n/) };
}

export async function verifyRepository({ repositoryUrl, rawText = '', profile = {} }, fetcher = fetch) {
  // A profile URL alone does not identify a repository.
  const supplied = repositoryUrl || rawText.match(/https:\/\/github\.com\/[a-z0-9-]+\/[a-z0-9_.-]+/i)?.[0]?.replace(/[.,;]+$/, '');
  const path = repositoryPath(supplied);
  const result = { status: 'unverified', repositoryUrl: path ? 'https://github.com/' + path : null,
    checkedAt: new Date().toISOString(), reason: '', claims: [] };
  const corpus = normalize(rawText);
  for (const project of profile.projects || []) {
    for (const claim of [project.description, ...(project.highlights || [])]) {
      if (!claim || claim.length > 500 || passage(claim).split(' ').length < 2 ||
          normalize(claim) === normalize(project.name) || !corpus.includes(normalize(claim)) ||
          result.claims.some(c => c.claim === claim)) continue;
      result.claims.push({ project: project.name, claim, status: 'unverified' });
      if (result.claims.length >= 12) break;
    }
    if (result.claims.length >= 12) break;
  }
  if (!path || !result.claims.length) {
    result.reason = path ? 'No project claim could be traced to the submitted resume.' : 'No public GitHub repository link supplied.';
    return result;
  }
  const attach = (claim, file, index) => Object.assign(claim, {
    status: 'supported', file: file.path, line: index + 1, passage: file.lines[index].trim(),
    blobSha: file.sha, sourceUrl: 'https://github.com/' + path + '/blob/HEAD/' +
      file.path.split('/').map(encodeURIComponent).join('/') + '#L' + (index + 1)
  });

  let readable = false;
  try {
    const file = await readPublicFile(path, '/readme', fetcher);
    readable = true;
    for (const claim of result.claims) {
      const index = file.lines.findIndex(line => passage(line) === passage(claim.claim));
      if (index >= 0) attach(claim, file, index);
    }
  } catch { /* A private or unavailable README contributes no evidence. */ }

  // A manifest can corroborate a narrow dependency claim, never a performance or ownership claim.
  const dependencyClaims = result.claims.filter(c => c.status === 'unverified').map(c => ({
    entry: c, pkg: /^(?:uses?|built with|depends on)\s+(@?[\w/-]+)[.]?$/i.exec(c.claim)?.[1].toLowerCase()
  })).filter(c => c.pkg);
  if (dependencyClaims.length) {
    try {
      const file = await readPublicFile(path, '/contents/package.json', fetcher);
      const manifest = JSON.parse(file.lines.join('\n'));
      readable = true;
      for (const { entry, pkg } of dependencyClaims) {
        if (!Object.hasOwn(manifest.dependencies || {}, pkg) && !Object.hasOwn(manifest.devDependencies || {}, pkg)) continue;
        const index = file.lines.findIndex(line => line.includes(JSON.stringify(pkg) + ':') && line.length <= 500);
        if (index >= 0) attach(entry, file, index);
      }
    } catch { /* Dependency verification is optional. */ }
  }
  if (result.claims.some(c => c.status === 'supported')) result.status = 'supported';
  result.reason = result.status === 'supported' ? 'Public repository passages support the listed claims.'
    : readable ? 'No matching passage found.' : 'Public files unavailable (private, missing, rate-limited, or unreachable).';
  return result;
}
