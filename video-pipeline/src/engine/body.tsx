import React from 'react';

// -------------------------------------------------------------------------------------------------
// BODY v2 — port trực tiếp từ design/ai_studio_code.html.
//
// Module này là BỘ DỰNG HÌNH CHIẾU DỮ LIỆU (BodyHero là phần chuyển động theo Pose):
//   body  (12 khung vai/eo/hông + độ cơ/mỡ) × stature (5 chiều cao theo head unit)
//   × sex (điều chỉnh giải phẫu nhẹ) × outfit (12 kiểu quần áo) × wear (8 tình trạng bề mặt).
// Mọi lớp đều bám vào MỘT hàm `bodyGeometry()`, đặt chân trên cùng `GROUND_Y`, nên áo không lòi
// khỏi hông và vết bẩn/máu không bay ra khỏi thân. Màu có thể override từ Look để giữ Body Lock.
// -------------------------------------------------------------------------------------------------

const n = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

const shade = (hex: string, amt: number): string => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const num = parseInt(full, 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `#${[ch(num >> 16), ch((num >> 8) & 255), ch(num & 255)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
};

const rnd = (i: number, s = 1): number => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

let _uid = 0;

export const GROUND_Y = 440;
export const BASE_HEAD_H = 52;

type SkinDef = { label: string; v: string; sh: string };
type ClothDef = { label: string; v: string; sh: string };
type BodyDef = {
  label: string; sh: number; ch: number; hp: number; arm: number;
  thigh: number; head: number; heads: number; legRatio: number;
};
type StatureDef = { label: string; body: BodyKind; heads: number; head: number; torso: number; legs: number };
type OutfitDef = {
  label: string; sleeve: 'short' | 'long' | 'none'; top: 'hip' | 'waist' | 'knee';
  bottom: 'pants' | 'dress' | 'rags'; neck: 'round' | 'collar' | 'hood' | 'open' | 'tank';
  open?: boolean; buttons?: boolean; pocket?: boolean; belt?: boolean; tie?: boolean;
  wet?: boolean; torn?: boolean;
};

export type BodyKind =
  | 'slender' | 'slim' | 'average' | 'athletic' | 'muscular' | 'broad'
  | 'stocky' | 'heavy' | 'obese' | 'child' | 'teen' | 'elderly';
export type StatureKind = 'child' | 'short' | 'avg' | 'tall' | 'giant';
export type OutfitKind =
  | 'tee' | 'shirt' | 'hoodie' | 'jacket' | 'coat' | 'suit' | 'uniform'
  | 'tank' | 'dress' | 'raincoat' | 'workwear' | 'rags';
export type WearKind = 'clean' | 'wrinkled' | 'torn' | 'dirty' | 'blood' | 'mud' | 'wet' | 'sweaty';

export const SKIN: SkinDef[] = [
  { label: 'sáng', v: '#F6EFE3', sh: '#DECBB3' },
  { label: 'trung bình', v: '#E8B48C', sh: '#C78A63' },
  { label: 'nâu', v: '#C08A63', sh: '#9E6A48' },
  { label: 'đậm', v: '#8A5A3C', sh: '#69412A' },
];
export const CLOTH: ClothDef[] = [
  { label: 'đen', v: '#19202A', sh: '#0C1017' },
  { label: 'than', v: '#2A3342', sh: '#181E28' },
  { label: 'xám', v: '#69727E', sh: '#49505A' },
  { label: 'xanh dương', v: '#2E6089', sh: '#1C3F5C' },
  { label: 'xanh lá', v: '#4D6848', sh: '#324530' },
  { label: 'nâu', v: '#6E533A', sh: '#4A3726' },
  { label: 'đỏ', v: '#91322A', sh: '#62201A' },
  { label: 'be', v: '#B8AA90', sh: '#8C806A' },
];
export const WEAR_COLOR = { blood: '#9D2B24', bloodDark: '#641A16', mud: '#6B5334', dirt: '#7A7468' };

export const BODIES: Record<BodyKind, BodyDef> = {
  slender: { label: 'GẦY DÀI', sh: 33, ch: 20, hp: 25, arm: 0.78, thigh: 0.80, head: 0.97, heads: 7.9, legRatio: 1.05 },
  slim: { label: 'THON GỌN', sh: 35, ch: 21, hp: 26, arm: 0.86, thigh: 0.88, head: 0.99, heads: 7.6, legRatio: 1.02 },
  average: { label: 'TRUNG BÌNH', sh: 38, ch: 24, hp: 29, arm: 1.00, thigh: 1.00, head: 1.00, heads: 7.5, legRatio: 1.00 },
  athletic: { label: 'THỂ THAO', sh: 43, ch: 24, hp: 30, arm: 1.15, thigh: 1.12, head: 0.99, heads: 7.6, legRatio: 1.01 },
  muscular: { label: 'LỰC LƯỢNG', sh: 48, ch: 29, hp: 34, arm: 1.36, thigh: 1.28, head: 0.99, heads: 7.6, legRatio: 1.00 },
  broad: { label: 'VAI RỘNG', sh: 50, ch: 33, hp: 35, arm: 1.22, thigh: 1.14, head: 1.00, heads: 7.5, legRatio: 0.98 },
  stocky: { label: 'LÙN / VẪM', sh: 42, ch: 33, hp: 35, arm: 1.16, thigh: 1.18, head: 0.99, heads: 6.7, legRatio: 0.90 },
  heavy: { label: 'MẬP', sh: 45, ch: 42, hp: 44, arm: 1.26, thigh: 1.34, head: 1.01, heads: 7.3, legRatio: 0.96 },
  obese: { label: 'BÉO', sh: 49, ch: 53, hp: 53, arm: 1.38, thigh: 1.52, head: 1.02, heads: 7.2, legRatio: 0.94 },
  child: { label: 'TRẺ NHỎ', sh: 26, ch: 19, hp: 21, arm: 0.72, thigh: 0.76, head: 0.84, heads: 5.2, legRatio: 0.82 },
  teen: { label: 'VỊ THÀNH NIÊN', sh: 34, ch: 21, hp: 26, arm: 0.86, thigh: 0.88, head: 0.94, heads: 7.2, legRatio: 1.00 },
  elderly: { label: 'NGƯỜI GIÀ', sh: 35, ch: 27, hp: 29, arm: 0.88, thigh: 0.88, head: 0.98, heads: 7.1, legRatio: 0.96 },
};
export const STATURES: Record<StatureKind, StatureDef> = {
  child: { label: 'TRẺ EM · ~5.2 đầu', body: 'child', heads: 5.2, head: 0.84, torso: 0.94, legs: 0.82 },
  short: { label: 'THẤP · ~6.5 đầu', body: 'stocky', heads: 6.5, head: 0.98, torso: 0.98, legs: 0.88 },
  avg: { label: 'TRUNG BÌNH · ~7.5 đầu', body: 'average', heads: 7.5, head: 1.00, torso: 1.00, legs: 1.00 },
  tall: { label: 'CAO · ~8.0 đầu', body: 'slender', heads: 8.0, head: 1.00, torso: 0.98, legs: 1.08 },
  giant: { label: 'RẤT CAO · ~8.5 đầu', body: 'slender', heads: 8.5, head: 1.02, torso: 1.00, legs: 1.12 },
};
export const OUTFITS: Record<OutfitKind, OutfitDef> = {
  tee: { label: 'ÁO THUN', sleeve: 'short', top: 'hip', bottom: 'pants', neck: 'round' },
  shirt: { label: 'ÁO SƠ MI', sleeve: 'long', top: 'hip', bottom: 'pants', neck: 'collar', buttons: true },
  hoodie: { label: 'HOODIE', sleeve: 'long', top: 'hip', bottom: 'pants', neck: 'hood', pocket: true },
  jacket: { label: 'ÁO KHOÁC', sleeve: 'long', top: 'hip', bottom: 'pants', neck: 'open', open: true },
  coat: { label: 'ÁO CHOÀNG', sleeve: 'long', top: 'knee', bottom: 'pants', neck: 'open', open: true },
  suit: { label: 'BỘ VEST', sleeve: 'long', top: 'hip', bottom: 'pants', neck: 'open', open: true, tie: true },
  uniform: { label: 'ĐỒNG PHỤC', sleeve: 'long', top: 'waist', bottom: 'pants', neck: 'collar', belt: true, buttons: true },
  tank: { label: 'ÁO BA LỖ', sleeve: 'none', top: 'hip', bottom: 'pants', neck: 'tank' },
  dress: { label: 'VÁY', sleeve: 'short', top: 'waist', bottom: 'dress', neck: 'round' },
  raincoat: { label: 'ÁO MƯA', sleeve: 'long', top: 'knee', bottom: 'pants', neck: 'hood', open: true, wet: true },
  workwear: { label: 'ĐỒ LÀM VIỆC', sleeve: 'long', top: 'hip', bottom: 'pants', neck: 'collar', pocket: true, belt: true },
  rags: { label: 'QUẦN ÁO RÁCH', sleeve: 'short', top: 'hip', bottom: 'rags', neck: 'round', torn: true },
};
export const WEARS: [string, WearKind][] = [
  ['SẠCH', 'clean'], ['NHĂN', 'wrinkled'], ['RÁCH', 'torn'], ['LẤM BẨN', 'dirty'],
  ['DÍNH MÁU', 'blood'], ['BÙN ĐẤT', 'mud'], ['ƯỚT', 'wet'], ['MỒ HÔI', 'sweaty'],
];
/** Các tổ hợp có thật trong sheet — dùng cho board review, không phải dữ liệu render. */
export const COMBOS: [string, BodyOptions][] = [
  ['LỰC LƯỢNG · ÁO RÁCH DÍNH MÁU', { body: 'muscular', outfit: 'jacket', wear: 'blood', cloth: 0, sex: 'M' }],
  ['GẦY · ÁO MƯA LẤM BẨN', { body: 'slender', outfit: 'raincoat', wear: 'dirty', cloth: 3, sex: 'M' }],
  ['BÉO · BA LỖ BÙN ĐẤT', { body: 'obese', outfit: 'tank', wear: 'mud', cloth: 6, sex: 'M' }],
  ['TRẺ NHỎ · THUN RÁCH', { body: 'child', outfit: 'tee', wear: 'torn', cloth: 5, sex: 'F' }],
  ['NGƯỜI GIÀ · SƠ MI NHĂN', { body: 'elderly', outfit: 'shirt', wear: 'wrinkled', cloth: 7, sex: 'M' }],
  ['VAI RỘNG · ĐỒ LÀM VIỆC ƯỚT', { body: 'broad', outfit: 'workwear', wear: 'wet', cloth: 4, sex: 'M' }],
  ['THỂ THAO · HOODIE MỒ HÔI', { body: 'athletic', outfit: 'hoodie', wear: 'sweaty', cloth: 2, sex: 'M' }],
  ['NỮ · VÁY DÍNH MÁU', { body: 'slim', outfit: 'dress', wear: 'blood', cloth: 0, sex: 'F' }],
];

export type BodyOptions = {
  body?: BodyKind;
  stature?: StatureKind;
  sex?: 'M' | 'F';
  /** index vào SKIN / CLOTH */
  skin?: number;
  cloth?: number;
  /** override trực tiếp (dùng với Look để giữ Body Lock) */
  skinColor?: string;
  skinShadeColor?: string;
  clothColor?: string;
  clothShadeColor?: string;
  hairColor?: string;
  lineColor?: string;
  outfit?: OutfitKind;
  wear?: WearKind;
  skeleton?: boolean;
  /** true = bỏ đầu/mặt/tóc/bàn tay ở đầu để module face.tsx vẽ thay (BodyHero). Cổ vẫn do body vẽ. */
  headless?: boolean;
  /** false = KHÔNG vẽ hai cánh tay + bàn tay buông dọc thân. Dùng khi scene tự nối tay từ vai tới prop
   *  (ví dụ người lái xe nắm vô lăng), để không còn một cặp tay rời đè lên tay đã nối. Mặc định true. */
  arms?: boolean;
  /** T06: bỏ vòng viền đen dày ở gốc cổ — giảm stroke cổ/cổ áo, chỉ giữ bóng tối mềm dưới cằm. */
  quietNeck?: boolean;
  id?: string;
  vb?: string;
};

export type Geometry = {
  b: BodyDef; o: BodyOptions; female: boolean; isChild: boolean;
  heads: number; headH: number; totalH: number; topY: number;
  headRx: number; headRy: number; headCy: number; chinY: number;
  neckW: number; neckBaseY: number; shoulderY: number; chestY: number;
  waistY: number; hipY: number; crotchY: number; kneeY: number;
  ankleY: number; footY: number; footH: number; fat: number; musc: number; trunkH: number;
};

/** Hình học giải phẫu thống nhất — đặt chân trên GROUND_Y. */
export const bodyGeometry = (o: BodyOptions): Geometry => {
  const base = BODIES[o.body ?? 'average'] ?? BODIES.average;
  const hs = o.stature ? STATURES[o.stature] ?? null : null;
  const female = (o.sex ?? 'M') === 'F';
  const isChild = (o.body ?? 'average') === 'child' || o.stature === 'child';
  const b: BodyDef = {
    ...base,
    sh: base.sh * (female && !isChild ? 0.89 : 1),
    ch: base.ch * (female && !isChild ? 0.90 : 1),
    hp: base.hp * (female && !isChild ? 1.08 : 1),
    arm: base.arm * (female && !isChild ? 0.88 : 1),
    thigh: base.thigh,
  };
  const heads = hs?.heads ?? base.heads;
  const headScale = hs?.head ?? base.head;
  const headH = BASE_HEAD_H * headScale;
  const totalH = headH * heads;
  const topY = GROUND_Y - totalH;
  const headRy = headH * 0.50;
  const headRx = headH * (isChild ? 0.40 : female ? 0.345 : 0.36);
  const headCy = topY + headRy;
  const chinY = topY + headH;
  const postChinH = totalH - headH;
  const legBias = hs?.legs ?? base.legRatio ?? 1;
  const torsoBias = hs?.torso ?? 1;
  const rawTorsoW = 0.453 * torsoBias;
  const rawLegW = 0.547 * legBias;
  const torsoShare = rawTorsoW / (rawTorsoW + rawLegW);
  const torsoH = postChinH * torsoShare;
  const legTotalH = postChinH * (1 - torsoShare);
  const neckLen = headH * (isChild ? 0.22 : 0.27);
  const neckW = headRx * (isChild ? 0.36 : female ? 0.36 : 0.42) * (0.92 + Math.max(0, b.arm - 1) * 0.35);
  const neckBaseY = chinY + neckLen * 0.45;
  const shoulderY = chinY + neckLen;
  const trunkH = torsoH - neckLen;
  const chestY = shoulderY + trunkH * 0.23;
  const waistY = shoulderY + trunkH * 0.60;
  const hipY = shoulderY + trunkH * 0.84;
  const crotchY = chinY + torsoH;
  const footH = clamp(legTotalH * 0.092, 10, 19);
  const ankleY = GROUND_Y - footH;
  const kneeY = crotchY + (ankleY - crotchY) * 0.495;
  const fat = clamp((b.ch / b.sh - 0.66) * 2.25, 0, 1);
  const musc = clamp((b.arm - 0.98) * 1.9, 0, 0.85) * (1 - fat);
  return {
    b, o, female, isChild, heads, headH, totalH, topY, headRx, headRy, headCy, chinY,
    neckW, neckBaseY, shoulderY, chestY, waistY, hipY, crotchY, kneeY, ankleY,
    footY: GROUND_Y, footH, fat, musc, trunkH,
  };
};

type ArmGeom = {
  shX: number; shY: number; elbowX: number; elbowY: number; wristX: number; wristY: number;
  upperR: number; elbowR: number; foreR: number; wristR: number;
};

const armGeom = (g: Geometry, side: number): ArmGeom => {
  const { b, waistY: W, crotchY: C, trunkH } = g;
  const upperR = (g.isChild ? 5.2 : 7.0) * b.arm;
  const shX = b.sh * side;
  return {
    shX,
    shY: g.shoulderY + 7,
    elbowX: Math.max(b.sh + 3, b.ch + upperR + 5.5) * side,
    elbowY: W + 2,
    wristX: Math.max(b.sh + 4, b.hp + upperR + 4.5) * side,
    wristY: C + trunkH * 0.06,
    upperR,
    elbowR: upperR * 0.78,
    foreR: upperR * 0.86,
    wristR: upperR * 0.56,
  };
};

const armShapePath = (g: Geometry, side: number): string => {
  const a = armGeom(g, side);
  const { shX, shY, elbowX, elbowY, wristX, wristY, upperR, elbowR, foreR, wristR } = a;
  const armpitY = shY + upperR * 2.15;
  const innerShX = (g.b.sh - upperR * 0.75) * side;
  return `M ${n(shX)} ${n(shY - upperR * 0.65)}
    C ${n(shX + side * upperR * 1.25)} ${n(shY)}
      ${n(elbowX + side * upperR * 1.15)} ${n((shY + elbowY) * 0.48)}
      ${n(elbowX + side * elbowR)} ${n(elbowY)}
    C ${n(elbowX + side * foreR * 1.12)} ${n(elbowY + (wristY - elbowY) * 0.28)}
      ${n(wristX + side * wristR * 1.15)} ${n(wristY - 12)}
      ${n(wristX + side * wristR)} ${n(wristY)}
    L ${n(wristX - side * wristR)} ${n(wristY)}
    C ${n(wristX - side * wristR * 1.05)} ${n(wristY - 12)}
      ${n(elbowX - side * foreR * 0.92)} ${n(elbowY + (wristY - elbowY) * 0.28)}
      ${n(elbowX - side * elbowR * 0.92)} ${n(elbowY)}
    C ${n(elbowX - side * upperR * 0.85)} ${n((shY + elbowY) * 0.52)}
      ${n(innerShX)} ${n(armpitY + 6)}
      ${n(innerShX)} ${n(armpitY - 6)}
    Z`;
};

type LegGeom = {
  ankleX: number; kneeX: number; outerHipX: number; innerCrotchX: number;
  midThighY: number; outerMidThighX: number; innerMidThighX: number;
  kneeHalfW: number; outerKneeX: number; innerKneeX: number;
  calfY: number; outerCalfX: number; innerCalfX: number;
  ankleHalfW: number; outerAnkleX: number; innerAnkleX: number;
};

const legGeom = (g: Geometry, side: number): LegGeom => {
  const { b, crotchY: C, kneeY: K, ankleY: A, fat, musc } = g;
  const ankleX = Math.max(g.isChild ? 8.5 : 10.5, b.hp * 0.44) * side;
  const kneeX = ankleX + side * 1.4;
  const innerCrotchX = (1.5 + (1 - fat) * 1.5) * side;
  const midThighY = C + (K - C) * 0.42;
  const kneeHalfW = 7.4 + 2.6 * b.thigh + 2.4 * fat;
  const calfY = K + (A - K) * 0.34;
  const ankleHalfW = 4.6 + 1.15 * b.thigh + 2.1 * fat;
  return {
    ankleX: Math.abs(ankleX), kneeX: Math.abs(kneeX),
    outerHipX: b.hp * 0.98 * side, innerCrotchX,
    midThighY, outerMidThighX: (b.hp * 0.96 + musc * 2.4) * side,
    innerMidThighX: (Math.abs(innerCrotchX) + 3.2 - fat * 2.2) * side,
    kneeHalfW, outerKneeX: kneeX + side * kneeHalfW,
    innerKneeX: Math.max(2.6 - fat * 1.2, Math.abs(kneeX) - kneeHalfW * 0.90) * side,
    calfY, outerCalfX: kneeX + side * kneeHalfW * (1.08 + musc * 0.14 + fat * 0.08),
    innerCalfX: Math.max(2.6, Math.abs(kneeX) - kneeHalfW * (0.98 + musc * 0.16 + fat * 0.10)) * side,
    ankleHalfW, outerAnkleX: ankleX + side * ankleHalfW,
    innerAnkleX: (Math.abs(ankleX) - ankleHalfW * 0.92) * side,
  };
};

const legShapePath = (g: Geometry, side: number, ease = 0): string => {
  const { crotchY: C, hipY: H, kneeY: K, ankleY: A } = g;
  const l = legGeom(g, side);
  const s = side;
  const topY = H + (C - H) * 0.25;
  const outHip = l.outerHipX + s * ease;
  const outMid = l.outerMidThighX + s * ease;
  const outKnee = l.outerKneeX + s * ease * 0.95;
  const outCalf = l.outerCalfX + s * ease * 0.95;
  const outAnk = l.outerAnkleX + s * ease * 0.9;
  const inAnk = l.innerAnkleX - s * ease * 0.85;
  const inCalf = l.innerCalfX - s * ease * 0.85;
  const inKnee = l.innerKneeX - s * ease * 0.85;
  const inMid = l.innerMidThighX - s * ease * 0.4;
  const inCrotch = l.innerCrotchX;
  return `M ${n(outHip)} ${n(topY)}
    C ${n(outHip + s * 2.5)} ${n(C + 8)} ${n(outMid)} ${n(l.midThighY - 10)} ${n(outMid)} ${n(l.midThighY)}
    C ${n(outMid)} ${n(l.midThighY + 20)} ${n(outKnee + s * 1)} ${n(K - 18)} ${n(outKnee)} ${n(K)}
    C ${n(outCalf + s * 1)} ${n(K + (l.calfY - K) * 0.6)} ${n(outCalf)} ${n(l.calfY)} ${n(outCalf)} ${n(l.calfY)}
    C ${n(outCalf)} ${n(l.calfY + (A - l.calfY) * 0.48)} ${n(outAnk + s * 0.8)} ${n(A - 16)} ${n(outAnk)} ${n(A)}
    Q ${n((outAnk + inAnk) * 0.5)} ${n(A + 4)} ${n(inAnk)} ${n(A)}
    C ${n(inAnk - s * 0.8)} ${n(A - 16)} ${n(inCalf)} ${n(l.calfY + (A - l.calfY) * 0.48)} ${n(inCalf)} ${n(l.calfY)}
    C ${n(inCalf)} ${n(K + (l.calfY - K) * 0.5)} ${n(inKnee)} ${n(K + 14)} ${n(inKnee)} ${n(K)}
    C ${n(inKnee)} ${n(K - 18)} ${n(inMid)} ${n(l.midThighY + 18)} ${n(inMid)} ${n(l.midThighY)}
    C ${n(inMid)} ${n(l.midThighY - 14)} ${n(inCrotch)} ${n(C + 8)} ${n(inCrotch)} ${n(C)}
    L ${n(s * 0.5)} ${n(C)}
    L ${n(s * 0.5)} ${n(topY)} Z`;
};

export const torsoPath = (g: Geometry): string => {
  const { b, neckW: nw, neckBaseY: NB, shoulderY: S, chestY: Ch, waistY: W, hipY: H, crotchY: C, fat } = g;
  const sh = b.sh, ch = b.ch, hp = b.hp;
  const ribW = ch * (1.14 - fat * 0.08);
  const armpitY = S + (Ch - S) * 1.1;
  return `M ${n(-nw)} ${n(NB - 6)}
    L ${n(-nw * 1.05)} ${n(NB + 2)}
    C ${n(-nw * 1.6)} ${n(NB + 6)} ${n(-sh * 0.66)} ${n(S - 2)} ${n(-sh)} ${n(S + 5)}
    C ${n(-sh * 0.96)} ${n(S + 16)} ${n(-sh * 0.84)} ${n(armpitY)} ${n(-sh * 0.82)} ${n(armpitY + 4)}
    C ${n(-ribW * 1.04)} ${n(Ch + 8)} ${n(-ch * 1.04)} ${n(W - 14)} ${n(-ch)} ${n(W)}
    C ${n(-ch * 0.98)} ${n(W + (H - W) * 0.42)} ${n(-hp * 0.98)} ${n(H - 12)} ${n(-hp)} ${n(H)}
    C ${n(-hp * 0.98)} ${n(H + (C - H) * 0.55)} ${n(-hp * 0.72)} ${n(C - 4)} ${n(-hp * 0.36)} ${n(C)}
    Q 0 ${n(C + 5)} ${n(hp * 0.36)} ${n(C)}
    C ${n(hp * 0.72)} ${n(C - 4)} ${n(hp * 0.98)} ${n(H + (C - H) * 0.55)} ${n(hp)} ${n(H)}
    C ${n(hp * 0.98)} ${n(H - 12)} ${n(ch * 0.98)} ${n(W + (H - W) * 0.42)} ${n(ch)} ${n(W)}
    C ${n(ch * 1.04)} ${n(W - 14)} ${n(ribW * 1.04)} ${n(Ch + 8)} ${n(sh * 0.82)} ${n(armpitY + 4)}
    C ${n(sh * 0.84)} ${n(armpitY)} ${n(sh * 0.96)} ${n(S + 16)} ${n(sh)} ${n(S + 5)}
    C ${n(sh * 0.66)} ${n(S - 2)} ${n(nw * 1.6)} ${n(NB + 6)} ${n(nw * 1.05)} ${n(NB + 2)}
    L ${n(nw)} ${n(NB - 6)}
    Q 0 ${n(NB - 2)} ${n(-nw)} ${n(NB - 6)} Z`;
};

const line = (x1: number, y1: number, x2: number, y2: number, w: number, fill: string, extra = ''): string =>
  `<path d="M ${n(x1)} ${n(y1)} L ${n(x2)} ${n(y2)}" fill="none" stroke="${fill}" stroke-width="${n(w)}" stroke-linecap="round" ${extra}/>`;

const palette = (o: BodyOptions) => {
  const s = SKIN[o.skin ?? 1] ?? SKIN[1];
  const c = CLOTH[o.cloth ?? 1] ?? CLOTH[1];
  return {
    s: o.skinColor ?? s.v,
    sh: o.skinShadeColor ?? s.sh,
    base: o.clothColor ?? c.v,
    dark: o.clothShadeColor ?? c.sh,
    hair: o.hairColor,
    line: o.lineColor,
  };
};

/** MapLook → BodyOptions: palette lấy từ CharSpec.look, không gõ hex da/áo rải rác. */
export const bodyFromLook = (
  look: { skin: string; skinShade: string; jacket: string; jacketShade: string; hair: string; line: string },
  rest: Omit<BodyOptions, 'skinColor' | 'skinShadeColor' | 'clothColor' | 'clothShadeColor' | 'hairColor' | 'lineColor'> = {},
): BodyOptions => ({
  skinColor: look.skin,
  skinShadeColor: look.skinShade,
  clothColor: look.jacket,
  clothShadeColor: look.jacketShade,
  hairColor: look.hair,
  lineColor: look.line,
  ...rest,
});

/** Vẽ phần thân giải phẫu (đầu, mặt, cổ, thân, tay, chân, bàn tay, bàn chân). */
export const bodyInner = (o: BodyOptions): string => {
  const g = bodyGeometry(o), b = g.b;
  const P = palette(o);
  const { s, sh: skinShade } = P;
  const sex = o.sex ?? 'M', longHair = sex === 'F' && !g.isChild;
  const E = P.line ?? '#0B1017';
  const out: string[] = [];

  if (longHair && !o.headless) {
    out.push(`<path d="M ${n(-g.headRx * 1.12)} ${n(g.headCy - 2)}
      Q ${n(-g.headRx * 1.25)} ${n(g.headCy - g.headRy - 9)} 0 ${n(g.headCy - g.headRy - 11)}
      Q ${n(g.headRx * 1.25)} ${n(g.headCy - g.headRy - 9)} ${n(g.headRx * 1.12)} ${n(g.headCy - 2)}
      L ${n(g.headRx * 1.26)} ${n(g.headCy + g.headRy + 26)}
      Q ${n(g.headRx * 0.88)} ${n(g.headCy + g.headRy + 16)} ${n(g.headRx * 0.80)} ${n(g.headCy + 4)}
      L ${n(-g.headRx * 0.80)} ${n(g.headCy + 4)}
      Q ${n(-g.headRx * 0.88)} ${n(g.headCy + g.headRy + 16)} ${n(-g.headRx * 1.26)} ${n(g.headCy + g.headRy + 26)} Z"
      fill="#261A16" stroke="${E}" stroke-width="1.6"/>`);
  }

  [-1, 1].forEach((side) => {
    if (o.arms !== false) {
      const a = armGeom(g, side);
      out.push(`<path d="${armShapePath(g, side)}" fill="${s}" stroke="${E}" stroke-width="2.2" stroke-linejoin="round"/>`);
      out.push(`<path d="M ${n(a.elbowX - side * a.elbowR * 0.45)} ${n(a.elbowY + 1)}
        Q ${n(a.elbowX)} ${n(a.elbowY + 4)} ${n(a.elbowX + side * a.elbowR * 0.45)} ${n(a.elbowY + 1)}"
        fill="none" stroke="${skinShade}" stroke-width="1.2" opacity=".45" stroke-linecap="round"/>`);
      const wx = a.wristX, wy = a.wristY, wr = a.wristR;
      const handLen = g.headH * 0.41;
      out.push(`<path d="M ${n(wx - side * wr * 0.95)} ${n(wy - 1)}
        C ${n(wx - side * wr * 1.85)} ${n(wy + handLen * 0.25)}
          ${n(wx - side * wr * 1.95)} ${n(wy + handLen * 0.56)}
          ${n(wx - side * wr * 1.35)} ${n(wy + handLen * 0.62)}
        C ${n(wx - side * wr * 1.05)} ${n(wy + handLen * 0.60)}
          ${n(wx - side * wr * 0.95)} ${n(wy + handLen * 0.42)}
          ${n(wx - side * wr * 0.85)} ${n(wy + handLen * 0.48)}
        L ${n(wx - side * wr * 0.72)} ${n(wy + handLen * 0.92)}
        Q ${n(wx)} ${n(wy + handLen * 1.08)} ${n(wx + side * wr * 0.72)} ${n(wy + handLen * 0.88)}
        C ${n(wx + side * wr * 1.25)} ${n(wy + handLen * 0.48)}
          ${n(wx + side * wr * 1.18)} ${n(wy + handLen * 0.18)}
          ${n(wx + side * wr * 0.95)} ${n(wy - 1)} Z"
        fill="${s}" stroke="${E}" stroke-width="1.7" stroke-linejoin="round"/>`);
    }
    const l = legGeom(g, side);
    out.push(`<path d="${legShapePath(g, side)}" fill="${s}" stroke="${E}" stroke-width="2.2" stroke-linejoin="round"/>`);
    out.push(`<path d="M ${n(side * l.kneeX - side * l.kneeHalfW * 0.42)} ${n(g.kneeY + 3)}
      Q ${n(side * l.kneeX)} ${n(g.kneeY + 6.5)} ${n(side * l.kneeX + side * l.kneeHalfW * 0.42)} ${n(g.kneeY + 3)}"
      fill="none" stroke="${skinShade}" stroke-width="1.2" opacity=".35" stroke-linecap="round"/>`);
    const ay = g.ankleY, fy = g.footY;
    const inA = l.innerAnkleX, outA = l.outerAnkleX;
    const inF = inA - side * 1.4;
    const outF = outA + side * (g.isChild ? 3.5 : 5.2);
    out.push(`<path d="M ${n(inA)} ${n(ay - 1)}
      C ${n(inA - side * 0.8)} ${n(ay + g.footH * 0.42)}
        ${n(inF - side * 1.2)} ${n(fy - g.footH * 0.25)}
        ${n(inF)} ${n(fy - 1.5)}
      Q ${n((inF + outF) * 0.5)} ${n(fy + 2.2)} ${n(outF)} ${n(fy - 1.8)}
      C ${n(outF + side * 0.8)} ${n(fy - g.footH * 0.35)}
        ${n(outA + side * 1.8)} ${n(ay + g.footH * 0.40)}
        ${n(outA)} ${n(ay - 1)} Z"
      fill="${s}" stroke="${E}" stroke-width="1.7" stroke-linejoin="round"/>`);
    out.push(`<path d="M ${n(inF + side * 2)} ${n(fy - 3.5)} Q ${n((inF + outF) * 0.5)} ${n(fy - 5)} ${n(outF - side * 2)} ${n(fy - 3)}"
      fill="none" stroke="${skinShade}" stroke-width="1.2" opacity=".55" stroke-linecap="round"/>`);
  });

  out.push(`<path d="${torsoPath(g)}" fill="${s}" stroke="${E}" stroke-width="2.2" stroke-linejoin="round"/>`);
  out.push(`<path d="M ${n(-g.neckW * 1.1)} ${n(g.shoulderY - 1)}
    Q ${n(-b.sh * 0.36)} ${n(g.shoulderY + 5)} ${n(-b.sh * 0.72)} ${n(g.shoulderY + 2)}
    M ${n(g.neckW * 1.1)} ${n(g.shoulderY - 1)}
    Q ${n(b.sh * 0.36)} ${n(g.shoulderY + 5)} ${n(b.sh * 0.72)} ${n(g.shoulderY + 2)}"
    fill="none" stroke="${skinShade}" stroke-width="1.5" opacity=".52" stroke-linecap="round"/>`);
  if (!g.isChild) {
    const pecW = b.sh * 0.64, pecY = g.chestY + 3;
    out.push(`<path d="M ${n(-pecW)} ${n(pecY - 3)} Q ${n(-pecW * 0.48)} ${n(pecY + 5)} ${n(-3)} ${n(pecY)}
      M ${n(pecW)} ${n(pecY - 3)} Q ${n(pecW * 0.48)} ${n(pecY + 5)} ${n(3)} ${n(pecY)}"
      fill="none" stroke="${skinShade}" stroke-width="1.6" opacity="${g.female ? '.46' : '.34'}" stroke-linecap="round"/>`);
    out.push(`<circle cx="0" cy="${n(g.waistY + 3)}" r="1.4" fill="${skinShade}" opacity=".5"/>`);
  }
  out.push(`<path d="M ${n(-b.ch * 0.80)} ${n(g.waistY - 16)}
    C ${n(-b.ch * 0.85)} ${n(g.waistY + 4)} ${n(-b.hp * 0.74)} ${n(g.hipY - 8)} ${n(-b.hp * 0.62)} ${n(g.hipY + 2)}
    M ${n(b.ch * 0.80)} ${n(g.waistY - 16)}
    C ${n(b.ch * 0.85)} ${n(g.waistY + 4)} ${n(b.hp * 0.74)} ${n(g.hipY - 8)} ${n(b.hp * 0.62)} ${n(g.hipY + 2)}"
    fill="none" stroke="${skinShade}" stroke-width="1.6" opacity=".24" stroke-linecap="round"/>`);

  out.push(`<path d="M ${n(-g.neckW)} ${n(g.chinY - 8)}
    L ${n(-g.neckW)} ${n(g.neckBaseY + 6)}
    Q 0 ${n(g.neckBaseY + 11)} ${n(g.neckW)} ${n(g.neckBaseY + 6)}
    L ${n(g.neckW)} ${n(g.chinY - 8)}${o.quietNeck ? '' : ' Z'}"
    fill="${s}" stroke="${o.quietNeck ? 'none' : E}" stroke-width="1.9"/>`);
  if (o.quietNeck) {
    out.push(`<path d="M ${n(-g.neckW)} ${n(g.chinY - 4)} L ${n(-g.neckW)} ${n(g.neckBaseY + 3)}
      M ${n(g.neckW)} ${n(g.chinY - 4)} L ${n(g.neckW)} ${n(g.neckBaseY + 3)}"
      fill="none" stroke="${E}" stroke-width="1.9" stroke-linecap="round"/>`);
  }
  out.push(`<path d="M ${n(-g.neckW * 0.9)} ${n(g.chinY - 1)} Q 0 ${n(g.chinY + 8)} ${n(g.neckW * 0.9)} ${n(g.chinY - 1)}"
    fill="${skinShade}" opacity=".45"/>`);
  if (!o.headless) {
  [-1, 1].forEach((side) => {
    out.push(`<ellipse cx="${n(side * g.headRx * 0.98)}" cy="${n(g.headCy + g.headRy * 0.08)}"
      rx="${n(g.headRx * 0.14)}" ry="${n(g.headRy * 0.24)}"
      fill="${s}" stroke="${E}" stroke-width="1.6"/>`);
  });

  const rx = g.headRx, ry = g.headRy, cy = g.headCy;
  const jawW = rx * (g.isChild ? 0.66 : g.female ? 0.62 : 0.70);
  const chinW = rx * (g.isChild ? 0.28 : g.female ? 0.24 : 0.30);
  out.push(`<path d="M 0 ${n(cy - ry)}
    C ${n(rx * 0.78)} ${n(cy - ry)} ${n(rx * 1.04)} ${n(cy - ry * 0.42)} ${n(rx)} ${n(cy + ry * 0.04)}
    C ${n(rx * 0.98)} ${n(cy + ry * 0.44)} ${n(jawW)} ${n(cy + ry * 0.74)} ${n(chinW)} ${n(cy + ry * 0.94)}
    Q 0 ${n(cy + ry * 1.04)} ${n(-chinW)} ${n(cy + ry * 0.94)}
    C ${n(-jawW)} ${n(cy + ry * 0.74)} ${n(-rx * 0.98)} ${n(cy + ry * 0.44)} ${n(-rx)} ${n(cy + ry * 0.04)}
    C ${n(-rx * 1.04)} ${n(cy - ry * 0.42)} ${n(-rx * 0.78)} ${n(cy - ry)} 0 ${n(cy - ry)} Z"
    fill="${s}" stroke="${E}" stroke-width="2.1" stroke-linejoin="round"/>`);
  out.push(`<path d="M ${n(-rx * 1.02)} ${n(cy - ry * 0.14)}
    C ${n(-rx * 1.06)} ${n(cy - ry * 0.78)} ${n(-rx * 0.56)} ${n(cy - ry * 1.12)} 0 ${n(cy - ry * 1.10)}
    C ${n(rx * 0.56)} ${n(cy - ry * 1.12)} ${n(rx * 1.06)} ${n(cy - ry * 0.78)} ${n(rx * 1.02)} ${n(cy - ry * 0.14)}
    Q ${n(rx * 0.86)} ${n(cy - ry * 0.46)} ${n(rx * 0.58)} ${n(cy - ry * 0.54)}
    Q 0 ${n(cy - ry * 0.62)} ${n(-rx * 0.58)} ${n(cy - ry * 0.54)}
    Q ${n(-rx * 0.86)} ${n(cy - ry * 0.46)} ${n(-rx * 1.02)} ${n(cy - ry * 0.14)} Z"
    fill="${P.hair ?? (longHair ? '#261A16' : '#231915')}" stroke="${E}" stroke-width="1.4" stroke-linejoin="round"/>`);

  const eyeY = cy - ry * 0.02;
  const eyeX = rx * 0.36;
  out.push(`<path d="M ${n(-eyeX - rx * 0.18)} ${n(eyeY - ry * 0.14)} Q ${n(-eyeX)} ${n(eyeY - ry * 0.24)} ${n(-eyeX + rx * 0.18)} ${n(eyeY - ry * 0.14)}
    M ${n(eyeX - rx * 0.18)} ${n(eyeY - ry * 0.14)} Q ${n(eyeX)} ${n(eyeY - ry * 0.24)} ${n(eyeX + rx * 0.18)} ${n(eyeY - ry * 0.14)}"
    fill="none" stroke="${shade(s, -34)}" stroke-width="1.8" stroke-linecap="round"/>`);
  out.push(`<ellipse cx="${n(-eyeX)}" cy="${n(eyeY)}" rx="2.2" ry="1.6" fill="${E}"/>
    <ellipse cx="${n(eyeX)}" cy="${n(eyeY)}" rx="2.2" ry="1.6" fill="${E}"/>`);
  out.push(`<path d="M 0 ${n(eyeY + 2)} L -1.8 ${n(cy + ry * 0.28)} Q 0 ${n(cy + ry * 0.34)} 2.2 ${n(cy + ry * 0.28)}"
    fill="none" stroke="${skinShade}" stroke-width="1.5" stroke-linecap="round" opacity=".88"/>`);
  out.push(`<path d="M ${n(-rx * 0.19)} ${n(cy + ry * 0.55)} Q 0 ${n(cy + ry * 0.63)} ${n(rx * 0.19)} ${n(cy + ry * 0.55)}"
    fill="none" stroke="${shade(s, -28)}" stroke-width="1.7" stroke-linecap="round"/>`);
  }

  if (o.skeleton) {
    const marks: [string, number][] = [
      ['0H · đỉnh', g.topY], ['1H · cằm', g.chinY], ['1.5H · vai', g.shoulderY],
      ['3.0H · eo', g.waistY], ['3.6H · hông', g.hipY], ['4.0H · háng', g.crotchY],
      ['5.6H · gối', g.kneeY], ['7.1H · cổ chân', g.ankleY], ['7.5H · đất', g.footY],
    ];
    out.push(`<g fill="none" stroke="#7FE8FF" stroke-width="1.1" stroke-dasharray="4 4" opacity="0.72">
      <path d="M 0 ${n(g.topY)} L 0 ${n(g.footY)}"/>
      ${marks.map(([, y]) => `<path d="M ${n(-92)} ${n(y)} L ${n(b.sh + 18)} ${n(y)}"/>`).join('')}
    </g>`);
    out.push(`<g font-size="9.5" fill="#7FE8FF" font-family="monospace">
      ${marks.map(([lbl, y]) => `<text x="-152" y="${n(y + 3)}">${lbl}</text>`).join('')}
      <text x="${n(b.sh + 22)}" y="${n(g.shoulderY + 3)}">sh=${n(b.sh)}</text>
      <text x="${n(b.sh + 22)}" y="${n(g.waistY + 3)}">ch=${n(b.ch)}</text>
      <text x="${n(b.sh + 22)}" y="${n(g.hipY + 3)}">hp=${n(b.hp)}</text>
      <text x="${n(b.sh + 22)}" y="${n(g.crotchY + 3)}">arm=${b.arm}</text>
      <text x="${n(b.sh + 22)}" y="${n(g.footY + 3)}">${n(g.heads)}H</text>
    </g>`);
  }
  return out.join('');
};

/** Tạo hình khối tay áo bọc khít cánh tay giải phẫu. */
const sleeveShapePath = (g: Geometry, side: number, type: OutfitDef['sleeve'], ease: number): string => {
  const a = armGeom(g, side);
  const { shX, shY, elbowX, elbowY, wristX, wristY, upperR, elbowR, foreR, wristR } = a;
  const s = side;
  const armpitY = shY + upperR * 2.15;
  const innerShX = (g.b.sh - upperR * 0.75) * s;
  if (type === 'short') {
    const midY = shY + (elbowY - shY) * 0.56;
    const midX = shX + (elbowX - shX) * 0.56;
    const r = upperR * 0.94 + ease;
    return `M ${n(shX)} ${n(shY - upperR * 0.65 - ease * 0.4)}
      C ${n(shX + s * (upperR * 1.25 + ease))} ${n(shY)}
        ${n(midX + s * (r + 1))} ${n(midY - 8)}
        ${n(midX + s * r)} ${n(midY)}
      Q ${n(midX)} ${n(midY + 4)} ${n(midX - s * r * 0.9)} ${n(midY - 1)}
      C ${n(innerShX - s * ease * 0.4)} ${n(armpitY + 5)}
        ${n(innerShX)} ${n(armpitY - 6)}
        ${n(shX)} ${n(shY - upperR * 0.65 - ease * 0.4)} Z`;
  }
  const cuffY = wristY - 5;
  const t = (cuffY - elbowY) / (wristY - elbowY);
  const cuffX = elbowX + (wristX - elbowX) * t;
  const cuffR = wristR + ease * 0.85;
  const uR = upperR + ease;
  const eR = elbowR + ease * 0.95;
  const fR = foreR + ease * 0.9;
  return `M ${n(shX)} ${n(shY - upperR * 0.65 - ease * 0.4)}
    C ${n(shX + s * (uR * 1.25))} ${n(shY)}
      ${n(elbowX + s * uR * 1.1)} ${n((shY + elbowY) * 0.48)}
      ${n(elbowX + s * eR)} ${n(elbowY)}
    C ${n(elbowX + s * fR * 1.1)} ${n(elbowY + (cuffY - elbowY) * 0.30)}
      ${n(cuffX + s * cuffR * 1.1)} ${n(cuffY - 10)}
      ${n(cuffX + s * cuffR)} ${n(cuffY)}
    Q ${n(cuffX)} ${n(cuffY + 4)} ${n(cuffX - s * cuffR)} ${n(cuffY)}
    C ${n(cuffX - s * cuffR * 1.05)} ${n(cuffY - 10)}
      ${n(elbowX - s * fR * 0.95)} ${n(elbowY + (cuffY - elbowY) * 0.30)}
      ${n(elbowX - s * eR * 0.95)} ${n(elbowY)}
    C ${n(elbowX - s * uR * 0.85)} ${n((shY + elbowY) * 0.52)}
      ${n(innerShX - s * ease * 0.3)} ${n(armpitY + 6)}
      ${n(innerShX)} ${n(armpitY - 6)}
    Z`;
};

/** Lớp quần áo — dựng theo khung tọa độ của bodyGeometry(), không lòi hông hay lệch khớp. */
export const outfitInner = (o: BodyOptions): string => {
  const g = bodyGeometry(o), b = g.b, st = OUTFITS[o.outfit ?? 'tee'];
  const P = palette(o);
  const { base, dark: darkCloth } = P;
  const E = P.line ?? '#0B1017';
  const { neckW: nw, neckBaseY: NB, shoulderY: S, chestY: Ch, waistY: W, hipY: H, crotchY: C, kneeY: K, ankleY: A, fat } = g;
  const sh = b.sh, ch = b.ch, hp = b.hp;
  const ease = (st.open || o.outfit === 'hoodie' || o.outfit === 'raincoat' || o.outfit === 'workwear') ? 3.2 : 1.8;
  const pantEase = (o.outfit === 'suit' || o.outfit === 'uniform') ? 2.4 : 3.6;
  const topY = st.top === 'waist' ? W + 3 : st.top === 'hip' ? H + (C - H) * 0.45 : K + 6;
  const topWidthAtBottom = st.top === 'waist' ? ch + ease : st.top === 'hip' ? hp + ease * 1.15 : hp + ease * 2.2;
  const out: string[] = [];

  if (st.bottom === 'pants') {
    const pantTopY = W - 2;
    const cuffY = A - 4;
    out.push(`<path d="M ${n(-ch - pantEase * 0.5)} ${n(pantTopY)}
      C ${n(-ch - pantEase * 0.6)} ${n(pantTopY + (H - pantTopY) * 0.45)} ${n(-hp - pantEase)} ${n(H - 10)} ${n(-hp - pantEase)} ${n(H)}
      L ${n(-hp - pantEase)} ${n(H + (C - H) * 0.35)}
      L ${n(hp + pantEase)} ${n(H + (C - H) * 0.35)}
      L ${n(hp + pantEase)} ${n(H)}
      C ${n(hp + pantEase)} ${n(H - 10)} ${n(ch + pantEase * 0.6)} ${n(pantTopY + (H - pantTopY) * 0.45)} ${n(ch + pantEase * 0.5)} ${n(pantTopY)}
      Q 0 ${n(pantTopY + 4)} ${n(-ch - pantEase * 0.5)} ${n(pantTopY)} Z"
      fill="${base}" stroke="${E}" stroke-width="2.1" stroke-linejoin="round"/>`);
    [-1, 1].forEach((side) => {
      const l = legGeom(g, side);
      const s = side;
      const topLegY = H + (C - H) * 0.25;
      const outHip = l.outerHipX + s * pantEase;
      const outMid = l.outerMidThighX + s * pantEase;
      const outKnee = l.outerKneeX + s * pantEase * 0.95;
      const outCalf = l.outerCalfX + s * pantEase * 0.95;
      const outCuff = l.outerAnkleX + s * pantEase * 0.95;
      const inCuff = l.innerAnkleX - s * pantEase * 0.90;
      const inCalf = l.innerCalfX - s * pantEase * 0.85;
      const inKnee = l.innerKneeX - s * pantEase * 0.85;
      const inMid = l.innerMidThighX - s * pantEase * 0.45;
      const inCrotch = l.innerCrotchX;
      out.push(`<path d="M ${n(outHip)} ${n(topLegY)}
        C ${n(outHip + s * 2)} ${n(C + 8)} ${n(outMid)} ${n(l.midThighY - 10)} ${n(outMid)} ${n(l.midThighY)}
        C ${n(outMid)} ${n(l.midThighY + 20)} ${n(outKnee)} ${n(K - 18)} ${n(outKnee)} ${n(K)}
        C ${n(outCalf)} ${n(K + (l.calfY - K) * 0.55)} ${n(outCalf)} ${n(l.calfY)} ${n(outCalf)} ${n(l.calfY)}
        C ${n(outCalf)} ${n(l.calfY + (cuffY - l.calfY) * 0.5)} ${n(outCuff + s * 0.5)} ${n(cuffY - 14)} ${n(outCuff)} ${n(cuffY)}
        Q ${n((outCuff + inCuff) * 0.5)} ${n(cuffY + 4)} ${n(inCuff)} ${n(cuffY)}
        C ${n(inCuff - s * 0.5)} ${n(cuffY - 14)} ${n(inCalf)} ${n(l.calfY + (cuffY - l.calfY) * 0.5)} ${n(inCalf)} ${n(l.calfY)}
        C ${n(inCalf)} ${n(K + (l.calfY - K) * 0.5)} ${n(inKnee)} ${n(K + 14)} ${n(inKnee)} ${n(K)}
        C ${n(inKnee)} ${n(K - 18)} ${n(inMid)} ${n(l.midThighY + 18)} ${n(inMid)} ${n(l.midThighY)}
        C ${n(inMid)} ${n(l.midThighY - 14)} ${n(inCrotch)} ${n(C + 8)} ${n(inCrotch)} ${n(C)}
        L ${n(s * 0.4)} ${n(C)} L ${n(s * 0.4)} ${n(topLegY)} Z"
        fill="${base}" stroke="${E}" stroke-width="2.1" stroke-linejoin="round"/>`);
      out.push(`<path d="M ${n(outCuff - s * 1)} ${n(cuffY - 2)} Q ${n((outCuff + inCuff) * 0.5)} ${n(cuffY + 2)} ${n(inCuff + s * 1)} ${n(cuffY - 2)}"
        fill="none" stroke="${darkCloth}" stroke-width="1.8" opacity=".65" stroke-linecap="round"/>`);
    });
    out.push(`<path d="M 0 ${n(pantTopY + 5)} L 0 ${n(H + 10)} Q 3 ${n(H + 15)} 5 ${n(H + 17)}"
      fill="none" stroke="${darkCloth}" stroke-width="1.6" opacity=".65" stroke-linecap="round"/>`);
  } else if (st.bottom === 'dress' || st.bottom === 'rags') {
    const hemY = st.bottom === 'rags' ? K + 12 : K + 4;
    const hemW = hp + (st.bottom === 'rags' ? 14 : 18);
    out.push(`<path d="M ${n(-ch - ease)} ${n(W)}
      C ${n(-ch - ease - 4)} ${n(W + 30)} ${n(-hemW + 8)} ${n(hemY - 24)} ${n(-hemW)} ${n(hemY)}
      Q 0 ${n(hemY + 12)} ${n(hemW)} ${n(hemY)}
      C ${n(hemW - 8)} ${n(hemY - 24)} ${n(ch + ease + 4)} ${n(W + 30)} ${n(ch + ease)} ${n(W)} Z"
      fill="${base}" stroke="${E}" stroke-width="2.2" stroke-linejoin="round"/>`);
    out.push(`<path d="M ${n(-ch * 0.4)} ${n(W + 14)} Q ${n(-hemW * 0.45)} ${n(hemY - 22)} ${n(-hemW * 0.5)} ${n(hemY + 4)}
      M ${n(ch * 0.4)} ${n(W + 14)} Q ${n(hemW * 0.45)} ${n(hemY - 22)} ${n(hemW * 0.5)} ${n(hemY + 4)}"
      fill="none" stroke="${darkCloth}" stroke-width="1.8" opacity=".45" stroke-linecap="round"/>`);
  }

  [-1, 1].forEach((side) => {
    if (st.sleeve === 'none' || o.arms === false) return;
    out.push(`<path d="${sleeveShapePath(g, side, st.sleeve, ease)}" fill="${base}" stroke="${E}" stroke-width="2.1" stroke-linejoin="round"/>`);
  });

  const neckHalf = nw * (st.neck === 'tank' ? 1.65 : 1.18);
  const neckDrop = st.neck === 'round' ? 9 : st.neck === 'tank' ? 20 : st.neck === 'open' ? 24 : 10;
  const ribW = ch * (1.14 - fat * 0.08) + ease;
  const armpitY = S + (Ch - S) * 1.1;

  if (st.neck === 'tank') {
    const strapOut = sh * 0.64, strapIn = neckHalf;
    out.push(`<path d="M ${n(-strapOut)} ${n(NB + 6)}
      L ${n(-strapIn)} ${n(NB + 4)}
      Q 0 ${n(S + neckDrop)} ${n(strapIn)} ${n(NB + 4)}
      L ${n(strapOut)} ${n(NB + 6)}
      C ${n(strapOut * 0.94)} ${n(S + 18)} ${n(sh * 0.84 + ease)} ${n(armpitY)} ${n(sh * 0.84 + ease)} ${n(armpitY + 4)}
      C ${n(ribW)} ${n(Ch + 8)} ${n(ch + ease)} ${n(W - 14)} ${n(ch + ease)} ${n(W)}
      C ${n(ch + ease)} ${n((W + topY) * 0.5)} ${n(topWidthAtBottom)} ${n(topY - 12)} ${n(topWidthAtBottom)} ${n(topY)}
      Q 0 ${n(topY + 6)} ${n(-topWidthAtBottom)} ${n(topY)}
      C ${n(-topWidthAtBottom)} ${n(topY - 12)} ${n(-ch - ease)} ${n((W + topY) * 0.5)} ${n(-ch - ease)} ${n(W)}
      C ${n(-ch - ease)} ${n(W - 14)} ${n(-ribW)} ${n(Ch + 8)} ${n(-sh * 0.84 - ease)} ${n(armpitY + 4)}
      C ${n(-sh * 0.84 - ease)} ${n(armpitY)} ${n(-strapOut * 0.94)} ${n(S + 18)} ${n(-strapOut)} ${n(NB + 6)} Z"
      fill="${base}" stroke="${E}" stroke-width="2.1" stroke-linejoin="round"/>`);
  } else {
    const shTop = sh + ease * 0.4;
    out.push(`<path d="M ${n(-neckHalf)} ${n(NB + 2)}
      Q 0 ${n(S + neckDrop)} ${n(neckHalf)} ${n(NB + 2)}
      C ${n(sh * 0.65)} ${n(S - 2)} ${n(shTop)} ${n(S + 4)} ${n(shTop)} ${n(S + 6)}
      C ${n(shTop * 0.96)} ${n(S + 16)} ${n(sh * 0.84 + ease)} ${n(armpitY)} ${n(sh * 0.84 + ease)} ${n(armpitY + 4)}
      C ${n(ribW)} ${n(Ch + 8)} ${n(ch + ease)} ${n(W - 14)} ${n(ch + ease)} ${n(W)}
      ${st.top === 'waist' ? `L ${n(ch + ease)} ${n(topY)}` : `C ${n(ch + ease)} ${n(W + (topY - W) * 0.42)} ${n(topWidthAtBottom)} ${n(topY - 14)} ${n(topWidthAtBottom)} ${n(topY)}`}
      Q 0 ${n(topY + 7)} ${n(-topWidthAtBottom)} ${n(topY)}
      ${st.top === 'waist' ? `L ${n(-ch - ease)} ${n(W)}` : `C ${n(-topWidthAtBottom)} ${n(topY - 14)} ${n(-ch - ease)} ${n(W + (topY - W) * 0.42)} ${n(-ch - ease)} ${n(W)}`}
      C ${n(-ch - ease)} ${n(W - 14)} ${n(-ribW)} ${n(Ch + 8)} ${n(-sh * 0.84 - ease)} ${n(armpitY + 4)}
      C ${n(-sh * 0.84 - ease)} ${n(armpitY)} ${n(-shTop * 0.96)} ${n(S + 16)} ${n(-shTop)} ${n(S + 6)}
      C ${n(-shTop)} ${n(S + 4)} ${n(-sh * 0.65)} ${n(S - 2)} ${n(-neckHalf)} ${n(NB + 2)} Z"
      fill="${base}" stroke="${E}" stroke-width="${o.quietNeck ? '1' : '2.2'}" stroke-linejoin="round"/>`);
  }

  if (st.neck === 'hood') {
    out.push(`<path d="M ${n(-neckHalf * 1.45)} ${n(NB + 4)}
      Q ${n(-neckHalf * 1.55)} ${n(NB - 12)} 0 ${n(NB - 15)}
      Q ${n(neckHalf * 1.55)} ${n(NB - 12)} ${n(neckHalf * 1.45)} ${n(NB + 4)}
      Q 0 ${n(S + 14)} ${n(-neckHalf * 1.45)} ${n(NB + 4)} Z"
      fill="${darkCloth}" stroke="${E}" stroke-width="1.9" stroke-linejoin="round"/>`);
    out.push(`<path d="M ${n(-4)} ${n(S + 10)} L ${n(-5)} ${n(Ch + 4)} M ${n(4)} ${n(S + 10)} L ${n(5)} ${n(Ch + 4)}"
      stroke="#CFD6DF" stroke-width="1.4" stroke-linecap="round" opacity=".75"/>`);
  }
  if (st.neck === 'collar') {
    out.push(`<path d="M ${n(-neckHalf)} ${n(NB + 2)} L 0 ${n(S + neckDrop + 4)} L ${n(-neckHalf * 1.25)} ${n(S + 16)} Z
      M ${n(neckHalf)} ${n(NB + 2)} L 0 ${n(S + neckDrop + 4)} L ${n(neckHalf * 1.25)} ${n(S + 16)} Z"
      fill="${darkCloth}" stroke="${E}" stroke-width="1.2" stroke-linejoin="round"/>`);
  }
  if (st.buttons) {
    out.push(`<path d="M 0 ${n(S + neckDrop + 4)} L 0 ${n(topY + 2)}" stroke="${darkCloth}" stroke-width="1.5" opacity=".75"/>`);
    for (let y = S + neckDrop + 16; y < topY - 10; y += 18) out.push(`<circle cx="0" cy="${n(y)}" r="1.4" fill="${darkCloth}"/>`);
  }
  if (st.open) {
    const innerCol = o.outfit === 'suit' ? '#E4E8EE' : '#9AA4B2';
    const vBottom = Math.min(W - 8, S + 56);
    out.push(`<path d="M ${n(-neckHalf * 0.95)} ${n(NB + 3)} Q 0 ${n(S + 10)} ${n(neckHalf * 0.95)} ${n(NB + 3)} L 0 ${n(vBottom)} Z"
      fill="${innerCol}" stroke="${E}" stroke-width="1.4" stroke-linejoin="round"/>`);
    out.push(`<path d="M 0 ${n(vBottom)} L 0 ${n(topY + 5)}" stroke="${darkCloth}" stroke-width="2.2"/>`);
    out.push(`<path d="M ${n(-neckHalf)} ${n(NB + 3)} L ${n(-neckHalf * 1.55)} ${n(S + 24)} L ${n(-4)} ${n(vBottom)}
      M ${n(neckHalf)} ${n(NB + 3)} L ${n(neckHalf * 1.55)} ${n(S + 24)} L ${n(4)} ${n(vBottom)}"
      fill="none" stroke="${darkCloth}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  if (st.tie) {
    out.push(`<path d="M 0 ${n(S + 8)} L -3.5 ${n(S + 18)} L 0 ${n(Math.min(W - 10, S + 54))} L 3.5 ${n(S + 18)} Z"
      fill="#8A1E1A" stroke="${E}" stroke-width="0.9"/>`);
  }
  if (st.belt) {
    out.push(`<rect x="${n(-ch - ease - 0.5)}" y="${n(W - 4)}" width="${n((ch + ease + 0.5) * 2)}" height="8" rx="1.5"
      fill="${darkCloth}" stroke="${E}" stroke-width="1.4"/>
      <rect x="-5.5" y="${n(W - 4.5)}" width="11" height="9" rx="1.5" fill="#A5AFBA" stroke="${E}" stroke-width="1.1"/>`);
  }
  if (st.pocket) {
    out.push(`<path d="M ${n(-ch * 0.72)} ${n(W + 4)} L ${n(ch * 0.72)} ${n(W + 4)}
      L ${n(ch * 0.84)} ${n(W + 26)} L ${n(-ch * 0.84)} ${n(W + 26)} Z"
      fill="${darkCloth}" opacity=".55" stroke="${E}" stroke-width="1.3" stroke-linejoin="round"/>`);
  }
  if (st.wet) {
    out.push(`<path d="M ${n(-sh * 0.65)} ${n(S + 16)} Q ${n(-ch * 0.5)} ${n(W - 12)} ${n(-hp * 0.7)} ${n(H + 22)}
      M ${n(sh * 0.45)} ${n(Ch + 8)} Q ${n(ch * 0.65)} ${n(W + 10)} ${n(hp * 0.55)} ${n(K - 18)}"
      fill="none" stroke="#CFE3FF" stroke-width="3" opacity=".32" stroke-linecap="round"/>`);
  }
  return out.join('');
};

type WearLayer = { maskId: string | null; defs: string; overlay: string };

/** Lớp tình trạng bề mặt — rách lộ da thật bằng mask, bẩn/máu/bùn bị clip gọn vào thân. */
export const wearLayer = (o: BodyOptions, uid: string): WearLayer => {
  const g = bodyGeometry(o), b = g.b, st = OUTFITS[o.outfit ?? 'tee'];
  const w = o.wear ?? 'clean', out: string[] = [];
  const { shoulderY: S, waistY: W, hipY: H, kneeY: K, ankleY: A } = g;

  if (w === 'torn' || st.torn || o.outfit === 'rags') {
    const maskId = `mask_${uid}`;
    const holes = [
      { x: -b.ch * 0.52, y: S + (W - S) * 0.42, r: 9 },
      { x: b.ch * 0.58, y: W - 12, r: 8 },
      { x: -b.hp * 0.38, y: H + 26, r: 11 },
      { x: b.hp * 0.44, y: K - 18, r: 10 },
    ];
    const holeShapes = holes.map((h, i) => {
      const pts = Array.from({ length: 9 }, (_, j) => {
        const a = (j / 9) * Math.PI * 2;
        const rr = h.r * (0.55 + rnd(j, i + 8) * 0.65);
        return `${n(h.x + Math.cos(a) * rr)} ${n(h.y + Math.sin(a) * rr)}`;
      }).join(' L ');
      return `M ${pts} Z`;
    });
    const defs = `<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" x="-140" y="-30" width="280" height="500">
      <rect x="-140" y="-30" width="280" height="500" fill="white"/>
      ${holeShapes.map((d) => `<path d="${d}" fill="black"/>`).join('')}
    </mask></defs>`;
    const fray = holeShapes.map((d) =>
      `<path d="${d}" fill="none" stroke="#0B1017" stroke-width="2.1" stroke-dasharray="3 2.5" opacity=".78"/>`
    ).join('');
    const threads: string[] = [];
    for (let i = 0; i < 14; i++) {
      const h = holes[i % holes.length], a = rnd(i, 11) * Math.PI * 2;
      const x = h.x + Math.cos(a) * h.r * 0.85, y = h.y + Math.sin(a) * h.r * 0.85;
      threads.push(line(x, y, x + Math.cos(a) * 5.5, y + Math.sin(a) * 5.5, 1.4, '#928A7C', 'opacity="0.72"'));
    }
    return { maskId, defs, overlay: fray + threads.join('') };
  }

  if (w === 'wrinkled') {
    for (let i = 0; i < 8; i++) {
      const y = S + 24 + i * ((W - S - 20) / 8);
      const x = (rnd(i, 3) * 2 - 1) * b.ch * 0.65;
      out.push(`<path d="M ${n(x - 9)} ${n(y)} Q ${n(x)} ${n(y + 4)} ${n(x + 9)} ${n(y - 1)}"
        fill="none" stroke="#05080C" stroke-width="1.7" opacity=".32" stroke-linecap="round"/>`);
    }
    out.push(`<path d="M ${n(-b.hp * 0.56)} ${n(K - 8)} q 6 5 12 -2 q 6 5 12 -2
      M ${n(b.hp * 0.30)} ${n(K - 4)} q 6 5 12 -2"
      fill="none" stroke="#05080C" stroke-width="1.7" opacity=".30" stroke-linecap="round"/>`);
  }

  if (w === 'dirty' || w === 'mud' || w === 'blood' || w === 'sweaty') {
    const cfg = {
      dirty: { col: WEAR_COLOR.dirt, num: 24, a: 0.30, r: 6.5 },
      mud: { col: WEAR_COLOR.mud, num: 22, a: 0.44, r: 9.5 },
      blood: { col: WEAR_COLOR.blood, num: 22, a: 0.78, r: 7.5 },
      sweaty: { col: '#0A121C', num: 9, a: 0.24, r: 12 },
    }[w];
    const clipId = `clip_${uid}`;
    const clipShape = `<defs><clipPath id="${clipId}">
      <path d="${torsoPath(g)}"/>
      <path d="${legShapePath(g, -1, 4)}"/>
      <path d="${legShapePath(g, 1, 4)}"/>
    </clipPath></defs>`;
    const spots: string[] = [];
    for (let i = 0; i < cfg.num; i++) {
      const yMin = w === 'mud' ? H : S + 22;
      const yMax = w === 'mud' ? A - 10 : K + 30;
      const y = yMin + rnd(i, 1) * (yMax - yMin);
      const x = (rnd(i, 2) * 2 - 1) * b.hp * 0.92;
      const r = cfg.r * (0.35 + rnd(i, 4) * 0.85);
      spots.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r)}" ry="${n(r * (0.55 + rnd(i, 5) * 0.5))}"
        fill="${cfg.col}" opacity="${n(cfg.a * (0.55 + rnd(i, 6) * 0.45))}"
        transform="rotate(${n(rnd(i, 7) * 90)} ${n(x)} ${n(y)})"/>`);
    }
    if (w === 'blood') {
      spots.push(`<path d="M ${n(-b.ch * 0.65)} ${n(S + 32)} Q ${n(-b.ch * 0.1)} ${n(S + 52)} ${n(b.ch * 0.32)} ${n(S + 40)}"
        fill="none" stroke="${WEAR_COLOR.bloodDark}" stroke-width="6.5" opacity="0.62" stroke-linecap="round"/>`);
      for (let i = 0; i < 6; i++) {
        const x = -b.ch * 0.3 + rnd(i, 9) * b.ch * 0.85, y = S + 54 + rnd(i, 10) * 44;
        spots.push(`<path d="M ${n(x)} ${n(y)} L ${n(x + 1.5)} ${n(y + 10 + rnd(i, 12) * 14)}"
          stroke="${WEAR_COLOR.blood}" stroke-width="${n(1.8 + rnd(i, 13) * 1.8)}" opacity="0.78" stroke-linecap="round"/>`);
      }
    }
    out.push(clipShape, `<g clip-path="url(#${clipId})">${spots.join('')}</g>`);
  }

  if (w === 'wet') {
    out.push(`<path d="M ${n(-b.sh * 0.75)} ${n(S + 14)} Q 0 ${n(S + 4)} ${n(b.sh * 0.75)} ${n(S + 14)}"
      fill="none" stroke="#BBD8FF" stroke-width="2.5" opacity=".38" stroke-linecap="round"/>`);
    for (let i = 0; i < 14; i++) {
      const y = S + 24 + rnd(i, 14) * (K - S - 10);
      const x = (rnd(i, 15) * 2 - 1) * b.ch * 0.85;
      out.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(1.8 + rnd(i, 16) * 3.5)}" ry="${n(4 + rnd(i, 17) * 9)}"
        fill="#BBD8FF" opacity="${n(0.10 + rnd(i, 18) * 0.16)}"/>`);
    }
  }
  return { maskId: null, defs: '', overlay: out.join('') };
};

/** Ghép hoàn chỉnh: body -> outfit (có mask nếu rách) -> wear. Trả về nội dung SVG (không có <svg>). */
export const figureInner = (o: BodyOptions, uid?: string): string => {
  const id = uid ?? o.id ?? `f${++_uid}`;
  const clo = outfitInner(o);
  const w = wearLayer(o, id);
  const outfitLayer = w.maskId
    ? `${w.defs}<g mask="url(#${w.maskId})">${clo}</g>`
    : clo;
  // figureSVG trong sheet luôn tắt thước đo giải phẫu (chỉ bật ở card Anatomy qua bodySVGString).
  return `${bodyInner({ ...o, skeleton: false })}${outfitLayer}${w.overlay}`;
};

export const figureSVGString = (o: BodyOptions, uid?: string): string =>
  `<svg viewBox="${o.vb ?? '-135 -20 270 480'}" xmlns="http://www.w3.org/2000/svg">${figureInner(o, uid)}</svg>`;

export const bodySVGString = (o: BodyOptions): string =>
  `<svg viewBox="${o.vb ?? '-135 -20 270 480'}" xmlns="http://www.w3.org/2000/svg">${bodyInner(o)}</svg>`;

export type BodyFigureProps = BodyOptions & {
  /** Điểm đặt giữa hai bàn chân (mặt đất) trong world space. */
  x?: number;
  y?: number;
  /** Tỷ lệ; local 1 head unit = 52px. */
  s?: number;
  rot?: number;
  mirror?: boolean;
};

/** Full-body figure cho engine: x/y là mặt đất, scale đưa chiều cao vào shot. */
export const BodyFigure: React.FC<BodyFigureProps> = ({
  x = 0, y = 0, s = 1, rot = 0, mirror = false, id, ...o
}) => (
  <g
    transform={`translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${n(mirror ? -s : s)} ${n(s)}) translate(0 ${-GROUND_Y})`}
    dangerouslySetInnerHTML={{ __html: figureInner({ ...o, id }, id) }}
  />
);

/** Dạng SVG độc lập, dùng cho sheet/preview. */
export const BodyFigureSVG: React.FC<BodyFigureProps & { vb?: string }> = ({ vb, id, ...o }) => (
  <g dangerouslySetInnerHTML={{ __html: figureSVGString({ ...o, id, vb }, id) }} />
);
