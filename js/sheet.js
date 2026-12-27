// ============================================================
// sheet.js: the bottom sheet you can drag up and down
// ============================================================
// Two resting heights: "peek" (map mostly visible) and "full" (results take
// the screen). Drag the handle to move it; let go and it snaps to the nearest.
// Tapping the handle switches between the two. On wide screens the sheet is a
// fixed side panel, so dragging is switched off.

const wide = () => matchMedia('(min-width: 900px)').matches;

export function initSheet(sheet, handle) {
  const set = s => { sheet.dataset.state = s; };
  const toggle = () => set(sheet.dataset.state === 'full' ? 'peek' : 'full');

  let startY = 0, startH = 0, dragging = false, moved = false;

  handle.addEventListener('pointerdown', e => {
    if (wide()) return;
    dragging = true; moved = false;
    startY = e.clientY;
    startH = sheet.getBoundingClientRect().height;
    sheet.style.transition = 'none';                 // follow the finger exactly while dragging
    handle.setPointerCapture(e.pointerId);
  });

  handle.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dy = startY - e.clientY;
    if (Math.abs(dy) > 5) moved = true;
    const h = Math.min(innerHeight * 0.92, Math.max(120, startH + dy));
    sheet.style.height = h + 'px';
  });

  handle.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    const h = sheet.getBoundingClientRect().height;
    sheet.style.transition = '';
    sheet.style.height = '';                          // hand control back to the CSS heights
    if (moved) set(h > innerHeight * 0.6 ? 'full' : 'peek');
    else toggle();                                    // a tap, not a drag
  });

  // Keyboard users press Enter or Space on the handle (a click with no pointer)
  handle.addEventListener('click', e => { if (e.detail === 0) toggle(); });

  return { peek: () => set('peek'), full: () => set('full') };
}
