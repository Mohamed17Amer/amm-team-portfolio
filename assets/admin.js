import { SDK } from './config.js';
import { app, db, fs, loadTeam, loadProjects, loadSettings, photoUrl, photoStyle, esc } from './data.js';

const authMod = await import(`${SDK}/firebase-auth.js`);
const auth = authMod.getAuth(app);
const $ = (id) => document.getElementById(id);

let members = [], projects = [];

/* ---------- small helpers ---------- */
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200);
}
const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
const csv = (s) => String(s || '').split(/[,،]/).map((x) => x.trim()).filter(Boolean);
const initial = (s) => esc((s || '?').trim().charAt(0));

/** Resize an image file to a JPEG data URL (max side `max`px), small enough for a Firestore field. */
function resizeImage(file, max = 480, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
// Stored as raw base64 (same as the Madunia app), shown as a data URL.
const stripPrefix = (dataUrl) => (dataUrl ? dataUrl.split(',')[1] : null);

function setAvatar(el, b64, fallback) {
  const url = photoUrl(b64);
  el.style.backgroundImage = url ? `url("${url}")` : '';
  el.textContent = url ? '' : fallback;
}

/* ---------- auth gate ---------- */
let adminWhy = '';
async function isAdmin(user) {
  adminWhy = '';
  if (!user?.email) { adminWhy = 'الحساب ملوش إيميل'; return false; }
  const id = user.email.trim().toLowerCase();
  try {
    await user.getIdToken(true); // fresh token so the rules see the email
    const d = await fs.getDocFromServer(fs.doc(db, 'portfolio_admins', id));
    if (!d.exists()) adminWhy = `مفيش مستند portfolio_admins/${id}`;
    return d.exists();
  } catch (err) {
    console.error('[admin check]', err);
    adminWhy = `خطأ: ${err.code || err.message}`;
    if (err.code === 'permission-denied') {
      // Probe: a doc any signed-in session may read. Denied too => Firestore is not sending the login.
      try { await fs.getDocFromServer(fs.doc(db, 'system', '__probe')); adminWhy += ' — Firestore شايف تسجيل الدخول، المشكلة في rule الأدمن'; }
      catch (e2) { adminWhy += ` — Firestore مش شايف تسجيل الدخول (${e2.code || e2.message})`; }
      // Same read over REST with the ID token: tells SDK wiring apart from rules.
      try {
        const tok = await user.getIdToken();
        const url = `https://firestore.googleapis.com/v1/projects/${app.options.projectId}/databases/(default)/documents/portfolio_admins/${encodeURIComponent(id)}`;
        const r = await fetch(url, { headers: { Authorization: `Bearer ${tok}` } });
        adminWhy += ` — REST: ${r.status}`;
        if (r.ok) adminWhy += ' (الـ rules قابلة التوكن — المشكلة في الـ SDK)';
      } catch (e3) { adminWhy += ` — REST: ${e3.message}`; }
    }
    return false;
  }
}

$('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  $('loginMsg').textContent = '';
  try {
    await authMod.signInWithEmailAndPassword(auth, f.get('email').trim(), f.get('password'));
  } catch (err) {
    $('loginMsg').textContent = 'بيانات الدخول غلط أو الحساب مش موجود (' + (err.code || err.message) + ')';
  }
};
$('reset').onclick = async () => {
  const email = $('loginForm').email.value.trim();
  if (!email) return ($('loginMsg').textContent = 'اكتب الإيميل الأول');
  try { await authMod.sendPasswordResetEmail(auth, email); $('loginMsg').textContent = 'اتبعت لينك على الإيميل'; }
  catch (err) { $('loginMsg').textContent = err.code || err.message; }
};
$('logout').onclick = () => authMod.signOut(auth);

authMod.onAuthStateChanged(auth, async (user) => {
  const ok = await isAdmin(user);
  if (user && !ok) {
    $('loginMsg').textContent = `الحساب ${user.email || ''} مش أدمن للبورتفوليو (${adminWhy}).`;
    await authMod.signOut(auth);
  }
  $('login').hidden = ok;
  $('tabs').hidden = !ok;
  $('logout').hidden = !ok;
  document.querySelectorAll('.tab').forEach((s) => (s.hidden = true));
  if (ok) { showTab('members'); await refreshAll(); }
});

/* ---------- tabs ---------- */
function showTab(name) {
  document.querySelectorAll('.tab').forEach((s) => (s.hidden = s.id !== name));
  document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === name));
}
$('tabs').onclick = (e) => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); showTab(a.dataset.tab); };

async function refreshAll() {
  [members, projects] = await Promise.all([loadTeam({ includeHidden: true }), loadProjects({ includeHidden: true })]);
  renderMembers(); renderProjects();
  fillSettings(await loadSettings());
  fillShare();
}

/* ---------- list rendering + drag reorder ---------- */
function rowHtml(item, kind) {
  const img = kind === 'm' ? item.photo : item.image;
  const title = kind === 'm' ? item.name : item.title;
  const sub = kind === 'm' ? [item.role, item.team].filter(Boolean).join(' · ') : (item.tech || []).join(', ');
  return `<div class="row" draggable="true" data-id="${esc(item.id)}" data-kind="${kind}">
    <span class="handle" title="اسحب">⋮⋮</span>
    <div class="av">${img ? `<img src="${photoUrl(img)}" alt="" style="${kind === 'm' ? photoStyle(item) : ''}">` : initial(title)}</div>
    <div class="t"><b>${esc(title)}</b><span>${esc(sub)}</span></div>
    ${item.visible === false ? '<span class="hid">مخفي</span>' : ''}
    <div class="ops">
      <button data-op="toggle">${item.visible === false ? 'إظهار' : 'إخفاء'}</button>
      <button data-op="dup">نسخ</button>
      <button data-op="edit">تعديل</button>
    </div>
  </div>`;
}

function renderMembers() {
  const q = $('mSearch').value.trim().toLowerCase();
  const list = q ? members.filter((m) => [m.name, m.nameEn, m.role, m.team].join(' ').toLowerCase().includes(q)) : members;
  $('mList').innerHTML = list.map((m) => rowHtml(m, 'm')).join('') || '<p class="mut">مفيش أعضاء.</p>';
  $('mCount').textContent = `(${members.length})`;
  $('teamList').innerHTML = [...new Set(members.map((m) => m.team).filter(Boolean))].map((t) => `<option value="${esc(t)}">`).join('');
}
function renderProjects() {
  $('pList').innerHTML = projects.map((p) => rowHtml(p, 'p')).join('') || '<p class="mut">مفيش مشاريع لسه.</p>';
  $('pCount').textContent = `(${projects.length})`;
}
$('mSearch').oninput = renderMembers;

const colOf = (kind) => (kind === 'm' ? 'developers' : 'portfolio_projects');
const arrOf = (kind) => (kind === 'm' ? members : projects);

document.addEventListener('click', async (e) => {
  const btn = e.target.closest('.row .ops button'); if (!btn) return;
  const row = btn.closest('.row'); const kind = row.dataset.kind;
  const item = arrOf(kind).find((x) => x.id === row.dataset.id); if (!item) return;
  const op = btn.dataset.op;
  if (op === 'edit') return kind === 'm' ? openMember(item) : openProject(item);
  if (op === 'toggle') {
    await fs.updateDoc(fs.doc(db, colOf(kind), item.id), { visible: item.visible === false });
    item.visible = item.visible === false; toast('اتحفظ');
  }
  if (op === 'dup') {
    const { id, ...data } = item;
    const copy = { ...data, order: arrOf(kind).length, visible: false };
    if (kind === 'm') copy.name = `${item.name} (نسخة)`; else copy.title = `${item.title} (نسخة)`;
    const ref = await fs.addDoc(fs.collection(db, colOf(kind)), copy);
    arrOf(kind).push({ id: ref.id, ...copy }); toast('اتعملت نسخة (مخفية)');
  }
  kind === 'm' ? renderMembers() : renderProjects();
});

let dragEl = null;
document.addEventListener('dragstart', (e) => { dragEl = e.target.closest('.row'); dragEl?.classList.add('drag'); });
document.addEventListener('dragover', (e) => {
  const over = e.target.closest('.row'); if (!dragEl || !over || over === dragEl || over.dataset.kind !== dragEl.dataset.kind) return;
  e.preventDefault(); document.querySelectorAll('.row.over').forEach((r) => r.classList.remove('over')); over.classList.add('over');
});
document.addEventListener('drop', async (e) => {
  const over = e.target.closest('.row'); if (!dragEl || !over || over === dragEl) return;
  e.preventDefault();
  const list = over.parentElement;
  const after = [...list.children].indexOf(over) > [...list.children].indexOf(dragEl);
  list.insertBefore(dragEl, after ? over.nextSibling : over);
  await saveOrder(dragEl.dataset.kind, [...list.querySelectorAll('.row')].map((r) => r.dataset.id));
});
document.addEventListener('dragend', () => { dragEl?.classList.remove('drag'); dragEl = null; document.querySelectorAll('.row.over').forEach((r) => r.classList.remove('over')); });

async function saveOrder(kind, ids) {
  if (kind === 'm' && $('mSearch').value.trim()) return toast('امسح البحث الأول علشان ترتب');
  const batch = fs.writeBatch(db);
  ids.forEach((id, i) => {
    batch.update(fs.doc(db, colOf(kind), id), { order: i });
    const it = arrOf(kind).find((x) => x.id === id); if (it) it.order = i;
  });
  await batch.commit();
  arrOf(kind).sort((a, b) => a.order - b.order);
  toast('الترتيب اتحفظ');
}

/* ---------- member editor ---------- */
const frameEd = window.AMMFrame.attach($('mAvatar'), $('mFrame'));
let editing = null, mPhoto = undefined; // undefined = unchanged, null = removed, string = new
function openMember(m) {
  editing = m || null; mPhoto = undefined;
  const f = $('mForm'); f.reset();
  const v = m || { visible: true, order: members.length };
  for (const k of ['name', 'nameEn', 'role', 'roleEn', 'team', 'order', 'bio', 'bioEn', 'whatsapp', 'phone', 'email']) f[k].value = v[k] ?? '';
  f.skills.value = (v.skills || []).join(', ');
  f.links.value = (v.links || []).join('\n');
  f.tasks.value = (v.tasks || []).join('\n');
  f.visible.checked = v.visible !== false;
  frameEd.set(v.photo, v, initial(v.name));
  $('mTitle').textContent = m ? `تعديل: ${m.name}` : 'عضو جديد';
  $('mDelete').hidden = !m;
  $('mDlg').showModal();
}
$('addMember').onclick = () => openMember(null);
$('mCancel').onclick = () => $('mDlg').close();
$('mPick').onclick = () => $('mFile').click();
$('mNoPhoto').onclick = () => { mPhoto = null; frameEd.set(null, null, initial($('mForm').name.value)); };
$('mFile').onchange = async (e) => {
  const file = e.target.files[0]; if (!file) return;
  mPhoto = stripPrefix(await resizeImage(file)); frameEd.set(mPhoto, null, ''); e.target.value = '';
};
$('mForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  const data = {
    name: f.name.value.trim(), nameEn: f.nameEn.value.trim(), role: f.role.value.trim(), roleEn: f.roleEn.value.trim(),
    team: f.team.value.trim(), order: Number(f.order.value) || 0, bio: f.bio.value.trim(), bioEn: f.bioEn.value.trim(),
    whatsapp: f.whatsapp.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(),
    skills: csv(f.skills.value), links: lines(f.links.value), tasks: lines(f.tasks.value), visible: f.visible.checked,
  };
  if (mPhoto !== undefined) data.photo = mPhoto;
    Object.assign(data, frameEd.get());
  try {
    if (editing) {
      await fs.updateDoc(fs.doc(db, 'developers', editing.id), data); // merge: keeps fields written by the app
      Object.assign(editing, data);
    } else {
      if (data.photo === undefined) data.photo = null;
      const ref = await fs.addDoc(fs.collection(db, 'developers'), data);
      members.push({ id: ref.id, ...data });
    }
    members.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    $('mDlg').close(); renderMembers(); toast('اتحفظ ✓');
  } catch (err) { alert('مقدرتش أحفظ: ' + (err.code || err.message)); }
};
$('mDelete').onclick = async () => {
  if (!editing || !confirm(`حذف ${editing.name} نهائيًا؟`)) return;
  await fs.deleteDoc(fs.doc(db, 'developers', editing.id));
  members = members.filter((m) => m.id !== editing.id);
  $('mDlg').close(); renderMembers(); toast('اتحذف');
};

/* ---------- project editor ---------- */
let pEditing = null, pPhoto = undefined;
function openProject(p) {
  pEditing = p || null; pPhoto = undefined;
  const f = $('pForm'); f.reset();
  const v = p || { visible: true, order: projects.length };
  for (const k of ['title', 'titleEn', 'desc', 'descEn', 'link', 'order']) f[k].value = v[k] ?? '';
  f.tech.value = (v.tech || []).join(', ');
  f.visible.checked = v.visible !== false;
  setAvatar($('pAvatar'), v.image, initial(v.title));
  $('pDelete').hidden = !p;
  $('pDlg').showModal();
}
$('addProject').onclick = () => openProject(null);
$('pCancel').onclick = () => $('pDlg').close();
$('pPick').onclick = () => $('pFile').click();
$('pNoPhoto').onclick = () => { pPhoto = null; setAvatar($('pAvatar'), null, initial($('pForm').title.value)); };
$('pFile').onchange = async (e) => {
  const file = e.target.files[0]; if (!file) return;
  pPhoto = stripPrefix(await resizeImage(file, 960, 0.8)); setAvatar($('pAvatar'), pPhoto, ''); e.target.value = '';
};
$('pForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  const data = {
    title: f.title.value.trim(), titleEn: f.titleEn.value.trim(), desc: f.desc.value.trim(), descEn: f.descEn.value.trim(),
    tech: csv(f.tech.value), link: f.link.value.trim(), order: Number(f.order.value) || 0, visible: f.visible.checked,
  };
  if (pPhoto !== undefined) data.image = pPhoto;
  try {
    if (pEditing) { await fs.updateDoc(fs.doc(db, 'portfolio_projects', pEditing.id), data); Object.assign(pEditing, data); }
    else { const ref = await fs.addDoc(fs.collection(db, 'portfolio_projects'), data); projects.push({ id: ref.id, ...data }); }
    projects.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    $('pDlg').close(); renderProjects(); toast('اتحفظ ✓');
  } catch (err) { alert('مقدرتش أحفظ: ' + (err.code || err.message)); }
};
$('pDelete').onclick = async () => {
  if (!pEditing || !confirm(`حذف ${pEditing.title}؟`)) return;
  await fs.deleteDoc(fs.doc(db, 'portfolio_projects', pEditing.id));
  projects = projects.filter((p) => p.id !== pEditing.id);
  $('pDlg').close(); renderProjects(); toast('اتحذف');
};

/* ---------- bulk import of projects (skips titles that already exist) ---------- */
async function importProjects(list) {
  const have = new Set(projects.map((p) => (p.titleEn || p.title || '').toLowerCase()));
  const fresh = (list || []).filter((p) => p && (p.title || p.titleEn) && !have.has((p.titleEn || p.title).toLowerCase()));
  if (!fresh.length) return toast('كل المشاريع موجودة بالفعل');
  if (!confirm(`هضيف ${fresh.length} مشروع. تكمل؟`)) return;
  const batch = fs.writeBatch(db);
  fresh.forEach((p, i) => {
    const { id, ...data } = p;
    const ref = fs.doc(fs.collection(db, 'portfolio_projects'));
    const doc = { visible: true, ...data, order: projects.length + i };
    batch.set(ref, doc); projects.push({ id: ref.id, ...doc });
  });
  await batch.commit();
  renderProjects(); toast(`اتضاف ${fresh.length} مشروع ✓`);
}
$('seedProjects').onclick = async () => {
  try { const r = await fetch('seed/projects.json', { cache: 'no-cache' }); await importProjects((await r.json()).projects); }
  catch (err) { alert('مقدرتش أحمّل القائمة: ' + (err.code || err.message)); }
};
$('importProjects').onclick = () => $('importFile').click();
$('importFile').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return; e.target.value = '';
  try { const d = JSON.parse(await f.text()); await importProjects(Array.isArray(d) ? d : d.projects); }
  catch (err) { alert('ملف غير صالح: ' + (err.code || err.message)); }
};

/* ---------- settings + share ---------- */
function fillSettings(s) { const f = $('sForm'); for (const el of f.elements) if (el.name) el.value = s[el.name] || ''; }
$('sForm').onsubmit = async (e) => {
  e.preventDefault();
  const data = {}; for (const el of e.target.elements) if (el.name) data[el.name] = el.value.trim();
  await fs.setDoc(fs.doc(db, 'portfolio', 'settings'), data, { merge: true });
  toast('الإعدادات اتحفظت ✓');
};
function fillShare() {
  const base = location.href.replace(/admin\.html.*$/, '');
  $('s1').textContent = `${base}\n${base}?lang=en`;
  $('s2').textContent = `<iframe src="${base}?embed=1" style="width:100%;height:900px;border:0" loading="lazy" title="Our team"></iframe>`;
  $('s3').textContent = `<div id="amm-team" data-lang="ar"></div>\n<script type="module" src="${base}embed.js"></script>`;
}
document.addEventListener('click', (e) => {
  const pre = e.target.closest('pre'); if (!pre) return;
  navigator.clipboard?.writeText(pre.textContent).then(() => toast('اتنسخ'));
});

/* ---------- export: snapshot, offline page, poster ---------- */
import('./export.js').then((ex) => {
  let settingsCache = {};
  const snap = async () => {
    settingsCache = await loadSettings().catch(() => ({}));
    return ex.publicSnapshot(members, projects, settingsCache);
  };
  $('exJson').onclick = async () => { ex.downloadJson(await snap()); toast('اتحمل team.json — حطه في الريبو واعمل deploy'); };
  $('exHtml').onclick = async () => {
    try { await ex.downloadOfflineHtml(await snap()); toast('اتحملت الصفحة الـ Offline'); }
    catch (err) { alert('مقدرتش أعمل الملف: ' + err.message); }
  };
  const opts = () => ({
    format: $('pfFormat').value, lang: $('pfLang').value, theme: $('pfTheme').value,
    team: $('pfTeam').value, title: $('pfTitle').value.trim(),
    site: location.host,
  });
  const draw = async () => {
    const teams = [...new Set(members.map((m) => m.team).filter(Boolean))];
    const cur = $('pfTeam').value;
    $('pfTeam').innerHTML = '<option value="">الكل</option>' + teams.map((t) => `<option ${t === cur ? 'selected' : ''}>${esc(t)}</option>`).join('');
    if (!Object.keys(settingsCache).length) settingsCache = await loadSettings().catch(() => ({}));
    return ex.drawPoster($('pfCanvas'), members, settingsCache, opts());
  };
  $('pfDraw').onclick = draw;
  ['pfFormat', 'pfLang', 'pfTheme', 'pfTeam'].forEach((id) => ($(id).onchange = draw));
  $('pfPng').onclick = async () => ex.downloadPng(await draw());
  $('pfPdf').onclick = async () => {
    try { await ex.downloadPdf(await draw()); } catch (err) { alert(err.message); }
  };
  $('tabs').addEventListener('click', (e) => { if (e.target.closest('a')?.dataset.tab === 'export') draw(); });
});
