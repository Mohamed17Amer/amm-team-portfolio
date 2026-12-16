// Admin export tools: static snapshot (team.json), single-file offline page, PNG/PDF poster.
import { photoUrl, photoFrame } from './helpers.js';

const BRAND = { name: 'Amer And Mannona Apps', phone: '+201011245647' };

function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** Only what the public sees: visible items, no admin-only fields. */
export function publicSnapshot(members, projects, settings) {
  const vis = (x) => x.visible !== false;
  return {
    team: members.filter(vis),
    projects: projects.filter(vis),
    settings: settings || {},
    exportedAt: new Date().toISOString(),
  };
}

export function downloadJson(snap) {
  download('team.json', new Blob([JSON.stringify(snap)], { type: 'application/json' }));
}

/** One HTML file with CSS, UI code and data inlined — opens offline by double click. */
export async function downloadOfflineHtml(snap) {
  const get = async (p) => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(p); return r.text(); };
  const [html, css, helpers, view] = await Promise.all([get('index.html'), get('assets/site.css'), get('assets/helpers.js'), get('assets/view.js')]);
  const strip = (js) => js.replace(/^\s*import[^;]+;\s*$/gm, '').replace(/^export\s+/gm, '');
  const data = JSON.stringify(snap).replace(/</g, '\\u003c');
  const script = `${strip(helpers)}\n${strip(view)}\nsetData(${data});`.replace(/<\/script/gi, '<\\/script');
  const out = html
    .replace('<link rel="stylesheet" href="assets/site.css">', () => `<style>\n${css}\n</style>`)
    .replace('<script type="module" src="assets/site.js"></script>', () => `<script type="module">\n${script}\n</script>`);
  download('amm-team-offline.html', new Blob([out], { type: 'text/html' }));
}

/* ---------------- poster ---------------- */
const THEMES = {
  dark: { bg1: '#0b1412', bg2: '#132a23', card: '#13231f', line: '#22372f', ink: '#eef5f2', mut: '#9fb3ac', g: '#3fa384', gold: '#d2ad72' },
  light: { bg1: '#f7f4ee', bg2: '#ece4d4', card: '#ffffff', line: '#e2d8c6', ink: '#1d2a26', mut: '#5d6f69', g: '#2F6F5E', gold: '#B8935A' },
};

const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function fit(ctx, text, maxW, size, weight = 800) {
  let s = size; do { ctx.font = `${weight} ${s}px Cairo, sans-serif`; s -= 1; } while (ctx.measureText(text).width > maxW && s > 10);
}
function grid(n, W, H) {
  // choose columns that give the biggest square-ish cells
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    const size = Math.min(W / cols, H / (rows * 1.32));
    if (size > best.size) best = { cols, size };
  }
  return best;
}

/** Draw the team poster on `canvas`. opts: {format:'1080x1080', lang, theme, team, title} */
export async function drawPoster(canvas, members, settings, opts) {
  const [W, H] = opts.format.split('x').map(Number);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const c = THEMES[opts.theme] || THEMES.dark;
  const rtl = opts.lang === 'ar';
  const pick = (o, k) => (!rtl && o[`${k}En`]) || o[k] || '';
  try { await Promise.all([document.fonts.load('800 40px Cairo'), document.fonts.load('600 20px Cairo')]); } catch (_) {}

  let list = members.filter((m) => m.visible !== false);
  if (opts.team) list = list.filter((m) => m.team === opts.team);
  const imgs = await Promise.all(list.map((m) => loadImg(photoUrl(m.photo))));

  // background
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, c.bg1); bg.addColorStop(1, c.bg2);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.85, H * 0.1, 0, W * 0.85, H * 0.1, W * 0.6);
  glow.addColorStop(0, opts.theme === 'light' ? 'rgba(47,111,94,.12)' : 'rgba(63,163,132,.22)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

  const pad = Math.round(Math.min(W, H) * 0.06);
  const u = Math.min(W, H) / 1080; // scale unit
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';

  // header
  const brand = settings.brandName || BRAND.name;
  ctx.fillStyle = c.gold; ctx.font = `800 ${Math.round(26 * u)}px Cairo, sans-serif`;
  ctx.fillText(brand, W / 2, pad + 26 * u);
  const title = opts.title || (rtl ? 'فريق التطوير' : 'Meet the team');
  ctx.fillStyle = c.ink; fit(ctx, title, W - pad * 2, Math.round(72 * u), 900);
  ctx.fillText(title, W / 2, pad + 110 * u);
  const sub = pick(settings, 'tagline') || (rtl ? 'بنحوّل الفكرة لتطبيق حقيقي' : 'We turn ideas into real apps');
  ctx.fillStyle = c.mut; fit(ctx, sub, W - pad * 2, Math.round(28 * u), 600);
  ctx.fillText(sub, W / 2, pad + 158 * u);

  // grid area
  const top = pad + 200 * u, bottom = H - pad - 70 * u;
  const areaW = W - pad * 2, areaH = bottom - top;
  if (!list.length) {
    ctx.fillStyle = c.mut; ctx.font = `600 ${Math.round(30 * u)}px Cairo`; ctx.fillText(rtl ? 'مفيش أعضاء ظاهرين' : 'No visible members', W / 2, top + areaH / 2);
  } else {
    const { cols, size } = grid(list.length, areaW, areaH);
    const rows = Math.ceil(list.length / cols);
    const cellW = size, cellH = size * 1.32;
    const gap = cellW * 0.08;
    const y0 = top + (areaH - rows * cellH) / 2;
    list.forEach((m, i) => {
      const r = Math.floor(i / cols);
      const inRow = Math.min(cols, list.length - r * cols);
      let col = i % cols; if (rtl) col = inRow - 1 - col;
      const x0 = pad + (areaW - inRow * cellW) / 2 + col * cellW;
      const x = x0 + gap / 2, y = y0 + r * cellH + gap / 2, w = cellW - gap, h = cellH - gap;
      // card
      ctx.save(); roundRect(ctx, x, y, w, h, w * 0.09); ctx.fillStyle = c.card; ctx.fill();
      ctx.strokeStyle = c.line; ctx.lineWidth = Math.max(1, 2 * u); ctx.stroke(); ctx.restore();
      // photo
      const ph = w - w * 0.12, px = x + w * 0.06, py = y + w * 0.06;
      ctx.save(); roundRect(ctx, px, py, ph, ph, ph * 0.08); ctx.clip();
      const img = imgs[i];
      if (img) {
        // same framing as the site: cover + object-position (x,y) + zoom around that point
        const f = photoFrame(m);
        const s = Math.max(ph / img.width, ph / img.height);
        const w0 = img.width * s, h0 = img.height * s;
        const ox = px + (ph - w0) * f.x / 100, oy = py + (ph - h0) * f.y / 100;
        const fx = px + ph * f.x / 100, fy = py + ph * f.y / 100;
        ctx.drawImage(img, fx + (ox - fx) * f.z, fy + (oy - fy) * f.z, w0 * f.z, h0 * f.z);
      } else {
        const g2 = ctx.createLinearGradient(px, py, px + ph, py + ph); g2.addColorStop(0, '#1b3a31'); g2.addColorStop(1, '#2a2416');
        ctx.fillStyle = g2; ctx.fillRect(px, py, ph, ph);
        ctx.fillStyle = '#eef5f2'; ctx.font = `900 ${Math.round(ph * 0.4)}px Cairo`; ctx.textBaseline = 'middle';
        ctx.fillText((m.name || '?').trim().charAt(0), px + ph / 2, py + ph / 2); ctx.textBaseline = 'alphabetic';
      }
      ctx.restore();
      // texts
      const tx = x + w / 2, maxW = w * 0.9;
      let ty = py + ph + h * 0.1;
      ctx.fillStyle = c.ink; fit(ctx, pick(m, 'name'), maxW, Math.round(w * 0.1), 800); ctx.fillText(pick(m, 'name'), tx, ty);
      ty += w * 0.085;
      ctx.fillStyle = c.g; fit(ctx, pick(m, 'role'), maxW, Math.round(w * 0.065), 700); ctx.fillText(pick(m, 'role'), tx, ty);
      if (m.team && !opts.team) {
        ty += w * 0.075; ctx.fillStyle = c.gold; fit(ctx, m.team, maxW, Math.round(w * 0.055), 800); ctx.fillText(m.team, tx, ty);
      }
    });
  }

  // footer
  ctx.fillStyle = c.line; ctx.fillRect(pad, H - pad - 52 * u, W - pad * 2, Math.max(1, 2 * u));
  ctx.fillStyle = c.mut; ctx.font = `700 ${Math.round(24 * u)}px Cairo, sans-serif`;
  ctx.direction = 'ltr';
  const foot = [settings.phone || BRAND.phone, opts.site || ''].filter(Boolean).join('   ·   ');
  ctx.fillText(foot, W / 2, H - pad - 12 * u);
  return canvas;
}

export function downloadPng(canvas) {
  canvas.toBlob((b) => download('amm-team.png', b), 'image/png');
}

let jsPdfLoading;
function loadJsPdf() {
  if (window.jspdf) return Promise.resolve(window.jspdf);
  jsPdfLoading ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    s.onload = () => res(window.jspdf); s.onerror = () => { jsPdfLoading = null; rej(new Error('jsPDF failed to load')); };
    document.head.appendChild(s);
  });
  return jsPdfLoading;
}

export async function downloadPdf(canvas) {
  const { jsPDF } = await loadJsPdf();
  const w = canvas.width, h = canvas.height;
  const pdf = new jsPDF({ orientation: w > h ? 'landscape' : 'portrait', unit: 'px', format: [w, h], hotfixes: ['px_scaling'] });
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h);
  pdf.save('amm-team.pdf');
}
