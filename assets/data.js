import { firebaseConfig, SDK } from './config.js';
export * from './helpers.js';

const { initializeApp, getApps } = await import(`${SDK}/firebase-app.js`);
const fs = await import(`${SDK}/firebase-firestore.js`);

// Reuse the app if the admin boot already created it (with Auth ready).
export const app = getApps()[0] || initializeApp(firebaseConfig);

// Persistent local cache (IndexedDB): repeat visits show the team instantly,
// even on a weak or missing connection, then refresh from the server.
let db;
if (globalThis.AMM_MEMORY_CACHE) {
  db = fs.initializeFirestore(app, { localCache: fs.memoryLocalCache() }); // admin: always live, no IndexedDB
} else try {
  db = fs.initializeFirestore(app, {
    localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
  });
} catch (_) {
  db = fs.getFirestore(app); // private mode / old browser: memory cache only
}
export { db, fs };

const byOrder = (a, b) => (a.order ?? 999) - (b.order ?? 999);

/** source: 'server' (default; falls back to cache when offline) or 'cache' (instant, may be empty). */
async function readCol(name, { includeHidden = false, source = 'server' } = {}) {
  const ref = fs.collection(db, name);
  const snap = source === 'cache' ? await fs.getDocsFromCache(ref) : await fs.getDocs(ref);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((x) => includeHidden || x.visible !== false)
    .sort(byOrder);
}

/** Members of the team (`developers` collection, shared with the Madunia app). */
export const loadTeam = (o) => readCol('developers', o);
export const loadProjects = (o) => readCol('portfolio_projects', o);

export async function loadSettings({ source = 'server' } = {}) {
  const ref = fs.doc(db, 'portfolio', 'settings');
  const d = source === 'cache' ? await fs.getDocFromCache(ref) : await fs.getDoc(ref);
  return d.exists() ? d.data() : {};
}

/** Everything the public site needs, in one call. */
export async function loadAll(source = 'server') {
  const [team, projects, settings] = await Promise.all([
    loadTeam({ source }),
    loadProjects({ source }).catch(() => []),
    loadSettings({ source }).catch(() => ({})),
  ]);
  return { team, projects, settings };
}
