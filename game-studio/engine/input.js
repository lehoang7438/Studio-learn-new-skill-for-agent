// Ban phim + cam ung + tay cam => mot object {ten hanh dong: 0|1} + truc. Bot tra ve CUNG dang object do.
export class Input {
  constructor(actions, axes = {}) {
    this.actions = actions; this.axes = axes; this.keys = new Set(); this.touch = {}; this.edge = new Set();
    const known = new Set(Object.values(actions).flat());
    addEventListener('keydown', (e) => {
      if (known.has(e.code)) e.preventDefault();       // khong cho Space/mui ten cuon trang
      if (e.repeat) return; this.keys.add(e.code);
      for (const a in actions) if (actions[a].includes(e.code)) this.edge.add(a);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.touch = {}; });   // alt-tab: khong de phim bi ket
  }
  read() {
    const o = {}; const gp = navigator.getGamepads?.()?.[0];
    for (const a in this.actions) o[a] = this.actions[a].some((k) => this.keys.has(k)) || this.touch[a] ? 1 : 0;
    if (gp) { const B = gp.buttons; if (B[0]?.pressed) o.a = 1; o.pad = gp.axes[0]; }
    for (const x in this.axes) { const [n, p] = this.axes[x]; o[x] = o[p] - o[n]; if (gp && Math.abs(gp.axes[0]) > 0.15 && x === 'steer') o[x] = gp.axes[0]; }
    return o;
  }
  // Dung cho bot va cong cu kiem tra: ten phim -> dung dang ma read() tra ve
  from(names) { const o = {}; for (const a in this.actions) o[a] = names.includes(a) ? 1 : 0; for (const x in this.axes) { const [n, p] = this.axes[x]; o[x] = o[p] - o[n]; } return o; }
  take(a) { const h = this.edge.has(a); this.edge.delete(a); return h; }
  // buttons: [{action, label, css}]
  mountTouch(buttons) {
    const box = document.createElement('div'); box.className = 'touch'; document.body.append(box);
    for (const b of buttons) {
      const el = document.createElement('button'); el.type = 'button'; el.textContent = b.label; el.style.cssText = b.css; el.setAttribute('aria-label', b.name || b.action); box.append(el);
      const on = (e) => { e.preventDefault(); this.touch[b.action] = 1; this.edge.add(b.action); el.classList.add('on'); };
      const off = (e) => { e.preventDefault(); this.touch[b.action] = 0; el.classList.remove('on'); };
      el.addEventListener('pointerdown', on); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, off);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    return box;
  }
}
