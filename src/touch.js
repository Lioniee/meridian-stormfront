// On-screen controls for phones and tablets: a floating stick on the left, weapons on the right.
const $ = (q) => document.querySelector(q);
export function makeTouch(input, act, G) {
  const root = $('#touch'), zone = $('#stick'), ring = $('#ring'), nub = $('#nub'); let id = null, ox = 0, oy = 0, R = 60, boost = false;
  const held = new Map();
  const T = {on: false, set(v) { if (v === this.on) return; this.on = v; input.touch = v; document.body.classList.toggle('tch', v); if (!v) this.reset(); },
    reset() { id = null; input.stick = null; boost = false; held.clear(); nub.style.transform = ''; ring.style.transform = ''; ring.classList.remove('on'); for (const b of root.querySelectorAll('button')) b.classList.remove('on'); },
    insets() { const c = getComputedStyle(root), n = (k) => parseFloat(c[k]) || 0; return {l: n('paddingLeft'), r: n('paddingRight'), t: n('paddingTop'), b: n('paddingBottom')}; },
    sync() { if (!this.on) return; const p = G.p; label('#bM i', p.ammo); label('#bF i', p.fl); $('#bM').classList.toggle('lock', G.lockS === 2 && p.ammo > 0); $('#bM').classList.toggle('off', !p.ammo); $('#bF').classList.toggle('off', !p.fl); $('#bF').classList.toggle('warn', !!G.inc && p.fl > 0); $('#bB').classList.toggle('on', boost); }};
  const label = (q, v) => { const e = $(q); if (e.textContent !== String(v)) e.textContent = v; };
  const move = (e) => { let x = e.clientX - ox, y = e.clientY - oy; const l = Math.hypot(x, y); if (l > R) { x *= R / l; y *= R / l; } nub.style.transform = `translate(${x}px,${y}px)`; input.stick = {x: x / R, y: y / R}; };
  zone.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; try { zone.setPointerCapture(id); } catch {} ring.style.transform = ''; const b = ring.getBoundingClientRect(); R = b.width / 2; ox = e.clientX; oy = e.clientY; ring.style.transform = `translate(${ox - b.left - R}px,${oy - b.top - R}px)`; ring.classList.add('on'); move(e); });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const up = (e) => { if (e.pointerId !== id) return; id = null; input.stick = null; nub.style.transform = ring.style.transform = ''; ring.classList.remove('on'); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, up);
  const press = (b, k, hold, fn) => { b = $(b); b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} held.set(e.pointerId, b); if (b.id !== 'bB') b.classList.add('on'); if (hold) input.k[k] = true; input.h[k] = true; fn?.(); });
    const off = (e) => { if (!held.delete(e.pointerId)) return; if (b.id !== 'bB') b.classList.remove('on'); if (hold) input.k[k] = false; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off); };
  press('#bG', 'Mouse0', true); press('#bM', 'Mouse2', false, () => navigator.vibrate?.(18)); press('#bF', 'KeyX', false); press('#bT', 'Tab', false);
  press('#bS', 'KeyS', true, () => { boost = false; input.k.ShiftLeft = false; }); press('#bB', '_', false, () => { boost = !boost; input.k.ShiftLeft = boost; }); press('#bP', '_', false, () => act.pause());
  // Swap control scheme to whatever the player last used.
  addEventListener('pointerdown', (e) => T.set(e.pointerType !== 'mouse'), true); addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) T.set(false); }, true);
  for (const n of ['touchmove', 'gesturestart', 'dblclick']) document.addEventListener(n, (e) => { if (G.state === 'play') e.preventDefault(); }, {passive: false});
  if (matchMedia('(pointer: coarse)').matches) T.set(true);
  return T;
}
