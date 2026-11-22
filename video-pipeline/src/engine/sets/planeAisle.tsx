import React from 'react';
import { makeRoom, Pt } from '../room';
import { Glow, Cone, LightVeil, Dust } from '../light';
import { stand } from '../furnish';

export const PLANE = makeRoom({ x: 960, y: 455 }, { x0: 770, x1: 1150, y0: 270, y1: 635 }, 3.8);

export const planeStand = (w: number, u = 0.5, k = 0.56) => stand(PLANE, u, w, k);
export const PLANE_EXIT: Pt = PLANE.P(0.5, 0.14, 0.01);

const ROW_DEPTHS = [0.08, 0.21, 0.35, 0.5, 0.66, 0.82];

export const PlaneAisle: React.FC<{
  t: number;
  id?: string;
  veil?: number;
  mode?: 'cool' | 'warm' | 'red';
  spotRow?: number;
}> = ({ t, id = 'plane', veil = 0.5, mode = 'cool', spotRow = 3 }) => {
  const r = PLANE;
  const { P, Q } = r;

  const isRed = mode === 'red';
  const isWarm = mode === 'warm';
  const moodCol = isRed ? '#FF3B30' : isWarm ? '#FFC87A' : '#78B6FF';
  const seatCol = isRed ? '#1A1318' : '#1E2738';
  const seatDark = isRed ? '#120C10' : '#131926';
  const seatHi = isRed ? '#2B1D24' : '#2C3850';
  const binCol = isRed ? '#221C22' : '#232B3A';
  const binSide = isRed ? '#181418' : '#1A202D';
  const headCloth = isRed ? '#8C7A7A' : isWarm ? '#D9D0C1' : '#B8C4D4';

  const ex = PLANE_EXIT;
  const spotW = ROW_DEPTHS[Math.min(ROW_DEPTHS.length - 1, Math.max(0, spotRow))];
  const readLamp = P(0.7, 0.27, spotW);
  const readTarget = P(0.71, 0.55, spotW);

  const drawSeat = (u0: number, u1: number, w: number, isAisleSide: boolean, sideSign: -1 | 1, fade: number, key: string) => {
    // Hạ chiều cao ghế: đáy đệm v=0.81, đỉnh tựa đầu v=0.51, vai thu gọn vào trong
    const bl = P(u0 + 0.004, 0.81, w);
    const br = P(u1 - 0.004, 0.81, w);
    const fl = P(u0, 1, w);
    const fr = P(u1, 1, w);
    const tl = P(u0 + 0.015, 0.51, w);
    const tr = P(u1 - 0.015, 0.51, w);
    const sc = r.s(w);
    const wPx = br.x - bl.x;
    const hBack = bl.y - tl.y;

    const legL = P(u0 + 0.03, 1, w);
    const legR = P(u1 - 0.03, 1, w);
    const legTopL = P(u0 + 0.03, 0.81, w);
    const legTopR = P(u1 - 0.03, 0.81, w);

    const trayX = tl.x + (tr.x - tl.x) * 0.14;
    const trayW = (tr.x - tl.x) * 0.72;
    const trayY = tl.y + hBack * 0.42;
    const trayH = hBack * 0.34;
    const clothH = hBack * 0.26;

    const armU = sideSign < 0 ? u1 : u0;
    const armBack = P(armU, 0.73, w - 0.045);
    const armFront = P(armU, 0.73, w + 0.008);

    return (
      <g key={key} opacity={fade}>
        <ellipse cx={(fl.x + fr.x) * 0.5} cy={fl.y + 2 * sc} rx={wPx * 0.44} ry={4.5 * sc} fill="#04060A" opacity={0.52} />
        <line x1={legTopL.x} y1={legTopL.y} x2={legL.x} y2={legL.y} stroke="#161C28" strokeWidth={4 * sc} />
        <line x1={legTopR.x} y1={legTopR.y} x2={legR.x} y2={legR.y} stroke="#161C28" strokeWidth={4 * sc} />
        <path
          d={`M ${bl.x} ${bl.y + 5 * sc} L ${tl.x} ${tl.y + 9 * sc} Q ${tl.x} ${tl.y} ${tl.x + 10 * sc} ${tl.y} L ${tr.x - 10 * sc} ${tr.y} Q ${tr.x} ${tr.y} ${tr.x} ${tr.y + 9 * sc} L ${br.x} ${br.y + 5 * sc} Z`}
          fill={seatCol}
          stroke="#090D15"
          strokeWidth={1.8 * sc}
        />
        <path d={`M ${tl.x + 6 * sc} ${tl.y + 4 * sc} L ${tr.x - 6 * sc} ${tr.y + 4 * sc}`} stroke={seatHi} strokeWidth={2 * sc} strokeLinecap="round" opacity={0.55} />
        <path
          d={`M ${tl.x + (tr.x - tl.x) * 0.16} ${tl.y + 2 * sc} L ${tr.x - (tr.x - tl.x) * 0.16} ${tr.y + 2 * sc} L ${tr.x - (tr.x - tl.x) * 0.18} ${tl.y + clothH} Q ${(tl.x + tr.x) * 0.5} ${tl.y + clothH + 4 * sc} ${tl.x + (tr.x - tl.x) * 0.18} ${tl.y + clothH} Z`}
          fill={headCloth}
          opacity={0.82}
        />
        <rect x={trayX} y={trayY} width={trayW} height={trayH} rx={3.5 * sc} fill={seatDark} stroke="#2B354B" strokeWidth={1.4 * sc} />
        <rect x={trayX + trayW * 0.36} y={trayY - 4 * sc} width={trayW * 0.28} height={5 * sc} rx={2 * sc} fill="#3D4A66" />
        {isAisleSide ? (
          <g>
            <path d={`M ${armBack.x} ${armBack.y} L ${armFront.x} ${armFront.y}`} stroke="#0B0F17" strokeWidth={8 * sc} strokeLinecap="round" />
            <path d={`M ${armBack.x} ${armBack.y - 1.5 * sc} L ${armFront.x} ${armFront.y - 1.5 * sc}`} stroke="#3B4760" strokeWidth={2.5 * sc} strokeLinecap="round" />
          </g>
        ) : null}
      </g>
    );
  };

  return (
    <g>
      <defs>
        <linearGradient id={`${id}winSky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#070B18" />
          <stop offset="65%" stopColor="#142442" />
          <stop offset="100%" stopColor="#294870" />
        </linearGradient>
      </defs>

      <rect x={-1500} y={-1500} width={5000} height={4500} fill="#090C14" />
      <polygon points={Q([[0.32, 0, 0], [0.68, 0, 0], [0.68, 0, 1], [0.32, 0, 1]])} fill="#141926" />
      <polygon points={Q([[0.38, 0.03, 0], [0.62, 0.03, 0], [0.62, 0.03, 1], [0.38, 0.03, 1]])} fill="#1C2334" />
      <polygon points={Q([[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]])} fill="#0E121C" />
      <polygon points={Q([[0.39, 1, 0], [0.61, 1, 0], [0.61, 1, 1], [0.39, 1, 1]])} fill="#171D2B" />

      <polygon points={Q([[-0.06, 0.27, 0], [-0.06, 0.27, 1], [0.04, 1, 1], [0.04, 1, 0]])} fill="#181E2B" />
      <polygon points={Q([[1.06, 0.27, 0], [1.06, 0.27, 1], [0.96, 1, 1], [0.96, 1, 0]])} fill="#181E2B" />
      <polygon points={Q([[0.04, 0.02, 0], [0.32, 0.06, 0], [0.32, 0.06, 1], [0.04, 0.02, 1]])} fill={binCol} />
      <polygon points={Q([[0.32, 0.06, 0], [0.29, 0.26, 0], [0.29, 0.26, 1], [0.32, 0.06, 1]])} fill={binSide} />
      <polygon points={Q([[0.29, 0.26, 0], [-0.06, 0.27, 0], [-0.06, 0.27, 1], [0.29, 0.26, 1]])} fill="#121722" />
      <polygon points={Q([[0.96, 0.02, 0], [0.68, 0.06, 0], [0.68, 0.06, 1], [0.96, 0.02, 1]])} fill={binCol} />
      <polygon points={Q([[0.68, 0.06, 0], [0.71, 0.26, 0], [0.71, 0.26, 1], [0.68, 0.06, 1]])} fill={binSide} />
      <polygon points={Q([[0.71, 0.26, 0], [1.06, 0.27, 0], [1.06, 0.27, 1], [0.71, 0.26, 1]])} fill="#121722" />

      <path d={`M ${P(0.325, 0.055, 0).x} ${P(0.325, 0.055, 0).y} L ${P(0.325, 0.055, 1).x} ${P(0.325, 0.055, 1).y}`} stroke={moodCol} strokeWidth={6} opacity={0.85} />
      <path d={`M ${P(0.675, 0.055, 0).x} ${P(0.675, 0.055, 0).y} L ${P(0.675, 0.055, 1).x} ${P(0.675, 0.055, 1).y}`} stroke={moodCol} strokeWidth={6} opacity={0.85} />
      <path d={`M ${P(0.395, 0.996, 0.02).x} ${P(0.395, 0.996, 0.02).y} L ${P(0.395, 0.996, 0.98).x} ${P(0.395, 0.996, 0.98).y}`} stroke={isRed ? '#FF3B30' : '#7CE8A6'} strokeWidth={3} strokeDasharray="14 18" opacity={0.65} />
      <path d={`M ${P(0.605, 0.996, 0.02).x} ${P(0.605, 0.996, 0.02).y} L ${P(0.605, 0.996, 0.98).x} ${P(0.605, 0.996, 0.98).y}`} stroke={isRed ? '#FF3B30' : '#7CE8A6'} strokeWidth={3} strokeDasharray="14 18" opacity={0.65} />

      <rect x={770} y={270} width={380} height={365} fill="#131823" />
      <path d="M 774 272 L 890 272 Q 878 450 886 634 L 774 634 Z" fill="#1A2234" />
      <path d="M 800 272 L 800 634 M 828 272 L 828 634 M 856 272 L 856 634" stroke="#0F1420" strokeWidth={4} opacity={0.7} />
      <rect x={1026} y={300} width={114} height={334} rx={8} fill="#1B2130" stroke="#0B0E15" strokeWidth={3} />
      <rect x={1065} y={346} width={36} height={58} rx={14} fill="#0D1624" stroke="#2F3B52" strokeWidth={3} />
      <rect x={890} y={300} width={136} height={334} fill="#090C12" />
      <rect x={ex.x - 36} y={ex.y - 12} width={72} height={22} rx={4} fill="#18080A" stroke="#361418" strokeWidth={2} />
      <text x={ex.x} y={ex.y + 4} textAnchor="middle" fill="#FF3B30" fontFamily="monospace" fontWeight="bold" fontSize={15}>EXIT</text>

      {ROW_DEPTHS.map((w, idx) => {
        const lTop = P(0.04, 0.02, w), lMid = P(0.32, 0.06, w), lBot = P(0.29, 0.26, w);
        const rTop = P(0.96, 0.02, w), rMid = P(0.68, 0.06, w), rBot = P(0.71, 0.26, w);
        const wc = idx < ROW_DEPTHS.length - 1 ? (w + ROW_DEPTHS[idx + 1]) * 0.5 : null;
        const sc = wc ? r.s(wc) : 1;
        const pL = wc ? P(-0.04, 0.4, wc) : null;
        const pR = wc ? P(1.04, 0.4, wc) : null;
        const rx = 10 * sc, ry = 26 * sc;
        const shadeClosed = idx % 3 === 1;
        return (
          <g key={`bay${idx}`}>
            <path d={`M ${lTop.x} ${lTop.y} L ${lMid.x} ${lMid.y} L ${lBot.x} ${lBot.y}`} fill="none" stroke="#0B0E16" strokeWidth={2 * r.s(w)} opacity={0.65} />
            <path d={`M ${rTop.x} ${rTop.y} L ${rMid.x} ${rMid.y} L ${rBot.x} ${rBot.y}`} fill="none" stroke="#0B0E16" strokeWidth={2 * r.s(w)} opacity={0.65} />
            {pL && pR ? (
              <>
                {[
                  { p: pL, skew: -9 },
                  { p: pR, skew: 9 },
                ].map((win, wi) => (
                  <g key={wi} transform={`translate(${win.p.x} ${win.p.y}) skewY(${win.skew})`}>
                    <rect x={-rx - 4 * sc} y={-ry - 4 * sc} width={(rx + 4 * sc) * 2} height={(ry + 4 * sc) * 2} rx={rx} fill="#232B3B" />
                    <rect x={-rx} y={-ry} width={rx * 2} height={ry * 2} rx={rx * 0.85} fill={shadeClosed ? '#1E2534' : `url(#${id}winSky)`} />
                    {!shadeClosed ? <rect x={-rx} y={-ry} width={rx * 2} height={ry * 0.8} rx={rx * 0.6} fill="#252E40" opacity={0.78} /> : null}
                    <rect x={-rx} y={-ry} width={rx * 2} height={ry * 2} rx={rx * 0.85} fill="none" stroke="#0B0E15" strokeWidth={2 * sc} />
                  </g>
                ))}
              </>
            ) : null}
          </g>
        );
      })}

      {ROW_DEPTHS.map((w, idx) => {
        const fade = 0.52 + (idx / (ROW_DEPTHS.length - 1)) * 0.48;
        return (
          <g key={`row${idx}`}>
            {drawSeat(0.06, 0.21, w, false, -1, fade, `lw${idx}`)}
            {drawSeat(0.22, 0.38, w, true, -1, fade, `la${idx}`)}
            {drawSeat(0.79, 0.94, w, false, 1, fade, `rw${idx}`)}
            {drawSeat(0.62, 0.78, w, true, 1, fade, `ra${idx}`)}
          </g>
        );
      })}

      <circle cx={readLamp.x} cy={readLamp.y} r={6} fill="#FFF1CF" />
      <Cone d={`M ${readLamp.x - 10} ${readLamp.y} L ${readLamp.x + 10} ${readLamp.y} L ${readTarget.x + 145} ${readTarget.y + 340} L ${readTarget.x - 120} ${readTarget.y + 340} Z`} o={0.32} />

      <LightVeil
        id={`${id}veil`}
        lights={[
          [960, 120, 420],
          [ex.x, ex.y + 40, 220],
          [readTarget.x, readTarget.y + 80, 260],
          [960, 860, 380],
        ]}
        o={veil}
      />
      <Glow x={ex.x} y={ex.y} r={110} kind="red" o={0.65} />
      <Glow x={readLamp.x} y={readLamp.y} r={140} kind="warm" o={0.42} />
      <Dust t={t} seed={42} x0={readTarget.x - 130} y0={readLamp.y} w={260} h={320} n={16} o={0.35} />
    </g>
  );
};