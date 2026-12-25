// Am thanh tong hop bang WebAudio: vong lap (gio, banh xe, song) + tieng dap mot phat. Khong can file.
export class Sound {
  constructor() { this.loops = {}; this.muted = false; }
  unlock() {            // trinh duyet chi cho phat tieng sau thao tac dau tien cua nguoi choi
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    const c = (this.ctx = new AC()); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8;
    const comp = c.createDynamicsCompressor(); this.out.connect(comp); comp.connect(c.destination);
    const len = c.sampleRate * 2, b = (this.noise = c.createBuffer(1, len, c.sampleRate)), d = b.getChannelData(0);
    let s = 1; for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
    for (const k in this.loops) this._start(this.loops[k]);
  }
  mute(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.8; }
  loop(name, { type = 'bandpass', freq = 500, q = 0.7, osc = null }) { const L = (this.loops[name] = { type, freq, q, osc, g: 0 }); if (this.ctx) this._start(L); }
  _start(L) {
    const c = this.ctx, src = L.osc ? c.createOscillator() : c.createBufferSource();
    if (L.osc) { src.type = L.osc; src.frequency.value = L.freq; } else { src.buffer = this.noise; src.loop = true; }
    L.f = c.createBiquadFilter(); L.f.type = L.type; L.f.frequency.value = L.freq; L.f.Q.value = L.q; L.gn = c.createGain(); L.gn.gain.value = 0;
    src.connect(L.f); L.f.connect(L.gn); L.gn.connect(this.out); src.start(); L.src = src;
  }
  set(name, gain, freq) { const L = this.loops[name]; if (!L?.gn) return; const t = this.ctx.currentTime; L.gn.gain.setTargetAtTime(gain, t, 0.06); if (freq) (L.osc ? L.src.frequency : L.f.frequency).setTargetAtTime(freq, t, 0.06); }
  burst({ dur = 0.35, from = 900, to = 200, gain = 0.5, type = 'bandpass', q = 1, pan = 0 }) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    const p = c.createStereoPanner(); p.pan.value = pan; s.connect(f); f.connect(g); g.connect(p); p.connect(this.out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  tone(freqs, { dur = 0.16, gap = 0.09, gain = 0.16, type = 'triangle', slide = 1, pan = 0 } = {}) {
    if (!this.ctx) return; const c = this.ctx;
    [].concat(freqs).forEach((hz, i) => {
      const t = c.currentTime + i * gap, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = type; p.pan.value = pan;
      o.frequency.setValueAtTime(hz, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(hz * slide, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, t + dur); o.connect(g); g.connect(p); p.connect(this.out); o.start(t); o.stop(t + dur + 0.03);
    });
  }
}
