// Shared pointer state plus one drag/wheel/keys helper used by every page.
export const mouse = { x: innerWidth / 2, y: innerHeight / 2, inside: false, ui: false };
const UI = 'a,button,.overlay,.hud-panel,.shop-ui,[data-ui]';
export const overUI = (t) => t instanceof Element && !!t.closest(UI);
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true; mouse.ui = overUI(e.target); }, { passive: true });
document.addEventListener('pointerleave', () => (mouse.inside = false));

export function controls({ drag, end, tap, wheel, key, enabled }) {
  const off = [], on = (t, n, f, o) => { t.addEventListener(n, f, o); off.push(() => t.removeEventListener(n, f, o)); };
  let d = null;
  on(window, 'pointerdown', (e) => { if (e.button || !enabled() || overUI(e.target)) return; mouse.x = e.clientX; mouse.y = e.clientY; d = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, id: e.pointerId }; });
  on(window, 'pointermove', (e) => {
    if (!d || e.pointerId !== d.id) return;
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6 && !d.moved) { d.moved = true; document.body.classList.add('grabbing'); }
    if (d.moved && enabled()) drag?.(e.clientX - d.x, e.clientY - d.y);
    d.x = e.clientX; d.y = e.clientY;
  });
  const up = (e) => { if (!d || e.pointerId !== d.id) return; const m = d.moved; d = null; document.body.classList.remove('grabbing'); if (!enabled()) return; if (m) end?.(); else if (e.type === 'pointerup') tap?.(e.clientX, e.clientY); };
  on(window, 'pointerup', up); on(window, 'pointercancel', up);
  on(window, 'wheel', (e) => { if (!enabled() || e.ctrlKey || overUI(e.target)) return; const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1; wheel?.(e.deltaX * k, e.deltaY * k); }, { passive: true });
  on(window, 'keydown', (e) => { if (!enabled() || e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target; if (t instanceof Element && (t.matches('input,textarea,select') || ((e.key === 'Enter' || e.key === ' ') && t.closest('a,button')))) return; if (key?.(e.key)) e.preventDefault(); });
  return () => off.forEach((f) => f());
}
