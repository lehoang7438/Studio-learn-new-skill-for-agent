import React from 'react';
import { makeRoom, Box, Pt } from '../room';
import { Glow, LightVeil, Dust } from '../light';
import { RoomShell, stand } from '../furnish';

export const LAVATORY = makeRoom({ x: 960, y: 495 }, { x0: 630, x1: 1290, y0: 210, y1: 820 }, 2.35);

export const lavatoryStand = (w = 0.45, u = 0.46, k = 0.62) => stand(LAVATORY, u, w, k);
export const LAV_MIRROR: Pt = LAVATORY.P(0.42, 0.36, 0.01);

export const PlaneLavatory: React.FC<{
  t: number;
  id?: string;
  veil?: number;
  flicker?: boolean;
  occupied?: boolean;
}> = ({ t, id = 'lav', veil = 0.48, flicker = false, occupied = true }) => {
  const r = LAVATORY;
  const { P, Q } = r;
  const lampOn = flicker ? (Math.sin(t * 0.9) * Math.sin(t * 2.3) > -0.35 ? 1 : 0.15) : 1;

  const m0 = P(0.12, 0.14, 0.01);
  const m1 = P(0.72, 0.58, 0.01);
  const mCx = (m0.x + m1.x) * 0.5;
  const tap = P(0.42, 0.65, 0.08);
  const sign = P(1, 0.35, 0.36);

  return (
    <g>
      <RoomShell r={r} id={id} floor="tiles" wall="#252C3B" side="#1B212E" floorC="#141822" ceiling="#12161F" lines="#0D1018" />

      {/* Hộp gương inox & dải đèn huỳnh quang lạnh phía trên */}
      <rect x={m0.x - 10} y={m0.y - 26} width={m1.x - m0.x + 20} height={m1.y - m0.y + 38} rx={14} fill="#141924" />
      <rect x={m0.x} y={m0.y} width={m1.x - m0.x} height={m1.y - m0.y} rx={10} fill="#192536" />
      <path d={`M ${m0.x + 26} ${m1.y - 18} L ${m0.x + 115} ${m0.y + 18} M ${m0.x + 86} ${m1.y - 18} L ${m0.x + 165} ${m0.y + 34}`} stroke="#CFE2FF" strokeWidth={12} opacity={0.09} strokeLinecap="round" />
      <rect x={m0.x + 26} y={m0.y - 18} width={m1.x - m0.x - 52} height={10} rx={5} fill="#DCEEFF" opacity={0.35 + 0.65 * lampOn} />

      {/* Tủ khăn giấy cạnh gương */}
      <polygon points={Q([[0.76, 0.16, 0.01], [0.95, 0.16, 0.01], [0.95, 0.54, 0.01], [0.76, 0.54, 0.01]])} fill="#2C3547" />
      <polygon points={Q([[0.80, 0.45, 0.015], [0.91, 0.45, 0.015], [0.91, 0.49, 0.015], [0.80, 0.49, 0.015]])} fill="#0C1018" />

      {/* Bệ bồn rửa thép không gỉ & vòi cong */}
      <Box r={r} u={[0.01, 0.7]} v={[0.66, 1]} w={[0, 0.25]} front="#202736" side="#171C28" top="#3B4559" rim />
      <polygon points={Q([[0.2, 0.66, 0.04], [0.56, 0.66, 0.04], [0.56, 0.66, 0.2], [0.2, 0.66, 0.2]])} fill="#2A3346" />
      <path d={`M ${tap.x} ${tap.y} L ${tap.x} ${tap.y - 42} Q ${tap.x} ${tap.y - 62} ${tap.x + 26} ${tap.y - 50}`} stroke="#8A96AB" strokeWidth={9} fill="none" strokeLinecap="round" />

      {/* Bồn cầu máy bay bên phải */}
      <Box r={r} u={[0.72, 0.99]} v={[0.62, 0.79]} w={[0.02, 0.16]} front="#30384A" top="#3F495E" side="#232A38" />
      <Box r={r} u={[0.72, 0.98]} v={[0.79, 0.98]} w={[0.05, 0.35]} front="#454F66" top="#66738F" side="#343C4F" rim />

      {/* Biển báo OCCUPIED / NO SMOKING bên tường phải */}
      <polygon points={Q([[1, 0.28, 0.26], [1, 0.28, 0.46], [1, 0.42, 0.46], [1, 0.42, 0.26]])} fill="#11151E" />
      <circle cx={sign.x} cy={sign.y} r={9} fill={occupied ? '#FF3B30' : '#3FB978'} />

      <LightVeil
        id={`${id}veil`}
        lights={[
          [mCx, m0.y + 60, 440 * lampOn],
          [960, 740, 260],
          [sign.x, sign.y, 120],
        ]}
        o={veil}
      />
      <Glow x={mCx} y={m0.y} r={260} kind="cool" o={0.58 * lampOn} />
      <Glow x={sign.x} y={sign.y} r={70} kind={occupied ? 'red' : 'cool'} o={0.5} />
      <Dust t={t} seed={19} x0={m0.x} y0={m0.y} w={m1.x - m0.x} h={420} n={12} o={0.25} />
    </g>
  );
};