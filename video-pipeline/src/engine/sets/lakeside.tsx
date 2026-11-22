import React from 'react';
import { makeRoom } from '../room';
import { Glow, LightVeil, Dust } from '../light';
import { NightSky, DuskSky, Moon, Sun, Stars } from '../kit';
import { stand } from '../furnish';

export const LAKESIDE = makeRoom({ x: 960, y: 560 }, { x0: 870, x1: 1050, y0: 540, y1: 580 }, 6.0);

/** Đặt nhân vật đứng trên cầu gỗ (u=0.25..0.75, w=0.2..0.9). */
export const pierStand = (w: number, u = 0.5, k = 1.6) => stand(LAKESIDE, u, w, k);

export const Lakeside: React.FC<{
  t: number;
  id?: string;
  veil?: number;
  mode?: 'night' | 'dusk';
}> = ({ t, id = 'lake', veil = 0.42, mode = 'night' }) => {
  const r = LAKESIDE;
  const { P, Q } = r;
  const isDusk = mode === 'dusk';
  const lp = P(0.8, 0.52, 0.58);
  const lBase = P(0.8, 1, 0.58);
  const sway = Math.sin(t / 18) * 1.6;

  return (
    <g>
      {isDusk ? (
        <>
          <DuskSky id={`${id}sky`} x0={-420} y0={-420} w={2760} h={1020} horizonY={560} />
          <Sun x={1180} y={250} r={54} t={t} />
        </>
      ) : (
        <>
          <NightSky id={`${id}sky`} x0={-420} y0={-420} w={2760} h={1020} horizonY={560} />
          <Stars seed={81} x0={0} y0={-220} w={1920} h={520} t={t} n={36} o={0.75} />
          <Moon x={1180} y={240} r={52} bloom={0.95} />
        </>
      )}

      {/* Rặng núi & rừng bờ bên kia */}
      <path d="M -420 560 L -420 430 L 290 365 L 620 450 L 980 350 L 1380 440 L 1690 375 L 2340 430 L 2340 560 Z" fill="#101522" />

      {/* Mặt hồ & vệt sáng phản chiếu lấp lánh theo t */}
      <rect x={-420} y={560} width={2760} height={940} fill={isDusk ? '#191829' : '#0B1322'} />
      <path d="M -420 560 L 2340 560" stroke={isDusk ? '#FFAE82' : '#7CA2DC'} strokeWidth={2} opacity={0.45} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <ellipse
          key={`ref${i}`}
          cx={1180 + Math.sin(t / 14 + i * 1.4) * 14}
          cy={600 + i * 48}
          rx={52 + i * 16}
          ry={5 + i * 1.5}
          fill={isDusk ? '#FFC98A' : '#A9CEFF'}
          opacity={0.34 - i * 0.04}
          style={{ mixBlendMode: 'screen' }}
        />
      ))}

      {/* Cầu gỗ 1 điểm tụ */}
      <polygon points={Q([[0.18, 1, 0.06], [0.82, 1, 0.06], [0.85, 1, 1], [0.15, 1, 1]])} fill="#2E2220" />
      {Array.from({ length: 12 }).map((_, i) => {
        const w = 0.08 + i * 0.08;
        const a = P(0.18, 1, w);
        const b = P(0.82, 1, w);
        return <path key={`pl${i}`} d={`M ${a.x} ${a.y} L ${b.x} ${b.y}`} stroke="#161012" strokeWidth={2.5 * r.s(w)} />;
      })}

      {/* Cọc gỗ & đèn bão vàng ấm */}
      <rect x={lBase.x - 10} y={lp.y} width={20} height={lBase.y - lp.y + 40} fill="#1E1615" />
      <g transform={`rotate(${sway} ${lp.x} ${lp.y - 40})`}>
        <rect x={lp.x - 14} y={lp.y - 34} width={28} height={34} rx={4} fill="#FFCA7A" />
        <rect x={lp.x - 18} y={lp.y - 40} width={36} height={8} rx={2} fill="#1A151A" />
      </g>

      <LightVeil
        id={`${id}veil`}
        lights={[
          [1180, 240, 420],
          [lp.x, lp.y - 16, 390],
          [960, 720, 380],
        ]}
        o={veil}
      />
      <Glow x={lp.x} y={lp.y - 16} r={260} kind="warm" o={0.72} />
      <Dust t={t} seed={21} x0={lp.x - 160} y0={lp.y - 120} w={320} h={260} n={16} o={0.45} />
    </g>
  );
};