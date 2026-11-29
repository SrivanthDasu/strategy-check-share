import { canonicalReel, sharedReel, repository, submission, composeURL, submitIssue } from './share.mjs';
const el = id => document.getElementById(id);
const status = text => { el('status').textContent = text; };
let busy = false;
try {
  el('repo').value = localStorage.getItem('strategy-check-repo') || '';
  el('token').value = sessionStorage.getItem('strategy-check-token') || localStorage.getItem('strategy-check-token') || '';
  el('remember').checked = Boolean(localStorage.getItem('strategy-check-token'));
  el('auto').checked = (sessionStorage.getItem('strategy-check-auto') || localStorage.getItem('strategy-check-auto')) === 'yes';
} catch { status('Browser storage is unavailable. Enter your inbox for this visit.'); }

el('save').addEventListener('click', () => {
  try {
    const repo = repository(el('repo').value);
    const token = el('token').value.trim();
    if (token && !/^github_pat_[A-Za-z0-9_]+$/.test(token)) throw new Error('Use a fine-grained Issues-only token.');
    localStorage.setItem('strategy-check-repo', repo);
    sessionStorage.setItem('strategy-check-token', token);
    sessionStorage.setItem('strategy-check-auto', token && el('auto').checked ? 'yes' : 'no');
    if (el('remember').checked && token) {
      localStorage.setItem('strategy-check-token', token);
      localStorage.setItem('strategy-check-auto', el('auto').checked ? 'yes' : 'no');
    } else {
      localStorage.removeItem('strategy-check-token');
      localStorage.removeItem('strategy-check-auto');
    }
    status(token ? (el('remember').checked ? 'Connected on this device. Shared reels can now be queued directly.' : 'Connected for this session. New share windows may ask you to reconnect.') : 'Inbox saved. Submit the filled-in GitHub issue to queue a review.');
  } catch (error) { status(error.message); }
});

el('disconnect').addEventListener('click', () => {
  localStorage.removeItem('strategy-check-repo');
  sessionStorage.removeItem('strategy-check-token');
  sessionStorage.removeItem('strategy-check-auto');
  localStorage.removeItem('strategy-check-token');
  localStorage.removeItem('strategy-check-auto');
  el('token').value = ''; el('repo').value = ''; el('auto').checked = false; el('remember').checked = false;
  status('Connection forgotten.');
});

async function queue() {
  if (busy) return;
  el('result').hidden = true;
  try {
    const repo = repository(el('repo').value);
    const link = canonicalReel(el('reel').value);
    const payload = submission(link, el('notes').value);
    const token = el('token').value.trim();
    if (!token) {
      // Navigate to the authenticated first-party composer. No token is needed.
      const dest = composeURL(repo, payload);
      status('Finish sending on GitHub by tapping Create. The review has not been queued yet.');
      el('result').href = dest; el('result').textContent = 'Open filled-in GitHub submission'; el('result').hidden = false;
      location.assign(dest);
      return;
    }
    const key = `strategy-check-sent:${repo}:${link}`;
    const previous = sessionStorage.getItem(key);
    if (previous) {
      el('result').href = previous; el('result').textContent = 'Open existing submission'; el('result').hidden = false;
      status('Already queued during this session. Add any new notes to that submission.');
      return;
    }
    busy = true; el('queue').disabled = true; status('Sending to your private inbox…');
    const url = await submitIssue(repo, token, payload);
    sessionStorage.setItem(key, url);
    el('result').href = url; el('result').textContent = 'Open your submission'; el('result').hidden = false;
    status('Queued. The hourly reviewer will inspect it when your computer and Codex are running.');
  } catch (error) { status(error.message); }
  finally { busy = false; el('queue').disabled = false; }
}
el('queue').addEventListener('click', queue);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => status('Offline support could not start. You can still submit while online.'));
if (location.search) {
  try {
    el('reel').value = sharedReel(location.search);
    history.replaceState({}, '', location.pathname);
    status('Reel received. Queue it for a private review.');
    if (el('token').value && el('auto').checked && el('repo').value) await queue();
  } catch (error) { status(error.message); }
}
