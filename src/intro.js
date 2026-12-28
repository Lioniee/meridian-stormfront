// The engine-start clip shown the first time Launch is pressed. The game never waits on it: if it cannot play, the mission just starts.
const $ = (q) => document.querySelector(q);
export function makeIntro(off) {
  const box = $('#intro'), v = $('#intro video'); let done = null, seen = off, t0 = 0, last = 0, watch = 0;
  if (!off) { v.src = 'intro.mp4'; v.preload = 'auto'; v.load(); }
  const I = {on: false,
    play(vol, next) {
      if (seen || v.error) { seen = true; next(); return; }
      seen = true; done = next; I.on = true; t0 = performance.now(); last = -1; box.classList.add('on'); v.volume = vol; v.muted = vol === 0; v.currentTime = 0;
      v.play().catch(() => { if (!I.on || document.hidden) return; v.muted = true; v.play().catch(I.end); });
      watch = setInterval(() => { if (document.hidden) return; if (v.currentTime === last) I.end(); last = v.currentTime; }, 2500);
    },
    end() { if (!I.on) return; I.on = false; clearInterval(watch); v.pause(); box.classList.remove('on'); const f = done; done = null; f(); }};
  v.addEventListener('ended', I.end); v.addEventListener('error', I.end);
  document.addEventListener('visibilitychange', () => { if (!I.on) return; if (document.hidden) v.pause(); else v.play().catch(I.end); });
  // A short guard keeps a double click on Launch from skipping it.
  const skip = (e) => { if (!I.on) return; e.preventDefault(); e.stopImmediatePropagation(); if (performance.now() - t0 > 600 && !e.repeat) I.end(); };
  box.addEventListener('click', skip); addEventListener('keydown', skip, true);
  return I;
}
