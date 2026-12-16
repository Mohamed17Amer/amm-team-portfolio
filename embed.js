/*
 * Amer And Mannona Apps — team widget.
 * Usage on any page / ad / new project:
 *   <div id="amm-team" data-lang="ar" data-theme="dark" data-team=""></div>
 *   <script type="module" src="https://<portfolio-site>/embed.js"></script>
 * data-lang: ar | en      data-theme: dark | light      data-team: show one team only (optional)
 */
const base = new URL('.', import.meta.url).href;
const { photoUrl, photoStyle, parseLink, icon, esc, waLink } = await import(`${base}assets/helpers.js`);

const CSS = `
:host{all:initial;display:block;font-family:Cairo,system-ui,sans-serif}
.w{--bg:#0b1412;--card:#13231f;--line:#22372f;--ink:#eef5f2;--mut:#9fb3ac;--g:#3fa384;--gold:#d2ad72;background:var(--bg);color:var(--ink);padding:22px;border-radius:24px}
.w.light{--bg:#f7f4ee;--card:#fff;--line:#e5ddd0;--ink:#1d2a26;--mut:#5d6f69;--g:#2F6F5E;--gold:#B8935A}
h2{margin:0 0 4px;font-size:24px}.sub{color:var(--mut);margin:0 0 18px;font-size:14px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px}
.c{background:var(--card);border:1px solid var(--line);border-radius:18px;overflow:hidden;transition:transform .3s}
.c:hover{transform:translateY(-4px)}
.p{aspect-ratio:1/1;background:linear-gradient(135deg,#1b3a31,#2a2416);display:grid;place-items:center;font-size:48px;font-weight:900;color:#eef5f2}
.p img{width:100%;height:100%;object-fit:cover;display:block;object-position:var(--x,50%) var(--y,50%);transform:scale(var(--z,1));transform-origin:var(--x,50%) var(--y,50%)}
.i{padding:12px 14px 14px}.i b{display:block;font-size:16px}.r{color:var(--g);font-size:13px;font-weight:700}
.t{font-size:11px;color:var(--gold);font-weight:800}
.s{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
.s a{width:30px;height:30px;border-radius:9px;border:1px solid var(--line);display:grid;place-items:center;color:var(--mut)}
.s a:hover{color:var(--ink);border-color:var(--g)}
.f{margin-top:16px;text-align:center;font-size:12px;color:var(--mut)}.f a{color:var(--gold);text-decoration:none}
`;

async function mount(host) {
  const lang = host.dataset.lang || 'ar';
  const pick = (o, k) => (lang === 'en' && o[`${k}En`]) || o[k] || '';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${CSS}</style><div class="w ${host.dataset.theme === 'light' ? 'light' : ''}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">…</div>`;
  const w = root.querySelector('.w');
  const draw = (all) => {
    let team = (all || []).filter((m) => m.visible !== false);
    if (host.dataset.team) team = team.filter((m) => m.team === host.dataset.team);
    if (!team.length) return false;
    w.innerHTML = `
      <h2>${lang === 'ar' ? 'فريق التطوير' : 'The team'}</h2>
      <p class="sub">${lang === 'ar' ? 'الناس اللي بنوا التطبيق' : 'The people who built this app'}</p>
      <div class="g">${team.map((m) => {
        const src = photoUrl(m.photo);
        const soc = [
          m.whatsapp ? `<a href="${waLink(m.whatsapp)}" target="_blank" rel="noopener">${icon('whatsapp', 15)}</a>` : '',
          ...(m.links || []).map(parseLink).filter(Boolean).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener" title="${esc(l.label)}">${icon(l.key, 15)}</a>`),
        ].join('');
        return `<div class="c"><div class="p">${src ? `<img src="${src}" alt="${esc(m.name)}" loading="lazy" style="${photoStyle(m)}">` : esc((m.name || '?').charAt(0))}</div>
          <div class="i">${m.team ? `<span class="t">${esc(m.team)}</span>` : ''}<b>${esc(pick(m, 'name'))}</b><span class="r">${esc(pick(m, 'role'))}</span><div class="s">${soc}</div></div></div>`;
      }).join('')}</div>
      <div class="f">Powered by <a href="${base}" target="_blank" rel="noopener">Amer And Mannona Apps</a></div>`;
    return true;
  };

  // Same layers as the site: static snapshot -> local cache -> live server.
  let ok = false;
  try { const r = await fetch(`${base}team.json`, { cache: 'no-cache' }); if (r.ok) ok = draw((await r.json()).team) || ok; } catch (_) {}
  try {
    const { loadTeam } = await import(`${base}assets/data.js`);
    try { ok = draw(await loadTeam({ source: 'cache' })) || ok; } catch (_) {}
    ok = draw(await loadTeam()) || ok;
  } catch (e) { console.warn('[amm-team] live data unavailable', e); }
  if (!ok) w.textContent = 'Team unavailable';
}

document.querySelectorAll('#amm-team, [data-amm-team]').forEach(mount);
