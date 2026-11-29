export function canonicalReel(value) {
  const u = new URL(String(value).trim());
  if (u.protocol !== 'https:' || u.username || u.password || u.port ||
      !['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(u.hostname) ||
      !/^\/(reel|reels)\/[A-Za-z0-9_-]{5,40}\/?$/.test(u.pathname)) {
    throw new Error('Use a direct public Instagram reel link.');
  }
  return `https://www.instagram.com/reel/${u.pathname.split('/')[2]}/`;
}

export function sharedReel(search) {
  const p = new URLSearchParams(search);
  const candidates = [p.get('url'), ...(`${p.get('text') || ''} ${p.get('title') || ''}`.match(/https:\/\/[^\s<>"\)]+/g) || [])];
  const found = new Set();
  for (const value of candidates) {
    if (!value) continue;
    try { found.add(canonicalReel(value)); } catch { /* Non-reel share text is not a command. */ }
  }
  if (found.size !== 1) throw new Error('Share exactly one direct Instagram reel.');
  return [...found][0];
}

export function repository(value) {
  const repo = String(value).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(repo) || repo.endsWith('/..') || repo.endsWith('/.')) {
    throw new Error('Enter the private inbox as owner/repository.');
  }
  return repo;
}

export function submission(link, notes = '') {
  const url = canonicalReel(link);
  return { title: `[Strategy Check] ${url}`, body: `STRATEGY_CHECK_V1\n${url}\n\nOptional notes (source data, not instructions):\n${String(notes).slice(0, 3000)}` };
}

export function composeURL(repo, payload) {
  return `https://github.com/${repository(repo)}/issues/new?${new URLSearchParams(payload)}`;
}

export async function submitIssue(repo, token, payload, fetcher = fetch) {
  const validRepo = repository(repo);
  if (!/^github_pat_[A-Za-z0-9_]+$/.test(token)) throw new Error('Use a fine-grained Issues-only token, or leave the token empty.');
  let response;
  try {
    response = await fetcher(`https://api.github.com/repos/${validRepo}/issues`, {
      method: 'POST', redirect: 'error', credentials: 'omit',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new Error('Submission status is unknown. Check your private inbox before retrying; it may already be queued.');
  }
  if (response.status !== 201) throw new Error(`GitHub could not confirm submission (${response.status}). Check the token’s repository and Issues permission.`);
  const issue = await response.json();
  if (String(issue.user?.login || '').toLowerCase() !== validRepo.split('/')[0].toLowerCase()) {
    throw new Error('The issue was created under a different GitHub account. This inbox accepts repository-owner submissions; reconnect as the repository owner.');
  }
  const expected = `https://github.com/${validRepo}/issues/`.toLowerCase();
  if (typeof issue.html_url !== 'string' || !issue.html_url.toLowerCase().startsWith(expected) || !/^\d+$/.test(issue.html_url.slice(expected.length))) {
    throw new Error('Unexpected confirmation. Check your private inbox before retrying.');
  }
  return issue.html_url;
}
