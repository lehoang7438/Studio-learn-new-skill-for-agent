import React from 'react';
import { makeRoom } from '../room';
import { Glow, Cone, LightVeil, Dust } from '../light';
import { NightSky, Stars } from '../kit';
import { stand } from '../furnish';

export const PARK = makeRoom({ x: 960, y: 560 }, { x0: 820, x1: 1100, y0: 480, y1: 590 }, 5.5);

export const parkStand = (w: number, u = 0.5, k = 1.1) => stand(PARK, u, w, k);

export const ParkNight: React.FC<{
  t: number;
  id?: string;
  veil?: number;
}> = ({ t, id = 'park', veil = 0.46 }) => {
  const r = PARK;
  const { P, Q } = r;
  const lp = P(0.26, -0.45, 0.55);
  const lBase = P(0.26, 1, 0.55);
  const bench = P(0.76, 1, 0.62);
  const sb = r.s(0.62);

  return (
    <g>
      <NightSky id={`${id}sky`} x0={-420} y0={-420} w={2760} h={1040} horizonY={590} />
      <Stars seed={91} x0={0} y0={-220} w={1920} h={520} t={t} n={30} o={0.65} />

      {/* Bóng tán cây hai bên */}
      <path d="M -420 590 L -420 220 Q 160 120 340 240 Q 520 140 700 280 L 700 590 Z" fill="#0E1520" />
      <path d="M 2340 590 L 2340 200 Q 1740 110 1560 250 Q 1380 150 1220 290 L 1220 590 Z" fill="#0E1520" />

      {/* Thảm cỏ & lối đi lát đá */}
      <rect x={-420} y={590} width={2760} height={910} fill="#101820" />
      <polygon points={Q([[0.32, 1, 0], [0.68, 1, 0], [0.76, 1, 1], [0.24, 1, 1]])} fill="#212633" />
      {Array.from({ length: 8 }).map((_, i) => {
        const wa = 0.08 + i * 0.11;
        const a = P(0.32, 1, wa);
        const b = P(0.68, 1, wa);
        return <path key={`st${i}`} d={`M ${a.x} ${a.y} L ${b.x} ${b.y}`} stroke="#161B26" strokeWidth={3} opacity={0.6} />;
      })}

      {/* Cột đèn công viên cổ điển */}
      <ellipse cx={lBase.x} cy={lBase.y + 6} rx={85} ry={14} fill="#000" opacity={0.45} />
      <path d={`M ${lBase.x} ${lBase.y} L ${lp.x} ${lp.y}`} stroke="#161A24" strokeWidth={11} />
      <path d={`M ${lp.x - 24} ${lp.y} L ${lp.x + 24} ${lp.y} L ${lp.x + 16} ${lp.y - 46} L ${lp.x - 16} ${lp.y - 46} Z`} fill="#FFE0A3" />
      <path d={`M ${lp.x - 32} ${lp.y - 46} L ${lp.x} ${lp.y - 68} L ${lp.x + 32} ${lp.y - 46} Z`} fill="#161A24" />
      <Cone d={`M ${lp.x - 24} ${lp.y} L ${lp.x + 24} ${lp.y} L ${lp.x + 240} ${lBase.y + 50} L ${lp.x - 200} ${lBase.y + 50} Z`} o={0.25} />

      {/* Ghế công viên */}
      <g transform={`translate(${bench.x} ${bench.y}) scale(${sb * 0.55})`}>
        <ellipse cx={0} cy={8} rx={190} ry={20} fill="#000" opacity={0.5} />
        <rect x={-175} y={-128} width={350} height={58} rx={6} fill="#3B2B26" />
        <rect x={-185} y={-66} width={370} height={22} rx={4} fill="#4B3630" />
        <path d="M -175 -128 L 175 -128" stroke="#FFC98A" strokeWidth={3} opacity={0.35} />
        <path d="M -150 -44 L -160 4 M 150 -44 L 160 4 M -178 -72 L -178 -18 M 178 -72 L 178 -18" stroke="#181C26" strokeWidth={14} strokeLinecap="round" />
      </g>

      <LightVeil
        id={`${id}veil`}
        lights={[
          [lp.x, lp.y - 22, 480],
          [960, 560, 300],
          [bench.x, bench.y - 60, 260],
        ]}
        o={veil}
      />
      <Glow x={lp.x} y={lp.y - 22} r={260} kind="warm" o={0.72} />
      <Dust t={t} seed={17} x0={lp.x - 200} y0={lp.y - 80} w={460} h={420} n={22} o={0.38} />
    </g>
  );
};