// Portfolio UI. Pure rendering: gets its data through setData(), so the same
// file runs on the live site and inside the offline single-file export.
import { photoUrl, photoStyle, parseLink, icon, esc, waLink } from './helpers.js';

const brand = { name: 'Amer And Mannona Apps', phone: '+201011245647' };

const T = {
  ar: {
    navTeam: 'الفريق', navProjects: 'مشاريعنا', navContact: 'تواصل', eyebrow: 'فريق تطوير تطبيقات موبايل وويب',
    h1a: 'بنحوّل الفكرة', h1b: 'لتطبيق حقيقي', tagline: 'من التصميم للكود للنشر — Flutter و Firebase و .NET و الويب.',
    talk: 'كلّمنا على واتساب', meet: 'قابل الفريق', teamTitle: 'الفريق', teamSub: 'الناس اللي بيبنوا التطبيقات',
    projTitle: 'مشاريعنا', projSub: 'شغل اتعمل واتسلّم', contactTitle: 'عندك فكرة تطبيق؟',
    contactSub: 'ابعتلنا وهنرد عليك بخطة وتكلفة ومدة.', all: 'الكل', members: 'عضو', teams: 'فريق', projects: 'مشروع',
    tasks: 'مسؤولياته', open: 'افتح', empty: 'لسه مفيش أعضاء ظاهرين', general: 'الفريق',
  },
  en: {
    navTeam: 'Team', navProjects: 'Work', navContact: 'Contact', eyebrow: 'Mobile & web app development team',
    h1a: 'We turn ideas', h1b: 'into real apps', tagline: 'Design, code and launch — Flutter, Firebase, .NET and the web.',
    talk: 'Talk to us on WhatsApp', meet: 'Meet the team', teamTitle: 'The team', teamSub: 'The people who build the apps',
    projTitle: 'Our work', projSub: 'Shipped and delivered', contactTitle: 'Have an app idea?',
    contactSub: 'Message us and we will reply with a plan, cost and timeline.', all: 'All', members: 'members', teams: 'teams', projects: 'projects',
    tasks: 'Responsibilities', open: 'Open', empty: 'No visible members yet', general: 'Team',
  },
};

const params = new URLSearchParams(location.search);
if (params.get('embed') === '1') document.body.classList.add('embed');
let lang = params.get('lang') || localStorage.getItem('amm_lang') || 'ar';
let team = [], projects = [], settings = {}, filter = 'all';

const pick = (o, k) => (lang === 'en' && o[`${k}En`]) || o[k] || '';
const t = (k) => T[lang][k] || k;

function applyLabels() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.getElementById('lang').textContent = lang === 'ar' ? 'EN' : 'ع';
  document.querySelectorAll('[data-t]').forEach((el) => (el.textContent = t(el.dataset.t)));
}

function applyLang() {
  applyLabels();
  const h = pick(settings, 'headline'), s = pick(settings, 'tagline');
  if (h) document.getElementById('headline').innerHTML = `<span>${esc(h)}</span>`;
  if (s) document.getElementById('tagline').textContent = s;
  render();
}

function socials(m) {
  const out = [];
  if (m.whatsapp) out.push(`<a href="${waLink(m.whatsapp)}" target="_blank" rel="noopener" title="WhatsApp">${icon('whatsapp')}</a>`);
  if (m.email) out.push(`<a href="mailto:${esc(m.email)}" title="Email">${icon('mail')}</a>`);
  for (const l of (m.links || []).map(parseLink).filter(Boolean)) {
    out.push(`<a href="${esc(l.url)}" target="_blank" rel="noopener" title="${esc(l.label)}">${icon(l.key)}</a>`);
  }
  return out.join('');
}

function photo(m, cls = '') {
  const src = photoUrl(m.photo);
  const ini = esc((m.name || '?').trim().charAt(0));
  return `<div class="ph ${cls}">${src ? `<img src="${src}" alt="${esc(m.name)}" loading="lazy" style="${photoStyle(m)}">` : `<div class="ini">${ini}</div>`}${m.team ? `<span class="badge">${esc(m.team)}</span>` : ''}</div>`;
}

function render() {
  const teams = [...new Set(team.map((m) => m.team || '').filter(Boolean))];
  document.getElementById('teams').innerHTML = teams.length < 2 ? '' :
    [`<button class="chip ${filter === 'all' ? 'on' : ''}" data-f="all">${t('all')}</button>`,
     ...teams.map((x) => `<button class="chip ${filter === x ? 'on' : ''}" data-f="${esc(x)}">${esc(x)}</button>`)].join('');
  const list = filter === 'all' ? team : team.filter((m) => m.team === filter);
  const grid = document.getElementById('grid');
  grid.innerHTML = list.length ? list.map((m) => `
    <article class="card reveal" data-id="${esc(m.id)}" tabindex="0">
      ${photo(m)}
      <div class="info">
        <h3>${esc(pick(m, 'name'))}</h3>
        <div class="role">${esc(pick(m, 'role'))}</div>
        <p>${esc(pick(m, 'bio'))}</p>
        <div class="soc">${socials(m)}</div>
      </div>
    </article>`).join('') : `<div class="empty">${t('empty')}</div>`;

  const ps = document.getElementById('projects');
  ps.hidden = !projects.length;
  document.getElementById('projGrid').innerHTML = projects.map((p) => `
    <article class="proj reveal">
      <div class="cover">${p.image ? `<img src="${photoUrl(p.image)}" alt="${esc(p.title)}" loading="lazy">` : esc((p.title || '?').charAt(0))}</div>
      <div class="b">
        <h3>${esc(pick(p, 'title'))}</h3>
        <p>${esc(pick(p, 'desc'))}</p>
        <div class="tags">${(p.tech || []).map((x) => `<span>${esc(x)}</span>`).join('')}</div>
        ${p.link ? `<a class="btn go" href="${esc(p.link)}" target="_blank" rel="noopener">${t('open')} ↗</a>` : ''}
      </div>
    </article>`).join('');

  document.getElementById('stats').innerHTML = [
    [team.length, t('members')],
    teams.length ? [teams.length, t('teams')] : null,
    projects.length ? [projects.length, t('projects')] : null,
  ].filter(Boolean).map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
  observe();
}

function openMember(id) {
  const m = team.find((x) => x.id === id);
  if (!m) return;
  document.getElementById('sheet').innerHTML = `
    ${photo(m)}
    <div class="body">
      <button class="x" aria-label="close">✕</button>
      <h3>${esc(pick(m, 'name'))}</h3>
      <div class="role" style="color:var(--g);font-weight:700">${esc(pick(m, 'role'))}${m.team ? ' · ' + esc(m.team) : ''}</div>
      <p style="color:var(--mut)">${esc(pick(m, 'bio'))}</p>
      ${(m.skills || []).length ? `<div class="tags">${m.skills.map((s) => `<span>${esc(s)}</span>`).join('')}</div>` : ''}
      ${(m.tasks || []).length ? `<h4>${t('tasks')}</h4><ul style="color:var(--mut)">${m.tasks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="soc">${socials(m)}${m.phone ? `<a href="tel:${esc(m.phone)}" title="Call">${icon('phone')}</a>` : ''}</div>
    </div>`;
  document.getElementById('modal').classList.add('on');
}

const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.12 }) : null;
function observe() { document.querySelectorAll('.reveal:not(.in)').forEach((el) => (io ? io.observe(el) : el.classList.add('in'))); }

document.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip'); if (chip) { filter = chip.dataset.f; render(); return; }
  if (e.target.closest('.soc a')) return;
  const card = e.target.closest('.card'); if (card) { openMember(card.dataset.id); return; }
  if (e.target.id === 'modal' || e.target.closest('.x')) document.getElementById('modal').classList.remove('on');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.getElementById('modal').classList.remove('on');
  if (e.key === 'Enter' && e.target.classList?.contains('card')) openMember(e.target.dataset.id);
});
document.getElementById('lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; localStorage.setItem('amm_lang', lang); applyLang(); };

let lastKey = '';
/** Show a data set ({team, projects, settings}). Repeated identical data is ignored. */
export function setData(data) {
  const key = JSON.stringify(data);
  if (key === lastKey) return;
  lastKey = key;
  team = data.team || []; projects = data.projects || []; settings = data.settings || {};
  const phone = settings.phone || brand.phone;
  for (const id of ['waBtn', 'waBtn2']) document.getElementById(id).href = waLink(phone);
  const mail = document.getElementById('mailBtn');
  mail.hidden = !settings.email; if (settings.email) mail.href = `mailto:${settings.email}`;
  const name = settings.brandName || brand.name;
  document.getElementById('brandName').textContent = name;
  document.getElementById('foot').textContent = `© ${new Date().getFullYear()} ${name} · ${phone}`;
  document.title = `${name} — ${lang === 'ar' ? 'فريق التطوير' : 'Team'}`;
  applyLang();
}

export function showError(msg) {
  if (!team.length) document.getElementById('grid').innerHTML = `<div class="empty">⚠️ ${esc(msg)}</div>`;
}

applyLabels();
