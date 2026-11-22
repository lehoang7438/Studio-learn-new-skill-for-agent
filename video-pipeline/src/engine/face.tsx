import React from 'react';

// -------------------------------------------------------------------------------------------------
// FACE V2 — port trực tiếp từ design/ai_studio_code_face.html (faceSVG).
//
// 15 shape × 8 tuổi × 12 expr × 5 góc nhìn × 26 kiểu tóc (tách hairBack/hairFront).
// Tinh chỉnh nữ: hàm/cằm thon, cổ mảnh, mi cong, mày mảnh, môi nhân trung + bóng mềm.
//
// Mặc định đầu ra khớp 100% với JS trong sheet (verify-face.cjs). Tuỳ chọn `neck:false` chỉ để
// BodyHero dùng lại cổ do body.tsx vẽ, không làm đổi output mặc định.
// -------------------------------------------------------------------------------------------------

const rad = (d: number): number => d * Math.PI / 180;
const n = (v: number): number => Math.round(v * 10) / 10;
const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));

export const shade = (hex: string, amt: number): string => {
  const h = hex.replace('#', '');
  const num = parseInt(h.length === 3 ? h.split('').map((c: string) => c + c).join('') : h, 16);
  const ch = (v: number): number => Math.max(0, Math.min(255, Math.round(v + amt)));
  return '#' + ((1 << 24) | (ch((num >> 16) & 255) << 16) | (ch((num >> 8) & 255) << 8) | ch(num & 255)).toString(16).slice(1);
};

export type SkinTone = { label: string; v: string; sh: string; hair: string };
/** Đổi tên từ SKIN để không trùng export SKIN của body.tsx trong engine/index.ts. */
export const FACE_SKIN: SkinTone[] = [
  { label: 'sáng', v: '#F6EFE3', sh: '#DEC9AF', hair: '#2A1C18' },
  { label: 'trung bình', v: '#E8B48C', sh: '#C58660', hair: '#3A2620' },
  { label: 'nâu', v: '#C08A63', sh: '#9B6745', hair: '#241A16' },
  { label: 'đậm', v: '#8A5A3C', sh: '#683F28', hair: '#171218' },
];

export type ShapeDef = { label: string; t: number; c: number; j: number; ch: number; cy: number; ryMul: number; flat?: boolean; pt?: boolean };
export const SHAPES: Record<string, ShapeDef> = {
  ideal:      { label: 'IDEAL · cân đối',      t:0.96, c:0.95, j:0.72, ch:0.35, cy:1.02, ryMul:1.03 },
  oval:       { label: 'OVAL · trái xoài',     t:0.94, c:0.91, j:0.65, ch:0.31, cy:1.03, ryMul:1.01 },
  round:      { label: 'ROUND · tròn',         t:0.98, c:0.99, j:0.84, ch:0.48, cy:1.02, ryMul:0.95 },
  square:     { label: 'SQUARE · vuông',       t:0.97, c:0.96, j:0.91, ch:0.62, cy:0.98, ryMul:0.99, flat:true },
  heart:      { label: 'HEART · tim',          t:1.00, c:0.96, j:0.56, ch:0.18, cy:1.04, ryMul:1.00, pt:true },
  diamond:    { label: 'DIAMOND · kim cương',  t:0.85, c:1.03, j:0.53, ch:0.19, cy:1.04, ryMul:1.02, pt:true },
  long:       { label: 'LONG · dài gầy',       t:0.88, c:0.85, j:0.60, ch:0.30, cy:1.06, ryMul:1.13 },
  wide:       { label: 'WIDE · rộng',          t:1.03, c:1.05, j:0.92, ch:0.64, cy:0.98, ryMul:0.91, flat:true },
  petite:     { label: 'PETITE · nhỏ',         t:0.91, c:0.89, j:0.60, ch:0.28, cy:1.01, ryMul:0.93 },
  triangle:   { label: 'TRIANGLE · quả lê',    t:0.82, c:0.90, j:1.00, ch:0.62, cy:0.99, ryMul:1.00 },
  rectangle:  { label: 'RECTANGLE · chữ nhật', t:0.98, c:0.97, j:0.93, ch:0.74, cy:0.97, ryMul:1.06, flat:true },
  hexagon:    { label: 'HEXAGON · lục giác',   t:0.92, c:1.03, j:0.88, ch:0.54, cy:1.00, ryMul:1.00, flat:true },
  full:       { label: 'FULL · đầy đặn',       t:1.03, c:1.09, j:0.94, ch:0.56, cy:1.04, ryMul:0.95 },
  narrow:     { label: 'NARROW · hẹp dài',     t:0.80, c:0.81, j:0.58, ch:0.26, cy:1.05, ryMul:1.10 },
  softSquare: { label: 'SOFT SQUARE · vuông mềm', t:0.96, c:0.97, j:0.87, ch:0.56, cy:1.00, ryMul:1.00 },
};

export type AgeDef = { label: string; ryMul: number; eye: number; eyeShift: number; nose: number; browW: number; wrinkle: number; grey: number };
export const AGE_PROFILE: Record<string, AgeDef> = {
  toddler:{ label:'3–5 TUỔI',   ryMul:0.84, eye:1.22, eyeShift:10, nose:0.54, browW:3.8, wrinkle:0,    grey:0 },
  child:  { label:'7–10 TUỔI',  ryMul:0.91, eye:1.13, eyeShift:5,  nose:0.66, browW:4.3, wrinkle:0,    grey:0 },
  teen:   { label:'13–17 TUỔI', ryMul:0.97, eye:1.06, eyeShift:1,  nose:0.82, browW:4.8, wrinkle:0,    grey:0 },
  young:  { label:'18–30 TUỔI', ryMul:1.01, eye:1.02, eyeShift:0,  nose:0.94, browW:5.3, wrinkle:0,    grey:0 },
  adult:  { label:'30–45 TUỔI', ryMul:1.04, eye:0.97, eyeShift:-1, nose:1.00, browW:5.6, wrinkle:0.14, grey:0 },
  middle: { label:'45–60 TUỔI', ryMul:1.06, eye:0.92, eyeShift:-2, nose:1.06, browW:5.4, wrinkle:0.46, grey:28 },
  old:    { label:'60–75 TUỔI', ryMul:1.08, eye:0.86, eyeShift:-2, nose:1.14, browW:5.0, wrinkle:0.95, grey:64 },
  senior: { label:'75+ TUỔI',   ryMul:1.10, eye:0.80, eyeShift:-3, nose:1.22, browW:4.6, wrinkle:1.25, grey:88 },
};

/** Điều chỉnh nhẹ tỷ lệ khung mặt cho nữ giới (hàm mềm & cằm thon thanh hơn) */
const effShape = (sh: ShapeDef, female: boolean): ShapeDef => {
  if (!female) return sh;
  return { ...sh, j: sh.flat ? sh.j * 0.94 : sh.j * 0.90, ch: sh.flat ? sh.ch * 0.88 : sh.ch * 0.84 };
};

const buildHead = (rx: number, ry: number, sh: ShapeDef): string => {
  const { t, c, j, ch, cy } = sh;
  const topY = -ry, browY = -ry * 0.16, cheekY = ry * 0.18, jawY = ry * 0.65, chinSideY = ry * 0.90;
  let lower: string;
  if (sh.flat) {
    lower = `C ${n(rx * c)} ${n(cheekY)} ${n(rx * j)} ${n(jawY * 0.84)} ${n(rx * j)} ${n(jawY)}
      L ${n(rx * ch)} ${n(chinSideY)}
      Q ${n(rx * ch * 0.55)} ${n(ry * cy)} 0 ${n(ry * cy)}
      Q ${n(-rx * ch * 0.55)} ${n(ry * cy)} ${n(-rx * ch)} ${n(chinSideY)}
      L ${n(-rx * j)} ${n(jawY)}
      C ${n(-rx * j)} ${n(jawY * 0.84)} ${n(-rx * c)} ${n(cheekY)} ${n(-rx * t)} ${n(browY)} Z`;
  } else if (sh.pt) {
    lower = `C ${n(rx * c)} ${n(cheekY)} ${n(rx * j * 1.04)} ${n(jawY * 0.86)} ${n(rx * ch * 1.35)} ${n(chinSideY * 0.92)}
      Q ${n(rx * ch * 0.6)} ${n(ry * cy)} 0 ${n(ry * cy)}
      Q ${n(-rx * ch * 0.6)} ${n(ry * cy)} ${n(-rx * ch * 1.35)} ${n(chinSideY * 0.92)}
      C ${n(-rx * j * 1.04)} ${n(jawY * 0.86)} ${n(-rx * c)} ${n(cheekY)} ${n(-rx * t)} ${n(browY)} Z`;
  } else {
    lower = `C ${n(rx * c)} ${n(cheekY)} ${n(rx * j)} ${n(jawY)} ${n(rx * ch)} ${n(chinSideY)}
      Q ${n(rx * ch * 0.5)} ${n(ry * cy)} 0 ${n(ry * cy)}
      Q ${n(-rx * ch * 0.5)} ${n(ry * cy)} ${n(-rx * ch)} ${n(chinSideY)}
      C ${n(-rx * j)} ${n(jawY)} ${n(-rx * c)} ${n(cheekY)} ${n(-rx * t)} ${n(browY)} Z`;
  }
  return `M ${n(-rx * t)} ${n(browY)}
    C ${n(-rx * t)} ${n(-ry * 0.82)} ${n(-rx * 0.62 * t)} ${n(topY)} 0 ${n(topY)}
    C ${n(rx * 0.62 * t)} ${n(topY)} ${n(rx * t)} ${n(-ry * 0.82)} ${n(rx * t)} ${n(browY)} ${lower}`;
};

const buildHead3Q = (rx: number, ry: number, sh: ShapeDef): string => {
  const { t, c, j, ch, cy } = sh;
  const chinX = rx * 0.22;
  return `M ${n(-rx * t * 0.96)} ${n(-ry * 0.14)}
    C ${n(-rx * t * 0.96)} ${n(-ry * 0.82)} ${n(-rx * 0.58)} ${n(-ry)} ${n(rx * 0.06)} ${n(-ry)}
    C ${n(rx * 0.64)} ${n(-ry)} ${n(rx * 0.84 * t)} ${n(-ry * 0.72)} ${n(rx * 0.80 * t)} ${n(-ry * 0.18)}
    C ${n(rx * 0.72)} ${n(-ry * 0.04)} ${n(rx * 0.84 * c)} ${n(ry * 0.16)} ${n(rx * 0.78 * c)} ${n(ry * 0.34)}
    C ${n(rx * 0.72 * j)} ${n(ry * 0.68)} ${n(chinX + rx * ch * 0.65)} ${n(ry * 0.92)} ${n(chinX)} ${n(ry * cy)}
    C ${n(chinX - rx * ch * 0.9)} ${n(ry * 0.96)} ${n(-rx * j * 0.92)} ${n(ry * 0.74)} ${n(-rx * c * 0.96)} ${n(ry * 0.36)}
    C ${n(-rx * t * 0.98)} ${n(ry * 0.14)} ${n(-rx * t * 0.96)} ${n(-ry * 0.02)} ${n(-rx * t * 0.96)} ${n(-ry * 0.14)} Z`;
};

const buildHeadProfile = (rx: number, ry: number, eyeY: number, noseY: number, mY: number, female: boolean): string => {
  const browY = eyeY - 18;
  const noseOut = female ? 0.98 : 1.05;
  const browOut = female ? 0.80 : 0.85;
  const bridgeIn = female ? 0.73 : 0.78;
  return `M ${n(-rx * 0.98)} ${n(-ry * 0.18)}
    C ${n(-rx * 1.02)} ${n(-ry * 0.78)} ${n(-rx * 0.55)} ${n(-ry)} ${n(rx * 0.12)} ${n(-ry)}
    C ${n(rx * 0.56)} ${n(-ry)} ${n(rx * 0.76)} ${n(-ry * 0.74)} ${n(rx * 0.79)} ${n(-ry * 0.36)}
    L ${n(rx * browOut)} ${n(browY)}
    Q ${n(rx * bridgeIn)} ${n(eyeY)} ${n(rx * 0.80)} ${n(eyeY + 8)}
    Q ${n(rx * 0.94)} ${n((eyeY + noseY) * 0.58)} ${n(rx * noseOut)} ${n(noseY - 3)}
    Q ${n(rx * (noseOut + 0.02))} ${n(noseY + 5)} ${n(rx * 0.84)} ${n(noseY + 7)}
    L ${n(rx * 0.88)} ${n(mY - 6)}
    Q ${n(rx * 0.82)} ${n(mY - 2)} ${n(rx * 0.80)} ${n(mY)}
    Q ${n(rx * 0.83)} ${n(mY + 3)} ${n(rx * 0.86)} ${n(mY + 7)}
    Q ${n(rx * 0.78)} ${n(mY + 15)} ${n(rx * 0.83)} ${n(ry * 0.88)}
    Q ${n(rx * 0.80)} ${n(ry * 0.99)} ${n(rx * 0.42)} ${n(ry * 0.95)}
    C ${n(rx * 0.12)} ${n(ry * 0.86)} ${n(-rx * 0.10)} ${n(ry * 0.66)} ${n(-rx * 0.22)} ${n(ry * 0.48)}
    L ${n(-rx * 0.52)} ${n(ry * 0.62)}
    C ${n(-rx * 0.78)} ${n(ry * 0.40)} ${n(-rx * 0.96)} ${n(ry * 0.12)} ${n(-rx * 0.98)} ${n(-ry * 0.18)} Z`;
};

// TÓC 2 LỚP: hairBackSVG (sau tai/cổ/hàm) + hairFrontSVG (mái/ngôi/tóc mai/bóng).
const hairBounds = (rx: number, tRx: number, view: string) => {
  const offX = view === 'threequarter' ? rx * 0.10 : 0;
  const wL = view === 'threequarter' ? tRx * 1.02 : tRx;
  const wR = view === 'threequarter' ? tRx * 0.84 : tRx;
  return { offX, wL, wR };
};

// Tóc nam 1 khối phồng: nhô khỏi đỉnh sọ, nở rộng thái dương, 2-3 lọn chải lệch ở đỉnh,
// tóc mai ôm xuống ngang giữa tai, mái lệch bất đối xứng (chừa trán trái cho vết cắt đỏ).
const maleVolumeMass = (rx: number, ry: number, sideW: number, peak: number): string => {
  const sx = Math.max(sideW * 1.08, rx * 1.14);
  const sy = ry * 0.05;
  const dip = ry * 0.04;
  return `M ${n(-sx)} ${n(sy)}
    C ${n(-sx - rx * 0.04)} ${n(-ry * 0.68)} ${n(-rx * 0.88)} ${n(peak + dip * 2.2)} ${n(-rx * 0.56)} ${n(peak + dip)}
    C ${n(-rx * 0.36)} ${n(peak - dip * 0.8)} ${n(-rx * 0.22)} ${n(peak + dip * 0.4)} ${n(-rx * 0.06)} ${n(peak)}
    C ${n(rx * 0.12)} ${n(peak - dip * 0.8)} ${n(rx * 0.28)} ${n(peak + dip * 0.6)} ${n(rx * 0.46)} ${n(peak + dip * 0.3)}
    C ${n(rx * 0.82)} ${n(peak + dip * 1.4)} ${n(sx + rx * 0.04)} ${n(-ry * 0.68)} ${n(sx)} ${n(sy)}
    L ${n(sx - rx * 0.07)} ${n(sy)}
    Q ${n(sx - rx * 0.15)} ${n(sy - ry * 0.03)} ${n(sx - rx * 0.19)} ${n(-ry * 0.16)}
    Q ${n(rx * 0.72)} ${n(-ry * 0.34)} ${n(rx * 0.44)} ${n(-ry * 0.36)}
    Q ${n(rx * 0.28)} ${n(-ry * 0.20)} ${n(rx * 0.16)} ${n(-ry * 0.40)}
    Q ${n(rx * 0.04)} ${n(-ry * 0.58)} ${n(-rx * 0.14)} ${n(-ry * 0.58)}
    Q ${n(-rx * 0.40)} ${n(-ry * 0.56)} ${n(-rx * 0.58)} ${n(-ry * 0.40)}
    Q ${n(-sx + rx * 0.12)} ${n(-ry * 0.28)} ${n(-sx + rx * 0.07)} ${n(-ry * 0.14)} Z`;
};

const maleVolumeRim = (rx: number, ry: number, sideW: number, peak: number): string => {
  const sx = Math.max(sideW * 1.08, rx * 1.14);
  const dip = ry * 0.04;
  return `M ${n(-sx * 0.94)} ${n(-ry * 0.48)}
    C ${n(-rx * 0.84)} ${n(peak + dip * 2.4)} ${n(-rx * 0.42)} ${n(peak - dip * 0.2)} ${n(-rx * 0.06)} ${n(peak + dip * 0.3)}
    C ${n(rx * 0.26)} ${n(peak - dip * 0.2)} ${n(rx * 0.78)} ${n(peak + dip * 1.8)} ${n(sx * 0.94)} ${n(-ry * 0.48)}`;
};

const hairBackSVG = (style: string, rx: number, ry: number, tRx: number, hair: string, hairShade: string, hairLite: string, view: string): string => {
  if (style === 'bald' || style === 'buzz' || style === 'receding') return '';
  const { offX, wL, wR } = hairBounds(rx, tRx, view);

  if (view === 'profile') {
    const B: string[] = [];
    const longBack = ['long', 'wavy', 'lob', 'halfUp', 'curlyLong'].includes(style);
    if (style === 'afro') return `<circle cx="${n(-rx * 0.18)}" cy="${n(-ry * 0.36)}" r="${n(rx * 1.10)}" fill="${hairShade}"/>`;
    if (style === 'pony') {
      B.push(`<path d="M ${n(-rx * 0.98)} ${n(-ry * 0.34)} Q ${n(-rx * 1.56)} ${n(-ry * 0.08)} ${n(-rx * 1.38)} ${n(ry * 0.84)}
        Q ${n(-rx * 1.12)} ${n(ry * 0.60)} ${n(-rx * 1.06)} ${n(ry * 0.12)} Z" fill="${hairShade}"/>
        <ellipse cx="${n(-rx * 0.96)}" cy="${n(-ry * 0.34)}" rx="8" ry="11" fill="${shade(hair, -45)}"/>`);
    }
    if (style === 'bun' || style === 'updo') {
      const bx = -rx * 0.72, by = style === 'updo' ? -ry * 0.92 : -ry * 0.74;
      B.push(`<circle cx="${n(bx)}" cy="${n(by)}" r="${n(rx * 0.34)}" fill="${hairShade}"/>
        <circle cx="${n(bx - 3)}" cy="${n(by - 3)}" r="${n(rx * 0.28)}" fill="${hair}"/>`);
    }
    if (longBack) {
      B.push(`<path d="M ${n(-rx * 0.35)} ${n(-ry - 12)} C ${n(-rx * 0.96)} ${n(-ry - 6)} ${n(-rx * 1.22)} ${n(-ry * 0.42)} ${n(-rx * 1.18)} ${n(ry * 0.25)}
        L ${n(-rx * 1.14)} ${n(ry * 1.20)} Q ${n(-rx * 0.65)} ${n(ry * 1.28)} ${n(-rx * 0.32)} ${n(ry * 1.04)}
        L ${n(-rx * 0.24)} ${n(ry * 0.30)} Z" fill="${hairShade}"/>`);
    }
    return B.join('');
  }

  const B: string[] = [];
  // Đỉnh sọ nền mềm mại
  B.push(`<path d="M ${n(-wL * 1.08)} ${n(-ry * 0.06)}
    C ${n(-wL * 1.16)} ${n(-ry * 0.74)} ${n(-wL * 0.68)} ${n(-ry - 18)} ${n(offX)} ${n(-ry - 22)}
    C ${n(wR * 0.68)} ${n(-ry - 18)} ${n(wR * 1.16)} ${n(-ry * 0.74)} ${n(wR * 1.08)} ${n(-ry * 0.06)}
    L ${n(wR * 0.92)} ${n(ry * 0.20)} L ${n(-wL * 0.92)} ${n(ry * 0.20)} Z" fill="${hairShade}"/>`);

  switch (style) {
    case 'long':
    case 'fringe':
      B.push(`<path d="M ${n(-wL * 1.08)} ${n(-ry * 0.10)}
        C ${n(-wL * 1.24)} ${n(ry * 0.36)} ${n(-wL * 1.24)} ${n(ry * 0.92)} ${n(-wL * 1.12)} ${n(ry * 1.28)}
        Q ${n(-wL * 0.72)} ${n(ry * 1.38)} ${n(-wL * 0.36)} ${n(ry * 1.26)}
        L ${n(wR * 0.36)} ${n(ry * 1.26)}
        Q ${n(wR * 0.72)} ${n(ry * 1.38)} ${n(wR * 1.12)} ${n(ry * 1.28)}
        C ${n(wR * 1.24)} ${n(ry * 0.92)} ${n(wR * 1.24)} ${n(ry * 0.36)} ${n(wR * 1.08)} ${n(-ry * 0.10)} Z"
        fill="${hairShade}"/>
        <path d="M ${n(-wL * 0.98)} ${n(ry * 0.30)} Q ${n(-wL * 1.08)} ${n(ry * 0.80)} ${n(-wL * 0.94)} ${n(ry * 1.18)}
          M ${n(wR * 0.98)} ${n(ry * 0.30)} Q ${n(wR * 1.08)} ${n(ry * 0.80)} ${n(wR * 0.94)} ${n(ry * 1.18)}"
          fill="none" stroke="${hairLite}" stroke-width="3" opacity="0.22" stroke-linecap="round"/>`);
      break;
    case 'wavy':
    case 'halfUp':
      if (style === 'halfUp') {
        B.push(`<circle cx="${n(offX)}" cy="${n(-ry - 22)}" r="${n(rx * 0.28)}" fill="${hairShade}"/>
          <path d="M ${n(offX - rx * 0.24)} ${n(-ry - 24)} Q ${n(offX)} ${n(-ry - 46)} ${n(offX + rx * 0.24)} ${n(-ry - 24)}"
            fill="none" stroke="${hairLite}" stroke-width="3" opacity="0.45" stroke-linecap="round"/>
          <circle cx="${n(offX)}" cy="${n(-ry - 24)}" r="${n(rx * 0.24)}" fill="${hair}"/>`);
      }
      B.push(`<path d="M ${n(-wL * 1.08)} ${n(-ry * 0.08)}
        C ${n(-wL * 1.28)} ${n(ry * 0.24)} ${n(-wL * 1.10)} ${n(ry * 0.56)} ${n(-wL * 1.24)} ${n(ry * 0.88)}
        C ${n(-wL * 1.32)} ${n(ry * 1.12)} ${n(-wL * 1.06)} ${n(ry * 1.30)} ${n(-wL * 0.82)} ${n(ry * 1.28)}
        Q ${n(-wL * 0.50)} ${n(ry * 1.32)} ${n(-wL * 0.34)} ${n(ry * 1.22)}
        L ${n(wR * 0.34)} ${n(ry * 1.22)}
        Q ${n(wR * 0.50)} ${n(ry * 1.32)} ${n(wR * 0.82)} ${n(ry * 1.28)}
        C ${n(wR * 1.06)} ${n(ry * 1.30)} ${n(wR * 1.32)} ${n(ry * 1.12)} ${n(wR * 1.24)} ${n(ry * 0.88)}
        C ${n(wR * 1.10)} ${n(ry * 0.56)} ${n(wR * 1.28)} ${n(ry * 0.24)} ${n(wR * 1.08)} ${n(-ry * 0.08)} Z"
        fill="${hairShade}"/>`);
      break;
    case 'bob':
      B.push(`<path d="M ${n(-wL * 1.08)} ${n(-ry * 0.10)}
        C ${n(-wL * 1.22)} ${n(ry * 0.28)} ${n(-wL * 1.20)} ${n(ry * 0.68)} ${n(-wL * 0.90)} ${n(ry * 0.86)}
        L ${n(wR * 0.90)} ${n(ry * 0.86)}
        C ${n(wR * 1.20)} ${n(ry * 0.68)} ${n(wR * 1.22)} ${n(ry * 0.28)} ${n(wR * 1.08)} ${n(-ry * 0.10)} Z"
        fill="${hairShade}"/>`);
      break;
    case 'lob':
      B.push(`<path d="M ${n(-wL * 1.08)} ${n(-ry * 0.10)}
        C ${n(-wL * 1.22)} ${n(ry * 0.34)} ${n(-wL * 1.22)} ${n(ry * 0.94)} ${n(-wL * 1.02)} ${n(ry * 1.14)}
        Q ${n(-wL * 0.66)} ${n(ry * 1.22)} ${n(-wL * 0.38)} ${n(ry * 1.12)}
        L ${n(wR * 0.38)} ${n(ry * 1.12)}
        Q ${n(wR * 0.66)} ${n(ry * 1.22)} ${n(wR * 1.02)} ${n(ry * 1.14)}
        C ${n(wR * 1.22)} ${n(ry * 0.94)} ${n(wR * 1.22)} ${n(ry * 0.34)} ${n(wR * 1.08)} ${n(-ry * 0.10)} Z"
        fill="${hairShade}"/>`);
      break;
    case 'shag':
      B.push(`<path d="M ${n(-wL * 1.08)} ${n(-ry * 0.10)}
        L ${n(-wL * 1.22)} ${n(ry * 0.42)} L ${n(-wL * 1.06)} ${n(ry * 0.48)}
        L ${n(-wL * 1.26)} ${n(ry * 0.86)} L ${n(-wL * 0.94)} ${n(ry * 0.88)}
        L ${n(-wL * 1.06)} ${n(ry * 1.12)} L ${n(-wL * 0.48)} ${n(ry * 1.04)}
        L ${n(wR * 0.48)} ${n(ry * 1.04)} L ${n(wR * 1.06)} ${n(ry * 1.12)}
        L ${n(wR * 0.94)} ${n(ry * 0.88)} L ${n(wR * 1.26)} ${n(ry * 0.86)}
        L ${n(wR * 1.06)} ${n(ry * 0.48)} L ${n(wR * 1.22)} ${n(ry * 0.42)}
        L ${n(wR * 1.08)} ${n(-ry * 0.10)} Z" fill="${hairShade}"/>`);
      break;
    case 'pony':
      B.push(`<path d="M ${n(wR * 0.62)} ${n(-ry * 0.72)}
        C ${n(wR * 1.38)} ${n(-ry * 0.62)} ${n(wR * 1.56)} ${n(ry * 0.12)} ${n(wR * 1.36)} ${n(ry * 0.94)}
        C ${n(wR * 1.18)} ${n(ry * 0.86)} ${n(wR * 1.06)} ${n(ry * 0.56)} ${n(wR * 1.10)} ${n(ry * 0.10)}
        Q ${n(wR * 1.02)} ${n(-ry * 0.34)} ${n(wR * 0.68)} ${n(-ry * 0.50)} Z" fill="${hairShade}"/>
        <path d="M ${n(wR * 1.18)} ${n(-ry * 0.20)} Q ${n(wR * 1.42)} ${n(ry * 0.25)} ${n(wR * 1.32)} ${n(ry * 0.78)}"
          fill="none" stroke="${hairLite}" stroke-width="3" opacity="0.34" stroke-linecap="round"/>
        <ellipse cx="${n(wR * 0.82)}" cy="${n(-ry * 0.58)}" rx="9" ry="7" transform="rotate(28 ${n(wR * 0.82)} ${n(-ry * 0.58)})" fill="${shade(hair, -48)}"/>`);
      break;
    case 'bun':
      B.push(`<circle cx="${n(offX)}" cy="${n(-ry - 26)}" r="${n(rx * 0.34)}" fill="${hairShade}"/>
        <circle cx="${n(offX - 2)}" cy="${n(-ry - 28)}" r="${n(rx * 0.30)}" fill="${hair}"/>
        <path d="M ${n(offX - rx * 0.22)} ${n(-ry - 32)} Q ${n(offX)} ${n(-ry - 50)} ${n(offX + rx * 0.22)} ${n(-ry - 32)}"
          fill="none" stroke="${hairLite}" stroke-width="3" opacity="0.48" stroke-linecap="round"/>
        <path d="M ${n(offX - rx * 0.26)} ${n(-ry - 8)} Q ${n(offX)} ${n(-ry - 2)} ${n(offX + rx * 0.26)} ${n(-ry - 8)}"
          fill="none" stroke="${shade(hair, -45)}" stroke-width="4" stroke-linecap="round"/>`);
      break;
    case 'updo':
      B.push(`<ellipse cx="${n(offX)}" cy="${n(-ry - 28)}" rx="${n(rx * 0.36)}" ry="${n(rx * 0.30)}" fill="${hairShade}"/>
        <ellipse cx="${n(offX + 2)}" cy="${n(-ry - 30)}" rx="${n(rx * 0.31)}" ry="${n(rx * 0.25)}" fill="${hair}"/>
        <path d="M ${n(offX - rx * 0.24)} ${n(-ry - 32)} Q ${n(offX)} ${n(-ry - 46)} ${n(offX + rx * 0.24)} ${n(-ry - 30)}
          M ${n(offX - rx * 0.20)} ${n(-ry - 20)} Q ${n(offX)} ${n(-ry - 30)} ${n(offX + rx * 0.22)} ${n(-ry - 18)}"
          fill="none" stroke="${hairLite}" stroke-width="2.4" opacity="0.45" stroke-linecap="round"/>`);
      break;
    case 'bunches':
      B.push(`<circle cx="${n(-wL * 0.96)}" cy="${n(-ry * 0.62)}" r="${n(rx * 0.30)}" fill="${hairShade}"/>
        <circle cx="${n(-wL * 0.96)}" cy="${n(-ry * 0.64)}" r="${n(rx * 0.26)}" fill="${hair}"/>
        <circle cx="${n(wR * 0.96)}" cy="${n(-ry * 0.62)}" r="${n(rx * 0.30)}" fill="${hairShade}"/>
        <circle cx="${n(wR * 0.96)}" cy="${n(-ry * 0.64)}" r="${n(rx * 0.26)}" fill="${hair}"/>`);
      break;
    case 'twintails':
      B.push(`<path d="M ${n(-wL * 0.96)} ${n(-ry * 0.44)}
        C ${n(-wL * 1.66)} ${n(-ry * 0.24)} ${n(-wL * 1.68)} ${n(ry * 0.56)} ${n(-wL * 1.44)} ${n(ry * 1.24)}
        Q ${n(-wL * 1.18)} ${n(ry * 1.04)} ${n(-wL * 1.14)} ${n(ry * 0.44)}
        Q ${n(-wL * 1.16)} ${n(-ry * 0.06)} ${n(-wL * 0.96)} ${n(-ry * 0.28)} Z" fill="${hairShade}"/>
        <path d="M ${n(wR * 0.96)} ${n(-ry * 0.44)}
        C ${n(wR * 1.66)} ${n(-ry * 0.24)} ${n(wR * 1.68)} ${n(ry * 0.56)} ${n(wR * 1.44)} ${n(ry * 1.24)}
        Q ${n(wR * 1.18)} ${n(ry * 1.04)} ${n(wR * 1.14)} ${n(ry * 0.44)}
        Q ${n(wR * 1.16)} ${n(-ry * 0.06)} ${n(wR * 0.96)} ${n(-ry * 0.28)} Z" fill="${hairShade}"/>
        <ellipse cx="${n(-wL * 0.98)}" cy="${n(-ry * 0.40)}" rx="8" ry="10" fill="${shade(hair, -45)}"/>
        <ellipse cx="${n(wR * 0.98)}" cy="${n(-ry * 0.40)}" rx="8" ry="10" fill="${shade(hair, -45)}"/>`);
      break;
    case 'curlyLong': {
      B.push(`<path d="M ${n(-wL * 1.08)} ${n(-ry * 0.12)} L ${n(-wL * 1.20)} ${n(ry * 1.12)} L ${n(wR * 1.20)} ${n(ry * 1.12)} L ${n(wR * 1.08)} ${n(-ry * 0.12)} Z" fill="${hairShade}"/>`);
      for (const side of [-1, 1]) {
        const w = side < 0 ? wL : wR;
        for (let k = 0; k < 5; k++) {
          const cy = -ry * 0.08 + k * (ry * 0.30);
          const cx = side * (w * 1.08 + (k % 2 ? 12 : 2));
          B.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(rx * 0.22)}" fill="${k % 2 ? hair : hairShade}"/>`);
        }
      }
      break;
    }
    case 'afro': {
      B.push(`<circle cx="${n(offX)}" cy="${n(-ry * 0.50)}" r="${n(rx * 1.18)}" fill="${hairShade}"/>`);
      for (let a = -110; a <= 110; a += 22) {
        const X = offX + Math.sin(rad(a)) * rx * 1.12;
        const Y = -ry * 0.50 - Math.cos(rad(a)) * rx * 1.04;
        B.push(`<circle cx="${n(X)}" cy="${n(Y)}" r="${n(rx * 0.27)}" fill="${hair}"/>`);
      }
      break;
    }
    case 'braid': {
      for (const side of [-1, 1]) {
        const w = side < 0 ? wL : wR;
        for (let k = 0; k < 5; k++) {
          const y = ry * 0.12 + k * (ry * 0.23);
          const x = side * (w * 0.96 + (k % 2 ? 3 : -2));
          B.push(`<path d="M ${n(x)} ${n(y - 11)} Q ${n(x + side * 14)} ${n(y)} ${n(x)} ${n(y + 13)} Q ${n(x - side * 14)} ${n(y)} ${n(x)} ${n(y - 11)} Z"
            fill="${k % 2 ? hair : hairShade}" stroke="${shade(hair, -40)}" stroke-width="1"/>`);
        }
        const tipY = ry * 1.24;
        B.push(`<ellipse cx="${n(side * w * 0.96)}" cy="${n(tipY - 8)}" rx="5" ry="3" fill="${shade(hair, -45)}"/>
          <path d="M ${n(side * w * 0.96 - 4)} ${n(tipY - 6)} L ${n(side * w * 0.96)} ${n(tipY + 12)} L ${n(side * w * 0.96 + 4)} ${n(tipY - 6)} Z" fill="${hair}"/>`);
      }
      break;
    }
  }
  return B.join('');
};

const hairFrontSVG = (style: string, rx: number, ry: number, tRx: number, hair: string, hairShade: string, hairLite: string, view: string): string => {
  const { offX, wL, wR } = hairBounds(rx, tRx, view);
  const F: string[] = [];

  if (view === 'profile') {
    if (style === 'bald') {
      return `<path d="M ${n(-rx * 0.45)} ${n(-ry * 0.76)} Q ${n(rx * 0.1)} ${n(-ry * 0.88)} ${n(rx * 0.48)} ${n(-ry * 0.68)}"
        stroke="${hairLite}" stroke-width="3.5" fill="none" opacity="0.35" stroke-linecap="round"/>`;
    }
    const swept = ['long', 'wavy', 'bob', 'lob', 'sideSwept', 'pixie', 'slick'].includes(style);
    F.push(`<path d="M ${n(rx * 0.76)} ${n(-ry * 0.44)}
      C ${n(rx * 0.82)} ${n(-ry * 0.92)} ${n(rx * 0.35)} ${n(-ry - 14)} ${n(-rx * 0.28)} ${n(-ry - 12)}
      C ${n(-rx * 0.88)} ${n(-ry - 8)} ${n(-rx * 1.10)} ${n(-ry * 0.48)} ${n(-rx * 1.04)} ${n(ry * 0.12)}
      L ${n(-rx * 0.64)} ${n(ry * 0.52)}
      Q ${n(-rx * 0.42)} ${n(ry * 0.24)} ${n(-rx * 0.28)} ${n(ry * 0.08)}
      Q ${n(-rx * 0.16)} ${n(-ry * 0.08)} ${n(-rx * 0.06)} ${n(ry * 0.02)}
      L ${n(rx * 0.02)} ${n(-ry * 0.24)}
      Q ${n(rx * 0.38)} ${n(-ry * 0.46)} ${n(rx * 0.76)} ${n(-ry * 0.44)} Z" fill="${hair}"/>`);
    if (swept) {
      F.push(`<path d="M ${n(rx * 0.42)} ${n(-ry * 0.58)} Q ${n(rx * 0.54)} ${n(-ry * 0.14)} ${n(rx * 0.24)} ${n(ry * 0.30)}
        Q ${n(rx * 0.14)} ${n(-ry * 0.04)} ${n(rx * 0.14)} ${n(-ry * 0.44)} Z" fill="${hairShade}"/>`);
    }
    F.push(`<path d="M ${n(-rx * 0.58)} ${n(-ry * 0.68)} Q ${n(-rx * 0.08)} ${n(-ry * 0.92)} ${n(rx * 0.44)} ${n(-ry * 0.66)}"
      fill="none" stroke="${hairLite}" stroke-width="3.2" opacity="0.38" stroke-linecap="round"/>`);
    return F.join('');
  }

  // Khối mái rẽ ngôi mềm (dùng chung cho đa số kiểu tóc nữ & tóc trung bình)
  const partedCrown = (partBias = 0.08, withWisps = true): string => {
    const px = offX + rx * partBias;
    return `
      <path d="M ${n(-wL * 1.04)} ${n(-ry * 0.06)}
        C ${n(-wL * 1.08)} ${n(-ry * 0.72)} ${n(-wL * 0.64)} ${n(-ry - 14)} ${n(offX)} ${n(-ry - 16)}
        C ${n(wR * 0.64)} ${n(-ry - 14)} ${n(wR * 1.08)} ${n(-ry * 0.72)} ${n(wR * 1.04)} ${n(-ry * 0.06)}
        Q ${n(wR * 0.92)} ${n(-ry * 0.38)} ${n(px + rx * 0.08)} ${n(-ry * 0.64)}
        Q ${n(px)} ${n(-ry * 0.56)} ${n(px - rx * 0.06)} ${n(-ry * 0.64)}
        Q ${n(-wL * 0.92)} ${n(-ry * 0.38)} ${n(-wL * 1.04)} ${n(-ry * 0.06)} Z" fill="${hair}"/>
      ${withWisps ? `
        <path d="M ${n(-wL * 1.02)} ${n(-ry * 0.22)} Q ${n(-wL * 0.90)} ${n(ry * 0.10)} ${n(-wL * 0.76)} ${n(ry * 0.36)}
          Q ${n(-wL * 0.94)} ${n(ry * 0.22)} ${n(-wL * 1.06)} ${n(-ry * 0.04)} Z" fill="${hair}"/>
        <path d="M ${n(wR * 1.02)} ${n(-ry * 0.22)} Q ${n(wR * 0.90)} ${n(ry * 0.10)} ${n(wR * 0.76)} ${n(ry * 0.36)}
          Q ${n(wR * 0.94)} ${n(ry * 0.22)} ${n(wR * 1.06)} ${n(-ry * 0.04)} Z" fill="${hair}"/>` : ''}
      <path d="M ${n(-wL * 0.62)} ${n(-ry * 0.72)} Q ${n(px)} ${n(-ry * 0.88)} ${n(wR * 0.62)} ${n(-ry * 0.72)}"
        fill="none" stroke="${hairLite}" stroke-width="3.6" opacity="0.38" stroke-linecap="round"/>`;
  };

  // Tóc mái nam 1 khối phồng (không sợi rời), đỉnh lượn 2-3 lọn, mái lệch, tóc mai ôm tai.
  const menCrown = (topY: number, messy = false): string => {
    const peak = Math.min(topY, -ry * 1.22);
    const sideW = Math.max(wL, wR);
    const spikes = messy ? `<path d="M ${n(-rx * 0.34)} ${n(peak + ry * 0.02)} q -4 -14 6 -17 q -3 10 3 15 Z
      M ${n(rx * 0.02)} ${n(peak - ry * 0.01)} q 5 -15 15 -13 q -10 8 -7 15 Z
      M ${n(rx * 0.38)} ${n(peak + ry * 0.03)} q 8 -12 16 -7 q -10 4 -11 11 Z" fill="${hair}"/>` : '';
    return `<g transform="translate(${n(offX)} 0)">
      <path d="${maleVolumeMass(rx, ry, sideW, peak)}" fill="${hair}"/>
      ${spikes}
      <path d="${maleVolumeRim(rx, ry, sideW, peak)}" fill="none" stroke="${hairLite}" stroke-width="2.4" opacity="0.30" stroke-linecap="round"/>
    </g>`;
  };

  // Tóc mái bằng/thưa mềm (cho fringe, bowl, bob, twintails)
  const softBangs = (seeThrough = true): string => `
    <path d="M ${n(-wL * 0.98)} ${n(-ry * 0.14)}
      C ${n(-wL * 1.02)} ${n(-ry * 0.72)} ${n(-wL * 0.58)} ${n(-ry - 12)} ${n(offX)} ${n(-ry - 12)}
      C ${n(wR * 0.58)} ${n(-ry - 12)} ${n(wR * 1.02)} ${n(-ry * 0.72)} ${n(wR * 0.98)} ${n(-ry * 0.14)}
      Q ${n(wR * 0.80)} ${n(-ry * 0.26)} ${n(wR * 0.56)} ${n(-ry * 0.24)}
      Q ${n(offX + rx * 0.24)} ${n(-ry * 0.20)} ${n(offX + rx * 0.08)} ${n(-ry * 0.32)}
      Q ${n(offX)} ${n(-ry * 0.20)} ${n(offX - rx * 0.14)} ${n(-ry * 0.22)}
      Q ${n(-wL * 0.48)} ${n(-ry * 0.20)} ${n(-wL * 0.98)} ${n(-ry * 0.14)} Z"
      fill="${hair}" opacity="${seeThrough ? '0.94' : '1'}"/>
    <path d="M ${n(-wL * 0.54)} ${n(-ry * 0.68)} Q ${n(offX)} ${n(-ry * 0.78)} ${n(wR * 0.54)} ${n(-ry * 0.68)}"
      fill="none" stroke="${hairLite}" stroke-width="3" opacity="0.38" stroke-linecap="round"/>`;

  switch (style) {
    case 'short': F.push(menCrown(-ry - 2, false)); break;
    case 'messy':
      // menCrown mỗi có 2–3 lọn nhô lên từ đỉnh; khối cũ vẽ thêm 3 lọn ở -ry..-ry-20
      // nằm hoàn toàn BÊN TRONG khối đặc nên vô hình — bỏ để không còn path chết.
      F.push(menCrown(-ry - 10, true));
      break;
    case 'slick':
      F.push(`<path d="M ${n(-wL * 0.98)} ${n(-ry * 0.14)} Q ${n(-wL * 0.98)} ${n(-ry - 4)} ${n(offX)} ${n(-ry - 8)}
        Q ${n(wR * 0.98)} ${n(-ry - 4)} ${n(wR * 0.98)} ${n(-ry * 0.14)}
        Q ${n(wR * 0.62)} ${n(-ry * 0.56)} ${n(offX + rx * 0.14)} ${n(-ry * 0.52)}
        Q ${n(offX - rx * 0.30)} ${n(-ry * 0.60)} ${n(-wL * 0.98)} ${n(-ry * 0.14)} Z" fill="${hair}"/>
        <path d="M ${n(-rx * 0.34)} ${n(-ry - 2)} Q ${n(-rx * 0.22)} ${n(-ry * 0.72)} ${n(-rx * 0.16)} ${n(-ry * 0.54)}"
          stroke="${hairShade}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="0.55"/>
        <path d="M ${n(-wL * 0.68)} ${n(-ry * 0.58)} Q ${n(offX)} ${n(-ry * 0.78)} ${n(wR * 0.62)} ${n(-ry * 0.56)}"
          fill="none" stroke="${hairLite}" stroke-width="3.6" opacity="0.45" stroke-linecap="round"/>`);
      break;
    case 'buzz':
      F.push(`<path d="M ${n(-wL * 0.97)} ${n(-ry * 0.14)} Q ${n(-wL * 0.97)} ${n(-ry * 0.90)} 0 ${n(-ry * 0.93)}
        Q ${n(wR * 0.97)} ${n(-ry * 0.90)} ${n(wR * 0.97)} ${n(-ry * 0.14)}
        Q ${n(wR * 0.55)} ${n(-ry * 0.54)} 0 ${n(-ry * 0.58)}
        Q ${n(-wL * 0.55)} ${n(-ry * 0.54)} ${n(-wL * 0.97)} ${n(-ry * 0.14)} Z" fill="${hair}" opacity="0.88"/>
        <path d="M ${n(-wL * 0.72)} ${n(-ry * 0.58)} Q 0 ${n(-ry * 0.78)} ${n(wR * 0.72)} ${n(-ry * 0.58)}"
          fill="none" stroke="${hairLite}" stroke-width="3" opacity="0.30" stroke-linecap="round"/>`);
      break;
    case 'curly':
      F.push(partedCrown(0, false));
      for (let i = 0; i < 8; i++) {
        const u = i / 7, x = -wL * 0.88 + u * (wL + wR) * 0.88;
        const y = -ry * 0.50 - Math.sin(u * Math.PI) * ry * 0.30 + (i % 2 ? 7 : -6);
        F.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(rx * (0.17 + (i % 2) * 0.03))}" fill="${i % 2 ? hair : hairShade}"/>`);
      }
      break;
    case 'afro':
      F.push(`<path d="M ${n(-wL * 0.98)} ${n(-ry * 0.14)} Q ${n(-wL * 0.94)} ${n(-ry * 0.70)} 0 ${n(-ry * 0.70)}
        Q ${n(wR * 0.94)} ${n(-ry * 0.70)} ${n(wR * 0.98)} ${n(-ry * 0.14)}
        Q ${n(wR * 0.52)} ${n(-ry * 0.48)} 0 ${n(-ry * 0.52)}
        Q ${n(-wL * 0.52)} ${n(-ry * 0.48)} ${n(-wL * 0.98)} ${n(-ry * 0.14)} Z" fill="${hair}"/>`);
      break;
    case 'spiky': {
      let spikes = `M ${n(-wL * 0.98)} ${n(-ry * 0.16)} `;
      const pts = 7, span = wL * 0.98 + wR * 0.98;
      for (let i = 0; i < pts; i++) {
        const x0 = -wL * 0.98 + i * (span / pts), x1 = x0 + (span / pts) / 2, x2 = x0 + span / pts;
        const h = -ry - (i % 2 ? 26 : 14);
        spikes += `L ${n(x1)} ${n(h)} L ${n(x2)} ${n(-ry * 0.78)} `;
      }
      spikes += `L ${n(wR * 0.98)} ${n(-ry * 0.16)} Q 0 ${n(-ry * 0.52)} ${n(-wL * 0.98)} ${n(-ry * 0.16)} Z`;
      F.push(`<path d="${spikes}" fill="${hairShade}"/>`);
      F.push(`<path d="${spikes}" fill="${hair}" transform="translate(0 5) scale(1 0.88)"/>`);
      break;
    }
    case 'bowl': F.push(softBangs(false)); break;
    case 'receding':
      F.push(`<path d="M ${n(-wL * 0.98)} ${n(-ry * 0.14)} Q ${n(-wL)} ${n(-ry - 2)} ${n(-wL * 0.42)} ${n(-ry * 0.95)}
        Q ${n(-rx * 0.26)} ${n(-ry * 0.56)} ${n(-rx * 0.12)} ${n(-ry * 0.60)}
        Q 0 ${n(-ry * 0.38)} ${n(rx * 0.12)} ${n(-ry * 0.60)}
        Q ${n(rx * 0.26)} ${n(-ry * 0.56)} ${n(wR * 0.42)} ${n(-ry * 0.95)}
        Q ${n(wR)} ${n(-ry - 2)} ${n(wR * 0.98)} ${n(-ry * 0.14)} Q 0 ${n(-ry * 0.44)} ${n(-wL * 0.98)} ${n(-ry * 0.14)} Z" fill="${hair}"/>`);
      break;
    case 'bald':
      F.push(`<path d="M ${n(-wL * 0.56)} ${n(-ry * 0.72)} Q 0 ${n(-ry * 0.86)} ${n(wR * 0.56)} ${n(-ry * 0.72)}"
        stroke="${hairLite}" stroke-width="3.6" fill="none" opacity="0.34" stroke-linecap="round"/>`);
      break;
    case 'pixie':
      F.push(`<path d="M ${n(-wL * 1.00)} ${n(-ry * 0.14)} C ${n(-wL * 1.04)} ${n(-ry * 0.76)} ${n(-wL * 0.58)} ${n(-ry - 8)} ${n(offX)} ${n(-ry - 10)}
        C ${n(wR * 0.58)} ${n(-ry - 8)} ${n(wR * 1.04)} ${n(-ry * 0.76)} ${n(wR * 1.00)} ${n(-ry * 0.14)}
        Q ${n(wR * 0.72)} ${n(-ry * 0.36)} ${n(wR * 0.42)} ${n(-ry * 0.42)}
        Q ${n(rx * 0.12)} ${n(-ry * 0.28)} ${n(-wL * 0.38)} ${n(-ry * 0.54)}
        Q ${n(-wL * 0.76)} ${n(-ry * 0.34)} ${n(-wL * 1.00)} ${n(-ry * 0.14)} Z" fill="${hair}"/>
        <path d="M ${n(-wL * 0.42)} ${n(-ry * 0.62)} Q ${n(offX + rx * 0.14)} ${n(-ry * 0.70)} ${n(wR * 0.62)} ${n(-ry * 0.42)}"
          fill="none" stroke="${hairLite}" stroke-width="2.8" opacity="0.42" stroke-linecap="round"/>`);
      break;
    case 'fringe':
      F.push(softBangs(true));
      F.push(`<path d="M ${n(-wL * 1.02)} ${n(-ry * 0.20)} Q ${n(-wL * 0.94)} ${n(ry * 0.26)} ${n(-wL * 0.78)} ${n(ry * 0.56)}
        Q ${n(-wL * 0.98)} ${n(ry * 0.34)} ${n(-wL * 1.06)} ${n(-ry * 0.02)} Z
        M ${n(wR * 1.02)} ${n(-ry * 0.20)} Q ${n(wR * 0.94)} ${n(ry * 0.26)} ${n(wR * 0.78)} ${n(ry * 0.56)}
        Q ${n(wR * 0.98)} ${n(ry * 0.34)} ${n(wR * 1.06)} ${n(-ry * 0.02)} Z" fill="${hair}"/>`);
      break;
    case 'sideSwept':
      F.push(`<path d="M ${n(-wL * 1.02)} ${n(-ry * 0.14)} C ${n(-wL * 1.06)} ${n(-ry * 0.74)} ${n(-wL * 0.58)} ${n(-ry - 10)} ${n(offX)} ${n(-ry - 12)}
        C ${n(wR * 0.58)} ${n(-ry - 10)} ${n(wR * 1.06)} ${n(-ry * 0.74)} ${n(wR * 1.02)} ${n(-ry * 0.14)}
        Q ${n(wR * 0.84)} ${n(-ry * 0.40)} ${n(wR * 0.64)} ${n(-ry * 0.46)}
        C ${n(rx * 0.24)} ${n(-ry * 0.14)} ${n(-wL * 0.20)} ${n(ry * 0.10)} ${n(-wL * 0.86)} ${n(ry * 0.16)}
        Q ${n(-wL * 0.98)} ${n(-ry * 0.02)} ${n(-wL * 1.02)} ${n(-ry * 0.14)} Z" fill="${hair}"/>
        <path d="M ${n(-wL * 0.48)} ${n(-ry * 0.58)} Q ${n(rx * 0.16)} ${n(-ry * 0.46)} ${n(wR * 0.64)} ${n(-ry * 0.28)}"
          fill="none" stroke="${hairLite}" stroke-width="3" opacity="0.44" stroke-linecap="round"/>`);
      break;
    case 'bob':
    case 'lob':
    case 'long':
    case 'wavy':
    case 'shag':
      F.push(partedCrown(style === 'bob' ? 0.14 : 0.04, true));
      break;
    case 'pony':
    case 'bun':
    case 'halfUp':
    case 'updo':
      F.push(`<path d="M ${n(-wL * 1.00)} ${n(-ry * 0.12)}
        C ${n(-wL * 1.04)} ${n(-ry * 0.74)} ${n(-wL * 0.60)} ${n(-ry - 10)} ${n(offX)} ${n(-ry - 12)}
        C ${n(wR * 0.60)} ${n(-ry - 10)} ${n(wR * 1.04)} ${n(-ry * 0.74)} ${n(wR * 1.00)} ${n(-ry * 0.12)}
        Q ${n(wR * 0.66)} ${n(-ry * 0.52)} ${n(offX)} ${n(-ry * 0.58)}
        Q ${n(-wL * 0.66)} ${n(-ry * 0.52)} ${n(-wL * 1.00)} ${n(-ry * 0.12)} Z" fill="${hair}"/>
        <path d="M ${n(-wL * 0.96)} ${n(-ry * 0.16)} Q ${n(-wL * 0.90)} ${n(ry * 0.12)} ${n(-wL * 0.78)} ${n(ry * 0.34)}
          M ${n(wR * 0.96)} ${n(-ry * 0.16)} Q ${n(wR * 0.90)} ${n(ry * 0.12)} ${n(wR * 0.78)} ${n(ry * 0.34)}"
          fill="none" stroke="${hair}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M ${n(-wL * 0.52)} ${n(-ry * 0.72)} Q ${n(offX)} ${n(-ry * 0.86)} ${n(wR * 0.52)} ${n(-ry * 0.72)}"
          fill="none" stroke="${hairLite}" stroke-width="3.2" opacity="0.42" stroke-linecap="round"/>`);
      break;
    case 'bunches':
    case 'twintails':
      F.push(softBangs(true)); break;
    case 'braid':
    case 'curlyLong':
      F.push(partedCrown(0, true)); break;
    default:
      F.push(menCrown(-ry - 2, false));
  }
  return F.join('');
};

export type FaceOptions = {
  id?: string;
  age?: string;
  sex?: 'M' | 'F';
  expr?: string;
  view?: 'front' | 'threequarter' | 'profile' | 'close' | 'low';
  shape?: string;
  hairStyle?: string;
  glasses?: boolean;
  beard?: boolean;
  skin?: string;
  skinShade?: string;
  hair?: string;
  line?: string;
  skeleton?: boolean;
  /** false = bỏ cổ để BodyHero dùng lại cổ do body.tsx vẽ (mặc định true = khớp sheet). */
  neck?: boolean;
  /** Chế độ kinh dị đêm mưa L1 (T06): tóc khối khít sọ, đồng tử nhỏ, quầng thâm, mím môi,
   *  underlight cam từ táp-lô + rim cyan mảnh. Mặc định false => mọi shot khác giữ nguyên. */
  dread?: boolean;
};

type FaceBuild = { s: string[]; vb: string; rx: number; ry: number; tRx: number; eyeY: number; noseY: number; mY: number };

const buildFace = (o: FaceOptions = {}): FaceBuild => {
  const id = o.id || 'f';
  const age = o.age || 'young';
  const sex = o.sex || 'M';
  const female = sex === 'F';
  const expr = o.expr || 'neutral';
  const view = o.view || 'front';
  const shapeKey = o.shape || 'ideal';
  const style = o.hairStyle || (female ? 'long' : 'short');
  const glasses = !!o.glasses;
  const beard = !!o.beard;

  const skin = o.skin || '#E8B48C';
  const skinShade = o.skinShade || shade(skin, -36);
  let hair = o.hair || (female ? '#3A2620' : '#2A1C18');
  const AG = AGE_PROFILE[age] || AGE_PROFILE.young;
  if (AG.grey) hair = shade(hair, AG.grey);
  const hairShade = shade(hair, -28), hairLite = shade(hair, 24);
  const line = o.line || '#241A16';
  const iris = shade(hair, 36), pupil = shade(hair, -34);
  const sclera = '#F8F2E7', warm = '#FFE7C2';
  const dread = !!o.dread;
  // RED QUARANTINE: một màu máu duy nhất, chỉ dùng cho sẹo trán + rách da tay trong chế độ dread.
  const bloodRed = '#B3261E';
  const rimCyan = '#A9D8F5';

  const baseSh = SHAPES[shapeKey] || SHAPES.ideal;
  const sh = effShape(baseSh, female && age !== 'toddler');
  const rx = 94;
  const ry = 122 * sh.ryMul * AG.ryMul;
  const tRx = rx * sh.t;

  const isLow = view === 'low';
  const lowShift = isLow ? -12 : 0;
  const eyeY = -4 + AG.eyeShift + lowShift;
  const noseY = ry * 0.26 + AG.eyeShift * 0.4 + lowShift * 0.8;
  const mY = ry * 0.49 + lowShift * 0.5;

  const femEyeBoost = female ? 1.07 : 1.0;
  const eyeCX = rx * 0.38;
  const eyeRX = rx * 0.18 * clamp(AG.eye, 0.84, 1.14);
  const eyeRY = eyeRX * 0.58 * clamp(AG.eye, 0.82, 1.18) * femEyeBoost;
  const browW = Math.max(2.6, AG.browW + (female ? -1.4 : 0.4));
  const nose = (female ? 0.76 : 1.0) * AG.nose;

  const headPath = view === 'profile'
    ? buildHeadProfile(rx, ry, eyeY, noseY, mY, female)
    : view === 'threequarter'
      ? buildHead3Q(rx, ry, sh)
      : buildHead(rx, ry, sh);

  const s: string[] = [];
  s.push(`<defs>
    <linearGradient id="${id}sh" x1="12%" y1="8%" x2="92%" y2="95%">
      <stop offset="0" stop-color="${skin}" stop-opacity="0"/>
      <stop offset="56%" stop-color="${shade(skin, -60)}" stop-opacity="0.09"/>
      <stop offset="100%" stop-color="${shade(skin, -78)}" stop-opacity="0.34"/>
    </linearGradient>
    <radialGradient id="${id}wm" cx="28%" cy="22%" r="78%">
      <stop offset="0" stop-color="${warm}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${warm}" stop-opacity="0"/>
    </radialGradient>
    ${dread ? `<linearGradient id="${id}l1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0B121D" stop-opacity="0.55"/>
      <stop offset="44%" stop-color="#0B121D" stop-opacity="0"/>
      <stop offset="60%" stop-color="#F2A34B" stop-opacity="0"/>
      <stop offset="100%" stop-color="#F2A34B" stop-opacity="0.20"/>
    </linearGradient>` : ''}
    <clipPath id="${id}clip"><path d="${headPath}"/></clipPath>
  </defs>`);

  // 1. LỚP TÓC PHÍA SAU (nằm sau cổ, tai và quai hàm)
  if (!(dread && !female && view !== 'profile')) {
    s.push(`<g>${hairBackSVG(style, rx, ry, tRx, hair, hairShade, hairLite, view)}</g>`);
  }

  // 2. Cổ nâng đầu (cổ nữ mảnh hơn rõ rệt)
  if (o.neck !== false) {
    const neckW = rx * (female ? 0.32 : 0.45);
    const neckTopY = ry * 0.62;
    const neckBotY = ry + 32;
    const neckShiftX = view === 'profile' ? -rx * 0.28 : view === 'threequarter' ? -rx * 0.10 : 0;
    s.push(`<path d="M ${n(neckShiftX - neckW)} ${n(neckTopY)}
      L ${n(neckShiftX - neckW * 1.06)} ${n(neckBotY)}
      Q ${n(neckShiftX)} ${n(neckBotY + 10)} ${n(neckShiftX + neckW * 1.06)} ${n(neckBotY)}
      L ${n(neckShiftX + neckW)} ${n(neckTopY)} Z" fill="${skin}"/>
      <path d="M ${n(neckShiftX - neckW)} ${n(neckTopY + 16)}
        Q ${n(neckShiftX)} ${n(ry * 1.05)} ${n(neckShiftX + neckW)} ${n(neckTopY + 16)}
        L ${n(neckShiftX + neckW)} ${n(neckTopY)} L ${n(neckShiftX - neckW)} ${n(neckTopY)} Z"
        fill="${shade(skin, -50)}" opacity="0.38"/>`);
  }

  // 3. Tai
  const earTop = eyeY - 6 + (isLow ? 8 : 0);
  const earBot = noseY + 4 + (isLow ? 8 : 0);
  const earCy = (earTop + earBot) * 0.5;
  const earRy = (earBot - earTop) * 0.5;
  if (view === 'front') {
    const earX = tRx - 2;
    ([-1, 1] as const).forEach(side => {
      s.push(`<ellipse cx="${n(side * earX)}" cy="${n(earCy)}" rx="${female ? 7 : 8}" ry="${n(earRy)}" fill="${skin}" stroke="${skinShade}" stroke-width="1.3"/>`);
      if (!dread) s.push(`<path d="M ${n(side * (earX - 2))} ${n(earCy - earRy * 0.5)}
        Q ${n(side * (earX + 3))} ${n(earCy)} ${n(side * (earX - 2))} ${n(earCy + earRy * 0.5)}"
        stroke="${skinShade}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
    });
  } else if (view === 'threequarter') {
    const earX = -tRx * 0.96;
    s.push(`<ellipse cx="${n(earX)}" cy="${n(earCy)}" rx="${female ? 7.5 : 8.5}" ry="${n(earRy)}" fill="${skin}" stroke="${skinShade}" stroke-width="1.3"/>`);
    s.push(`<path d="M ${n(earX + 2)} ${n(earCy - earRy * 0.5)} Q ${n(earX - 3)} ${n(earCy)} ${n(earX + 2)} ${n(earCy + earRy * 0.5)}"
      stroke="${skinShade}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
  }

  // 4. Khối mặt & đổ bóng. L1 (dread) dùng MỘT linearGradient duy nhất: bóng xanh đen ở trán
  //    chuyển mềm sang trong suốt giữa mặt, rồi hắt cam táp-lô nhẹ ở cằm/gò má dưới/dưới mắt.
  //    Không còn mảng ellipse cạnh cứng nào. Các shot khác giữ nguyên sh + wm cũ.
  s.push(`<path d="${headPath}" fill="${skin}"/>`);
  s.push(`<g clip-path="url(#${id}clip)">
    ${dread ? `<rect x="${-rx - 14}" y="${-ry - 14}" width="${rx * 2 + 28}" height="${ry * 2 + 28}" fill="url(#${id}l1)"/>` : `
      <rect x="${-rx - 14}" y="${-ry - 14}" width="${rx * 2 + 28}" height="${ry * 2 + 28}" fill="url(#${id}sh)"/>
      <rect x="${-rx - 14}" y="${-ry - 14}" width="${rx * 2 + 28}" height="${ry * 2 + 28}" fill="url(#${id}wm)"/>
    `}
    <ellipse cx="${view === 'threequarter' ? n(rx * 0.2) : 0}" cy="${n(ry * 0.98)}" rx="${n(rx * 0.34)}" ry="8" fill="${shade(skin, -76)}" opacity="0.20"/>
  </g>`);

  if (view === 'profile') {
    const earX = -rx * 0.14;
    s.push(`<ellipse cx="${n(earX)}" cy="${n(earCy)}" rx="${female ? 8.5 : 9.5}" ry="${n(earRy)}" fill="${skin}" stroke="${skinShade}" stroke-width="1.4"/>`);
    s.push(`<path d="M ${n(earX + 2)} ${n(earCy - earRy * 0.5)} Q ${n(earX - 4)} ${n(earCy)} ${n(earX + 2)} ${n(earCy + earRy * 0.5)}"
      stroke="${skinShade}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
  }

  const big = expr === 'shock' || expr === 'oops';
  const half = expr === 'smug' || expr === 'cool' || expr === 'tired';
  const open = half ? 0.52 : 1;

  // 5. Mắt
  const eye = (cx: number, scaleX = 1): string => {
    if (view === 'profile') {
      const px = rx * 0.58, er = eyeRX * 0.78;
      if (expr === 'happy') return `<path d="M ${n(px - 6)} ${n(eyeY + 2)} Q ${n(px + 3)} ${n(eyeY - 5)} ${n(px + 12)} ${n(eyeY + 2)}" stroke="${line}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      return `<g>
        <path d="M ${n(px - 8)} ${n(eyeY)} L ${n(px + er)} ${n(eyeY - eyeRY * 0.72)} Q ${n(px + er + 3)} ${n(eyeY)} ${n(px + er - 1)} ${n(eyeY + eyeRY * 0.65)} Z" fill="${sclera}"/>
        <ellipse cx="${n(px + er - 3)}" cy="${n(eyeY)}" rx="4.2" ry="${n(eyeRY * 0.68)}" fill="${iris}"/>
        <ellipse cx="${n(px + er - 2)}" cy="${n(eyeY)}" rx="2.1" ry="${n(eyeRY * 0.36)}" fill="${pupil}"/>
        <circle cx="${n(px + er - 1)}" cy="${n(eyeY - 2)}" r="1.6" fill="#fff"/>
        <path d="M ${n(px - 9)} ${n(eyeY - 1)} Q ${n(px + 2)} ${n(eyeY - eyeRY * 0.56)} ${n(px + er + 1)} ${n(eyeY - eyeRY * 0.78)}"
          stroke="${line}" stroke-width="${female ? 3.2 : 2.5}" fill="none" stroke-linecap="round"/>
        ${female ? `<path d="M ${n(px - 8)} ${n(eyeY - 1)} l -4 -3" stroke="${line}" stroke-width="1.8" stroke-linecap="round"/>` : ''}
      </g>`;
    }

    const ex = (big ? eyeRX * 1.10 : eyeRX) * scaleX * (dread ? 1.06 : 1);
    const ey = (big ? eyeRY * 1.24 : eyeRY) * open * (dread ? 1.12 : 1);

    if (expr === 'dizzy') {
      return `<g stroke="${line}" stroke-width="3.2" stroke-linecap="round">
        <path d="M ${n(cx - 7 * scaleX)} ${n(eyeY - 7)} L ${n(cx + 7 * scaleX)} ${n(eyeY + 7)} M ${n(cx + 7 * scaleX)} ${n(eyeY - 7)} L ${n(cx - 7 * scaleX)} ${n(eyeY + 7)}"/>
      </g>`;
    }
    if (expr === 'zombie') {
      return `<g><ellipse cx="${n(cx)}" cy="${n(eyeY)}" rx="${n(9 * scaleX)}" ry="9.5" fill="${line}"/>
        <circle cx="${n(cx + 2 * scaleX)}" cy="${n(eyeY - 2)}" r="2.4" fill="${shade('#A8323E', 60)}"/></g>`;
    }
    if (expr === 'happy') {
      return `<path d="M ${n(cx - ex)} ${n(eyeY + 3)} Q ${n(cx)} ${n(eyeY - ey * 1.1)} ${n(cx + ex)} ${n(eyeY + 3)}"
        stroke="${line}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
    }

    const eyeShape = `M ${n(cx - ex)} ${n(eyeY + 1)}
      Q ${n(cx)} ${n(eyeY - ey * 1.28)} ${n(cx + ex)} ${n(eyeY + 0.5)}
      Q ${n(cx)} ${n(eyeY + ey * 1.05)} ${n(cx - ex)} ${n(eyeY + 1)} Z`;
    const irisR = eyeRX * (female ? 0.55 : 0.52);
    const pcy = eyeY + (half ? 1.5 : 0);
    const eClipId = `${id}ec_${n(cx).toString().replace('.', '_')}`;

    let g = `<defs><clipPath id="${eClipId}"><path d="${eyeShape}"/></clipPath></defs>`;
    if (dread) {
      // quầng thâm mờ + hốc mắt hằn (mất ngủ) — nằm DƯỚI mắt, không che lòng trắng
      g += `<ellipse cx="${n(cx)}" cy="${n(eyeY + ey * 1.30)}" rx="${n(ex * 0.82)}" ry="${n(ey * 0.52)}" fill="${shade(skin, -68)}" opacity="0.34"/>`;
      g += `<path d="M ${n(cx - ex * 0.86)} ${n(eyeY + ey * 0.86)} Q ${n(cx)} ${n(eyeY + ey * 1.62)} ${n(cx + ex * 0.86)} ${n(eyeY + ey * 0.86)}"
        fill="none" stroke="${shade(skin, -58)}" stroke-width="2.6" opacity="0.52" stroke-linecap="round"/>`;
      g += `<path d="M ${n(cx - ex * 0.62)} ${n(eyeY + ey * 1.20)} Q ${n(cx)} ${n(eyeY + ey * 1.46)} ${n(cx + ex * 0.62)} ${n(eyeY + ey * 1.20)}"
        fill="none" stroke="${shade(skin, -70)}" stroke-width="1.4" opacity="0.38" stroke-linecap="round"/>`;
    }
    g += `<path d="${eyeShape}" fill="${sclera}"/>`;
    g += `<g clip-path="url(#${eClipId})">`;
    g += `<ellipse cx="${n(cx)}" cy="${n(pcy)}" rx="${n(irisR * scaleX)}" ry="${n(irisR)}" fill="${iris}"/>`;
    g += `<ellipse cx="${n(cx)}" cy="${n(pcy)}" rx="${n(irisR * (dread ? 0.28 : 0.46) * scaleX)}" ry="${n(irisR * (dread ? 0.28 : 0.46))}" fill="${pupil}"/>`;
    g += `<circle cx="${n(cx + 2.6 * scaleX)}" cy="${n(pcy - 2.6)}" r="${female || AG.eye > 1.04 ? 2.9 : 2.3}" fill="#fff" opacity="0.96"/>`;
    g += `<circle cx="${n(cx - 2.5 * scaleX)}" cy="${n(pcy + 2.5)}" r="1.3" fill="#fff" opacity="0.58"/>`;
    g += `</g>`;
    g += `<path d="M ${n(cx - ex - 1)} ${n(eyeY + 1)} Q ${n(cx)} ${n(eyeY - ey * 1.30)} ${n(cx + ex + 1)} ${n(eyeY + 0.5)}"
      stroke="${line}" stroke-width="${female ? 3.2 : 2.6}" fill="none" stroke-linecap="round"/>`;
    g += `<path d="M ${n(cx - ex * 0.72)} ${n(eyeY - ey * 1.48)} Q ${n(cx)} ${n(eyeY - ey * 1.88)} ${n(cx + ex * 0.72)} ${n(eyeY - ey * 1.48)}"
      stroke="${skinShade}" stroke-width="1.2" fill="none" opacity="${female ? '0.62' : '0.48'}" stroke-linecap="round"/>`;
    if (female) {
      const lashSide = cx < 0 ? -1 : 1;
      g += `<path d="M ${n(cx + lashSide * ex * 0.92)} ${n(eyeY - 1)} q ${n(lashSide * 5)} -3 ${n(lashSide * 7)} -6
        M ${n(cx + lashSide * ex * 0.72)} ${n(eyeY - ey * 0.55)} q ${n(lashSide * 4)} -3 ${n(lashSide * 5.5)} -6"
        stroke="${line}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    }
    return `<g>${g}</g>`;
  };

  const brow = (cx: number, scaleX = 1): string => {
    if (expr === 'dizzy' || expr === 'zombie') return '';
    if (view === 'profile') {
      const px = rx * 0.58;
      return `<path d="M ${n(px - 10)} ${n(eyeY - 16)} Q ${n(px + 2)} ${n(eyeY - 21)} ${n(px + 14)} ${n(eyeY - 15)}"
        stroke="${shade(hair, -20)}" stroke-width="${browW}" fill="none" stroke-linecap="round"/>`;
    }
    const sign = cx < 0 ? -1 : 1;
    const inner = cx - sign * (dread ? 10 : 13) * scaleX, outer = cx + sign * 15 * scaleX;
    let yi = eyeY - (female ? 22 : 20), yo = eyeY - (female ? 18 : 16);
    if (dread) { yi = eyeY - 30; yo = eyeY - 15; }
    else if (expr === 'worried' || expr === 'sad') { yi = eyeY - 27; yo = eyeY - 14; }
    else if (expr === 'angry') { yi = eyeY - 13; yo = eyeY - 25; }
    else if (expr === 'shock' || expr === 'oops') { yi = eyeY - 29; yo = eyeY - 24; }
    else if (expr === 'tired') { yi = eyeY - 19; yo = eyeY - 16; }
    const arch = female ? -7.5 : -2.5;
    if (female) {
      const mx = cx + sign * 3 * scaleX, my = (yi + yo) * 0.5 + arch;
      return `<path d="M ${n(inner)} ${n(yi - browW * 0.45)}
        Q ${n(mx)} ${n(my - browW * 0.42)} ${n(outer)} ${n(yo)}
        Q ${n(mx)} ${n(my + browW * 0.28)} ${n(inner)} ${n(yi + browW * 0.45)} Z"
        fill="${shade(hair, -18)}"/>`;
    }
    return `<path d="M ${n(outer)} ${n(yo)} Q ${n(cx)} ${n((yi + yo) / 2 + arch)} ${n(inner)} ${n(yi)}"
      stroke="${shade(hair, -24)}" stroke-width="${browW}" fill="none" stroke-linecap="round"/>`;
  };

  const fOffX = view === 'threequarter' ? rx * 0.14 : 0;
  s.push(`<g transform="translate(${n(fOffX)} 0)">`);

  if (view === 'profile') {
    s.push(eye(0, 1), brow(0, 1));
  } else if (view === 'threequarter') {
    s.push(eye(-eyeCX * 0.96, 0.98), eye(eyeCX * 0.66, 0.78));
    s.push(brow(-eyeCX * 0.96, 0.98), brow(eyeCX * 0.66, 0.78));
  } else {
    s.push(eye(-eyeCX, 1), eye(eyeCX, 1));
    s.push(brow(-eyeCX, 1), brow(eyeCX, 1));
  }

  if (expr === 'angry' && view !== 'profile') {
    s.push(`<path d="M -4 ${n(eyeY - 24)} L 0 ${n(eyeY - 14)} L 4 ${n(eyeY - 24)}" stroke="${line}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="0.65"/>`);
  }
  if (dread && view !== 'profile') {
    // 1-2 nếp cau nhẹ giữa hai đầu mày (worried / tense), không phải vạch giận dữ
    s.push(`<g fill="none" stroke="${shade(skin, -62)}" stroke-width="1.7" stroke-linecap="round" opacity="0.55">
      <path d="M -6 ${n(eyeY - 34)} q 3 6 0 11"/>
      <path d="M 3 ${n(eyeY - 35)} q -3 6 0 12"/>
    </g>`);
  }

  if (AG.wrinkle > 0 && view !== 'profile') {
    const wop = Math.min(0.68, 0.45 * AG.wrinkle);
    s.push(`<g stroke="${skinShade}" stroke-width="1.6" fill="none" opacity="${n(wop)}" stroke-linecap="round">
      <path d="M ${n(-eyeCX - eyeRX - 3)} ${n(eyeY)} l -7 -4 M ${n(-eyeCX - eyeRX - 3)} ${n(eyeY + 4)} l -8 1
               M ${n(eyeCX + eyeRX + 3)} ${n(eyeY)} l 7 -4 M ${n(eyeCX + eyeRX + 3)} ${n(eyeY + 4)} l 8 1"/>
      <path d="M -30 ${n(eyeY - 34)} Q 0 ${n(eyeY - 40)} 30 ${n(eyeY - 34)} M -26 ${n(eyeY - 43)} Q 0 ${n(eyeY - 48)} 26 ${n(eyeY - 43)}"/>
      <path d="M ${n(-rx * 0.30)} ${n(noseY + 2)} Q ${n(-rx * 0.40)} ${n(mY - 4)} ${n(-rx * 0.34)} ${n(mY + 14)}
               M ${n(rx * 0.30)} ${n(noseY + 2)} Q ${n(rx * 0.40)} ${n(mY - 4)} ${n(rx * 0.34)} ${n(mY + 14)}"/>
    </g>`);
  }

  if ((expr === 'shock' || expr === 'oops' || expr === 'sad' || expr === 'worried') && view !== 'profile') {
    s.push(`<path d="M ${n(tRx * 0.76)} ${n(eyeY - 20)} q 5 8 0 13 q -5 -5 0 -13 Z"
      fill="${dread ? rimCyan : shade(warm, 30)}" opacity="${dread ? '0.48' : '0.82'}"/>`);
  }
  if (dread && view !== 'profile') {
    // hốc má mảnh + sẹo trán phải (ngay trên chân mày) kèm một vệt máu rỉ nhỏ
    s.push(`<g fill="none" stroke="${shade(skin, -64)}" stroke-width="1.8" stroke-linecap="round" opacity="0.42">
      <path d="M ${n(-rx * 0.56)} ${n(noseY + 10)} Q ${n(-rx * 0.68)} ${n(mY - 8)} ${n(-rx * 0.50)} ${n(mY + 14)}"/>
      <path d="M ${n(rx * 0.56)} ${n(noseY + 10)} Q ${n(rx * 0.68)} ${n(mY - 8)} ${n(rx * 0.50)} ${n(mY + 14)}"/>
    </g>`);
    const cutX = -eyeCX * 0.52;
    const cutY = eyeY - 42;
    s.push(`<g>
      <path d="M ${n(cutX)} ${n(cutY)} l 15 -10 l 4 13" fill="none" stroke="${bloodRed}" stroke-width="4.6"
        stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M ${n(cutX + 16)} ${n(cutY - 3)} q 3 11 -1 16 q -4 -7 1 -16 Z" fill="${bloodRed}" opacity="0.78"/>
    </g>`);
  }
  if (expr === 'sad' && view !== 'profile') {
    s.push(`<path d="M ${n(-eyeCX + eyeRX * 0.5)} ${n(eyeY + 10)} q 2 10 0 16 q -5 -7 0 -16 Z" fill="#8FD4F2" opacity="0.85"/>`);
  }

  // 6. Mũi giải phẫu
  if (view === 'profile') {
    s.push(`<path d="M ${n(rx * 0.76)} ${n(noseY + 4)} Q ${n(rx * 0.70)} ${n(noseY + 1)} ${n(rx * 0.66)} ${n(noseY + 4)}"
      stroke="${skinShade}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
  } else if (view === 'threequarter') {
    s.push(`<path d="M 3 ${n(eyeY + 3)} Q 13 ${n((eyeY + noseY) * 0.56)} 12 ${n(noseY - 2)} Q 10 ${n(noseY + 4)} 2 ${n(noseY + 5)}"
      fill="none" stroke="${skinShade}" stroke-width="${female ? 1.8 : 2.3}" stroke-linecap="round"/>
      <path d="M -2 ${n(noseY + 3)} Q 4 ${n(noseY + 6)} 10 ${n(noseY + 4)}"
      fill="none" stroke="${skinShade}" stroke-width="1.8" stroke-linecap="round" opacity="0.72"/>`);
  } else {
    const nW = 9.0 * nose;
    if (!female) {
      s.push(`<path d="M -2 ${n(eyeY + 4)} Q -4 ${n((eyeY + noseY) * 0.56)} -2 ${n(noseY - 3)}"
        fill="none" stroke="${skinShade}" stroke-width="1.9" opacity="0.42" stroke-linecap="round"/>`);
    } else {
      s.push(`<path d="M -2 ${n(noseY - 8)} L -2 ${n(noseY - 2)}"
        fill="none" stroke="${skinShade}" stroke-width="1.4" opacity="0.32" stroke-linecap="round"/>`);
    }
    s.push(`<path d="M ${n(-nW)} ${n(noseY + 1)}
      Q ${n(-nW * 0.55)} ${n(noseY + 4.5)} 0 ${n(noseY + 3.5)}
      Q ${n(nW * 0.55)} ${n(noseY + 4.5)} ${n(nW)} ${n(noseY + 1)}"
      fill="none" stroke="${skinShade}" stroke-width="${female ? 1.8 : 2.2}" stroke-linecap="round"/>`);
    if (isLow) {
      s.push(`<ellipse cx="${n(-nW * 0.45)}" cy="${n(noseY + 2)}" rx="2.4" ry="1.5" fill="${skinShade}" opacity="0.65"/>
              <ellipse cx="${n(nW * 0.45)}" cy="${n(noseY + 2)}" rx="2.4" ry="1.5" fill="${skinShade}" opacity="0.65"/>`);
    }
  }

  // 7. Miệng & Môi (tinh chỉnh môi nữ tự nhiên không bị vạch đen cứng)
  const mw = female ? 13.5 : 16;
  const ms = `stroke="${line}" stroke-width="2.6" fill="none" stroke-linecap="round"`;
  let mouth = '';
  if (view === 'profile') {
    const mx = rx * 0.79;
    mouth = female
      ? `<path d="M ${n(mx - 10)} ${n(mY + 1)} Q ${n(mx - 3)} ${n(mY - 4)} ${n(mx + 4)} ${n(mY - 1)} Q ${n(mx)} ${n(mY + 6)} ${n(mx - 10)} ${n(mY + 1)} Z" fill="#D47E78" opacity="0.72"/>
         <path d="M ${n(mx - 10)} ${n(mY + 1)} Q ${n(mx - 3)} ${n(mY)} ${n(mx + 3)} ${n(mY)}" stroke="${shade('#8F413D', -10)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
      : `<path d="M ${n(mx - 11)} ${n(mY + 1)} Q ${n(mx - 4)} ${n(mY)} ${n(mx + 4)} ${n(mY)}" ${ms}/>`;
  } else {
    const mL = view === 'threequarter' ? -mw * 0.84 : -mw;
    const mR = view === 'threequarter' ? mw * 0.72 : mw;
    const mMid = (mL + mR) * 0.5;
    const lipTone = age === 'old' || age === 'senior' ? '#BA7A76' : '#D97C76';
    const lipLine = female ? '#8C4340' : line;

    if (female && (expr === 'neutral' || expr === 'happy' || expr === 'smug')) {
      const smileLift = expr === 'happy' ? -3 : expr === 'smug' ? -2 : 0;
      const lowerDip = expr === 'happy' ? 11 : 8;
      mouth = `
        <path d="M ${n(mL)} ${n(mY + smileLift)}
          Q ${n(mMid - 4)} ${n(mY - 5.5)} ${n(mMid)} ${n(mY - 3)}
          Q ${n(mMid + 4)} ${n(mY - 5.5)} ${n(mR)} ${n(mY + smileLift)}
          Q ${n(mMid)} ${n(mY + 1.5)} ${n(mL)} ${n(mY + smileLift)} Z" fill="${shade(lipTone, -14)}" opacity="0.82"/>
        <path d="M ${n(mL + 1)} ${n(mY + smileLift)}
          Q ${n(mMid)} ${n(mY + lowerDip)} ${n(mR - 1)} ${n(mY + smileLift)}
          Q ${n(mMid)} ${n(mY + 1.5)} ${n(mL + 1)} ${n(mY + smileLift)} Z" fill="${lipTone}" opacity="0.78"/>
        ${expr === 'happy' ? `<path d="M ${n(mL + 2.5)} ${n(mY - 1)} Q ${n(mMid)} ${n(mY + 6)} ${n(mR - 2.5)} ${n(mY - 1)} Z" fill="#FAF5EE"/>` : ''}
        <path d="M ${n(mL)} ${n(mY + smileLift)} Q ${n(mMid)} ${n(mY + (expr === 'happy' ? 3 : 1.5))} ${n(mR)} ${n(mY + smileLift)}"
          stroke="${lipLine}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
        <path d="M ${n(mMid - 4)} ${n(mY + 4.2)} Q ${n(mMid)} ${n(mY + 5.2)} ${n(mMid + 4)} ${n(mY + 4.2)}"
          stroke="#FFEAEA" stroke-width="1.4" fill="none" opacity="0.55" stroke-linecap="round"/>`;
    } else {
      switch (expr) {
        case 'happy':
          mouth = `<path d="M ${n(mL)} ${n(mY - 2)} Q ${n(mMid)} ${n(mY + 14)} ${n(mR)} ${n(mY - 2)} Z" fill="#FAF5EE" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/>`;
          break;
        case 'sad':
          mouth = `<path d="M ${n(mL)} ${n(mY + 4)} Q ${n(mMid)} ${n(mY - 6)} ${n(mR)} ${n(mY + 4)}" ${ms}/>`;
          break;
        case 'worried':
          mouth = `<path d="M ${n(mL)} ${n(mY + 1)} Q ${n((mL + mMid) * 0.5)} ${n(mY - 4)} ${n(mMid)} ${n(mY)} Q ${n((mMid + mR) * 0.5)} ${n(mY + 4)} ${n(mR)} ${n(mY - 1)}" ${ms}/>`;
          break;
        case 'angry':
          mouth = `<path d="M ${n(mL)} ${n(mY + 3)} Q ${n(mMid)} ${n(mY - 4)} ${n(mR)} ${n(mY + 3)}" ${ms}/>`;
          break;
        case 'shock': case 'oops':
          mouth = `<ellipse cx="${n(mMid)}" cy="${n(mY + 2)}" rx="6.5" ry="9" fill="${line}"/>`;
          break;
        case 'smug': case 'cool':
          mouth = `<path d="M ${n(mL)} ${n(mY + 1)} Q ${n(mMid + 3)} ${n(mY + 6)} ${n(mR + 2)} ${n(mY - 5)}" ${ms}/>`;
          break;
        case 'tired':
          mouth = `<path d="M ${n(mL * 0.8)} ${n(mY + 2)} Q ${n(mMid)} ${n(mY)} ${n(mR * 0.8)} ${n(mY + 2)}" ${ms}/>`;
          break;
        case 'dizzy':
          mouth = `<path d="M ${n(mL)} ${n(mY - 2)} Q ${n(mMid)} ${n(mY + 8)} ${n(mR)} ${n(mY - 2)}" ${ms}/>`;
          break;
        case 'zombie':
          mouth = `<path d="M ${n(mL)} ${n(mY + 3)} L ${n(mR)} ${n(mY + 1)}" ${ms}/>`;
          break;
        default:
          mouth = `<path d="M ${n(mL)} ${n(mY)} Q ${n(mMid)} ${n(mY + 2.5)} ${n(mR)} ${n(mY)}" ${ms}/>`;
      }
      if (dread) {
        // môi mím lại, hai khóe hơi trễ — vẻ lo âu / bàng hoàng, không còn nét ngang hiền lành
        mouth = `<path d="M ${n(mL)} ${n(mY + 3)} Q ${n(mMid)} ${n(mY + 0.5)} ${n(mR)} ${n(mY + 3)}" ${ms}/>
          <path d="M ${n(mL + 4)} ${n(mY + 4)} Q ${n(mMid)} ${n(mY + 5.4)} ${n(mR - 4)} ${n(mY + 4)}"
            fill="none" stroke="${shade(skin, -60)}" stroke-width="1.3" opacity="0.55" stroke-linecap="round"/>`;
      }
    }
    s.push(`<path d="M ${n(mMid - 6)} ${n(mY + 10.5)} Q ${n(mMid)} ${n(mY + 13)} ${n(mMid + 6)} ${n(mY + 10.5)}"
      fill="none" stroke="${skinShade}" stroke-width="1.8" opacity="0.48" stroke-linecap="round"/>`);
  }
  s.push(mouth);

  if ((expr === 'happy' || female) && view !== 'profile') {
    const blushOp = female ? (expr === 'happy' ? 0.30 : 0.22) : 0.18;
    s.push(`<ellipse cx="${n(-eyeCX - 7)}" cy="${n(eyeY + 22)}" rx="12" ry="5.5" fill="#F2846E" opacity="${blushOp}"/>`);
    s.push(`<ellipse cx="${n(eyeCX + 7)}" cy="${n(eyeY + 22)}" rx="12" ry="5.5" fill="#F2846E" opacity="${blushOp}"/>`);
  }
  s.push(`</g>`);

  if (beard && !female && view !== 'profile') {
    s.push(`<path d="M ${n(-rx * 0.56)} ${n(mY - 2)} Q 0 ${n(ry * 0.88)} ${n(rx * 0.56)} ${n(mY - 2)} Q 0 ${n(ry * 0.72)} ${n(-rx * 0.56)} ${n(mY - 2)} Z" fill="${hair}" opacity="0.82"/>`);
  }

  // 8. LỚP TÓC PHÍA TRƯỚC (mái, ngôi tóc, tóc mai ôm má)
  if (dread && !female && view !== 'profile') {
    // Khối tóc nam MỘT màu đặc, nhô khỏi hộp sọ (~+22% nửa chiều cao đầu), nở thái dương ~+12%.
    // KHÔNG clip vào headPath (hết kiểu mũ bơi / đầu trọc sơn đen), không vòng cung bên trong.
    const peak = -ry * 1.22;
    const offX = view === 'threequarter' ? rx * 0.10 : 0;
    s.push(`<g transform="translate(${n(offX)} 0)">
      <path d="${maleVolumeMass(rx, ry, tRx, peak)}" fill="${hair}"/>
      <path d="${maleVolumeRim(rx, ry, tRx, peak)}" fill="none" stroke="${rimCyan}" stroke-width="1.6" stroke-linecap="round" opacity="0.28"/>
    </g>`);
  } else {
    s.push(`<g>${hairFrontSVG(style, rx, ry, tRx, hair, hairShade, hairLite, view)}</g>`);
  }

  // 9. Kính
  if (glasses && view !== 'profile') {
    const lw = eyeRX * 2.2, lh = eyeRY * 2.4;
    const gxL = view === 'threequarter' ? -eyeCX * 0.96 + fOffX : -eyeCX;
    const gxR = view === 'threequarter' ? eyeCX * 0.66 + fOffX : eyeCX;
    s.push(`<g opacity="0.95">
      <rect x="${n(gxL - lw / 2)}" y="${n(eyeY - lh / 2)}" width="${n(lw)}" height="${n(lh)}" rx="7" fill="#BFD9FF" fill-opacity="0.10" stroke="${line}" stroke-width="2.8"/>
      <rect x="${n(gxR - lw / 2)}" y="${n(eyeY - lh / 2)}" width="${n(lw)}" height="${n(lh)}" rx="7" fill="#BFD9FF" fill-opacity="0.10" stroke="${line}" stroke-width="2.8"/>
      <path d="M ${n(gxL + lw / 2)} ${n(eyeY - 1)} L ${n(gxR - lw / 2)} ${n(eyeY - 1)}" stroke="${line}" stroke-width="2.4"/>
      <path d="M ${n(gxL - lw / 2)} ${n(eyeY - 3)} L ${n(-tRx + 2)} ${n(eyeY - 6)}" stroke="${line}" stroke-width="2.4" stroke-linecap="round"/>
    </g>`);
  }

  // 10. Thước tỉ lệ giải phẫu
  if (o.skeleton) {
    const guides: [string, number][] = [
      ['đỉnh sọ', -ry],
      ['chân mày', eyeY - 18],
      ['trục mắt (1:1:1)', eyeY],
      ['chóp mũi', noseY + 4],
      ['miệng (1/3)', mY],
      ['cằm', ry],
    ];
    s.push(`<g fill="#7fe8ff" font-size="10.5" font-family="monospace">
      <path d="M 0 ${n(-ry - 6)} L 0 ${n(ry + 6)}" stroke="#7fe8ff" stroke-width="1" stroke-dasharray="4 4" opacity="0.5"/>
      ${guides.map(([lbl, y]) => `
        <path d="M ${n(-tRx - 14)} ${n(y)} L ${n(tRx + 14)} ${n(y)}" stroke="#7fe8ff" stroke-width="0.9" stroke-dasharray="3 4" opacity="0.48"/>
        <text x="${n(tRx + 18)}" y="${n(y + 3)}">${lbl}</text>`).join('')}
      <rect x="${n(-eyeCX - eyeRX)}" y="${n(eyeY - eyeRY)}" width="${n(eyeRX * 2)}" height="${n(eyeRY * 2)}" fill="none" stroke="#7fe8ff" stroke-width="1.2" opacity="0.75"/>
      <rect x="${n(-eyeCX + eyeRX)}" y="${n(eyeY - eyeRY)}" width="${n((eyeCX - eyeRX) * 2)}" height="${n(eyeRY * 2)}" fill="none" stroke="#f2b33d" stroke-width="1.1" stroke-dasharray="2 2" opacity="0.75"/>
      <rect x="${n(eyeCX - eyeRX)}" y="${n(eyeY - eyeRY)}" width="${n(eyeRX * 2)}" height="${n(eyeRY * 2)}" fill="none" stroke="#7fe8ff" stroke-width="1.2" opacity="0.75"/>
    </g>`);
  }

  let vb = `-160 -195 320 375`;
  if (view === 'close') vb = `${n(-rx - 14)} ${n(eyeY - 56)} ${n(rx * 2 + 28)} ${n(ry * 1.25)}`;
  if (o.skeleton) vb = `-145 -190 365 370`;

  return { s, vb, rx, ry, tRx, eyeY, noseY, mY };
};

/** Nội dung SVG (không có thẻ <svg> ngoài) — dùng để nhúng vào hero. */
export const faceInner = (o: FaceOptions = {}): string => buildFace(o).s.join('');
/** viewBox đúng quy ước của sheet (close/skeleton đổi khung). */
export const faceViewBox = (o: FaceOptions = {}): string => buildFace(o).vb;
/** Kích thước khuôn mặt theo thông số — để BodyHero căn scales với head của body. */
export const faceGeometry = (o: FaceOptions = {}): { rx: number; ry: number; tRx: number; eyeY: number; noseY: number; mY: number } => {
  const B = buildFace(o);
  return { rx: B.rx, ry: B.ry, tRx: B.tRx, eyeY: B.eyeY, noseY: B.noseY, mY: B.mY };
};
/** Port trực tiếp: khớp 100% faceSVG() trong ai_studio_code_face.html. */
export const faceSVGString = (o: FaceOptions = {}): string => {
  const B = buildFace(o);
  return `<svg viewBox="${B.vb}" xmlns="http://www.w3.org/2000/svg">${B.s.join('')}</svg>`;
};

/** Map Look → FaceOptions: palette lấy từ CharSpec.look, không gõ hex da/tóc rải rác. */
export const faceFromLook = (
  look: { skin: string; skinShade: string; hair: string; line: string },
  rest: Omit<FaceOptions, 'skin' | 'skinShade' | 'hair' | 'line'> = {},
): FaceOptions => ({
  skin: look.skin,
  skinShade: look.skinShade,
  hair: look.hair,
  line: look.line,
  ...rest,
});

export const HAIR_STYLES: [string, string][] = [
  ['CẮT NGẮN','short'], ['RỐI','messy'], ['CHẢI NGANG','slick'], ['CROP','buzz'], ['XOĂN','curly'], ['AFRO','afro'],
  ['GAI','spiky'], ['TÓC CHẬU','bowl'], ['DÀI','long'], ['SÓNG','wavy'], ['ĐUÔI NGỰA','pony'], ['BÚI','bun'],
  ['HAI BÚI','bunches'], ['BOB','bob'], ['RỤNG TÓC','receding'], ['TRỌC','bald'],
  ['PIXIE','pixie'], ['MÁI THƯA','fringe'], ['LOB','lob'], ['SHAG','shag'], ['NỬA BUỘC','halfUp'],
  ['TẾT BÍM','braid'], ['ĐUÔI ĐÔI','twintails'], ['XOĂN DÀI','curlyLong'], ['BÚI CAO','updo'], ['MÁI XÉO','sideSwept'],
];
export const FEMALE_HAIR = new Set(['long','wavy','pony','bun','bunches','bob','pixie','fringe','lob','shag','halfUp','braid','twintails','curlyLong','updo','sideSwept']);

export const FACE_VIEWS: [string, FaceOptions['view']][] = [
  ['CHÍNH DIỆN','front'], ['3/4','threequarter'], ['NGANG','profile'], ['CẬN','close'], ['GÓC THẤP','low'],
];
export const FACE_EXPRS: [string, string][] = [
  ['TRUNG TÍNH','neutral'], ['VUI','happy'], ['BUỒN','sad'], ['GIẬN','angry'],
  ['SỢ / HỎNG','shock'], ['LO LẮNG','worried'], ['TỰ MÃN','smug'], ['MỆT','tired'],
  ['CHOÁNG','dizzy'], ['COOL','cool'], ['Ồ KHÔNG','oops'], ['ZOMBIE','zombie'],
];

/** React wrapper: render mặt V2 đúng kích thước tự nhiên (rx=94). Dùng trong shot cận mặt. */
export const FaceFigure: React.FC<{ options?: FaceOptions; x?: number; y?: number; scale?: number; className?: string }> = ({
  options = {}, x = 0, y = 0, scale = 1, className,
}) => (
  <g className={className} transform={`translate(${x} ${y}) scale(${scale})`}>
    <g dangerouslySetInnerHTML={{ __html: faceInner(options) }} />
  </g>
);
