// Live site loader — three layers, fastest first:
//   1) team.json   : static snapshot exported from the admin portal (no Firebase needed)
//   2) local cache : Firestore IndexedDB cache from the previous visit (works offline)
//   3) server      : live Firestore data (always wins when reachable)
import { setData, showError } from './view.js';

let shown = false;
const show = (d) => { if (d && (d.team?.length || d.projects?.length)) { setData(d); shown = true; } };

try {
  const r = await fetch('team.json', { cache: 'no-cache' });
  if (r.ok) show(await r.json());
} catch (_) { /* no snapshot yet */ }

try {
  const { loadAll } = await import('./data.js');
  try { show(await loadAll('cache')); } catch (_) { /* empty cache */ }
  const live = await loadAll('server');
  setData(live); shown = true;
} catch (err) {
  console.warn('[portfolio] live data unavailable, using snapshot/cache', err);
  if (!shown) showError(navigator.onLine ? 'Could not load the team.' : 'You are offline.');
}

if ('serviceWorker' in navigator && !document.body.classList.contains('embed')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
