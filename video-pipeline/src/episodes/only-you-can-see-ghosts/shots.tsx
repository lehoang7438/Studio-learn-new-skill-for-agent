import React from 'react';
import {
  BEDROOM,
  Bedroom,
  BedDuvet,
  BodyHero,
  BodyMotion,
  CharSpec,
  FONT,
  Glow,
  KITCHEN,
  Kitchen,
  KitchenIsland,
  LightVeil,
  Pose,
  Scanlines,
  ShotProps,
  basePose,
  bedSit,
  bedTop,
  clamp,
  poseAt,
  push,
  rnd,
  stand,
} from '../../engine';

// Placement pass: characters now stand/sit/lie on real geometry of each set (bed, kitchen floor,
// sidewalk), and every travelling shot moves the character *and* scrolls the world under them.

const HERO: CharSpec = {
  id: 'you',
  name: 'YOU',
  note: 'protagonist · tousled hair · dark hoodie · tired eyes',
  renderer: 'flat',
  look: {
    skin: '#D7B08A', skinShade: '#BF926C', hand: '#D7B08A', arm: '#D7B08A',
    jacket: '#2B3445', jacketShade: '#1E2633', accent: '#8FA3BC', limb: '#242C3A', leg: '#242C3A',
    line: '#121826', shoe: '#1A202B', face: '#1A1412', hair: '#2A211D', extra: 'messy', eyes: 'round', sleeve: 0.92,
  },
  palette: [{ hex: '#D7B08A', use: 'skin' }, { hex: '#2A211D', use: 'hair' }, { hex: '#2B3445', use: 'hoodie' }],
};

const GHOST_LOOK = {
  skin: '#DCEBFF', skinShade: '#B7CCE6', hand: '#DCEBFF', arm: '#DCEBFF', jacket: '#C9DBF2', jacketShade: '#AEC4DF',
  accent: '#EAF4FF', limb: '#C9DBF2', leg: '#C9DBF2', shoe: '#AEC4DF', line: '#7F98B8', face: '#6F86A6', hair: '#DCEBFF',
  extra: 'long' as const, eyes: 'round' as const, sleeve: 0.9,
};
const WARM_GHOST_LOOK = { ...GHOST_LOOK, skin: '#FFE1BF', skinShade: '#F0C89E', hand: '#FFE1BF', arm: '#FFE1BF', jacket: '#FFD3A3', jacketShade: '#E8BC88', accent: '#FFF0D8', limb: '#FFD3A3', leg: '#FFD3A3', line: '#C89A68', face: '#B07A4A', hair: '#FFE8CC' };
const LOOK = HERO.look;
const blinkAt = (t: number, every = 110) => (t % every > every - 5 ? 1 : 0);
const bob = (t: number, sp = 18, amp = 6, ph = 0) => Math.sin(t / sp + ph) * amp;
/** Camera zoom about a pivot, so set + character move together and stay in contact. */
const cam = (z: number, px: number, py: number) => `translate(${px} ${py}) scale(${z}) translate(${-px} ${-py})`;

const GhostHero: React.FC<{ pose: Pose; warm?: boolean; o?: number; blur?: number }> = ({ pose, warm, o = 0.28, blur = 0 }) => (
  <g opacity={o} filter={blur ? `url(#ghostBlur${blur})` : undefined}>
    <BodyHero pose={pose} look={warm ? WARM_GHOST_LOOK : GHOST_LOOK} shadow={0} body="slender" outfit="coat" wear="clean" sex="F" hairStyle="long" age="young" />
  </g>
);

const Defs: React.FC = () => (
  <defs>
    <filter id="ghostBlur2"><feGaussianBlur stdDeviation="2" /></filter>
    <filter id="ghostBlur4"><feGaussianBlur stdDeviation="4" /></filter>
    <filter id="ghostBlur7"><feGaussianBlur stdDeviation="7" /></filter>
    <linearGradient id="coldNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#050A18" /><stop offset="100%" stopColor="#13243D" /></linearGradient>
    <linearGradient id="warmNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1A120E" /><stop offset="100%" stopColor="#3A2418" /></linearGradient>
    <linearGradient id="streetSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#05080F" /><stop offset="60%" stopColor="#0C1626" /><stop offset="100%" stopColor="#1C2C44" /></linearGradient>
    <radialGradient id="moonG"><stop offset="0%" stopColor="#DCEBFF" stopOpacity="0.95" /><stop offset="0.4" stopColor="#A8C8FF" stopOpacity="0.2" /><stop offset="1" stopColor="#A8C8FF" stopOpacity="0" /></radialGradient>
  </defs>
);

const Rain: React.FC<{ t: number; n?: number; o?: number; speed?: number }> = ({ t, n = 150, o = 0.24, speed = 1 }) => (
  <g opacity={o}>{Array.from({ length: n }).map((_, i) => {
    const x = ((rnd(10, i) * 1080 + t * (10 + rnd(11, i) * 12) * speed) % 1280) + 320;
    const y = ((rnd(12, i) * 1920 + t * (34 + rnd(13, i) * 28) * speed) % 2120) - 520;
    return <line key={i} x1={x} y1={y} x2={x - 10} y2={y + 48 + rnd(14, i) * 24} stroke="#B8D4F0" strokeWidth={1.2} />;
  })}</g>
);

const Fog: React.FC<{ t: number; warm?: boolean; o?: number }> = ({ t, warm, o = 0.12 }) => (
  <g opacity={o}>
    <ellipse cx={960 + Math.sin(t / 28) * 70} cy={1240 + Math.sin(t / 36) * 12} rx={720} ry={150} fill={warm ? '#FFD0A0' : '#C8DCF5'} />
    <ellipse cx={760 + Math.sin(t / 40 + 1) * 90} cy={1330 + Math.cos(t / 34) * 10} rx={560} ry={120} fill={warm ? '#FFE0C0' : '#DCEBFF'} />
  </g>
);

// ---------------------------------------------------------------------------------------------
// S1 · sits up in the bed: hips are pinned to the mattress (bedSit), duvet goes over the legs.
// ---------------------------------------------------------------------------------------------
export const S1: React.FC<ShotProps> = ({ t, len }) => {
  const wake = clamp((t - 8) / 28);
  const sit = bedSit(0.2, 0.09);
  const hero = poseAt(t, [
    { f: 0, p: { ...basePose, ...sit, tilt: 44, headTilt: 26, expr: 'tired', blink: 1, look: -0.2, armL: { a: 12, b: -10 }, armR: { a: 10, b: -8 }, legL: { a: 62, b: -18 }, legR: { a: 58, b: -16 } } },
    { f: 26, p: { tilt: 26, headTilt: 14, expr: 'worried', blink: 0, armL: { a: 52, b: -46 }, armR: { a: 44, b: -40 } } },
    { f: 60, p: { tilt: 8, headTilt: -3, look: -0.55, armL: { a: 34, b: -26 }, armR: { a: 28, b: -22 } } },
    { f: 100, p: { tilt: 6, headTilt: 3, look: 0.6, armL: { a: 30, b: -22 }, armR: { a: 26, b: -20 } } },
    { f: 150, p: { tilt: 7, headTilt: 0, look: 0.05 } },
  ]);
  hero.blink = blinkAt(t, 120);
  return (
    <g transform={cam(1.46, 700, 660)}>
      <Defs />
      <rect x={-900} y={-900} width={3800} height={3600} fill="url(#coldNight)" />
      <Bedroom t={t} id="s1bed" veil={0.72} lamp={0.05} clock="03:00" crossed={3} duvet={false} />
      <GhostHero pose={{ ...basePose, ...stand(BEDROOM, 0.7, 0.24), expr: 'neutral', blink: 1, yaw: 0.1, armL: { a: 24 + Math.sin(t / 20) * 6, b: -16 }, armR: { a: -18, b: -12 }, tilt: Math.sin(t / 30) * 2 }} o={0.07 + wake * 0.1} blur={4} />
      <GhostHero pose={{ ...basePose, ...stand(BEDROOM, 0.84, 0.36), expr: 'neutral', blink: 1, yaw: -0.12, armL: { a: 18, b: -12 }, armR: { a: -22, b: -14 } }} o={0.05 + wake * 0.08} blur={4} />
      <BodyHero pose={hero} look={LOOK} shadow={0} body="average" outfit="hoodie" wear="clean" sex="M" hairStyle="short" />
      <BedDuvet from={0.15} knees={0.7} kneeU={0.2} />
      <Scanlines o={0.05} />
    </g>
  );
};

// ---------------------------------------------------------------------------------------------
// S2 · hallway: walks toward camera (real scale + floor travel) while the floorboards scroll.
// ---------------------------------------------------------------------------------------------
export const S2: React.FC<ShotProps> = ({ t, len }) => {
  const p = clamp(t / Math.max(1, len));
  const feetY = 1040 + 340 * p;
  const scale = 0.82 + 0.66 * p;
  const x = 955 - 46 * p;
  const scroll = (t * 0.012) % 1;
  return (
    <g transform={push(t, len, 1.0, 1.05)}>
      <Defs />
      <rect x={420} y={-420} width={1080} height={1920} fill="#061018" />
      <path d="M 420 260 L 820 560 L 1100 560 L 1500 260 Z" fill="#182838" />
      <path d="M 420 1500 L 820 920 L 1100 920 L 1500 1500 Z" fill="#101C28" />
      <rect x={820} y={560} width={280} height={360} fill="#0C1822" />
      {/* floorboards running toward the camera: their spacing expands as they pass, so the ground flows */}
      {Array.from({ length: 12 }).map((_, i) => {
        const d = ((i / 12) + scroll) % 1;
        const y = 920 + Math.pow(d, 1.7) * 580;
        return <path key={`fl${i}`} d={`M 420 ${y} L 1500 ${y}`} stroke="#284050" strokeWidth={1.5 + 3 * d} opacity={0.12 + 0.35 * d} />;
      })}
      {[620, 960, 1300].map((x0, i) => {
        const d = ((i / 3) + scroll * 1.6) % 1;
        const y = 300 + Math.pow(d, 1.5) * 240;
        return (
          <g key={i}>
            <rect x={x0 - 70} y={y} width={140} height={18} fill="#9BC7D8" opacity={0.25 + 0.45 * d} />
            <ellipse cx={x0} cy={y + 400} rx={150} ry={34} fill="#8FC0D8" opacity={0.06} />
          </g>
        );
      })}
      {Array.from({ length: 12 }).map((_, i) => {
        const d = 0.16 + ((i * 0.071 + t * 0.0016) % 0.84);
        const gx = 470 + ((i * 137) % 900);
        const gy = 920 + Math.pow(d, 1.7) * 560;
        const gs = 0.45 + d * 0.7;
        const sway = Math.sin(t / 16 + i) * 10;
        return <GhostHero key={i} pose={{ ...basePose, x: gx, y: gy - 140 * gs, scale: gs, yaw: (i % 2 ? 0.16 : -0.16), expr: 'neutral', blink: 1, armL: { a: 22 + sway, b: -14 }, armR: { a: -22 + sway * 0.6, b: -12 } }} o={0.07 + (i % 3) * 0.025} blur={i % 2 ? 4 : 2} />;
      })}
      <BodyMotion x={x} y={feetY} scale={scale} facing={1} t={t} motion="walk" speed={1.05} look={LOOK} body="average" outfit="hoodie" wear="clean" sex="M" hairStyle="short" shadow={0.3} />
      <Fog t={t} o={0.1} />
      <Scanlines o={0.06} />
    </g>
  );
};

// ---------------------------------------------------------------------------------------------
// S3 · mirror close-up (reflection only, no floor contact needed).
// ---------------------------------------------------------------------------------------------
export const S3: React.FC<ShotProps> = ({ t, len }) => {
  const lean = clamp((t - 20) / 55);
  const hero = poseAt(t, [
    { f: 0, p: { ...basePose, x: 960, y: 840, scale: 1.45, yaw: 0.02, expr: 'worried', blink: 0, look: 0.42, headTilt: 12, armL: { a: 14, b: -8 }, armR: { a: 12, b: -8 } } },
    { f: 60, p: { look: 0.32, headTilt: 10, armL: { a: 20, b: -14 }, armR: { a: 18, b: -12 } } },
    { f: 95, p: { x: 948, y: 845, look: 0.22, headTilt: 14, tilt: -2, expr: 'shock', armL: { a: 38, b: -34 }, armR: { a: 34, b: -30 } } },
    { f: 140, p: { x: 940, look: 0.45, headTilt: 16, expr: 'worried', armL: { a: 28, b: -20 }, armR: { a: 24, b: -18 } } },
    { f: 220, p: { x: 944, look: 0.4, headTilt: 13 } },
  ]);
  hero.blink = t % 130 > 125 ? 1 : 0;
  const ghost = { ...basePose, x: 1060 + lean * 28 + bob(t, 22, 5), y: 820 - lean * 16 + bob(t, 18, 7, 1), scale: 1.35 + lean * 0.08, yaw: -0.08 - lean * 0.05, expr: 'neutral' as const, blink: 1, armL: { a: 26 + lean * 14, b: -20 }, armR: { a: -14, b: -12 }, tilt: -3 - lean * 4 };
  const shake = t > 90 && t < 130 ? Math.sin(t * 2.2) * 1.8 : 0;
  return (
    <g transform={`translate(${shake} 0) ${push(t, len, 1.0, 1.08)}`}>
      <Defs />
      <rect x={420} y={-420} width={1080} height={1920} fill="#08111C" />
      <rect x={520} y={80} width={880} height={1020} fill="#1A2430" stroke="#2C3A4A" strokeWidth={8} />
      <rect x={620} y={160} width={680} height={760} fill="#0E1A28" stroke="#60788C" strokeWidth={10} />
      <rect x={640} y={180} width={640} height={720} fill="#122130" />
      <g opacity={0.92}><BodyHero pose={hero} look={LOOK} shadow={0} body="average" outfit="hoodie" wear="clean" sex="M" hairStyle="short" /></g>
      <g opacity={0.12 + lean * 0.24}><GhostHero pose={ghost} o={1} blur={2} /></g>
      <path d="M 760 940 L 1160 940 L 1200 1040 L 720 1040 Z" fill="#C8D0D8" opacity={0.9} />
      <Glow x={960} y={560} r={420} o={0.09} />
      <Scanlines o={0.06} />
    </g>
  );
};

// ---------------------------------------------------------------------------------------------
// S4 · terrified, sitting up in the same bed (hips pinned to the mattress, knees pulled in).
// ---------------------------------------------------------------------------------------------
export const S4: React.FC<ShotProps> = ({ t, len }) => {
  const tremble = Math.sin(t * 2.4) * 2.2;
  const sit = bedSit(0.2, 0.09);
  const hero = poseAt(t, [
    { f: 0, p: { ...basePose, ...sit, tilt: 20, headTilt: 8, expr: 'worried', blink: 0, look: -0.75, armL: { a: 58, b: -72 }, armR: { a: 50, b: -66 }, legL: { a: 96, b: -74 }, legR: { a: 92, b: -70 } } },
    { f: 55, p: { tilt: 16, headTilt: 4, look: -0.6, armL: { a: 66, b: -78 }, armR: { a: 58, b: -72 } } },
    { f: 120, p: { tilt: 22, headTilt: 9, look: -0.82, armL: { a: 62, b: -74 } } },
    { f: 200, p: { tilt: 18, headTilt: 5, look: -0.66 } },
  ]);
  hero.blink = blinkAt(t, 85);
  hero.x += Math.sin(t * 1.8) * 1.6;
  return (
    <g transform={`translate(${tremble} 0) ${cam(1.62, 690, 660)}`}>
      <Defs />
      <rect x={-900} y={-900} width={3800} height={3600} fill="#050912" />
      <Bedroom t={t} id="s4bed" veil={0.8} lamp={0.02} clock="03:17" crossed={3} duvet={false} />
      {[
        { u: 0.66, w: 0.3, o: 0.18, b: 2 },
        { u: 0.78, w: 0.42, o: 0.15, b: 4 },
        { u: 0.9, w: 0.5, o: 0.12, b: 4 },
      ].map((g, i) => (
        <GhostHero key={i} pose={{ ...basePose, ...stand(BEDROOM, g.u, g.w), expr: 'neutral', blink: 1, yaw: 0.16, armL: { a: 24 + Math.sin(t / 18 + i) * 8, b: -18 }, armR: { a: -20, b: -14 } }} o={g.o} blur={g.b} />
      ))}
      <BodyHero pose={hero} look={LOOK} shadow={0} body="average" outfit="hoodie" wear="clean" sex="M" hairStyle="short" />
      <BedDuvet from={0.15} knees={0.9} kneeU={0.2} />
      <Fog t={t} o={0.1} />
      <Scanlines o={0.07} />
    </g>
  );
};

// ---------------------------------------------------------------------------------------------
// S5 · rainy street: hero runs ALONG the left sidewalk (depth, not across the road). The road,
// dashes, lamps and building fronts all scroll past to sell forward motion down the street.
// ---------------------------------------------------------------------------------------------
const HORIZON = 700;
const proj = (u: number, d: number) => {
  const half = 90 + 880 * d;
  return { x: 960 + (u - 0.5) * 2 * half, y: HORIZON + 800 * d, s: 0.4 + 1.9 * d };
};

export const S5: React.FC<ShotProps> = ({ t, len }) => {
  const p = clamp(t / Math.max(1, len));
  // Stay on the same sidewalk lane; move slightly deeper as he runs forward down the street.
  const uSide = 0.14;
  const dc = 0.46 + 0.18 * p;
  const feet = proj(uSide, dc);
  const scale = 1.05 + 0.28 * p;
  const scroll = (t * 0.009) % 1; // world scrolls past the runner
  const lampD = [0, 1, 2, 3, 4].map((i) => ((i / 5) + scroll) % 1).sort((a, b) => a - b);
  const buildD = [0, 1, 2, 3].map((i) => ((i / 4) + scroll * 0.85) % 1).sort((a, b) => a - b);
  return (
    <g transform={push(t, len, 1.0, 1.05)}>
      <Defs />
      <rect x={-420} y={-420} width={2760} height={2400} fill="url(#streetSky)" />
      {/* distant skyline */}
      <path d="M -420 700 L -420 520 L 90 520 L 90 470 L 250 470 L 250 540 L 520 540 L 520 490 L 700 490 L 700 560 L 1180 560 L 1180 500 L 1420 500 L 1420 545 L 1740 545 L 1740 470 L 1960 470 L 1960 700 Z" fill="#0B1220" />
      {Array.from({ length: 46 }).map((_, i) => {
        const x = -360 + rnd(30, i) * 2280;
        const y = 500 + rnd(31, i) * 180;
        return <rect key={`win${i}`} x={x} y={y} width={7} height={9} fill={rnd(32, i) > 0.55 ? '#FFC884' : '#8EB4FF'} opacity={0.35} />;
      })}

      {/* ground planes: left sidewalk, road, right sidewalk */}
      <polygon points={`${proj(0, 0).x},${proj(0, 0).y} ${proj(0.24, 0).x},${proj(0.24, 0).y} ${proj(0.24, 1).x},${proj(0.24, 1).y} ${proj(0, 1).x},${proj(0, 1).y}`} fill="#1B2130" />
      <polygon points={`${proj(0.76, 0).x},${proj(0.76, 0).y} ${proj(1, 0).x},${proj(1, 0).y} ${proj(1, 1).x},${proj(1, 1).y} ${proj(0.76, 1).x},${proj(0.76, 1).y}`} fill="#1B2130" />
      <polygon points={`${proj(0.24, 0).x},${proj(0.24, 0).y} ${proj(0.76, 0).x},${proj(0.76, 0).y} ${proj(0.76, 1).x},${proj(0.76, 1).y} ${proj(0.24, 1).x},${proj(0.24, 1).y}`} fill="#10141E" />
      <path d={`M ${proj(0.24, 0).x} ${proj(0.24, 0).y} L ${proj(0.24, 1).x} ${proj(0.24, 1).y}`} stroke="#4A556A" strokeWidth={3} />
      <path d={`M ${proj(0.76, 0).x} ${proj(0.76, 0).y} L ${proj(0.76, 1).x} ${proj(0.76, 1).y}`} stroke="#3A4256" strokeWidth={3} />
      {/* left kerb face to make sidewalk read as elevated */}
      <polygon points={`${proj(0.24, 0).x},${proj(0.24, 0).y} ${proj(0.24, 1).x},${proj(0.24, 1).y} ${proj(0.24, 1).x},${proj(0.24, 1).y + 26} ${proj(0.24, 0).x},${proj(0.24, 0).y + 4}`} fill="#2A3242" />

      {/* sidewalk slabs scrolling past (left side only) */}
      {Array.from({ length: 10 }).map((_, i) => {
        const d = ((i / 10) + scroll) % 1;
        const a = proj(0.01, d);
        const b = proj(0.23, d);
        return <path key={`sl${i}`} d={`M ${a.x} ${a.y} L ${b.x} ${b.y}`} stroke="#2A3446" strokeWidth={1.2 + 2.5 * d} opacity={0.18 + 0.35 * d} />;
      })}

      {/* lane dashes scrolling toward camera */}
      {Array.from({ length: 9 }).map((_, i) => {
        const d = ((i / 9) + scroll) % 1;
        const a = proj(0.495, d);
        const b = proj(0.505, d);
        const c = proj(0.505, Math.min(1, d + 0.03));
        const e = proj(0.495, Math.min(1, d + 0.03));
        return <polygon key={`dash${i}`} points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${e.x},${e.y}`} fill="#B5AFA2" opacity={0.25 + 0.45 * d} />;
      })}

      {/* buildings on the left, scrolling past the runner to sell forward movement */}
      {buildD.map((d, i) => {
        const near = proj(-0.02, d);
        const far = proj(-0.02, Math.min(1, d + 0.12));
        const h = 120 + 520 * d;
        const w = 70 + 260 * d;
        return (
          <g key={`b${i}`} opacity={0.55 + 0.35 * d}>
            <rect x={near.x - w} y={near.y - h} width={w} height={h + (1500 - near.y)} fill="#141B2A" />
            {Array.from({ length: 4 }).map((_, j) => (
              <rect key={j} x={near.x - w + 10 + j * (w * 0.22)} y={near.y - h + 18 + (j % 2) * 26 * d} width={8 + 18 * d} height={10 + 18 * d} fill={rnd(50 + i, j) > 0.5 ? '#FFC884' : '#7FA8D8'} opacity={0.35} />
            ))}
          </g>
        );
      })}

      {/* street lamps, scrolling past */}
      {lampD.map((d, i) => {
        const left = proj(0.235, d);
        const right = proj(0.765, d);
        const h = 120 + 560 * d;
        const lw = 2 + 6 * d;
        return (
          <g key={`lp${i}`}>
            <path d={`M ${left.x} ${left.y} L ${left.x} ${left.y - h} Q ${left.x} ${left.y - h - 18 * d} ${left.x + 46 * d} ${left.y - h - 14 * d}`} stroke="#161C28" strokeWidth={lw} fill="none" />
            <ellipse cx={left.x + 46 * d} cy={left.y - h - 14 * d} rx={8 + 16 * d} ry={3 + 6 * d} fill="#FFE3B3" opacity={0.35 + 0.6 * d} />
            <ellipse cx={left.x + 46 * d} cy={left.y - h + 30 * d} rx={20 * d + 8} ry={70 * d + 10} fill="#FFC98A" opacity={0.05 + 0.1 * d} style={{ mixBlendMode: 'screen' }} />
            <path d={`M ${right.x} ${right.y} L ${right.x} ${right.y - h} Q ${right.x} ${right.y - h - 18 * d} ${right.x - 46 * d} ${right.y - h - 14 * d}`} stroke="#161C28" strokeWidth={lw} fill="none" />
            <ellipse cx={right.x - 46 * d} cy={right.y - h - 14 * d} rx={8 + 16 * d} ry={3 + 6 * d} fill="#FFE3B3" opacity={0.35 + 0.6 * d} />
          </g>
        );
      })}

      {/* pale faces in the fog on the road, not on the hero's path */}
      <GhostHero pose={{ ...basePose, x: proj(0.46, 0.4).x, y: proj(0.46, 0.4).y - 140 * 0.82, scale: 0.82, yaw: 0.08, expr: 'neutral', blink: 1, armL: { a: 24, b: -18 } }} o={0.1} blur={7} />
      <GhostHero pose={{ ...basePose, x: proj(0.62, 0.56).x, y: proj(0.62, 0.56).y - 140 * 1.0, scale: 1.0, yaw: -0.1, expr: 'neutral', blink: 1, armR: { a: -24, b: -18 } }} o={0.1} blur={7} />

      {/* hero runs forward along the sidewalk - fixed lane, world scrolls past */}
      <BodyMotion x={feet.x} y={feet.y} scale={scale} facing={1} t={t} motion="run" speed={1.35} look={LOOK} body="average" outfit="hoodie" wear="clean" sex="M" hairStyle="short" shadow={0.26} />

      <Rain t={t} n={190} o={0.32} speed={1.35} />
      <Fog t={t} o={0.15} />
      <Scanlines o={0.06} />
    </g>
  );
};

// ---------------------------------------------------------------------------------------------
// S6 · kitchen: stands on the kitchen floor behind the island, warm ghost at the counter.
// ---------------------------------------------------------------------------------------------
export const S6: React.FC<ShotProps> = ({ t, len }) => {
  const warmth = clamp((t - 8) / 45);
  const feet = KITCHEN.P(0.33, 1, 0.42);
  const gFeet = KITCHEN.P(0.72, 1, 0.5);
  return (
    <g transform={cam(1.18, 960, 800)}>
      <Defs />
      <rect x={-900} y={-900} width={3800} height={3600} fill="#120E12" />
      <Kitchen t={t} id="s6k" veil={0.58 - warmth * 0.1} />
      <ellipse cx={700} cy={700} rx={260} ry={120} fill="#FFB060" opacity={0.08 + warmth * 0.08} />
      <GhostHero pose={{ ...basePose, x: gFeet.x, y: gFeet.y - 140 * 1.0, scale: 1.0, yaw: -0.12, expr: 'neutral', blink: 1, armL: { a: 16, b: -10 }, armR: { a: -16, b: -10 } }} warm o={0.13 + warmth * 0.14} blur={2} />
      <BodyMotion x={feet.x} y={feet.y} scale={0.97} facing={1} t={t} motion={warmth < 0.5 ? 'lookBack' : 'idle'} speed={0.7} look={LOOK} body="average" outfit="hoodie" wear="clean" sex="M" hairStyle="short" shadow={0.22} />
      <KitchenIsland u={[0.24, 0.76]} />
      <LightVeil id="s6veil" lights={[[700, 700, 360], [1140, 720, 280]]} o={0.45 - warmth * 0.1} />
      <Glow x={1140} y={700} r={260} o={0.12 + warmth * 0.1} />
      <Scanlines o={0.04} />
    </g>
  );
};

// ---------------------------------------------------------------------------------------------
// S7 · asleep on the bed: the body is rotated flat onto the mattress, head at the pillow end,
// duvet over the legs; the warm ghost stands on the floor beside the bed.
// ---------------------------------------------------------------------------------------------
export const S7: React.FC<ShotProps> = ({ t, len }) => {
  const warm = clamp((t - 10) / 40);
  const tuck = clamp((t - 40) / 70);
  const hip = bedTop(0.22, 0.18);
  const sc = bedSit(0.22, 0.18).scale;
  const sleeper = { ...basePose, x: hip.x, y: hip.y, scale: sc, spin: -78, expr: 'tired' as const, blink: 1, tilt: 0, headTilt: 6, armL: { a: 14, b: -12 }, armR: { a: 10, b: -8 } };
  const gStand = stand(BEDROOM, 0.62, 0.3);
  const ghost = poseAt(t, [
    { f: 0, p: { ...basePose, ...gStand, yaw: -0.2, expr: 'neutral', blink: 1, armL: { a: 26, b: -18 }, armR: { a: 10, b: -8 } } },
    { f: 50, p: { armL: { a: 44, b: -30 }, tilt: -1 } },
    { f: 130, p: { armL: { a: 62, b: -52 }, tilt: -3 } },
    { f: 230, p: { armL: { a: 54, b: -44 }, tilt: -2 } },
    { f: 340, p: { armL: { a: 50, b: -40 } } },
  ]);
  ghost.y += Math.sin(t / 30) * 2.5 - tuck * 4;
  return (
    <g transform={cam(1.22, 730, 650)}>
      <Defs />
      <rect x={-900} y={-900} width={3800} height={3600} fill="url(#warmNight)" />
      <Bedroom t={t} id="s7bed" veil={0.55 - warm * 0.1} lamp={0.12} clock="03:42" crossed={3} duvet={false} />
      <BodyHero pose={sleeper} look={LOOK} shadow={0} body="average" outfit="hoodie" wear="clean" sex="M" hairStyle="short" />
      <BedDuvet from={0.2} knees={0.35} kneeU={0.24} />
      <GhostHero pose={ghost} warm o={0.17 + warm * 0.16} blur={2} />
      <Glow x={1020} y={680} r={360} o={0.16 + warm * 0.1} />
      <rect x={-900} y={-900} width={3800} height={3600} fill="#FFB060" opacity={0.03 + warm * 0.03} style={{ mixBlendMode: 'screen' as const }} />
      <Scanlines o={0.03} />
    </g>
  );
};

// ---------------------------------------------------------------------------------------------
// S8 · ending close-up.
// ---------------------------------------------------------------------------------------------
export const S8: React.FC<ShotProps> = ({ t, len }) => {
  const hero = poseAt(t, [
    { f: 0, p: { ...basePose, x: 942, y: 1240, scale: 2.95, yaw: 0.46, expr: 'worried', blink: 0, look: -0.38, headTilt: -2, armL: { a: 14, b: -10 }, armR: { a: 12, b: -8 }, tilt: 0 } },
    { f: 45, p: { x: 932, yaw: 0.34, look: -0.22, headTilt: 0, expr: 'neutral', tilt: 1 } },
    { f: 110, p: { x: 926, yaw: 0.24, look: -0.12, headTilt: 2, armL: { a: 18, b: -12 }, armR: { a: 16, b: -10 } } },
    { f: 180, p: { yaw: 0.22, look: -0.1, headTilt: 1.5, tilt: 0 } },
  ]);
  hero.blink = t % 140 > 135 ? 1 : 0;
  hero.y += Math.sin(t / 24) * 2.5;
  hero.tilt += Math.sin(t / 40) * 0.6;
  return (
    <g transform={push(t, len, 1.0, 1.07)}>
      <Defs />
      <rect x={420} y={-420} width={1080} height={1920} fill="url(#warmNight)" />
      <Glow x={1320} y={520} r={520} o={0.22} />
      <BodyHero pose={hero} look={LOOK} shadow={0} body="average" outfit="hoodie" wear="clean" sex="M" hairStyle="short" />
      <circle cx={1340} cy={560} r={180} fill="#FFD8A0" opacity={0.08} />
      <Fog t={t} o={0.06} warm />
      <text x={960} y={1180} textAnchor="middle" fontFamily={FONT.title} fontSize={38} fill="#FFE7C2" opacity={0.08} letterSpacing={4}>WHO WOULD BE BEHIND YOU?</text>
      <Scanlines o={0.03} />
    </g>
  );
};
