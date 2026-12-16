// Photo framing editor for the admin (classic script, used by both versions).
// AMMFrame.attach(avatarEl, controlsEl) -> { set(b64, frame, fallback), get() }
(function () {
  function attach(av, box) {
    const fx = box.querySelector('[data-f=x]'), fy = box.querySelector('[data-f=y]'), fz = box.querySelector('[data-f=z]');
    let src = '', frame = { x: 50, y: 50, z: 1 };

    function paint() {
      const img = av.querySelector('img');
      if (img) img.style.cssText = `--x:${frame.x}%;--y:${frame.y}%;--z:${frame.z}`;
      fx.value = frame.x; fy.value = frame.y; fz.value = frame.z;
      box.querySelector('[data-out=z]').textContent = `${Math.round(frame.z * 100)}%`;
    }
    function set(b64, f, fallback) {
      src = b64 ? (b64.startsWith('data:') ? b64 : `data:image/jpeg;base64,${b64}`) : '';
      frame = { x: Number(f?.photoX ?? f?.x ?? 50), y: Number(f?.photoY ?? f?.y ?? 50), z: Number(f?.photoZoom ?? f?.z ?? 1) };
      if (!Number.isFinite(frame.x)) frame.x = 50; if (!Number.isFinite(frame.y)) frame.y = 50; if (!Number.isFinite(frame.z)) frame.z = 1;
      av.innerHTML = src ? `<img src="${src}" alt="" draggable="false">` : `<span>${fallback || '?'}</span>`;
      box.hidden = !src;
      paint();
    }
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    fx.oninput = () => { frame.x = +fx.value; paint(); };
    fy.oninput = () => { frame.y = +fy.value; paint(); };
    fz.oninput = () => { frame.z = +fz.value; paint(); };
    box.querySelector('[data-f=reset]').onclick = () => { frame = { x: 50, y: 50, z: 1 }; paint(); };

    // drag the photo to move the focus point
    let start = null;
    av.addEventListener('pointerdown', (e) => {
      if (!src) return; av.setPointerCapture(e.pointerId);
      start = { px: e.clientX, py: e.clientY, x: frame.x, y: frame.y };
    });
    av.addEventListener('pointermove', (e) => {
      if (!start) return;
      const r = av.getBoundingClientRect();
      const k = 140 / frame.z;
      frame.x = Math.round(clamp(start.x - ((e.clientX - start.px) / r.width) * k, 0, 100));
      frame.y = Math.round(clamp(start.y - ((e.clientY - start.py) / r.height) * k, 0, 100));
      paint();
    });
    const end = () => { start = null; };
    av.addEventListener('pointerup', end); av.addEventListener('pointercancel', end);
    av.addEventListener('wheel', (e) => {
      if (!src) return; e.preventDefault();
      frame.z = Math.round(clamp(frame.z - Math.sign(e.deltaY) * 0.05, 1, 3) * 100) / 100; paint();
    }, { passive: false });

    return {
      set,
      get: () => ({ photoX: frame.x, photoY: frame.y, photoZoom: frame.z }),
    };
  }
  window.AMMFrame = { attach };
})();
