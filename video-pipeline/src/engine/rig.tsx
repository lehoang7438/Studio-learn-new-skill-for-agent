import React from 'react';
import { lerp, easeInOut } from './anim';
import {
  BODY_METRICS,
  HEAD,
  LEG_LEN,
  Pt,
  jointsFor,
  limbSpread,
  rot,
  toWorld as toWorldGeom,
  turnWidth,
} from './metrics';

// The cast, drawn entirely in code: one rig, and a costume (a Look) per character. Every character is built
// once here, so they look identical in every shot: that's the "drawn, not guessed" point. Original
// characters only: never a channel's own hero or anything that resembles a famous cartoon character.

export const C = {
  skin: '#F6EFE3',
  skinShade: '#E2D3BE',
  ink: '#1D2033',
  jacket: '#F2B33D',
  jacketShade: '#D4922A',
  shoe: '#2FB7A6',
  orange: '#FF8A3D',
  limb: '#EFE2CC',
};

/** A costume for the rig: the same body and animation, different colours and one optional extra piece. */
export type Look = {
  skin: string;
  skinShade: string;
  hand: string;
  jacket: string;
  jacketShade: string;
  accent: string;
  limb: string;
  line: string;
  shoe: string;
  face: string;
  hair: string;
  /** Arms and legs can carry their own colour: a tee has bare arms above denim legs. Default: `limb`. */
  arm?: string;
  leg?: string;
  /** 0..1 of the upper arm covered by a short sleeve in the jacket colour (a tee, not a jacket). */
  sleeve?: number;
  /** 'round' = a white eyeball with a dark pupil (the flat-vector reference look); default = the rig's dot eye. */
  eyes?: 'dot' | 'round';
  /** 'clear' = thin wire frames (a real pair of glasses); default = the rig's dark shades. */
  glassesStyle?: 'shade' | 'clear';
  /** 0..1: plain brows for the expressions that would otherwise have none (neutral, happy). */
  brow?: number;
  /** true = brows are a dead straight line (the tired night driver). */
  browStraight?: boolean;
  /** arm length multiplier (1 = the rig's default cartoon arm). A human driver needs ~1.3. */
  armLen?: number;
  /** arm thickness multiplier (1 = the rig's default cartoon arm). 0.85 = a lean adult forearm. */
  armW?: number;
  /** 1 = the character's own eyes have gone white/cloudy (the pupil rolls up under the lid). */
  whiteEyes?: number;
  extra?: 'hood' | 'hoodBun' | 'curls' | 'bunches' | 'bob' | 'suit' | 'cap' | 'long' | 'pony' | 'short' | 'messy' | 'slick';
  beard?: boolean;
  /** flat body only: head radius and a longer, narrower face (the older passenger in the second reference). */
  headR?: number;
  longFace?: boolean;
  /** true = the right hand is gone: the right arm stops at the wrist with the red print on it, and no
   *  mitten is drawn, so the hand that wrote the fourth rule is never accidentally given back. */
  noHandR?: boolean;
};
export type CastName = 'pip' | 'pipHood' | 'pipInk' | 'mo' | 'sis' | 'mom' | 'suit' | 'minh' | 'lan' | 'bao' | 'minhY' | 'linh' | 'zWalker' | 'zRunner' | 'zBloater' | 'zClicker' | 'zTank';
export const LOOKS: Record<CastName, Look> = {
  // A: Pip as built
  pip: { skin: C.skin, skinShade: C.skinShade, hand: C.skin, jacket: C.jacket, jacketShade: C.jacketShade, accent: C.jacketShade, limb: C.limb, line: C.ink, shoe: C.shoe, face: C.ink, hair: C.ink },
  // B: Pip in a dark hoodie with mustard drawstrings: the body goes dark and catches the rim light, the head stays the brightest thing
  pipHood: { skin: C.skin, skinShade: C.skinShade, hand: C.skin, jacket: '#2E2B3D', jacketShade: '#24212F', accent: C.jacket, limb: '#2E2B3D', line: '#121019', shoe: C.shoe, face: C.ink, hair: C.ink, extra: 'hood' },
  // C: a dark head with light features, the genre's high-contrast convention, in Pip's mustard
  pipInk: { skin: '#26232F', skinShade: '#1C1A24', hand: '#26232F', jacket: C.jacket, jacketShade: C.jacketShade, accent: C.jacketShade, limb: '#26232F', line: '#121019', shoe: C.shoe, face: '#F6EFE3', hair: '#26232F' },
  // Mo, Pip's friend: a second recurring character with his own costume (curly hair, headphones round his neck)
  mo: { skin: '#C98E68', skinShade: '#B07A58', hand: '#C98E68', jacket: '#5E6E46', jacketShade: '#4C5A38', accent: '#E9C46A', limb: '#3A3446', line: '#1A1622', shoe: '#D9534F', face: C.ink, hair: '#2A1C18', extra: 'curls' },
  // the formula's recurring cast (beats 5 and 6): Pip's little sister (draw her at about 0.7 of Pip's scale), his mum,
  // and the man in a suit who notices the power. All three are ours: plain shapes, no famous silhouettes.
  sis: { skin: C.skin, skinShade: C.skinShade, hand: C.skin, jacket: '#3E8C86', jacketShade: '#2F6E69', accent: '#F28C6A', limb: '#3A3446', line: '#14121C', shoe: '#F28C6A', face: C.ink, hair: '#3A2620', extra: 'bunches' },
  mom: { skin: C.skin, skinShade: C.skinShade, hand: C.skin, jacket: '#8A5A6A', jacketShade: '#704858', accent: '#E9C46A', limb: '#3A3446', line: '#14121C', shoe: '#5A4A6A', face: C.ink, hair: '#5A3226', extra: 'bob' },
  suit: { skin: '#D9C6AE', skinShade: '#C2AE96', hand: '#D9C6AE', jacket: '#2B2F3A', jacketShade: '#20232C', accent: '#A8323E', limb: '#2B2F3A', line: '#0E0F14', shoe: '#14151A', face: C.ink, hair: '#17141A', extra: 'suit' },
  // Loa Camera's chalkboard cast: dark heads with white features, chalk-white limbs, dark clothes outlined in
  // chalk — the night-shift look of the series. Minh: guard cap with a red badge. Lan: long chalk-white hair,
  // a red name-tag. Chú Bảo: grey chalk hair, white shirt and red tie.
  minh: { skin: '#1E1E22', skinShade: '#17171B', hand: '#1E1E22', jacket: '#18181C', jacketShade: '#131316', accent: '#FF3B30', limb: '#F2EFE9', line: '#EDEAE2', shoe: '#2A2A2E', face: '#F2EFE9', hair: '#1E1E22', extra: 'cap' },
  lan: { skin: '#1E1E22', skinShade: '#17171B', hand: '#1E1E22', jacket: '#1B1B1F', jacketShade: '#141418', accent: '#FF3B30', limb: '#F2EFE9', line: '#EDEAE2', shoe: '#2A2A2E', face: '#F2EFE9', hair: '#F2EFE9', extra: 'long' },
  bao: { skin: '#1E1E22', skinShade: '#17171B', hand: '#1E1E22', jacket: '#1B1B1F', jacketShade: '#141418', accent: '#FF3B30', limb: '#F2EFE9', line: '#EDEAE2', shoe: '#1A1A1E', face: '#F2EFE9', hair: '#4A4A50', extra: 'suit' },
  // Young sibling survivors: simple clothes, normal kid proportions.
  minhY: { skin: '#F6EFE3', skinShade: '#E2D3BE', hand: '#F6EFE3', jacket: '#6B8A9A', jacketShade: '#5A7A8A', accent: '#E9C46A', limb: '#3A3446', line: '#1A1622', shoe: '#4A6A7A', face: C.ink, hair: '#3A2620', extra: 'short' },
  linh: { skin: '#F6EFE3', skinShade: '#E2D3BE', hand: '#F6EFE3', jacket: '#3A3A4A', jacketShade: '#2A2A3A', accent: '#E9C46A', limb: '#3A3A4A', line: '#141418', shoe: '#2A2A2E', face: C.ink, hair: '#3A2620', extra: 'hoodBun' },
  // Zombies: sickly skin, hollow (dark) eyes with pale features, tattered dark clothes, blood accent.
  zWalker: { skin: '#8a9a7a', skinShade: '#6a7a5a', hand: '#8a9a7a', jacket: '#3a4a3a', jacketShade: '#2a3a2a', accent: '#7e1414', limb: '#3a4a3a', line: '#1a2a1a', shoe: '#2a2a2a', face: '#e8e8e0', hair: '#2a3a2a', extra: 'hood' },
  zRunner: { skin: '#9a8a7a', skinShade: '#7a6a5a', hand: '#9a8a7a', jacket: '#4a3a2a', jacketShade: '#3a2a1a', accent: '#7e1414', limb: '#4a3a2a', line: '#1a1a14', shoe: '#2a2a2a', face: '#e8e8e0', hair: '#3a2a1a', extra: 'long' },
  zBloater: { skin: '#a8b890', skinShade: '#889870', hand: '#a8b890', jacket: '#5a6a4a', jacketShade: '#4a5a3a', accent: '#7e1414', limb: '#5a6a4a', line: '#2a3a2a', shoe: '#3a3a3a', face: '#e8e8e0', hair: '#4a5a3a', extra: 'hood' },
  zClicker: { skin: '#b8c0a8', skinShade: '#98a088', hand: '#b8c0a8', jacket: '#4a5a4a', jacketShade: '#3a4a3a', accent: '#7e1414', limb: '#4a5a4a', line: '#2a3a2a', shoe: '#3a3a3a', face: '#e8e8e0', hair: '#3a4a3a', extra: 'long' },
  zTank: { skin: '#7a8a5a', skinShade: '#5a6a3a', hand: '#7a8a5a', jacket: '#3a4a3a', jacketShade: '#2a3a2a', accent: '#7e1414', limb: '#3a4a3a', line: '#1a2a1a', shoe: '#2a2a2a', face: '#e8e8e0', hair: '#2a3a2a', extra: 'suit' },
};

// ---------- the hero ----------
/** Mitten hands: open (a palm and a thumb) or pointing (a fist with the index finger out). */
export type HandKind = 'open' | 'point';
export type Expr = 'neutral' | 'happy' | 'smug' | 'shock' | 'worried' | 'angry' | 'oops' | 'cool' | 'dizzy' | 'tired' | 'zombie';
export type Limb = { a: number; b: number }; // a: upper segment angle, b: bend of the lower segment (degrees)
export type Pose = {
  x: number;
  y: number; // hip point
  scale: number;
  facing: 1 | -1;
  tilt: number; // torso lean around the hips, degrees, + leans screen-right
  spin: number; // whole-body rotation around the chest (tumbles)
  headTilt: number;
  armL: Limb;
  armR: Limb;
  legL: Limb;
  legR: Limb;
  expr: Expr;
  blink: number; // 0 open, 1 shut
  look: number; // -1..1 eye offset
  glasses: number; // 0..1
  yaw: number; // -1 profile facing screen-left, 0 front, 1 profile facing screen-right
  squash: number; // + squashes (landing), - stretches (jump), about the feet
  handL: HandKind;
  handR: HandKind;
  sway: number; // secondary motion: how far loose things (the hood's drawstrings) swing, degrees-ish
  glint?: number; // 0..1 the eyes light up in the power's colour (set it after poseAt: it isn't interpolated)
  glintColor?: string;
};

export const basePose: Pose = {
  x: 960,
  y: 700,
  scale: 1,
  facing: 1,
  tilt: 0,
  spin: 0,
  headTilt: 0,
  armL: { a: 10, b: -8 },
  armR: { a: 10, b: -8 },
  legL: { a: 5, b: 0 },
  legR: { a: -5, b: 0 },
  expr: 'neutral',
  blink: 0,
  look: 0,
  glasses: 0,
  yaw: 0,
  squash: 0,
  handL: 'open',
  handR: 'open',
  sway: 0,
};

type Key = { f: number; p: Partial<Pose>; ease?: (t: number) => number };

const mixLimb = (a: Limb, b: Limb, t: number): Limb => ({ a: lerp(a.a, b.a, t), b: lerp(a.b, b.b, t) });

/** Interpolates every numeric part of a pose between keys; the face swaps (never morphs) at its key. */
export const poseAt = (f: number, keys: Key[], from: Pose = basePose): Pose => {
  // resolve each key into a full pose, carrying values forward
  const full: { f: number; p: Pose; ease?: (t: number) => number }[] = [];
  let cur = from;
  for (const k of keys) {
    cur = { ...cur, ...k.p };
    full.push({ f: k.f, p: cur, ease: k.ease });
  }
  if (f <= full[0].f) return full[0].p;
  for (let i = 0; i < full.length - 1; i++) {
    const A = full[i];
    const B = full[i + 1];
    if (f <= B.f) {
      const t = (B.ease ?? easeInOut)((f - A.f) / Math.max(1e-6, B.f - A.f));
      return {
        x: lerp(A.p.x, B.p.x, t),
        y: lerp(A.p.y, B.p.y, t),
        scale: lerp(A.p.scale, B.p.scale, t),
        facing: t < 0.5 ? A.p.facing : B.p.facing,
        tilt: lerp(A.p.tilt, B.p.tilt, t),
        spin: lerp(A.p.spin, B.p.spin, t),
        headTilt: lerp(A.p.headTilt, B.p.headTilt, t),
        armL: mixLimb(A.p.armL, B.p.armL, t),
        armR: mixLimb(A.p.armR, B.p.armR, t),
        legL: mixLimb(A.p.legL, B.p.legL, t),
        legR: mixLimb(A.p.legR, B.p.legR, t),
        expr: A.p.expr, // a face swaps when its own key lands, so hold the earlier one
        handL: A.p.handL,
        handR: A.p.handR,
        blink: lerp(A.p.blink, B.p.blink, t),
        look: lerp(A.p.look, B.p.look, t),
        glasses: lerp(A.p.glasses, B.p.glasses, t),
        yaw: lerp(A.p.yaw, B.p.yaw, t),
        squash: lerp(A.p.squash, B.p.squash, t),
        sway: lerp(A.p.sway, B.p.sway, t),
      };
    }
  }
  return full[full.length - 1].p;
};

// ---- body geometry -----------------------------------------------------------------------------
// ONE source of truth now lives in metrics.ts. Both rigs import it; re-export here so existing
// `import { HEAD, LEG_LEN, turnWidth } from './rig'` call sites keep working unchanged.
export { HEAD, LEG_LEN, turnWidth, limbSpread } from './metrics';

type P = Pt;
export const joints = (pose: Pose) => jointsFor(pose, BODY_METRICS.rig);

/** A local point to world space, for attaching props (the mug in Pip's hand).
 *  Delegates to metrics.ts so body and props use the exact same transform. */
export const toWorld = (pose: Pose, p: P): P => toWorldGeom(pose, p);

/** Where a pose's hand is in world space, so props (a torch, a latch grip) can be attached to it. */
export const handR = (pose: Pose) => toWorld(pose, joints(pose).armR.end);
export const handL = (pose: Pose) => toWorld(pose, joints(pose).armL.end);

/** Straight-arm reach: the right arm angle (local) that points the hand at a world target. */
export const reachAngle = (pose: Pose, target: P) => {
  const { shoulder } = BODY_METRICS.rig;
  const sh = toWorld(pose, rot({ x: shoulder.x * limbSpread(pose.yaw) + pose.yaw * 6, y: shoulder.y }, pose.tilt));
  const world = (Math.atan2(target.x - sh.x, target.y - sh.y) * 180) / Math.PI; // 0 = straight down
  return world - pose.tilt;
};

/**
 * A walk in profile. `phase` advances about 0.6 a frame for a normal walk; `ground` is the floor height under the hips
 * (a number, or a function of x for stairs and slopes). Leans into the step, bobs the head, bends the elbows, swings
 * loose things (the drawstrings) a beat behind the body.
 */
export const walkPose = (x: number, phase: number, ground: number | ((x: number) => number), scale = 0.9, extra: Partial<Pose> = {}, facing: 1 | -1 = 1): Pose => {
  const s = Math.sin(phase);
  const g = typeof ground === 'number' ? ground : ground(x);
  return {
    ...basePose,
    x,
    y: g - LEG_LEN * scale - Math.abs(Math.cos(phase)) * 7,
    scale,
    facing,
    yaw: facing,
    tilt: 5 * facing,
    headTilt: 2 * Math.sin(phase * 2),
    sway: 10 * Math.sin(phase + 0.8),
    legL: { a: 28 * s, b: -Math.max(0, 40 * Math.sin(phase + 1.2)) },
    legR: { a: -28 * s, b: -Math.max(0, 40 * Math.sin(phase + 1.2 + Math.PI)) },
    armL: { a: 24 * s, b: 12 + 14 * Math.abs(s) },
    armR: { a: 24 * s, b: 12 + 14 * Math.abs(s) },
    ...extra,
  };
};

/** Where the feet are for a pose standing at hip y: use it to put a character on a floor (y = floor - feetBelowHips). */
export const feetBelowHips = (scale: number) => LEG_LEN * scale;
