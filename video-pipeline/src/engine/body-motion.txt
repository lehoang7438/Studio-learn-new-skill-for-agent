import React from 'react';
import { clamp, easeInOut, lerp } from './anim';
import { Expr, Look, LOOKS } from './rig';
import {
  bodyFromLook,
  bodyGeometry,
  BodyKind,
  BodyOptions,
  CLOTH,
  GROUND_Y,
  OUTFITS,
  OutfitKind,
  SKIN,
  StatureKind,
  WEAR_COLOR,
  WearKind,
} from './body';
import { faceFromLook, faceGeometry, faceInner, FaceOptions, shade } from './face';

// -------------------------------------------------------------------------------------------------
// BODY MOTION ENGINE — Khớp động đa đoạn (2 đốt cột sống + cổ/đầu + 2 tay + 2 chân + bàn chân)
// Hỗ trợ đầy đủ Body Lock (`Look`), 12 dáng người (`body`), 5 chiều cao (`stature`), 12 trang phục
// (`outfit`), 8 tình trạng (`wear`), khuôn mặt v2 (`face.tsx`) và trích xuất khớp world-space (`anchors`).
//
// Quy ước góc (khi `facing = 1`, nhân vật quay sang phải +x):
//   • Các đốt đi LÊN (spine1, spine2, neck, head): 0° = thẳng đứng hướng lên (-y), + = gập về trước (+x), - = ngả ra sau (-x).
//   • Các đốt đi XUỐNG (arm, leg, foot): 0° = thẳng đứng hướng xuống (+y), + = vung về trước (+x), - = vung ra sau (-x).
//   • Bàn chân: 90° = đặt phẳng trên sàn hướng về trước (+x).
// -------------------------------------------------------------------------------------------------

const n = (v: number) => Math.round(v * 10) / 10;
const rad = (d: number) => (d * Math.PI) / 180;

export type Pt = { x: number; y: number };
export type HandGripKind = 'open' | 'fist' | 'point' | 'grip';

export type MotionKind =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'limp'
  | 'sneak'
  | 'climb'
  | 'jump'
  | 'fall'
  | 'collapse'
  | 'crawl'
  | 'sit'
  | 'sitHunched'
  | 'squat'
  | 'bend'
  | 'kneel'
  | 'lie'
  | 'prone'
  | 'phone'
  | 'torch'
  | 'knock'
  | 'panic'
  | 'lookBack'
  | 'reach'
  | 'punch'
  | 'kick'
  | 'cheer';

export type MotionPose = {
  spine1: number; // góc cột sống dưới (hông -> eo)
  spine2: number; // góc cột sống trên (eo -> vai)
  neck: number;   // góc cổ (vai -> gốc đầu)
  head: number;   // góc đầu
  /** [đùi, cẳng chân, bàn chân] */
  fLeg: [number, number, number];
  bLeg: [number, number, number];
  /** [cánh tay trên, cẳng tay] */
  fArm: [number, number];
  bArm: [number, number];
  airY?: number;         // độ cao nhấc khỏi mặt đất (nhảy / ngã)
  groundKnee?: boolean;  // gối có chạm mặt đất không (quỳ / khuỵu)
  lieGround?: boolean;   // nằm sát sàn (ngửa / sấp / trườn)
  prop?: 'seat';
  expr?: Expr | 'sad';
  faceView?: FaceOptions['view'];
  fHand?: HandGripKind;
  bHand?: HandGripKind;
  fx?: 'speed' | 'impact' | 'panic' | 'jump';
};

export type MotionSegment = {
  f: number;
  motion: MotionKind;
  speed?: number;
  override?: Partial<MotionPose>;
};

export type MotionAnchors = {
  hip: Pt;
  waist: Pt;
  shoulder: Pt;
  neck: Pt;
  head: Pt;
  fElbow: Pt;
  fWrist: Pt;
  bElbow: Pt;
  bWrist: Pt;
  fKnee: Pt;
  fAnkle: Pt;
  bKnee: Pt;
  bAnkle: Pt;
  feetY: number;
};

// -------------------- THƯ VIỆN 27 HÀNH ĐỘNG (MỖI HÀNH ĐỘNG LÀ HÀM THUẦN THEO CLOCK `t`) --------------------

type MotionFn = (t: number, speed: number) => MotionPose;

const osc = (t: number, period: number, phase = 0) => Math.sin((t / period) * Math.PI * 2 + phase);

export const MOTIONS: Record<MotionKind, MotionFn> = {
  idle: (t, sp) => {
    const br = osc(t, 48 / sp);
    return {
      spine1: 1 + br * 1.2,
      spine2: 3 + br * 1.8,
      neck: 2,
      head: 1 + br * 1.2,
      fLeg: [7, 2, 90],
      bLeg: [-6, -8, 86],
      fArm: [4 + br * 1.5, 10 + br * 2],
      bArm: [-2 - br, 6],
      expr: 'neutral',
      faceView: 'threequarter',
    };
  },

  walk: (t, sp) => {
    const ph = (t * 0.22 * sp);
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const fThigh = 24 * s;
    const bThigh = -24 * s;
    const fShin = fThigh - Math.max(0, 32 * Math.sin(ph + 1.1));
    const bShin = bThigh - Math.max(0, 32 * Math.sin(ph + 1.1 + Math.PI));
    return {
      spine1: 6,
      spine2: 9 + Math.abs(c) * 2,
      neck: 6,
      head: 3 + c * 2,
      fLeg: [fThigh, fShin, 90 + Math.max(-16, fShin * 0.35)],
      bLeg: [bThigh, bShin, 90 + Math.max(-16, bShin * 0.35)],
      fArm: [-22 * s, -22 * s + 16 + Math.abs(s) * 14],
      bArm: [22 * s, 22 * s + 16 + Math.abs(s) * 14],
      airY: Math.abs(c) * 4,
      expr: 'neutral',
      faceView: 'profile',
    };
  },

  run: (t, sp) => {
    const ph = t * 0.36 * sp;
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const fThigh = 48 * s + 12;
    const bThigh = -48 * s + 12;
    const fShin = fThigh - (22 + 52 * Math.max(0, -Math.sin(ph + 0.5)));
    const bShin = bThigh - (22 + 52 * Math.max(0, Math.sin(ph + 0.5)));
    return {
      spine1: 20,
      spine2: 26 + Math.abs(c) * 3,
      neck: 18,
      head: 8,
      fLeg: [fThigh, fShin, 84],
      bLeg: [bThigh, bShin, 78],
      fArm: [-44 * s, -44 * s + 82],
      bArm: [44 * s, 44 * s + 82],
      airY: Math.max(0, Math.abs(c) * 14 - 4),
      expr: 'worried',
      faceView: 'profile',
      fx: 'speed',
    };
  },

  sprint: (t, sp) => {
    const ph = t * 0.48 * sp;
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const fThigh = 58 * s + 14;
    const bThigh = -58 * s + 14;
    const fShin = fThigh - (18 + 64 * Math.max(0, -Math.sin(ph + 0.4)));
    const bShin = bThigh - (18 + 64 * Math.max(0, Math.sin(ph + 0.4)));
    return {
      spine1: 28,
      spine2: 36,
      neck: 24,
      head: 10,
      fLeg: [fThigh, fShin, 74],
      bLeg: [bThigh, bShin, 70],
      fArm: [-58 * s, -58 * s + 92],
      bArm: [58 * s, 58 * s + 92],
      airY: Math.max(0, Math.abs(c) * 18 - 5),
      expr: 'shock',
      faceView: 'profile',
      fHand: 'fist',
      bHand: 'fist',
      fx: 'speed',
    };
  },

  limp: (t, sp) => {
    const ph = t * 0.16 * sp;
    const dip = Math.max(0, Math.sin(ph));
    return {
      spine1: 12 + dip * 14,
      spine2: 18 + dip * 16,
      neck: 14 + dip * 8,
      head: 10 + dip * 6,
      fLeg: [18 * Math.sin(ph) + 8, 8 * Math.sin(ph) - 10, 90],
      bLeg: [-14 - 8 * dip, -22 - 12 * dip, 74],
      fArm: [18 + dip * 22, 26 + dip * 28],
      bArm: [-12, 8],
      expr: 'tired',
      faceView: 'profile',
    };
  },

  sneak: (t, sp) => {
    const ph = t * 0.15 * sp;
    const s = Math.sin(ph);
    return {
      spine1: 30,
      spine2: 42 + Math.abs(s) * 4,
      neck: 22,
      head: 4,
      fLeg: [36 + 14 * s, -16 - 10 * Math.max(0, -s), 82],
      bLeg: [-12 - 14 * s, -44, 62],
      fArm: [30 - 10 * s, 96],
      bArm: [-20 + 10 * s, 46],
      expr: 'worried',
      faceView: 'profile',
    };
  },

  climb: (t, sp) => {
    const ph = t * 0.2 * sp;
    const s = Math.sin(ph);
    return {
      spine1: 16,
      spine2: 22,
      neck: 10,
      head: -8,
      fLeg: [54 + 26 * s, -10, 88],
      bLeg: [18 - 26 * s, -42, 74],
      fArm: [128 - 28 * s, 150 - 20 * s],
      bArm: [128 + 28 * s, 150 + 20 * s],
      fHand: 'grip',
      bHand: 'grip',
      expr: 'tired',
      faceView: 'profile',
    };
  },

  jump: (t, sp) => {
    const p = clamp((t * sp) / 36);
    const arc = Math.sin(p * Math.PI);
    const crouch = p < 0.2 ? (1 - p / 0.2) : 0;
    return {
      spine1: 10 + crouch * 14,
      spine2: 6 + crouch * 18,
      neck: 4,
      head: -8,
      fLeg: [74 * arc + crouch * 46, -18 * arc - crouch * 24, 64],
      bLeg: [16 * arc + crouch * 32, -70 * arc - crouch * 20, 32],
      fArm: [142 * arc + 10, 160 * arc + 24],
      bArm: [120 * arc, 146 * arc + 18],
      airY: arc * 64,
      expr: 'happy',
      faceView: 'profile',
      fx: arc > 0.35 ? 'jump' : undefined,
    };
  },

  fall: (t, sp) => {
    const p = clamp((t * sp) / 28);
    return {
      spine1: lerp(-18, -46, p),
      spine2: lerp(-24, -56, p),
      neck: lerp(-14, -38, p),
      head: lerp(-6, -20, p),
      fLeg: [54, 14, 102],
      bLeg: [14, -16, 72],
      fArm: [-32 + Math.sin(t * 0.5) * 14, -56],
      bArm: [96 + Math.cos(t * 0.5) * 14, 126],
      airY: 22 * (1 - p * 0.6),
      expr: 'shock',
      faceView: 'profile',
      fx: 'panic',
    };
  },

  collapse: (t, sp) => {
    const p = easeInOut(clamp((t * sp) / 30));
    return {
      spine1: lerp(10, 44, p),
      spine2: lerp(14, 68, p),
      neck: lerp(12, 86, p),
      head: lerp(8, 114, p),
      fLeg: [lerp(18, 84, p), lerp(-8, -28, p), lerp(90, 40, p)],
      bLeg: [lerp(-10, 44, p), lerp(-18, -86, p), lerp(82, 16, p)],
      fArm: [lerp(12, 18, p), lerp(22, 4, p)],
      bArm: [lerp(-8, 28, p), lerp(10, 12, p)],
      groundKnee: p > 0.45,
      expr: 'tired',
      faceView: 'profile',
    };
  },

  crawl: (t, sp) => {
    const ph = t * 0.18 * sp;
    const s = Math.sin(ph);
    return {
      spine1: 86,
      spine2: 76,
      neck: 40,
      head: 12,
      fLeg: [96 + 14 * s, 84 - 16 * s, 28],
      bLeg: [88 - 14 * s, 78 + 16 * s, 22],
      fArm: [48 + 20 * s, 96 + 12 * s],
      bArm: [60 - 20 * s, 108 - 12 * s],
      lieGround: true,
      expr: 'worried',
      faceView: 'profile',
    };
  },

  sit: (t, sp) => {
    const br = osc(t, 44 / sp);
    return {
      spine1: -4 + br,
      spine2: 2 + br * 1.5,
      neck: 4,
      head: 2 + br,
      fLeg: [86, 4, 90],
      bLeg: [80, -4, 86],
      fArm: [24, 72 + br * 2],
      bArm: [30, 82],
      prop: 'seat',
      expr: 'neutral',
      faceView: 'threequarter',
    };
  },

  sitHunched: (t, sp) => {
    const br = osc(t, 36 / sp);
    return {
      spine1: 18,
      spine2: 34 + br * 2,
      neck: 52,
      head: 68 + br * 2,
      fLeg: [86, -6, 86],
      bLeg: [80, -10, 82],
      fArm: [54, 138],
      bArm: [58, 142],
      prop: 'seat',
      expr: 'sad',
      faceView: 'profile',
    };
  },

  squat: (t, sp) => {
    const br = osc(t, 40 / sp);
    return {
      spine1: 26,
      spine2: 32 + br * 1.5,
      neck: 14,
      head: 4,
      fLeg: [98, -28, 86],
      bLeg: [86, -34, 82],
      fArm: [42, 62],
      bArm: [54, 84],
      expr: 'worried',
      faceView: 'profile',
    };
  },

  bend: (t, sp) => {
    const br = osc(t, 42 / sp);
    return {
      spine1: 58,
      spine2: 74 + br * 2,
      neck: 58,
      head: 40,
      fLeg: [8, -6, 88],
      bLeg: [-8, -12, 82],
      fArm: [24, 34 + br * 4],
      bArm: [14, 24],
      expr: 'neutral',
      faceView: 'profile',
    };
  },

  kneel: (t, sp) => {
    const br = osc(t, 42 / sp);
    return {
      spine1: 6,
      spine2: 10 + br * 1.5,
      neck: 6,
      head: 2,
      fLeg: [84, 2, 90],
      bLeg: [-10, -88, 18],
      fArm: [18, 52],
      bArm: [-14, 18],
      groundKnee: true,
      expr: 'sad',
      faceView: 'profile',
    };
  },

  lie: (t, sp) => {
    const br = osc(t, 52 / sp);
    return {
      spine1: -88,
      spine2: -84 + br,
      neck: -74,
      head: -66,
      fLeg: [82, 68, 120],
      bLeg: [90, 86, 132],
      fArm: [-64, -78],
      bArm: [-112, -130],
      lieGround: true,
      expr: 'tired',
      faceView: 'profile',
    };
  },

  prone: (t, sp) => {
    const br = osc(t, 46 / sp);
    return {
      spine1: 84,
      spine2: 72 + br,
      neck: 38,
      head: 10,
      fLeg: [96, 88, 30],
      bLeg: [88, 80, 22],
      fArm: [52, 102],
      bArm: [64, 114],
      lieGround: true,
      expr: 'worried',
      faceView: 'profile',
    };
  },

  phone: (t, sp) => {
    const br = osc(t, 46 / sp);
    return {
      spine1: 2,
      spine2: 8 + br,
      neck: 24,
      head: 34 + br,
      fLeg: [10, 4, 90],
      bLeg: [-8, -10, 86],
      fArm: [24, 112 + br * 2],
      bArm: [16, 84],
      fHand: 'grip',
      expr: 'neutral',
      faceView: 'threequarter',
    };
  },

  torch: (t, sp) => {
    const scan = osc(t, 64 / sp) * 8;
    return {
      spine1: 8,
      spine2: 14,
      neck: 10,
      head: 4 + scan * 0.4,
      fLeg: [18, 8, 90],
      bLeg: [-14, -20, 84],
      fArm: [58 + scan * 0.5, 92 + scan],
      bArm: [-8, 14],
      fHand: 'grip',
      expr: 'worried',
      faceView: 'profile',
    };
  },

  knock: (t, sp) => {
    const hit = Math.abs(Math.sin(t * 0.55 * sp));
    return {
      spine1: 8,
      spine2: 14 + hit * 3,
      neck: 8,
      head: 2,
      fLeg: [16, 6, 90],
      bLeg: [-12, -16, 84],
      fArm: [48 + hit * 28, 118 - hit * 22],
      bArm: [10, 26],
      fHand: 'fist',
      expr: 'worried',
      faceView: 'profile',
      fx: hit > 0.9 ? 'impact' : undefined,
    };
  },

  panic: (t, sp) => {
    const sh = osc(t, 8 / sp) * 3;
    return {
      spine1: -16,
      spine2: -8 + sh,
      neck: -4,
      head: -10 - sh * 0.6,
      fLeg: [28, -8, 86],
      bLeg: [-14, -26, 78],
      fArm: [46 + sh, 148],
      bArm: [64 - sh, 158],
      expr: 'shock',
      faceView: 'threequarter',
      fx: 'panic',
    };
  },

  lookBack: (t, sp) => {
    const turn = easeInOut(clamp((t * sp) / 18));
    return {
      spine1: 4,
      spine2: lerp(8, -6, turn),
      neck: lerp(6, -12, turn),
      head: lerp(4, -18, turn),
      fLeg: [16, 6, 90],
      bLeg: [-14, -20, 84],
      fArm: [-10, 12],
      bArm: [14, 34],
      expr: turn > 0.5 ? 'shock' : 'worried',
      faceView: turn > 0.45 ? 'threequarter' : 'profile',
      fx: turn > 0.7 ? 'panic' : undefined,
    };
  },

  reach: (t, sp) => {
    const p = easeInOut(clamp((t * sp) / 22));
    return {
      spine1: lerp(4, 16, p),
      spine2: lerp(8, 22, p),
      neck: 10,
      head: 4,
      fLeg: [20, 8, 90],
      bLeg: [-14, -22, 82],
      fArm: [lerp(20, 82, p), lerp(32, 92, p)],
      bArm: [12, 40],
      expr: 'sad',
      faceView: 'profile',
    };
  },

  punch: (t, sp) => {
    const p = clamp((t * sp) / 16);
    const snap = p < 0.35 ? -p / 0.35 : (p - 0.35) / 0.65;
    return {
      spine1: 18,
      spine2: 24,
      neck: 14,
      head: 4,
      fLeg: [36, 16, 94],
      bLeg: [-34, -44, 68],
      fArm: [lerp(28, 90, snap), lerp(110, 92, snap)],
      bArm: [24, 136],
      fHand: 'fist',
      bHand: 'fist',
      expr: 'angry',
      faceView: 'profile',
      fx: p > 0.72 ? 'impact' : undefined,
    };
  },

  kick: (t, sp) => {
    const p = easeInOut(clamp((t * sp) / 18));
    return {
      spine1: lerp(-6, -24, p),
      spine2: lerp(-8, -30, p),
      neck: -18,
      head: -4,
      fLeg: [lerp(20, 104, p), lerp(10, 102, p), 124],
      bLeg: [-4, -10, 84],
      fArm: [42, 122],
      bArm: [-36, 56],
      expr: 'angry',
      faceView: 'profile',
      fx: p > 0.78 ? 'impact' : undefined,
    };
  },

  cheer: (t, sp) => {
    const wav = osc(t, 14 / sp) * 14;
    return {
      spine1: -6,
      spine2: -10,
      neck: -8,
      head: -12,
      fLeg: [22, 14, 92],
      bLeg: [-16, -24, 76],
      fArm: [152 + wav, 168 + wav * 0.6],
      bArm: [138 - wav, 158 - wav * 0.6],
      expr: 'happy',
      faceView: 'threequarter',
    };
  },
};

export const blendMotion = (a: MotionPose, b: MotionPose, k: number): MotionPose => {
  const t = clamp(k);
  return {
    spine1: lerp(a.spine1, b.spine1, t),
    spine2: lerp(a.spine2, b.spine2, t),
    neck: lerp(a.neck, b.neck, t),
    head: lerp(a.head, b.head, t),
    fLeg: [lerp(a.fLeg[0], b.fLeg[0], t), lerp(a.fLeg[1], b.fLeg[1], t), lerp(a.fLeg[2], b.fLeg[2], t)],
    bLeg: [lerp(a.bLeg[0], b.bLeg[0], t), lerp(a.bLeg[1], b.bLeg[1], t), lerp(a.bLeg[2], b.bLeg[2], t)],
    fArm: [lerp(a.fArm[0], b.fArm[0], t), lerp(a.fArm[1], b.fArm[1], t)],
    bArm: [lerp(a.bArm[0], b.bArm[0], t), lerp(a.bArm[1], b.bArm[1], t)],
    airY: lerp(a.airY ?? 0, b.airY ?? 0, t),
    groundKnee: t < 0.5 ? a.groundKnee : b.groundKnee,
    lieGround: t < 0.5 ? a.lieGround : b.lieGround,
    prop: t < 0.5 ? a.prop : b.prop,
    expr: t < 0.5 ? a.expr : b.expr,
    faceView: t < 0.5 ? a.faceView : b.faceView,
    fHand: t < 0.5 ? a.fHand : b.fHand,
    bHand: t < 0.5 ? a.bHand : b.bHand,
    fx: t < 0.5 ? a.fx : b.fx,
  };
};

/** Nội suy mượt theo chuỗi các hành động: ví dụ `walk` -> `lookBack` -> `panic` -> `run`. */
export const sampleMotionSeq = (t: number, seq: MotionSegment[], transitionFrames = 8): MotionPose => {
  if (!seq.length) return MOTIONS.idle(t, 1);
  let idx = 0;
  for (let i = 0; i < seq.length; i++) {
    if (t >= seq[i].f) idx = i;
  }
  const cur = seq[idx];
  const localT = Math.max(0, t - cur.f);
  const curPose: MotionPose = {
    ...MOTIONS[cur.motion](localT, cur.speed ?? 1),
    ...(cur.override ?? {}),
  };
  if (idx > 0 && localT < transitionFrames) {
    const prev = seq[idx - 1];
    const prevPose: MotionPose = {
      ...MOTIONS[prev.motion](Math.max(0, t - prev.f), prev.speed ?? 1),
      ...(prev.override ?? {}),
    };
    return blendMotion(prevPose, curPose, easeInOut(localT / Math.max(1, transitionFrames)));
  }
  return curPose;
};

// -------------------- HÀM TÍNH HÌNH HỌC 2D KHỚP ĐỘNG --------------------

const stepDown = (p: Pt, deg: number, len: number): Pt => {
  const a = rad(deg);
  return { x: p.x + Math.sin(a) * len, y: p.y + Math.cos(a) * len };
};
const stepUp = (p: Pt, deg: number, len: number): Pt => {
  const a = rad(deg);
  return { x: p.x + Math.sin(a) * len, y: p.y - Math.cos(a) * len };
};
const unitVec = (a: Pt, b: Pt): Pt => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  return { x: dx / l, y: dy / l };
};
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function limbTubePath(p0: Pt, p1: Pt, p2: Pt, r0: number, rMid1: number, r1: number, rMid2: number, r2: number): string {
  const d01 = unitVec(p0, p1);
  const n01 = { x: -d01.y, y: d01.x };
  const d12 = unitVec(p1, p2);
  const n12 = { x: -d12.y, y: d12.x };
  const bx = n01.x + n12.x;
  const by = n01.y + n12.y;
  const bl = Math.hypot(bx, by);
  const n1 = bl > 0.05 ? { x: bx / bl, y: by / bl } : n01;

  const p0A = { x: p0.x + n01.x * r0, y: p0.y + n01.y * r0 };
  const p0B = { x: p0.x - n01.x * r0, y: p0.y - n01.y * r0 };
  const p1A = { x: p1.x + n1.x * r1, y: p1.y + n1.y * r1 };
  const p1B = { x: p1.x - n1.x * r1, y: p1.y - n1.y * r1 };
  const p2A = { x: p2.x + n12.x * r2, y: p2.y + n12.y * r2 };
  const p2B = { x: p2.x - n12.x * r2, y: p2.y - n12.y * r2 };

  const m01 = lerpPt(p0, p1, 0.45);
  const m01A = { x: m01.x + n01.x * rMid1, y: m01.y + n01.y * rMid1 };
  const m01B = { x: m01.x - n01.x * rMid1, y: m01.y - n01.y * rMid1 };
  const m12 = lerpPt(p1, p2, 0.36);
  const m12A = { x: m12.x + n12.x * rMid2, y: m12.y + n12.y * rMid2 };
  const m12B = { x: m12.x - n12.x * rMid2, y: m12.y - n12.y * rMid2 };
  const cap0 = { x: p0.x - d01.x * r0 * 0.72, y: p0.y - d01.y * r0 * 0.72 };
  const cap2 = { x: p2.x + d12.x * r2 * 0.55, y: p2.y + d12.y * r2 * 0.55 };

  return `M ${n(p0A.x)} ${n(p0A.y)} Q ${n(m01A.x)} ${n(m01A.y)} ${n(p1A.x)} ${n(p1A.y)}
    Q ${n(m12A.x)} ${n(m12A.y)} ${n(p2A.x)} ${n(p2A.y)} Q ${n(cap2.x)} ${n(cap2.y)} ${n(p2B.x)} ${n(p2B.y)}
    Q ${n(m12B.x)} ${n(m12B.y)} ${n(p1B.x)} ${n(p1B.y)} Q ${n(m01B.x)} ${n(m01B.y)} ${n(p0B.x)} ${n(p0B.y)}
    Q ${n(cap0.x)} ${n(cap0.y)} ${n(p0A.x)} ${n(p0A.y)} Z`;
}

function poseSleevePath(p0: Pt, p1: Pt, p2: Pt, r0: number, r1: number, r2: number, sleeveType: 'short' | 'long', ease: number): string {
  if (sleeveType === 'short') {
    const mid = lerpPt(p0, p1, 0.58);
    const d01 = unitVec(p0, p1);
    const n01 = { x: -d01.y, y: d01.x };
    const rStart = r0 + ease;
    const rEnd = r0 * 0.5 + r1 * 0.5 + ease * 1.1;
    const cap0 = { x: p0.x - d01.x * rStart * 0.72, y: p0.y - d01.y * rStart * 0.72 };
    return `M ${n(p0.x + n01.x * rStart)} ${n(p0.y + n01.y * rStart)}
      L ${n(mid.x + n01.x * rEnd)} ${n(mid.y + n01.y * rEnd)}
      L ${n(mid.x - n01.x * rEnd)} ${n(mid.y - n01.y * rEnd)}
      L ${n(p0.x - n01.x * rStart)} ${n(p0.y - n01.y * rStart)}
      Q ${n(cap0.x)} ${n(cap0.y)} ${n(p0.x + n01.x * rStart)} ${n(p0.y + n01.y * rStart)} Z`;
  }
  const wrist = lerpPt(p1, p2, 0.92);
  return limbTubePath(p0, p1, wrist, r0 + ease, (r0 + r1) * 0.5 + ease, r1 + ease * 0.95, (r1 + r2) * 0.52 + ease, r2 + ease * 0.85);
}

function poseFootPath(ankle: Pt, footDeg: number, footLen: number, ankleR: number): string {
  const a = rad(footDeg);
  const dir = { x: Math.sin(a), y: Math.cos(a) };
  const up = { x: -dir.y, y: dir.x };
  const heel = { x: ankle.x - dir.x * (ankleR * 0.9), y: ankle.y + up.y * 2 };
  const toe = { x: ankle.x + dir.x * footLen, y: ankle.y + dir.y * footLen };
  const soleHeel = { x: heel.x - up.x * (ankleR * 1.15), y: heel.y - up.y * (ankleR * 1.15) };
  const soleToe = { x: toe.x - up.x * (ankleR * 0.85), y: toe.y - up.y * (ankleR * 0.85) };
  const instep = {
    x: ankle.x + dir.x * (footLen * 0.42) + up.x * (ankleR * 0.65),
    y: ankle.y + dir.y * (footLen * 0.42) + up.y * (ankleR * 0.65),
  };
  return `M ${n(heel.x)} ${n(heel.y)}
    Q ${n(ankle.x + up.x * ankleR * 0.7)} ${n(ankle.y + up.y * ankleR * 0.7)} ${n(instep.x)} ${n(instep.y)}
    Q ${n(toe.x + up.x * 3)} ${n(toe.y + up.y * 3)} ${n(soleToe.x)} ${n(soleToe.y)}
    L ${n(soleHeel.x)} ${n(soleHeel.y)}
    Q ${n(soleHeel.x - dir.x * 3)} ${n(soleHeel.y + up.y * 3)} ${n(heel.x)} ${n(heel.y)} Z`;
}

type SkeletonCalc = {
  g: ReturnType<typeof bodyGeometry>;
  H: Pt; W: Pt; S: Pt; NK: Pt; HC: Pt;
  SHB: Pt; SHF: Pt; HB: Pt; HF: Pt;
  FK: Pt; FA: Pt; BK: Pt; BA: Pt;
  FE: Pt; FW: Pt; BE: Pt; BW: Pt;
  spineDir: Pt;
  headDeg: number;
  upperArmR: number; elbowR: number; wristR: number;
  thighR: number; kneeR: number; calfR: number; ankleR: number;
  footLen: number;
};

function computeSkeleton(opts: BodyOptions, P: MotionPose): SkeletonCalc {
  const g = bodyGeometry(opts);
  const b = g.b;
  const fat = g.fat;
  const musc = g.musc;

  const hipJointY = g.hipY + (g.crotchY - g.hipY) * 0.42;
  const lowerSpineLen = Math.max(24, hipJointY - g.waistY);
  const upperSpineLen = Math.max(36, g.waistY - g.shoulderY);
  const thighLen = Math.max(46, g.kneeY - hipJointY);
  const calfLen = Math.max(42, g.ankleY - g.kneeY);
  const upperArmLen = Math.max(34, g.waistY - g.shoulderY);
  const foreArmLen = Math.max(28, g.crotchY - g.waistY + 6);
  const footLen = clamp(g.headH * 0.44, 15, 25);

  const upperArmR = (g.isChild ? 5.0 : 6.8) * b.arm;
  const elbowR = upperArmR * 0.78;
  const wristR = upperArmR * 0.56;
  const thighR = (g.isChild ? 8.5 : 12.2) * b.thigh + fat * 4.5;
  const kneeR = (g.isChild ? 6.2 : 8.8) * b.thigh + fat * 2.4;
  const calfR = kneeR * (1.06 + musc * 0.14);
  const ankleR = (g.isChild ? 4.2 : 5.4) * b.thigh + fat * 1.5;

  const hip: Pt = { x: 0, y: 0 };
  const waist = stepUp(hip, P.spine1, lowerSpineLen);
  const shoulder = stepUp(waist, P.spine2, upperSpineLen);
  const neckTop = stepUp(shoulder, P.neck, g.headH * 0.34);
  const headCenter = stepUp(neckTop, P.head, g.headRy * 0.84);
  const spineDir = unitVec(hip, shoulder);
  const shBack: Pt = { x: shoulder.x - spineDir.y * 4, y: shoulder.y - 3 };
  const shFront: Pt = { x: shoulder.x + spineDir.y * 3, y: shoulder.y + 3 };
  const hipBack: Pt = { x: hip.x - 3, y: hip.y - 2 };
  const hipFront: Pt = { x: hip.x + 2, y: hip.y };

  const fKnee = stepDown(hipFront, P.fLeg[0], thighLen);
  const fAnkle = stepDown(fKnee, P.fLeg[1], calfLen);
  const bKnee = stepDown(hipBack, P.bLeg[0], thighLen);
  const bAnkle = stepDown(bKnee, P.bLeg[1], calfLen);
  const fElbow = stepDown(shFront, P.fArm[0], upperArmLen);
  const fWrist = stepDown(fElbow, P.fArm[1], foreArmLen);
  const bElbow = stepDown(shBack, P.bArm[0], upperArmLen);
  const bWrist = stepDown(bElbow, P.bArm[1], foreArmLen);

  const contactYs = [
    fAnkle.y + ankleR * 1.15,
    bAnkle.y + ankleR * 1.15,
    fAnkle.y + Math.cos(rad(P.fLeg[2])) * footLen + ankleR,
    bAnkle.y + Math.cos(rad(P.bLeg[2])) * footLen + ankleR,
  ];
  if (P.groundKnee) contactYs.push(bKnee.y + kneeR, fKnee.y + kneeR);
  if (P.prop === 'seat') contactYs.push(hip.y + b.hp * 0.7);
  if (P.lieGround) {
    contactYs.push(
      headCenter.y + g.headRx * 0.9,
      shoulder.y + b.sh * 0.55,
      hip.y + b.hp * 0.72,
      fElbow.y + elbowR,
      bElbow.y + elbowR,
    );
  }

  const shiftY = GROUND_Y - (P.airY ?? 0) - Math.max(...contactYs);
  const tr = (p: Pt): Pt => ({ x: p.x, y: p.y + shiftY });
  const HC = tr(headCenter);
  const NK = tr(neckTop);
  const headDeg = (Math.atan2(HC.x - NK.x, -(HC.y - NK.y)) * 180) / Math.PI;

  return {
    g,
    H: tr(hip), W: tr(waist), S: tr(shoulder), NK, HC,
    SHB: tr(shBack), SHF: tr(shFront), HB: tr(hipBack), HF: tr(hipFront),
    FK: tr(fKnee), FA: tr(fAnkle), BK: tr(bKnee), BA: tr(bAnkle),
    FE: tr(fElbow), FW: tr(fWrist), BE: tr(bElbow), BW: tr(bWrist),
    spineDir, headDeg,
    upperArmR, elbowR, wristR, thighR, kneeR, calfR, ankleR, footLen,
  };
}

/** Tính tọa độ world-space của tất cả khớp chính để gắn đạo cụ (đèn pin, điện thoại, ly nước...) vào tay. */
export const computeMotionAnchors = (
  x: number,
  y: number,
  scale: number,
  facing: 1 | -1,
  pose: MotionPose,
  opts: BodyOptions = {},
): MotionAnchors => {
  const sk = computeSkeleton(opts, pose);
  const toW = (p: Pt): Pt => ({
    x: x + p.x * scale * facing,
    y: y + (p.y - GROUND_Y) * scale,
  });
  return {
    hip: toW(sk.H),
    waist: toW(sk.W),
    shoulder: toW(sk.S),
    neck: toW(sk.NK),
    head: toW(sk.HC),
    fElbow: toW(sk.FE),
    fWrist: toW(sk.FW),
    bElbow: toW(sk.BE),
    bWrist: toW(sk.BW),
    fKnee: toW(sk.FK),
    fAnkle: toW(sk.FA),
    bKnee: toW(sk.BK),
    bAnkle: toW(sk.BA),
    feetY: y,
  };
};

// -------------------- COMPONENT CHÍNH <BodyMotion /> --------------------

export type BodyMotionProps = {
  /** Tọa độ bàn chân chạm sàn trong world space (giống BodyFigure). */
  x: number;
  y: number;
  scale?: number;
  facing?: 1 | -1;
  /** Clock frame t dùng cho chu kỳ chuyển động. */
  t?: number;
  /** Chọn 1 hành động có sẵn, hoặc truyền `sequence` để nối nhiều hành động, hoặc `pose` tùy biến trực tiếp. */
  motion?: MotionKind;
  speed?: number;
  sequence?: MotionSegment[];
  transitionFrames?: number;
  pose?: Partial<MotionPose>;
  /** Body Lock & Ngoại hình */
  look?: Look;
  body?: BodyKind;
  stature?: StatureKind;
  sex?: 'M' | 'F';
  outfit?: OutfitKind | 'none';
  wear?: WearKind;
  cloth?: number;
  skin?: number;
  /** Khuôn mặt v2 (`face.tsx`) */
  face?: boolean;
  faceShape?: FaceOptions['shape'];
  age?: FaceOptions['age'];
  hairStyle?: FaceOptions['hairStyle'];
  glasses?: boolean;
  beard?: boolean;
  dread?: boolean;
  /** Hiệu ứng thị giác */
  shadow?: number;
  rimId?: string | null;
  fx?: boolean;
  id?: string;
};

export const BodyMotion: React.FC<BodyMotionProps> = ({
  x,
  y,
  scale = 1,
  facing = 1,
  t = 0,
  motion = 'walk',
  speed = 1,
  sequence,
  transitionFrames = 8,
  pose: poseOverride,
  look = LOOKS.pipHood,
  body = 'average',
  stature,
  sex = 'M',
  outfit = 'tee',
  wear = 'clean',
  cloth = 1,
  skin = 1,
  face: useFace = true,
  faceShape,
  age,
  hairStyle,
  glasses = false,
  beard = false,
  dread = false,
  shadow = 1,
  rimId,
  fx = true,
  id,
}) => {
  const uid = id ?? `bm${React.useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const baseMotion = sequence
    ? sampleMotionSeq(t, sequence, transitionFrames)
    : MOTIONS[motion](t, speed);
  const P: MotionPose = { ...baseMotion, ...(poseOverride ?? {}) };

  const hasOutfit = outfit !== 'none';
  const bodyOpts: BodyOptions = bodyFromLook(look, {
    id: uid,
    body,
    stature,
    sex,
    outfit: hasOutfit ? outfit : 'tee',
    wear,
    cloth,
    skin,
  });
  const sk = computeSkeleton(bodyOpts, P);
  const { g, H, W, S, NK, HC, SHB, SHF, HB, HF, FK, FA, BK, BA, FE, FW, BE, BW, spineDir, headDeg } = sk;
  const { b, fat, musc } = g;

  const skinBase = look.skin ?? SKIN[skin]?.v ?? '#E8B48C';
  const skinBack = shade(skinBase, -22);
  const clothBase = look.jacket ?? CLOTH[cloth]?.v ?? '#2A3342';
  const clothBack = look.jacketShade ?? CLOTH[cloth]?.sh ?? shade(clothBase, -20);
  const legClothFront = look.leg ?? clothBase;
  const legClothBack = shade(legClothFront, -18);
  const shoeCol = look.shoe ?? '#19202A';
  const shoeBack = shade(shoeCol, -16);
  const E = look.line ?? '#0B1017';

  const st = hasOutfit ? OUTFITS[outfit] : null;
  const ease = st && (st.open || outfit === 'hoodie' || outfit === 'raincoat' || outfit === 'workwear') ? 3.2 : 1.8;
  const pantEase = st && (outfit === 'suit' || outfit === 'uniform') ? 2.4 : 3.6;

  // Thân người nối liền H -> W -> S
  const uHW = unitVec(H, W);
  const nHW = { x: -uHW.y, y: uHW.x };
  const uWS = unitVec(W, S);
  const nWS = { x: -uWS.y, y: uWS.x };
  const hipR = b.hp * 0.72;
  const waistBackR = b.ch * 0.68;
  const waistFrontR = b.ch * (0.72 + fat * 0.24);
  const shBackR = b.sh * 0.62;
  const shFrontR = b.sh * (0.68 + musc * 0.08);

  const torsoShape = `M ${n(H.x - nHW.x * hipR)} ${n(H.y - nHW.y * hipR)}
    C ${n(W.x - nWS.x * waistFrontR)} ${n(W.y - nWS.y * waistFrontR)} ${n(S.x - nWS.x * shFrontR)} ${n(S.y - nWS.y * shFrontR + 10)} ${n(S.x - nWS.x * (shFrontR * 0.65))} ${n(S.y - nWS.y * (shFrontR * 0.65) - 6)}
    Q ${n(S.x)} ${n(S.y - 10)} ${n(S.x + nWS.x * (shBackR * 0.75))} ${n(S.y + nWS.y * (shBackR * 0.75) - 4)}
    C ${n(S.x + nWS.x * shBackR)} ${n(S.y + nWS.y * shBackR + 10)} ${n(W.x + nWS.x * waistBackR)} ${n(W.y + nWS.y * waistBackR)} ${n(H.x + nHW.x * hipR)} ${n(H.y + nHW.y * hipR)}
    Q ${n(H.x)} ${n(H.y + hipR * 0.75)} ${n(H.x - nHW.x * hipR)} ${n(H.y - nHW.y * hipR)} Z`;

  const drawHand = (elb: Pt, wr: Pt, fillCol: string, grip: HandGripKind = 'open'): string => {
    const d = unitVec(elb, wr);
    const p = { x: -d.y, y: d.x };
    if (grip === 'fist' || grip === 'grip') {
      const c = { x: wr.x + d.x * sk.wristR * 1.4, y: wr.y + d.y * sk.wristR * 1.4 };
      return `<ellipse cx="${n(c.x)}" cy="${n(c.y)}" rx="${n(sk.wristR * 1.55)}" ry="${n(sk.wristR * 1.45)}" fill="${fillCol}" stroke="${E}" stroke-width="1.6"/>`;
    }
    const tip = { x: wr.x + d.x * (g.headH * 0.34), y: wr.y + d.y * (g.headH * 0.34) };
    const r = sk.wristR * (grip === 'point' ? 0.95 : 1.35);
    return `<path d="M ${n(wr.x + p.x * sk.wristR)} ${n(wr.y + p.y * sk.wristR)}
      Q ${n(tip.x + p.x * r)} ${n(tip.y + p.y * r)} ${n(tip.x + d.x * 3)} ${n(tip.y + d.y * 3)}
      Q ${n(tip.x - p.x * r)} ${n(tip.y - p.y * r)} ${n(wr.x - p.x * sk.wristR)} ${n(wr.y - p.y * sk.wristR)} Z"
      fill="${fillCol}" stroke="${E}" stroke-width="1.6" stroke-linejoin="round"/>`;
  };

  // Lớp áo trên thân
  const garmentParts: string[] = [];
  if (st) {
    if (st.bottom === 'pants') {
      const pHipR = hipR + pantEase * 0.8;
      garmentParts.push(`<path d="M ${n(H.x - nHW.x * pHipR)} ${n(H.y - nHW.y * pHipR)}
        L ${n(W.x - nWS.x * (waistFrontR + pantEase * 0.4))} ${n(W.y - nWS.y * (waistFrontR + pantEase * 0.4))}
        L ${n(W.x + nWS.x * (waistBackR + pantEase * 0.4))} ${n(W.y + nWS.y * (waistBackR + pantEase * 0.4))}
        L ${n(H.x + nHW.x * pHipR)} ${n(H.y + nHW.y * pHipR)}
        Q ${n(H.x)} ${n(H.y + pHipR * 0.8)} ${n(H.x - nHW.x * pHipR)} ${n(H.y - nHW.y * pHipR)} Z"
        fill="${legClothFront}" stroke="${E}" stroke-width="2" stroke-linejoin="round"/>`);
    }
    const hemExt = st.top === 'knee' || st.bottom === 'dress' || st.bottom === 'rags' ? 42 : st.top === 'waist' ? -14 : 6;
    const hemCenter = { x: H.x - spineDir.x * hemExt, y: H.y - spineDir.y * hemExt };
    const hemR = hipR + ease + (st.bottom === 'dress' ? 16 : st.top === 'knee' ? 9 : 2);
    garmentParts.push(`<path d="M ${n(hemCenter.x - nHW.x * hemR)} ${n(hemCenter.y - nHW.y * hemR)}
      C ${n(W.x - nWS.x * (waistFrontR + ease))} ${n(W.y - nWS.y * (waistFrontR + ease))} ${n(S.x - nWS.x * (shFrontR + ease))} ${n(S.y - nWS.y * (shFrontR + ease) + 10)} ${n(S.x - nWS.x * (shFrontR * 0.65))} ${n(S.y - nWS.y * (shFrontR * 0.65) - 6)}
      Q ${n(S.x)} ${n(S.y - 11)} ${n(S.x + nWS.x * (shBackR * 0.75))} ${n(S.y + nWS.y * (shBackR * 0.75) - 4)}
      C ${n(S.x + nWS.x * (shBackR + ease))} ${n(S.y + nWS.y * (shBackR + ease) + 10)} ${n(W.x + nWS.x * (waistBackR + ease))} ${n(W.y + nWS.y * (waistBackR + ease))} ${n(hemCenter.x + nHW.x * hemR)} ${n(hemCenter.y + nHW.y * hemR)}
      Q ${n(hemCenter.x)} ${n(hemCenter.y + hemR * 0.35)} ${n(hemCenter.x - nHW.x * hemR)} ${n(hemCenter.y - nHW.y * hemR)} Z"
      fill="${clothBase}" stroke="${E}" stroke-width="2.1" stroke-linejoin="round"/>`);
    if (st.belt) {
      garmentParts.push(`<path d="M ${n(W.x - nWS.x * (waistFrontR + ease))} ${n(W.y - nWS.y * (waistFrontR + ease))} L ${n(W.x + nWS.x * (waistBackR + ease))} ${n(W.y + nWS.y * (waistBackR + ease))}" stroke="${clothBack}" stroke-width="7" stroke-linecap="round"/>`);
    }
    if (st.open) {
      garmentParts.push(`<path d="M ${n(S.x - nWS.x * 4)} ${n(S.y)} L ${n(hemCenter.x - nHW.x * 4)} ${n(hemCenter.y)}" stroke="${clothBack}" stroke-width="2.4" stroke-linecap="round"/>`);
    }
  }

  // Tình trạng rách / máu / bùn / ướt bám đúng vị trí khớp động
  let garmentHtml = garmentParts.join('');
  let wearOverlay = '';
  if (st && (wear === 'torn' || st.torn || outfit === 'rags')) {
    const maskId = `bm_mask_${uid}`;
    garmentHtml = `<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" x="-260" y="-60" width="520" height="560">
      <rect x="-260" y="-60" width="520" height="560" fill="white"/>
      <circle cx="${n(W.x)}" cy="${n(W.y - 8)}" r="8" fill="black"/>
      <circle cx="${n(H.x + 8)}" cy="${n(H.y + 12)}" r="7" fill="black"/>
    </mask></defs><g mask="url(#${maskId})">${garmentHtml}</g>
    <circle cx="${n(W.x)}" cy="${n(W.y - 8)}" r="8" fill="none" stroke="${E}" stroke-width="2" stroke-dasharray="3 2"/>`;
  }
  if (wear === 'blood' || wear === 'mud' || wear === 'dirty') {
    const col = wear === 'blood' ? WEAR_COLOR.blood : wear === 'mud' ? WEAR_COLOR.mud : WEAR_COLOR.dirt;
    const op = wear === 'blood' ? 0.78 : 0.45;
    wearOverlay = `<ellipse cx="${n(W.x - nWS.x * 6)}" cy="${n(W.y - 12)}" rx="9" ry="6" fill="${col}" opacity="${op}"/>
      <ellipse cx="${n(FK.x)}" cy="${n(FK.y + 6)}" rx="8" ry="5" fill="${col}" opacity="${op}"/>
      <ellipse cx="${n(S.x + 3)}" cy="${n(S.y + 16)}" rx="6" ry="5" fill="${col}" opacity="${op}"/>`;
  }

  // Cổ nối S -> NK
  const neckDir = unitVec(S, NK);
  const neckSvg = `<path d="M ${n(S.x - neckDir.y * g.neckW)} ${n(S.y + neckDir.x * g.neckW + 2)}
    L ${n(NK.x - neckDir.y * g.neckW * 0.9)} ${n(NK.y + neckDir.x * g.neckW * 0.9)}
    L ${n(NK.x + neckDir.y * g.neckW * 0.9)} ${n(NK.y - neckDir.x * g.neckW * 0.9)}
    L ${n(S.x + neckDir.y * g.neckW)} ${n(S.y - neckDir.x * g.neckW + 2)} Z"
    fill="${skinBase}" stroke="${E}" stroke-width="1.8" stroke-linejoin="round"/>`;

  // Khuôn mặt v2 từ face.tsx (hoặc đầu đơn giản nếu tắt useFace)
  const fAge = age ?? (body === 'elderly' ? 'old' : g.isChild ? (body === 'child' ? 'child' : 'teen') : 'young');
  const fOpts: FaceOptions = faceFromLook(look, {
    id: `${uid}f`,
    sex,
    age: fAge,
    expr: P.expr ?? 'neutral',
    view: P.faceView ?? 'profile',
    shape: faceShape ?? (sex === 'F' ? 'oval' : 'ideal'),
    hairStyle: hairStyle ?? (sex === 'F' ? 'long' : 'short'),
    glasses,
    beard,
    neck: false,
    dread,
  });
  const fg = faceGeometry(fOpts);
  const faceScale = g.headRy / fg.ry;

  const backLegCuff = lerpPt(BK, BA, 0.95);
  const frontLegCuff = lerpPt(FK, FA, 0.95);
  const airRatio = clamp(1 - (P.airY ?? 0) / 80, 0.35, 1);

  return (
    <g>
      {shadow > 0 ? (
        <ellipse
          cx={x}
          cy={y + 4 * scale}
          rx={(P.lieGround ? 140 : 48) * scale * airRatio}
          ry={8 * scale * airRatio}
          fill="#04070B"
          opacity={0.3 * shadow * airRatio}
        />
      ) : null}

      <g
        transform={`translate(${n(x)} ${n(y)}) scale(${n(scale * facing)} ${n(scale)}) translate(0 ${-GROUND_Y})`}
        filter={rimId ? `url(#${rimId})` : undefined}
      >
        {/* Ghế phụ khi ngồi */}
        {P.prop === 'seat' ? (
          <g>
            <rect x={n(H.x - 28)} y={n(H.y + hipR * 0.55)} width={54} height={10} rx={3} fill="#2A3544" stroke={E} strokeWidth={1.8} />
            <path
              d={`M ${n(H.x - 20)} ${n(H.y + hipR * 0.55 + 10)} L ${n(H.x - 22)} ${GROUND_Y}
                M ${n(H.x + 18)} ${n(H.y + hipR * 0.55 + 10)} L ${n(H.x + 20)} ${GROUND_Y}
                M ${n(H.x - 24)} ${n(H.y + hipR * 0.55)} L ${n(H.x - 28)} ${n(H.y + hipR * 0.55 - 68)}`}
              stroke="#2A3544"
              strokeWidth={5}
              strokeLinecap="round"
            />
          </g>
        ) : null}

        {/* Tay sau & Chân sau (nằm phía sau thân, tối hơn 1 nấc tạo chiều sâu) */}
        <path
          d={limbTubePath(SHB, BE, BW, sk.upperArmR, sk.upperArmR * 0.96, sk.elbowR, sk.upperArmR * 0.86, sk.wristR)}
          fill={skinBack}
          stroke={E}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <g dangerouslySetInnerHTML={{ __html: drawHand(BE, BW, skinBack, P.bHand) }} />
        {st && st.sleeve !== 'none' ? (
          <path
            d={poseSleevePath(SHB, BE, BW, sk.upperArmR, sk.elbowR, sk.wristR, st.sleeve, ease)}
            fill={clothBack}
            stroke={E}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ) : null}

        <path
          d={limbTubePath(HB, BK, BA, sk.thighR, sk.thighR * 0.94, sk.kneeR, sk.calfR, sk.ankleR)}
          fill={skinBack}
          stroke={E}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <path d={poseFootPath(BA, P.bLeg[2], sk.footLen, sk.ankleR)} fill={shoeBack} stroke={E} strokeWidth={1.8} strokeLinejoin="round" />
        {st && st.bottom === 'pants' ? (
          <path
            d={limbTubePath(HB, BK, backLegCuff, sk.thighR + pantEase, sk.thighR * 0.94 + pantEase, sk.kneeR + pantEase, sk.calfR + pantEase, sk.ankleR + pantEase * 0.9)}
            fill={legClothBack}
            stroke={E}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ) : null}

        {/* Thân, Quần áo & Cổ */}
        <path d={torsoShape} fill={skinBase} stroke={E} strokeWidth={2.2} strokeLinejoin="round" />
        <g dangerouslySetInnerHTML={{ __html: garmentHtml + wearOverlay }} />
        <g dangerouslySetInnerHTML={{ __html: neckSvg }} />

        {/* Đầu & Khuôn mặt v2 */}
        {useFace ? (
          <g
            transform={`translate(${n(HC.x)} ${n(HC.y)}) rotate(${n(headDeg)}) scale(${n(faceScale)})`}
            dangerouslySetInnerHTML={{ __html: faceInner(fOpts) }}
          />
        ) : (
          <ellipse cx={n(HC.x)} cy={n(HC.y)} rx={n(g.headRx)} ry={n(g.headRy)} fill={skinBase} stroke={E} strokeWidth={2} />
        )}

        {/* Chân trước & Tay trước */}
        <path
          d={limbTubePath(HF, FK, FA, sk.thighR, sk.thighR * 0.96, sk.kneeR, sk.calfR, sk.ankleR)}
          fill={skinBase}
          stroke={E}
          strokeWidth={2.1}
          strokeLinejoin="round"
        />
        <path d={poseFootPath(FA, P.fLeg[2], sk.footLen, sk.ankleR)} fill={shoeCol} stroke={E} strokeWidth={1.8} strokeLinejoin="round" />
        {st && st.bottom === 'pants' ? (
          <path
            d={limbTubePath(HF, FK, frontLegCuff, sk.thighR + pantEase, sk.thighR * 0.96 + pantEase, sk.kneeR + pantEase, sk.calfR + pantEase, sk.ankleR + pantEase * 0.9)}
            fill={legClothFront}
            stroke={E}
            strokeWidth={2.1}
            strokeLinejoin="round"
          />
        ) : null}

        <path
          d={limbTubePath(SHF, FE, FW, sk.upperArmR, sk.upperArmR * 0.98, sk.elbowR, sk.upperArmR * 0.88, sk.wristR)}
          fill={skinBase}
          stroke={E}
          strokeWidth={2.1}
          strokeLinejoin="round"
        />
        <g dangerouslySetInnerHTML={{ __html: drawHand(FE, FW, skinBase, P.fHand) }} />
        {st && st.sleeve !== 'none' ? (
          <path
            d={poseSleevePath(SHF, FE, FW, sk.upperArmR, sk.elbowR, sk.wristR, st.sleeve, ease)}
            fill={clothBase}
            stroke={E}
            strokeWidth={2.1}
            strokeLinejoin="round"
          />
        ) : null}

        {/* Hiệu ứng hành động */}
        {fx && P.fx === 'speed' ? (
          <g stroke="#7FE8FF" strokeWidth={2} strokeLinecap="round" opacity={0.45}>
            <path d={`M ${n(S.x - 65)} ${n(S.y + 8)} L ${n(S.x - 102)} ${n(S.y + 8)}`} />
            <path d={`M ${n(H.x - 58)} ${n(H.y)} L ${n(H.x - 95)} ${n(H.y)}`} />
            <path d={`M ${n(BA.x - 24)} ${n(BA.y + 8)} L ${n(BA.x - 60)} ${n(BA.y + 8)}`} />
          </g>
        ) : null}
        {fx && P.fx === 'impact' ? (
          <g stroke="#F2B33D" strokeWidth={2.2} strokeLinecap="round" opacity={0.75}>
            <path d={`M ${n(FW.x + 14)} ${n(FW.y - 12)} L ${n(FW.x + 28)} ${n(FW.y - 22)}`} />
            <path d={`M ${n(FW.x + 18)} ${n(FW.y)} L ${n(FW.x + 36)} ${n(FW.y)}`} />
            <path d={`M ${n(FW.x + 14)} ${n(FW.y + 12)} L ${n(FW.x + 28)} ${n(FW.y + 22)}`} />
          </g>
        ) : null}
        {fx && P.fx === 'panic' ? (
          <g stroke="#F2B33D" strokeWidth={2.2} strokeLinecap="round" opacity={0.8}>
            <path d={`M ${n(HC.x + 26)} ${n(HC.y - 28)} L ${n(HC.x + 38)} ${n(HC.y - 42)}`} />
            <path d={`M ${n(HC.x + 34)} ${n(HC.y - 14)} L ${n(HC.x + 50)} ${n(HC.y - 18)}`} />
            <path d={`M ${n(HC.x - 26)} ${n(HC.y - 32)} L ${n(HC.x - 36)} ${n(HC.y - 46)}`} />
          </g>
        ) : null}
        {fx && P.fx === 'jump' ? (
          <path d={`M -28 ${GROUND_Y - 4} Q 0 ${GROUND_Y - 12} 28 ${GROUND_Y - 4}`} fill="none" stroke="#7FE8FF" strokeWidth={1.8} strokeDasharray="4 4" opacity={0.55} />
        ) : null}
      </g>
    </g>
  );
};