// Mouse, keys, touch and gamepad to one set of controls: a direction (length up to 1), focus and boost.
export class Input {
  constructor(canvas) {
    this.keys = new Set(); this.mouse = null; this.by = 'mouse'; this.btn = 0; this.stick = null; this.focus = this.boost = false; this.pad = null; this.touch = false;
    const K = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'f', ShiftLeft: 'b', ShiftRight: 'b' };
    addEventListener('keydown', (e) => { const k = K[e.code]; if (!k) return; if (document.body.dataset.screen === 'play' && !document.querySelector('#modal.on')) e.preventDefault(); this.keys.add(k); if ('udlr'.includes(k)) { this.by = 'keys'; this.from = this.mouse; } });
    addEventListener('keyup', (e) => { const k = K[e.code]; if (k) this.keys.delete(k); }); addEventListener('blur', () => this.clear());
    addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') { if (this.stick?.id === e.pointerId) { this.stick.x = e.clientX; this.stick.y = e.clientY; } return; } this.mouse = [e.clientX, e.clientY]; if (this.by !== 'mouse' && (!this.from || Math.hypot(e.clientX - this.from[0], e.clientY - this.from[1]) > 14)) this.by = 'mouse'; });
    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { this.showTouch(); this.by = 'touch'; this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; } else { this.mouse = [e.clientX, e.clientY]; this.btn = e.buttons; canvas.setPointerCapture(e.pointerId); } });
    const up = (e) => { if (this.stick?.id === e.pointerId) this.stick = null; else if (e.pointerType !== 'touch') this.btn = e.buttons; }; addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('mousedown', (e) => { if (e.target === canvas) this.btn = e.buttons; }); addEventListener('mouseup', (e) => { this.btn = e.buttons; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    for (const [id, k] of [['btnFocus', 'focus'], ['btnBoost', 'boost']]) { const b = document.getElementById(id); b.addEventListener('pointerdown', (e) => { this[k] = true; b.classList.add('down'); b.setPointerCapture(e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { this[k] = false; b.classList.remove('down'); }); }
    if (matchMedia('(pointer: coarse)').matches) this.showTouch();
  }
  showTouch() { this.touch = true; document.body.dataset.touch = ''; }
  clear() { this.keys.clear(); this.btn = 0; this.stick = null; this.focus = this.boost = false; }
  // at: the saucer on the page; h: page height. Writes into out.
  read(out, at, h) {
    let x = 0, y = 0, f = this.keys.has('f') || !!(this.btn & 1) || this.focus, b = this.keys.has('b') || !!(this.btn & 2) || this.boost; const k = this.keys, kx = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0), ky = (k.has('d') ? 1 : 0) - (k.has('u') ? 1 : 0);
    if (kx || ky) { const m = Math.hypot(kx, ky); x = kx / m; y = ky / m; } else if (this.stick) { const s = this.stick, r = h * 0.11; x = (s.x - s.x0) / r; y = (s.y - s.y0) / r; const m = Math.hypot(x, y); if (m > 1.6) { s.x0 = s.x - x / m * r * 1.6; s.y0 = s.y - y / m * r * 1.6; } } else if (this.by === 'mouse' && this.mouse) { const r = h * 0.2; x = (this.mouse[0] - at.x) / r; y = (this.mouse[1] - at.y) / r / 0.82; const m = Math.hypot(x, y); if (m < 0.12) x = y = 0; }
    const g = navigator.getGamepads?.()[0]; if (g) { const [ax, ay] = g.axes; if (Math.hypot(ax, ay) > 0.18) { x = ax; y = ay; this.by = 'pad'; } f ||= !!g.buttons[0]?.pressed; b ||= !!(g.buttons[1]?.pressed || g.buttons[7]?.pressed); }
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } out.x = x; out.z = y; out.focus = f; out.boost = b;
  }
}
