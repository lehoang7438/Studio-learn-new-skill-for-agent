import React from 'react';
import { HandSpec, handSpecFor } from './look';
import type { Look } from './rig';

// -------------------------------------------------------------------------------------------------
// Hand engine v2 — port of design/hand-action-sheet.html (the 3-phalanx, 3D-projected hand).
//
// Mỗi ngón = 3 đốt (gần · giữa · móng) nối bằng 3 khớp MCP · PIP · DIP. `curl` (0..1) được chia thành
// góc gập từng khớp (MCP gập sớm, DIP gập cuối), rồi toàn bộ ngón được quay theo `yaw` của góc máy
// và chiếu 3D → 2D. Vì có trục z thật, các đốt khi gập đi VÀO lòng bàn tay và được sắp xếp theo độ
// sâu — không còn hiện tượng "gãy khúc" hay đầu ngón cắt chéo nhau của bản bezier cũ.
//
// Màu luôn lấy từ HandSpec (handSpecFor(look)). Không có hex da ở trong module này.
// -------------------------------------------------------------------------------------------------

const rad = (d: number) => (d * Math.PI) / 180;
const n = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export type HandShape = 'slender' | 'average' | 'broad' | 'child' | 'muscular' | 'elderly';
export type HandView = 'palm' | 'back' | 'threequarter' | 'side' | 'top' | 'close' | 'low' | 'foreshorten';
export type HandProp = 'wheel' | 'phone' | 'pen' | 'cup' | 'bar' | 'knob' | 'dial';

type Shape = { label: string; w: number; len: number; fw: number; palmL: number; knuckle: number };
type P3 = { x: number; y: number; z: number };
type P2 = { x: number; y: number; z: number; k: number };
type View = { yaw: number; side: number; pitch?: number };
type Finger = ReturnType<typeof buildFinger>;

const SHAPES: Record<HandShape, Shape> = {
  slender: { label: 'THON DÀI', w: 0.88, len: 1.10, fw: 0.84, palmL: 1.06, knuckle: 0.8 },
  average: { label: 'TRUNG BÌNH', w: 1.00, len: 1.00, fw: 1.00, palmL: 1.00, knuckle: 1.0 },
  broad: { label: 'RỘNG', w: 1.14, len: 0.94, fw: 1.12, palmL: 0.96, knuckle: 1.2 },
  child: { label: 'TRẺ NHỎ', w: 0.82, len: 0.80, fw: 0.98, palmL: 0.82, knuckle: 0.6 },
  muscular: { label: 'CƠ BẮP', w: 1.12, len: 0.96, fw: 1.16, palmL: 1.00, knuckle: 1.4 },
  elderly: { label: 'GÂN GUỐC', w: 1.00, len: 1.02, fw: 0.90, palmL: 1.00, knuckle: 1.5 },
};

/** [trỏ, giữa, áp út, út]: gốc, chiều dài 3 đốt, bề rộng gốc, góc xòe tự nhiên. */
const FING = [
  { x: -37, rootY: -56, seg: [0.50, 0.28, 0.22], L: 82, w: 21, fan: -7 },
  { x: -12, rootY: -62, seg: [0.50, 0.29, 0.21], L: 90, w: 22, fan: -2 },
  { x: 13, rootY: -58, seg: [0.50, 0.28, 0.22], L: 84, w: 20.5, fan: 3 },
  { x: 37, rootY: -49, seg: [0.48, 0.28, 0.24], L: 67, w: 17.5, fan: 9 },
];

const JOINT_MAX = [88, 104, 66];
const jointAngles = (curl: number): number[] => {
  const c = clamp(curl);
  const e = (x: number) => clamp(x);
  return [JOINT_MAX[0] * e(c / 0.85), JOINT_MAX[1] * e((c - 0.12) / 0.88), JOINT_MAX[2] * e((c - 0.35) / 0.65)];
};

/** Quay theo yaw rồi phóng nhẹ vật gần ống kính. z > 0 = hướng về phía máy. */
const proj = (p: P3, v: View): P2 => {
  const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw);
  const x = p.x * cy + p.z * sy, z = -p.x * sy + p.z * cy;
  return { x, y: p.y, z, k: 1 + z * 0.0016 };
};

function buildFinger(root: P3, dirDeg: number, lens: number[], w0: number, curl: number, v: View, side: number, extraFlex = 0) {
  const ang = jointAngles(curl);
  const pts: P3[] = [{ ...root }];
  const phis: number[] = [];
  let phi = 0;
  const fan = rad(dirDeg);
  for (let i = 0; i < 3; i++) {
    phi += rad(ang[i] + (i === 0 ? extraFlex : 0)) * side;
    const L = lens[i];
    const dy = Math.cos(phi), dz = Math.sin(phi);
    const dx = Math.sin(fan) * Math.max(0, Math.cos(phi));
    const last = pts[pts.length - 1];
    pts.push({ x: last.x + L * dx, y: last.y - L * dy, z: last.z + L * dz });
    phis.push(phi);
  }
  const wid = [w0, w0 * 0.9, w0 * 0.8, w0 * 0.72];
  return { pts, phis, wid, proj: pts.map((p) => proj(p, v)) };
}

/** Mặt lưng của đốt móng có hướng về máy không? side>0 thấy lòng bàn tay; side<0 thấy mặt lưng. */
const nailVisibility = (phi: number, side: number) => clamp(side > 0 ? -Math.cos(phi) : Math.cos(phi));

function fingerSVG(F: Finger, H: HandSpec, line: string, nailVis: number, prop: boolean): string {
  const P = F.proj;
  const out: string[] = [];
  const segs = [0, 1, 2];
  const lift = Math.max(...F.pts.map((p) => Math.abs(p.z)));
  // bóng đổ nhẹ khi ngón nổi lên khỏi lòng bàn tay
  if (lift > 6) {
    segs.forEach((i) => out.push(`<line x1="${n(P[i].x)}" y1="${n(P[i].y)}" x2="${n(P[i + 1].x)}" y2="${n(P[i + 1].y)}" stroke="${line}" stroke-opacity="${prop ? 0.38 : 0.22}" stroke-width="${n(F.wid[i + 1] * P[i + 1].k)}" stroke-linecap="round" transform="translate(${n(lift * 0.07)} ${n(lift * 0.09)})"/>`));
  }
  // viền rồi da — stroke tròn đầu nên không bao giờ lộ cạnh gãy
  segs.forEach((i) => out.push(`<line x1="${n(P[i].x)}" y1="${n(P[i].y)}" x2="${n(P[i + 1].x)}" y2="${n(P[i + 1].y)}" stroke="${H.shade}" stroke-width="${n(F.wid[i + 1] * P[i + 1].k + 3)}" stroke-linecap="round"/>`));
  segs.forEach((i) => out.push(`<line x1="${n(P[i].x)}" y1="${n(P[i].y)}" x2="${n(P[i + 1].x)}" y2="${n(P[i + 1].y)}" stroke="${H.skin}" stroke-width="${n(F.wid[i + 1] * P[i + 1].k)}" stroke-linecap="round"/>`));
  // nếp gấp ở PIP/DIP, vuông góc với đốt
  [1, 2].forEach((i) => {
    const a = P[i - 1], b = P[i], c = P[i + 1];
    const dx = c.x - a.x, dy = c.y - a.y, m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m;
    const hw = F.wid[i] * b.k * 0.34;
    out.push(`<path d="M ${n(b.x - nx * hw)} ${n(b.y - ny * hw)} Q ${n(b.x + (dx / m) * 1.6)} ${n(b.y + (dy / m) * 1.6)} ${n(b.x + nx * hw)} ${n(b.y + ny * hw)}" fill="none" stroke="${H.shade}" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>`);
  });
  // móng chỉ hiện khi mặt lưng đốt móng quay về máy
  if (nailVis > 0.12) {
    const a = P[2], b = P[3];
    const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1;
    const t = 0.62, cx = a.x + dx * t, cy = a.y + dy * t;
    const w = F.wid[3] * b.k;
    const shortR = Math.max(1.5, m * 0.3), rx = w * 0.3, ry = Math.max(2, Math.min(w * 0.38, shortR + w * 0.2 * nailVis));
    const ang = (Math.atan2(dx, -dy) * 180) / Math.PI;
    out.push(`<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry * nailVis + 1)}" transform="rotate(${n(ang)} ${n(cx)} ${n(cy)})" fill="${H.skin}" stroke="${H.shade}" stroke-width="0.9" stroke-opacity="0.5"/>`);
  }
  return out.join('');
}

/** Lòng bàn tay: thót ở cổ tay, rộng ở khớp, gò ngón cái phình bên trái. */
function palmPath(w: number, L: number, kn: number): string {
  const top = -56, bot = 66, ww = w * 0.72;
  void L;
  return `M ${n(-ww)} ${bot}
    C ${n(-ww - 3)} ${n(bot - 30)} ${n(-w - 9 * kn)} ${n(top + 78)} ${n(-w - 4)} ${n(top + 36)}
    C ${n(-w - 2)} ${n(top + 14)} ${n(-w + 1)} ${n(top + 4)} ${n(-w + 6)} ${n(top - 6)}
    Q 0 ${n(top - 13)} ${n(w - 6)} ${n(top + 8)}
    C ${n(w - 2)} ${n(top + 14)} ${n(w + 2)} ${n(top + 24)} ${n(w + 1)} ${n(top + 42)}
    C ${n(w + 3)} ${n(top + 74)} ${n(ww + 3)} ${n(bot - 34)} ${n(ww)} ${bot}
    C ${n(ww * 0.5)} ${n(bot + 8)} ${n(-ww * 0.5)} ${n(bot + 8)} ${n(-ww)} ${bot} Z`;
}

/** Vật cầm nằm giữa lòng bàn tay và các đầu ngón gập. Nét đồ vật là màu UI, không phải màu da. */
function propSVG(prop: HandProp, o: { propAt?: { x: number; y: number }; propR?: number; propTurn?: number } = {}): string {
  switch (prop) {
    // port của `dial` trong sheet: núm xoay nhỏ kẹp giữa đầu ngón trỏ và ngón cái.
    case 'dial': {
      const p = o.propAt ?? { x: 0, y: -40 }, r = o.propR ?? 21;
      const knurl = Array.from({ length: 16 }, (_, i) => {
        const a = rad(i * 22.5);
        return `<line x1="${n(Math.sin(a) * (r - 1))}" y1="${n(-Math.cos(a) * (r - 1))}" x2="${n(Math.sin(a) * (r - 6))}" y2="${n(-Math.cos(a) * (r - 6))}" stroke="#9aa0a8" stroke-width="1.5" opacity="0.65"/>`;
      }).join('');
      return `<g transform="translate(${p.x} ${p.y})">
        <ellipse cx="2" cy="4" rx="${r + 2}" ry="${r}" fill="#05070A" opacity="0.28"/>
        <circle r="${r}" fill="#262b32" stroke="#0b0d11" stroke-width="2.5"/>
        ${knurl}
        <circle r="${r * 0.68}" fill="#cfd3d8" stroke="#14181f" stroke-width="2.5"/>
        <circle cx="-2" cy="-2" r="${r * 0.5}" fill="#e3e6ea" opacity="0.55"/>
        ${o.propTurn ? `<g transform="rotate(${n(o.propTurn)})">` : ''}<line x1="0" y1="${-r * 0.58}" x2="0" y2="${-r * 0.28}" stroke="#14181f" stroke-width="2.6" stroke-linecap="round"/>${o.propTurn ? '</g>' : ''}
      </g>`;
    }
    case 'wheel': return `<g><circle cx="0" cy="-8" r="92" fill="none" stroke="#2A2E35" stroke-width="20"/><circle cx="0" cy="-8" r="92" fill="none" stroke="#3D434D" stroke-width="4.5"/></g>`;
    case 'phone': return `<g transform="rotate(-6 0 -34)"><rect x="-32" y="-98" width="64" height="118" rx="10" fill="#12151B" stroke="#39414D" stroke-width="3"/><rect x="-27" y="-91" width="54" height="104" rx="6" fill="#223243"/><path d="M -12 -86 h 24" stroke="#39414D" stroke-width="3" stroke-linecap="round"/></g>`;
    case 'pen': return `<g transform="rotate(-24 0 -30)"><rect x="-6" y="-150" width="12" height="186" rx="5" fill="#2C6E8F"/><rect x="-6" y="-150" width="12" height="30" rx="5" fill="#B8C4CC"/><path d="M -6 36 L 0 58 L 6 36 Z" fill="#D8C08A"/></g>`;
    case 'cup': return `<g><path d="M -40 -96 L 40 -96 L 33 -2 Q 0 14 -33 -2 Z" fill="#E8E2D4"/><ellipse cx="0" cy="-96" rx="40" ry="10" fill="#F6F1E6" stroke="#C9C0AC" stroke-width="3"/><path d="M 40 -80 q 28 6 22 32 q -5 18 -24 14" fill="none" stroke="#E8E2D4" stroke-width="9"/></g>`;
    case 'bar': return `<g><rect x="-110" y="-44" width="220" height="22" rx="11" fill="#2A2E35"/><rect x="-110" y="-44" width="220" height="6" rx="3" fill="#4A515C"/></g>`;
    case 'knob': return `<g><circle cx="0" cy="-38" r="40" fill="#2A2E35"/><circle cx="0" cy="-38" r="30" fill="#3E454F"/><circle cx="-10" cy="-48" r="8" fill="#565E6A" opacity="0.7"/></g>`;
  }
}

export type HandFigureProps = {
  shape?: HandShape;
  view?: HandView;
  curls?: number[];
  thumbCurl?: number;
  thumbAngle?: number;
  rotate?: number;
  spreadBoost?: number[];
  prop?: HandProp | null;
  /** Vị trí/bán kính/góc của vật cầm, theo toạ độ local của bàn tay (dùng cho `dial`). */
  propAt?: { x: number; y: number };
  propR?: number;
  propTurn?: number;
  skeleton?: boolean;
  /** false = only palm + fingers + thumb + prop (the caller already drew the forearm). */
  forearm?: boolean;
  thumbLen?: number;
  look?: Look;
  hand?: HandSpec;
};

const VIEW_TABLE: Record<HandView, View> = {
  palm: { yaw: 0, side: 1 },
  back: { yaw: 0, side: -1 },
  threequarter: { yaw: rad(34), side: 1 },
  side: { yaw: rad(90), side: 1 },
  top: { yaw: 0, side: 1, pitch: 1 },
  close: { yaw: 0, side: 1 },
  low: { yaw: rad(-18), side: 1 },
  foreshorten: { yaw: 0, side: 1, pitch: 1 },
};

/** Body only (no <svg> wrapper), so a caller can place the hand in world coordinates. */
export const HandFigure: React.FC<HandFigureProps> = (o) => {
  const H = o.hand ?? handSpecFor(o.look);
  const sh = SHAPES[o.shape ?? 'average'] ?? SHAPES.average;
  const view = o.view ?? 'palm';
  const curls = o.curls ?? [0, 0, 0, 0];
  const thumbCurl = clamp(o.thumbCurl ?? 0.05);
  const thumbAngle = o.thumbAngle ?? -34;
  const spreadBoost = o.spreadBoost ?? [0, 0, 0, 0];
  const V = VIEW_TABLE[view] ?? VIEW_TABLE.palm;
  const v: View = { yaw: V.yaw, side: V.side, pitch: V.pitch };
  const side = V.side;
  const mirror = view === 'back';
  const wS = sh.w, W = 50 * wS, mx = mirror ? -1 : 1;
  const cosY = Math.max(0.1, Math.abs(Math.cos(v.yaw)));
  const edgeOn = Math.abs(Math.sin(v.yaw));
  const layers: { z: number; svg: string }[] = [];
  const line = H.line || '#05070A';

  // cổ tay + tay áo. Mỗi "tấm" = mặt phẳng chiếu theo cos(yaw) + bề dày thật lộ ra khi nghiêng.
  if (o.forearm !== false) {
    const aw = 33 * wS;
    const sc = (inner: string, flip = 1) => `<g transform="scale(${n(flip * cosY)} 1)">${inner}</g>`;
    const thick = (t: number, y0: number, y1: number, fill: string, op = 1) => edgeOn > 0.12
      ? `<rect x="${n((-t * edgeOn) / 2)}" y="${y0}" width="${n(t * edgeOn)}" height="${y1 - y0}" rx="${n(Math.min(12, (t * edgeOn) / 2))}" fill="${fill}" opacity="${op}"/>` : '';
    const armPlane = `<path d="M ${n(-aw)} 56 L ${n(aw)} 56 L ${n(aw + 9)} 190 L ${n(-aw - 9)} 190 Z" fill="${H.forearm}"/><path d="M ${n(aw * 0.3)} 56 L ${n(aw)} 56 L ${n(aw + 9)} 190 L ${n(aw * 0.6)} 190 Z" fill="${H.forearmShade}" opacity="0.30"/>`;
    const cuffPlane = `<path d="M ${n(-aw - 14)} 112 L ${n(aw + 14)} 112 L ${n(aw + 19)} 196 L ${n(-aw - 19)} 196 Z" fill="${H.sleeve}" stroke="#2c3644" stroke-width="1.2"/><rect x="${n(-aw - 16)}" y="104" width="${n((aw + 16) * 2)}" height="14" rx="7" fill="${H.sleeveShade}" stroke="#2c3644" stroke-width="1.2"/>`;
    layers.push({ z: -1000, svg: sc(armPlane) + thick(38 * wS, 56, 190, H.forearm) + sc(cuffPlane) + thick(38 * wS + 26, 112, 196, H.sleeve) + thick(38 * wS + 30, 104, 118, H.sleeveShade) });
  }

  // lòng bàn tay
  let palmInner = `<path d="${palmPath(W, 120 * sh.palmL, sh.knuckle)}" fill="${H.skin}"/>`;
  palmInner += `<path d="M ${n(W * 0.55)} -50 C ${n(W + 2)} -30 ${n(W * 0.8)} 40 ${n(W * 0.52)} 70 L ${n(W * 0.72)} 70 C ${n(W * 0.9)} 36 ${n(W + 4)} -28 ${n(W - 2)} -48 Z" fill="${H.shade}" opacity="0.20"/>`;
  if (side > 0) {
    palmInner += `<path d="M ${n(-W * 0.78)} -8 C ${n(-W * 0.4)} 4 ${n(W * 0.1)} -24 ${n(W * 0.85)} -30" fill="none" stroke="${H.shade}" stroke-width="2" opacity="0.38" stroke-linecap="round"/><path d="M ${n(-W * 0.55)} -34 C ${n(-W * 0.2)} -8 ${n(-W * 0.45)} 28 ${n(-W * 0.2)} 52" fill="none" stroke="${H.shade}" stroke-width="2" opacity="0.38" stroke-linecap="round"/><path d="M ${n(-W * 0.82)} 22 C ${n(-W * 0.5)} 30 ${n(-W * 0.2)} 20 ${n(W * 0.2)} 6" fill="none" stroke="${H.shade}" stroke-width="1.6" opacity="0.25" stroke-linecap="round"/>`;
  } else {
    FING.forEach((f) => { palmInner += `<path d="M ${n(f.x * wS)} ${f.rootY - 4} L ${n(f.x * wS * 0.55)} 40" stroke="${H.shade}" stroke-width="2" opacity="0.2" stroke-linecap="round"/>`; });
    FING.forEach((f) => { palmInner += `<ellipse cx="${n(f.x * wS)}" cy="${f.rootY + 3}" rx="${n(f.w * 0.45 * sh.knuckle * 0.9)}" ry="${n(5.5 + 2 * sh.knuckle)}" fill="${H.shade}" opacity="0.18"/>`; });
  }
  layers.push({ z: 0, svg: `<g transform="scale(${n(mx)} 1)">${palmInner}</g>` + (edgeOn > 0.12
    ? `<rect x="${n((-44 * wS * edgeOn) / 2)}" y="-56" width="${n(44 * wS * edgeOn)}" height="122" rx="${n(Math.min(12, 22 * wS * edgeOn))}" fill="${H.skin}"/>` : '') });

  // 4 ngón
  const ext = view === 'top' ? 0.52 : view === 'foreshorten' ? 0.4 : 1;
  FING.forEach((f, i) => {
    const root: P3 = { x: f.x * wS * mx, y: f.rootY, z: 0 };
    const fan = (f.fan * mx + (spreadBoost[i] ?? 0) * mx) * ((curls[i] ?? 0) > 0.5 ? 0.4 : 1);
    const lens = f.seg.map((s) => s * f.L * sh.len * ext);
    const F = buildFinger(root, fan, lens, f.w * sh.fw, curls[i] ?? 0, v, side);
    const zs = F.proj.reduce((a, p) => a + p.z, 0) / F.proj.length;
    layers.push({ z: zs + ((curls[i] ?? 0) > 0.2 ? 0 : 0.5) - Math.abs(i - 1.5) * 0.01, svg: fingerSVG(F, H, line, nailVisibility(F.phis[2], side), !!o.prop) });
  });

  // ngón cái: 3 đốt mọc từ gò cơ (thenar), khép + nhấc lên khi thumbCurl tăng
  {
    const tc = thumbCurl;
    const base: P3 = { x: -W * 0.36 * mx, y: 40, z: 0 };
    const spreadDeg = thumbAngle * mx;
    const tl = o.thumbLen ?? 1;
    const lens = [48 * sh.len * tl, 34 * sh.len * tl, 28 * sh.len * tl].map((l) => l * ext);
    const pts: P3[] = [base];
    const phis: number[] = [];
    let dirA = rad(spreadDeg);
    const bendIn = [20, 50, 40], lift = [20, 28, 22];
    for (let i = 0; i < 3; i++) {
      dirA += rad(bendIn[i] * tc) * -Math.sign(spreadDeg || -1);
      const lf = rad(lift[i] * tc) * side;
      const last = pts[pts.length - 1];
      const L = lens[i];
      pts.push({ x: last.x + L * Math.sin(dirA) * Math.cos(lf), y: last.y - L * Math.cos(dirA) * Math.cos(lf), z: last.z + L * Math.sin(lf) });
      phis.push(lf);
    }
    const wid = [31 * sh.fw, 27 * sh.fw, 23 * sh.fw, 20 * sh.fw];
    const T = { pts, phis, wid, proj: pts.map((p) => proj(p, v)) };
    const nailVis = side > 0 ? Math.max(0, 0.9 - tc * 0.9) : 0.95;
    const root = T.proj[0];
    const thenar = `<ellipse cx="${n(root.x - 4 * mx)}" cy="${n(root.y - 8)}" rx="${n(24 * sh.fw * Math.max(0.35, cosY))}" ry="${n(33 * sh.fw)}" transform="rotate(${n(-18 * mx)} ${n(root.x)} ${n(root.y)})" fill="${H.skin}"/>`;
    const zt = T.proj.reduce((a, p) => a + p.z, 0) / 4;
    layers.push({ z: zt + 0.3 + (tc > 0.6 ? 60 : 0), svg: (edgeOn > 0.8 ? '' : thenar) + fingerSVG(T, H, line, nailVis, !!o.prop) });
  }

  // Sheet: núm xoay nằm ở z=3 — trên lòng bàn tay nhưng DƯỚI đầu ngón trỏ/ngón cái.
  // Các prop khác (wheel/phone/...) vẫn nằm ngoài cùng như cũ.
  if (o.prop) layers.push({ z: o.prop === 'dial' ? 3 : (side > 0 ? 9 : -9), svg: propSVG(o.prop, o) });
  layers.sort((a, b) => a.z - b.z);
  let body = layers.map((l) => l.svg).join('');
  if (o.skeleton) {
    body += `<path d="M 0 66 L 0 -56" stroke="#7fe8ff" stroke-width="1.2" stroke-dasharray="5 5" opacity="0.6"/><text x="8" y="40" font-size="10" fill="#7fe8ff">lòng bàn tay</text><text x="-98" y="52" font-size="10" fill="#f2b33d">gò ngón cái</text><text x="${n(W + 6)}" y="-4" font-size="10" fill="#8b96a6">cạnh út</text>`;
  }
  let tx = `rotate(${o.rotate ?? 0})`;
  if (view === 'low') tx = `skewX(5) ${tx}`;
  return <g transform={tx} dangerouslySetInnerHTML={{ __html: body }} />;
};

/** Standalone <svg> form, for sheets/previews. */
export const HandArt: React.FC<HandFigureProps> = (o) => {
  const AR = 336 / 260;
  const box = (cx: number, cy: number, w: number) => `${n(cx - w / 2)} ${n(cy - (w * AR) / 2)} ${n(w)} ${n(w * AR)}`;
  const view = o.view ?? 'palm';
  let vb = box(0, -10, 260);
  if (view === 'close') vb = box(0, -55, 150);
  if (view === 'top' || view === 'foreshorten') vb = box(0, -20, 230);
  if (o.rotate && Math.abs(o.rotate) >= 60) vb = box(0, 10, 400);
  else if (o.rotate) vb = box(0, -10, 300);
  return <svg viewBox={vb} xmlns="http://www.w3.org/2000/svg"><HandFigure {...o} /></svg>;
};

/** Cầm điện thoại nhìn từ phía người cầm — bản v2 của sheet, đã bỏ thân máy (PhoneHeld vẽ riêng).
 *  `x/y` là góc trên-trái của máy, `w` là chiều rộng; trả về CHỈ bàn tay, quay cùng frame với máy. */
export const PhoneGripFigure: React.FC<{
  x: number; y: number; w: number; shape?: HandShape; look?: Look; hand?: HandSpec; tap?: boolean;
}> = ({ x, y, w, shape = 'average', look, hand, tap = false }) => {
  const H = hand ?? handSpecFor(look);
  const sh = SHAPES[shape] ?? SHAPES.average;
  const fw = sh.fw, out: string[] = [], back: string[] = [];
  const cap = (x1: number, y1: number, x2: number, y2: number, cw: number, fill: string, extra = '') =>
    `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${fill}" stroke-width="${n(cw)}" stroke-linecap="round" ${extra}/>`;
  // khung máy trong toạ độ sheet: (-43,-142) .. (43,36), rộng 86 → scale = w/86
  const k = w / 86;
  const R = 43;
  // Shot vẽ PhoneHeld TRƯỚC rồi mới PhoneGripHand. Cắt phần cổ tay/lòng bàn tay nằm dưới thân máy
  // bằng mask để màn hình luôn sạch — chỉ đầu ngón và ngón cái (vẽ sau, không bị mask) nổi lên.
  const maskId = `phgrip-${Math.round(x)}-${Math.round(y)}-${Math.round(w)}`;
  out.push(`<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="-400" y="-400" width="800" height="800"><rect x="-400" y="-400" width="800" height="800" fill="white"/><rect x="-43" y="-142" width="86" height="178" rx="10" fill="black"/></mask></defs>`);
  // 1) cẳng tay + tay áo đi chéo xuống góc dưới trái
  back.push(`<g transform="translate(-14 34) rotate(24)"><path d="M -31 0 L 31 0 L 40 150 L -40 150 Z" fill="${H.forearm}"/><path d="M 9 0 L 31 0 L 40 150 L 19 150 Z" fill="${H.forearmShade}" opacity="0.30"/><path d="M -45 86 L 45 86 L 51 170 L -51 170 Z" fill="${H.sleeve}" stroke="#2c3644" stroke-width="1.2"/><rect x="-48" y="78" width="96" height="14" rx="7" fill="${H.sleeveShade}" stroke="#2c3644" stroke-width="1.2"/></g>`);
  // 2) lòng bàn tay nằm SAU máy, lộ gót ở dưới-trái
  back.push(`<path d="M -66 24 C -70 -20 -62 -60 -40 -78 L 40 -72 C 52 -54 54 -10 44 22 C 36 44 10 56 -22 54 C -48 52 -62 42 -66 24 Z" fill="${H.skin}"/><path d="M 40 -68 C 52 -50 54 -10 44 22 C 38 40 24 50 8 54 L 4 42 C 26 34 40 6 36 -64 Z" fill="${H.shade}" opacity="0.28"/>`);
  out.push(`<g mask="url(#${maskId})">${back.join('')}</g>`);
  // 3) bốn ngón sau máy, đầu ngón nhô ra cạnh phải, tách nhau, chếch lên ~9°
  const rows = [{ y: -56, w: 17.5, ext: 21 }, { y: -32, w: 18.5, ext: 23 }, { y: -9, w: 17.5, ext: 19 }, { y: 13, w: 15, ext: 14 }];
  const tilt = Math.tan(rad(9));
  rows.forEach((f) => {
    const ww = f.w * fw, tx = R + f.ext, ty = f.y - f.ext * tilt;
    out.push(cap(R - 26, f.y + 26 * tilt, tx, ty, ww + 3, H.shade));
    out.push(cap(R - 26, f.y + 26 * tilt, tx, ty, ww, H.skin));
    const cx = tx - ww * 0.62;
    out.push(`<path d="M ${n(cx)} ${n(ty - ww * 0.3)} Q ${n(cx - 2)} ${n(ty)} ${n(cx)} ${n(ty + ww * 0.3)}" fill="none" stroke="${H.shade}" stroke-width="1.3" stroke-linecap="round" opacity="0.5"/>`);
  });
  // 4) ngón cái: gò cơ + 2 đốt nằm NGOÀI cạnh trái, chĩa lên, chạm viền máy
  const th = [{ x: -60, y: 12, w: 30 * fw }, { x: -56, y: -34, w: 26 * fw }, { x: -51, y: -80, w: 21 * fw }];
  out.push(`<ellipse cx="-56" cy="26" rx="${n(24 * fw)}" ry="${n(30 * fw)}" transform="rotate(-10 -56 26)" fill="${H.skin}"/>`);
  for (let i = 0; i < 2; i++) {
    out.push(cap(th[i].x, th[i].y, th[i + 1].x, th[i + 1].y, th[i + 1].w + 3, H.shade));
    out.push(cap(th[i].x, th[i].y, th[i + 1].x, th[i + 1].y, th[i + 1].w, H.skin));
  }
  out.push(`<path d="M ${n(th[1].x - th[1].w * 0.34)} ${th[1].y} Q ${n(th[1].x)} ${th[1].y - 3} ${n(th[1].x + th[1].w * 0.34)} ${th[1].y}" fill="none" stroke="${H.shade}" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/>`);
  // `tap`: đưa ngón cái vào giữa màn hình bằng một nét chạm nhẹ
  if (tap) out.push(`<path d="M -51 -80 Q -28 -74 -12 -58" fill="none" stroke="${H.skin}" stroke-width="${n(21 * fw)}" stroke-linecap="round"/><circle cx="-12" cy="-58" r="${n(12 * fw)}" fill="none" stroke="#7FE8FF" stroke-width="2" opacity="0.3"/>`);
  return (
    <g transform={`translate(${x} ${y}) scale(${k}) translate(43 142)`} dangerouslySetInnerHTML={{ __html: out.join('') }} />
  );
};

// -------------------------------------------------------------------------------------------------
// Wheel grip v4 — port CHÍNH XÁC của wheelGripSVG trong design/hand-action-sheet-wheel-two-hands.html.
//
// Mu bàn tay quay về camera, vành nằm SAU tay. Bốn ngón vòng qua mép NGOÀI, ngón cái ở phía TRONG
// chĩa thẳng lên và đè lên mặt vành. Cổ tay + mu bàn tay là MỘT khối liền, tay áo phủ phần dưới.
// Toạ độ lấy nguyên từ sheet: (0,0) là điểm tay chạm vành. Caller dịch translate(0 -rimY) với rimY=14
// nên toàn bộ khối được đẩy +14 trước khi giao cho caller. Mọi màu da/tay áo lấy từ HandSpec.
// -------------------------------------------------------------------------------------------------

/** Viền cấu trúc của tay áo (không phải màu da/tay áo — màu này cố định trong sheet). */
const WHEEL_OUTLINE = '#2c3644';

const wheelCap = (x1: number, y1: number, x2: number, y2: number, w: number, fill: string, extra = ''): string =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${fill}" stroke-width="${n(w)}" stroke-linecap="round" ${extra}/>`;

type WheelGripOpts = {
  tornTone?: string;
  quietBack?: boolean;
  /** T06: bỏ các đường gân mờ chéo trên mu bàn tay. */
  quietVeins?: boolean;
  /** T06: bỏ 4 chấm tròn knuckle + thu gọn ngón cái (phong cách flat stickman tối giản). */
  compact?: boolean;
  /** Chỉ dùng bởi wheelGripBody cũ (close-up); DriverAtWheel đã có cẳng tay từ rig. */
  forearm?: boolean;
};

/** LỚP 1 — 4 đầu ngón gập bám phía sau/mép ngoài vành. Phải vẽ TRƯỚC <Wheel/> để vành che giữa. */
export const wheelGripFingersBody = (H: HandSpec, fw: number): string => {
  const o: string[] = [];
  ([-34, -12, 10, 31] as const).forEach((y, i) => {
    const h = [22, 22, 21, 18][i] * fw;
    const x2 = [-57, -59, -58, -54][i];
    const yy = y + [-1, 0, 1, 2][i];
    o.push(wheelCap(-28, y + 3, x2 + 2, yy + 4, h, H.line, 'stroke-opacity="0.28"'));
    o.push(wheelCap(-30, y, x2, yy, h + 3, H.shade));
    o.push(wheelCap(-30, y, x2, yy, h, H.skin));
    o.push(`<path d="M ${x2 + 13} ${n(y - h * 0.32)} Q ${x2 + 10} ${yy} ${x2 + 13} ${n(y + h * 0.32)}" fill="none" stroke="${H.shade}" stroke-width="1.5" stroke-linecap="round" opacity="0.5"/>`);
    o.push(wheelCap(x2 + 3, yy - h * 0.18, x2 + 3, yy + h * 0.18, 3, H.shade, 'stroke-opacity="0.22"'));
  });
  return o.join('');
};

/** LỚP 3 — ngón cái tì dọc mặt trong/trên vành hướng lên + mu bàn tay che gọn mặt trước vành.
 *  Vẽ SAU <Wheel/>. */
export const wheelGripFrontBody = (H: HandSpec, fw: number, torn: boolean, opts: WheelGripOpts = {}): string => {
  const o: string[] = [];

  // ngón cái ở phía trong, đè lên vành (vẽ trước mu bàn tay để chân ngón liền vào tay).
  // `compact`: áp sát tự nhiên dọc đường cong trên-trong của vành, không chĩa ra như càng cua.
  const t0 = { x: 18, y: -22, w: 34 * fw };
  const t1 = opts.compact
    ? { x: 16, y: -50, w: 26 * fw }
    : { x: 23, y: -62, w: 30 * fw };
  const t2 = opts.compact
    ? { x: 15, y: -76, w: 21 * fw }
    : { x: 26, y: -98, w: 25 * fw };
  o.push(wheelCap(t1.x + 4, t1.y + 6, t2.x + 4, t2.y + 6, t2.w, H.line, 'stroke-opacity="0.32"'));
  o.push(wheelCap(t0.x, t0.y, t1.x, t1.y, t1.w + 3, H.shade));
  o.push(wheelCap(t1.x, t1.y, t2.x, t2.y, t2.w + 3, H.shade));
  o.push(wheelCap(t0.x, t0.y, t1.x, t1.y, t1.w, H.skin));
  o.push(wheelCap(t1.x, t1.y, t2.x, t2.y, t2.w, H.skin));
  o.push(`<path d="M ${n(t1.x - t1.w * 0.3)} ${t1.y - 10} Q ${n(t1.x)} ${t1.y - 14} ${n(t1.x + t1.w * 0.3)} ${t1.y - 10}" fill="none" stroke="${H.shade}" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>`);
  o.push(`<ellipse cx="${t2.x - 1.5}" cy="${t2.y + 1}" rx="${n(t2.w * 0.27)}" ry="${n(t2.w * 0.42)}" transform="rotate(-4 ${t2.x} ${t2.y})" fill="${H.skin}" stroke="${H.shade}" stroke-width="0.9" stroke-opacity="0.5"/>`);

  // mu bàn tay + cổ tay + cẳng tay: MỘT khối liền, bàn tay rộng ~90, cổ tay hẹp ~64
  o.push(`<path d="M -44 -48 C -26 -62 10 -58 24 -44 C 38 -28 42 -4 40 20 C 38 44 28 60 22 78 C 20 120 22 170 26 225 L -54 225 C -50 170 -46 120 -42 80 C -44 62 -52 48 -52 26 C -52 -4 -52 -30 -44 -48 Z" fill="${H.skin}" stroke="${H.shade}" stroke-width="2" stroke-linejoin="round"/>`);
  o.push(`<path d="M 40 20 C 38 44 28 60 22 78 C 20 120 22 170 26 225 L 6 225 C 6 170 4 120 6 84 C 18 66 30 44 32 16 Z" fill="${H.shade}" opacity="0.20"/>`);
  ([[-34, -34], [-30, -12], [-30, 10], [-30, 30]] as const).forEach(([x, y]) => {
    if (!opts.quietVeins) {
      o.push(`<path d="M ${x} ${y} L ${n(x * 0.35 + 10)} ${n(y * 0.35 + 56)}" stroke="${H.shade}" stroke-width="2" opacity="0.2" stroke-linecap="round"/>`);
    }
    if (!opts.compact) {
      o.push(`<ellipse cx="${x + 2}" cy="${y}" rx="${n(9 * fw)}" ry="${n(9.5 * fw)}" fill="${H.shade}" opacity="0.14"/>`);
    }
  });
  if (!opts.quietBack) {
    o.push(`<path d="M -2 -38 Q 10 -34 20 -26" fill="none" stroke="${H.shade}" stroke-width="1.6" stroke-linecap="round" opacity="0.4"/>`);
    o.push(`<path d="M -40 80 Q -8 90 22 80" fill="none" stroke="${H.shade}" stroke-width="1.8" stroke-linecap="round" opacity="0.35"/>`);
  }

  if (opts.forearm) {
    o.push(`<path d="M -78 192 L 46 192 L 52 320 L -84 320 Z" fill="${H.sleeve}" stroke="${WHEEL_OUTLINE}" stroke-width="1.3"/>`);
    o.push(`<rect x="-82" y="184" width="130" height="15" rx="7.5" fill="${H.sleeveShade}" stroke="${WHEEL_OUTLINE}" stroke-width="1.2"/>`);
  }

  // vết thương liên tục với Body Lock, trên mu bàn tay phải — RED QUARANTINE:
  // mặc định vẫn dùng H.line để giữ shot cũ; T06 truyền tornTone = đỏ máu nhẹ.
  if (torn) o.push(`<path d="M -22 40 l 22 7 M -18 60 l 20 4" stroke="${opts.tornTone ?? H.line}" stroke-width="3.2" stroke-linecap="round" opacity="0.85"/>`);

  return o.join('');
};

export const wheelWrapHandBody = (
  H: HandSpec,
  torn: boolean,
  opts: { tornTone?: string; wristW?: number } = {},
): string => {
  const k = (opts.wristW ?? 15) / 15;
  const ink = '#0B1017';
  const o: string[] = [];

  // 1) Khối nắm tay liền 1 cục mượt từ cổ tay (-7.5..7.5) phình tròn ôm trùm qua ống vành (y = -19)
  //    Không vẽ ngón tay hay ngón cái rời.
  const fistFill = `M -7.5 9
    C -9.5 3 -11 -4 -10 -11
    C -10 -16 -6 -19 0 -19
    C 6 -19 10 -16 10 -11
    C 11 -4 9.5 3 7.5 9 Z`;
  o.push(`<path d="${fistFill}" fill="${H.skin}"/>`);

  // 2) Bóng cong nhẹ ở mép trên-trong nơi nắm tay cuộn xuống ôm vành (tạo cảm giác nắm chứ không phẳng lì)
  o.push(`<path d="M -9 -12 C -8 -16 -4.5 -18.5 0 -18.5 C 4.5 -18.5 8 -16 9 -12
    Q 0 -14.5 -9 -12 Z" fill="${H.shade}" opacity="0.34"/>`);

  // 3) Viền đen chạy khít theo đường bao fistFill xuống tới y = 9 (khớp liền với cổ tay)
  o.push(`<path d="M -7.5 9
    C -9.5 3 -11 -4 -10 -11
    C -10 -16 -6 -19 0 -19
    C 6 -19 10 -16 10 -11
    C 11 -4 9.5 3 7.5 9"
    fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`);

  // 4) Vết rách da đỏ trên mu bàn tay phải (bên trái ảnh)
  if (torn) {
    o.push(`<path d="M -3.5 -5 l 7 2.2 M -4.5 -1 l 7 2.2" stroke="${opts.tornTone ?? ink}" stroke-width="1.8" stroke-linecap="round" opacity="0.92"/>`);
  }

  return `<g transform="scale(${n(k)})">${o.join('')}</g>`;
};

/** Một bàn tay cầm vô lăng theo sheet (chưa lật gương), dùng bởi close-up/standalone. */
export const wheelGripBody = (
  H: HandSpec, fw: number, forearm: boolean, torn: boolean,
  opts: WheelGripOpts = {},
): string => `<g transform="translate(0 14)">${wheelGripFingersBody(H, fw)}${wheelGripFrontBody(H, fw, torn, { ...opts, forearm })}</g>`;

/** Vành nằm ngang của sheet — chỉ dùng cho close-up/standalone. Engine thường đã có Wheel/CabinV. */
const WHEEL_RIM_SVG = `<path d="M -205 5 Q 0 24 205 5" fill="none" stroke="#080a0e" stroke-width="34" stroke-linecap="round"/>
  <path d="M -205 5 Q 0 24 205 5" fill="none" stroke="#303640" stroke-width="26" stroke-linecap="round"/>
  <path d="M -201 0 Q 0 19 201 0" fill="none" stroke="#626b77" stroke-width="2.2" stroke-linecap="round" opacity="0.72"/>`;

type GripPt = { x: number; y: number };

/** One sheet hand, placeable at any world point. `x/y` = the point where it meets the rim. */
export const WheelGripHand: React.FC<{
  x: number; y: number; look?: Look; hand?: HandSpec; shape?: HandShape;
  s?: number; mirror?: boolean; rot?: number; forearm?: boolean; torn?: boolean; rimY?: number;
}> = ({ x, y, look, hand, shape = 'average', s = 1, mirror = false, rot = 0, forearm = true, torn = false, rimY = 14 }) => {
  const H = hand ?? handSpecFor(look);
  const fw = (SHAPES[shape] ?? SHAPES.average).fw;
  return (
    <g
      transform={`translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${n(mirror ? -s : s)} ${n(s)}) translate(0 ${-rimY})`}
      dangerouslySetInnerHTML={{ __html: wheelGripBody(H, fw, forearm, torn) }}
    />
  );
};

/** The mirrored pair from the sheet. Scale is derived from the two hand anchors unless given. */
export const WheelGripPair: React.FC<{
  left: GripPt; right: GripPt; look?: Look; hand?: HandSpec; shape?: HandShape;
  scale?: number; rim?: boolean; forearm?: boolean; torn?: boolean;
  rotL?: number; rotR?: number; rimY?: number;
}> = ({ left, right, look, hand, shape = 'average', scale, rim = false, forearm = true, torn = false, rotL = 0, rotR = 0, rimY = 14 }) => {
  const H = hand ?? handSpecFor(look);
  const fw = (SHAPES[shape] ?? SHAPES.average).fw;
  const k = scale ?? Math.abs(right.x - left.x) / 232;
  const body = wheelGripBody(H, fw, forearm, torn);
  const cx = (left.x + right.x) / 2, cy = (left.y + right.y) / 2;
  return (
    <g>
      {rim ? (
        <g transform={`translate(${n(cx)} ${n(cy)}) scale(${n(k)}) translate(0 ${-rimY})`} dangerouslySetInnerHTML={{ __html: WHEEL_RIM_SVG }} />
      ) : null}
      <g transform={`translate(${n(left.x)} ${n(left.y)}) rotate(${n(rotL)}) scale(${n(k)} ${n(k)}) translate(0 ${-rimY})`} dangerouslySetInnerHTML={{ __html: body }} />
      <g transform={`translate(${n(right.x)} ${n(right.y)}) scale(${-n(k)} ${n(k)}) rotate(${n(-rotR)}) translate(0 ${-rimY})`} dangerouslySetInnerHTML={{ __html: body }} />
    </g>
  );
};

// -------------------------------------------------------------------------------------------------
// VẶN NÚM · DIAL — port của action MỚI trong design/hand-action-sheet-wheel-two-hands.html (dòng 466).
// Khác với bản TWIST cũ (bàn tay gần duỗi, núm ở (0,-40)): bốn ngón gập sâu quanh núm, ngón trỏ mở
// nhẹ, ngón cái gần duỗi, bàn tay xoay −24°, núm nằm ở (-72,-90) với bán kính 22. Vạch chỉ trên núm
// và mũi tên quay theo `turn`. Màu da/tay áo vẫn lấy từ HandSpec.
// -------------------------------------------------------------------------------------------------

/** Action "VẶN NÚM · DIAL" từ sheet — một nguồn số liệu cho component lẫn script verify. */
export const DIAL_TWIST_ACTION = {
  curls: [0.30, 0.88, 0.90, 0.92] as const,
  spreadBoost: [-8, 0, 0, 0] as const,
  thumbCurl: 0.14,
  thumbAngle: -40,
  thumbLen: 1.08,
  rotate: -24,
  prop: 'dial' as const,
  propAt: { x: -72, y: -90 },
  propR: 22,
};

/** @deprecated dùng DIAL_TWIST_ACTION.curls — giữ export cho caller cũ. */
export const TWIST_CURLS = DIAL_TWIST_ACTION.curls;

/** Một tay vặn núm theo action mới của sheet. `x/y` = TÂM núm (không phải cổ tay), `turn` = góc vạch chỉ. */
export const TwistDialHand: React.FC<{
  x: number;
  y: number;
  look?: Look;
  hand?: HandSpec;
  shape?: HandShape;
  view?: HandView;
  s?: number;
  rot?: number;
  mirror?: boolean;
  /** override bán kính núm (mặc định 22 theo sheet); nhân với `s` ra pixel */
  dialR?: number;
  turn?: number;
  /** vẽ mũi tên chỉ chiều vặn */
  arrow?: boolean;
  forearm?: boolean;
}> = ({
  x, y, look, hand, shape = 'average', view = 'palm', s = 1, rot = 0, mirror = false,
  dialR = DIAL_TWIST_ACTION.propR, turn = 0, arrow = true, forearm = true,
}) => {
  const H = hand ?? handSpecFor(look);
  const A = DIAL_TWIST_ACTION;
  const R = dialR + 12;
  const ax = Math.cos(rad(290)) * R, ay = Math.sin(rad(290)) * R;
  // Sheet áp `rotate(-24)` cho TOÀN BỘ cụm tay + núm, nên núm không còn nằm ở propAt sau khi xoay.
  // Phải bù đúng tọa độ ĐÃ XOAY của propAt thì tâm núm mới nằm chính xác ở (x,y).
  const ar = rad(A.rotate);
  const dialLocalX = A.propAt.x * Math.cos(ar) - A.propAt.y * Math.sin(ar);
  const dialLocalY = A.propAt.x * Math.sin(ar) + A.propAt.y * Math.cos(ar);
  const ox = -dialLocalX, oy = -dialLocalY;
  return (
    <g transform={`translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${n(mirror ? -s : s)} ${n(s)}) translate(${n(ox)} ${n(oy)})`}>
      <HandFigure
        hand={H}
        shape={shape}
        view={view}
        curls={[...A.curls]}
        spreadBoost={[...A.spreadBoost]}
        thumbCurl={A.thumbCurl}
        thumbAngle={A.thumbAngle}
        thumbLen={A.thumbLen}
        rotate={A.rotate}
        prop={A.prop}
        propAt={A.propAt}
        propR={dialR}
        propTurn={turn}
        forearm={forearm}
      />
      {arrow ? (
        <g transform={`translate(${n(dialLocalX)} ${n(dialLocalY)}) rotate(${n(A.rotate + turn)})`} opacity="0.85">
          <path d={`M ${n(Math.cos(rad(190)) * R)} ${n(Math.sin(rad(190)) * R)} A ${n(R)} ${n(R)} 0 0 1 ${n(ax)} ${n(ay)}`} fill="none" stroke="#7FA6C4" strokeWidth="2.4" strokeLinecap="round" />
          <g transform={`translate(${n(ax)} ${n(ay)}) rotate(20)`}><path d="M 11 0 L -4 -5 L -4 5 Z" fill="#7FA6C4" /></g>
        </g>
      ) : null}
    </g>
  );
};
