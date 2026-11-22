import React from 'react';
import { rnd } from '../anim';
import { Glow, Cone, LightVeil, Dust } from '../light';
import { NightSky, Moon, Stars } from '../kit';
import { makeRoom } from '../room';
import { stand } from '../furnish';

export const FOREST = makeRoom({ x: 960, y: 730 }, { x0: 680, x1: 1240, y0: 480, y1: 730 }, 4.0);
export const forestStand = (w: number, u = 0.5, k = 0.65) => stand(FOREST, u, w, k);

export const ForestNight: React.FC<{
  t: number;
  id?: string;
  veil?: number;
  mist?: number;
}> = ({ t, id = 'for', veil = 0.45, mist = 0.65 }) => (
  <g>
    <NightSky id={`${id}sky`} x0={-420} y0={-420} w={2760} h={1200} horizonY={740} />
    <Stars seed={73} x0={100} y0={-220} w={1720} h={640} t={t} n={32} o={0.65} />
    <Moon x={960} y={240} r={54} bloom={0.9} />

    {/* Tầng cây thông phía xa */}
    {Array.from({ length: 18 }).map((_, i) => {
      const x = i * 115 + (rnd(2, i) - 0.5) * 45;
      const h = 420 + rnd(3, i) * 260;
      return <path key={`bt${i}`} d={`M ${x} ${740 - h} L ${x - h * 0.2} 740 L ${x + h * 0.2} 740 Z`} fill="#101A28" />;
    })}

    {/* Tia trăng xiên khe tán */}
    <Cone d="M 860 -200 L 1080 -200 L 1460 1120 L 520 1120 Z" o={0.22} />

    {/* Thân cây trung cảnh bắt viền sáng */}
    {Array.from({ length: 10 }).map((_, i) => {
      const x = i * 210 + (rnd(5, i) - 0.5) * 70;
      if (Math.abs(x - 960) < 170) return null;
      const w = 36 + rnd(6, i) * 26;
      return (
        <g key={`mt${i}`}>
          <rect x={x - w / 2} y={-200} width={w} height={1020} fill="#131922" />
          <path d={`M ${x + w / 2} -200 L ${x + w / 2} 820`} stroke="#8DB4EE" strokeWidth={2} opacity={0.22} />
        </g>
      );
    })}

    {/* Nền đất & lối mòn */}
    <rect x={-420} y={730} width={2760} height={770} fill="#0E141C" />
    <path d="M 900 730 Q 930 840 810 1120 L 1180 1120 Q 1020 840 1010 730 Z" fill="#1B1F2A" />

    {/* Lớp sương đáy rừng trôi chậm */}
    <ellipse cx={960 + Math.sin(t / 50) * 45} cy={745} rx={980} ry={76} fill="#7FE8FF" opacity={0.07 * mist} />

    {/* Hai thân cây tiền cảnh khóa khung */}
    <path d="M -20 -400 L 165 -400 L 145 1400 L -20 1400 Z" fill="#090C12" />
    <path d="M 165 -400 L 145 1400" stroke="#7FE8FF" strokeWidth={2.5} opacity={0.18} />
    <path d="M 1765 -400 L 1940 -400 L 1940 1400 L 1745 1400 Z" fill="#090C12" />
    <path d="M 1765 -400 L 1745 1400" stroke="#7FE8FF" strokeWidth={2.5} opacity={0.18} />

    <LightVeil
      id={`${id}veil`}
      lights={[
        [960, 240, 480],
        [960, 820, 440],
      ]}
      o={veil}
    />
    <Glow x={960} y={240} r={340} kind="cool" o={0.35} />
    <Dust t={t} seed={33} x0={620} y0={220} w={680} h={660} n={34} o={0.48} />
  </g>
);