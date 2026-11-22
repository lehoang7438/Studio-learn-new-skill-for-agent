import React from 'react';
import { lerp, rnd } from '../anim';
import { makeRoom, Box } from '../room';
import { Glow, Cone, LightVeil, Dust } from '../light';
import { NightSky, Stars } from '../kit';
import { stand } from '../furnish';

export const STREET = makeRoom({ x: 960, y: 515 }, { x0: 820, x1: 1100, y0: 425, y1: 560 }, 7.0);

export const streetStand = (w: number, u = 0.1, k = 0.56) => stand(STREET, u, w, k);

export const StreetNight: React.FC<{
  t: number;
  id?: string;
  veil?: number;
  speed?: number;
  warm?: boolean;
}> = ({ t, id = 'str', veil = 0.44, speed = 1, warm = false }) => {
  const r = STREET;
  const { P, Q } = r;

  // Chu kỳ xe chạy ngược chiều & xuôi chiều theo t
  const wCar1 = 0.12 + ((t * 0.008 * speed) % 0.85);
  const c1 = P(0.32, 1, wCar1);
  const s1 = r.s(wCar1) * 0.42;

  const wCar2 = 0.92 - ((t * 0.006 * speed) % 0.78);
  const c2 = P(0.68, 1, wCar2);
  const s2 = r.s(wCar2) * 0.38;

  const lampDepths = [0.24, 0.56, 0.84];
  const lights: [number, number, number][] = [[960, 515, 320]];
  lampDepths.forEach((w) => {
    const aL = P(0.24, -0.32, w);
    const aR = P(0.76, -0.32, w);
    lights.push([aL.x, aL.y, 220 * r.s(w)], [aR.x, aR.y, 220 * r.s(w)]);
  });

  return (
    <g>
      <NightSky id={`${id}sky`} x0={-420} y0={-420} w={2760} h={1020} horizonY={580} />
      <Stars seed={41} x0={0} y0={-200} w={1920} h={520} t={t} n={34} o={0.65} />

      {/* Mặt đường nhựa & vỉa hè */}
      <polygon points={Q([[0.16, 1, 0], [0.84, 1, 0], [0.84, 1, 1], [0.16, 1, 1]])} fill="#10141E" />
      <polygon points={Q([[0, 1, 0], [0.16, 1, 0], [0.16, 1, 1], [0, 1, 1]])} fill="#1D2230" />
      <polygon points={Q([[0.84, 1, 0], [1, 1, 0], [1, 1, 1], [0.84, 1, 1]])} fill="#1D2230" />

      {/* Vạch kẻ đường hội tụ */}
      {Array.from({ length: 8 }).map((_, i) => {
        const wa = 0.05 + i * 0.11;
        return (
          <polygon
            key={`dash${i}`}
            points={Q([[0.488, 1, wa], [0.512, 1, wa], [0.514, 1, wa + 0.055], [0.486, 1, wa + 0.055]])}
            fill="#B5AFA2"
            opacity={0.5}
          />
        );
      })}

      {/* Hai dãy nhà theo độ sâu */}
      {Array.from({ length: 6 }).map((_, i) => {
        const w0 = 0.04 + i * 0.14;
        const w1 = w0 + 0.125;
        const hL = 0.25 + rnd(3, i) * 0.45;
        const hR = 0.2 + rnd(7, i) * 0.5;
        return (
          <g key={`b${i}`}>
            <Box r={r} u={[-0.95, 0]} v={[1 - hL * 2.2, 1]} w={[w0, w1]} front="#151A28" side="#1D2335" rim />
            <Box r={r} u={[1, 1.95]} v={[1 - hR * 2.2, 1]} w={[w0, w1]} front="#141825" side="#1A1F30" rim />
            {[0, 1, 2, 3].map((row) =>
              [0, 1].map((col) => {
                const ww = lerp(w0 + 0.02, w1 - 0.02, (col + 0.5) / 2);
                const vv = 0.9 - (row + 0.6) * (hL * 0.42);
                const vvR = 0.9 - (row + 0.6) * (hR * 0.42);
                const c = rnd(19, i + row) > 0.7 ? '#8EB4FF' : '#FFC884';
                return (
                  <g key={`w${row}${col}`}>
                    {rnd(11, i * 10 + row * 3 + col) > 0.42 ? (
                      <polygon points={Q([[0, vv, ww - 0.013], [0, vv, ww + 0.013], [0, vv + 0.08, ww + 0.013], [0, vv + 0.08, ww - 0.013]])} fill={c} opacity={0.55} />
                    ) : null}
                    {rnd(23, i * 10 + row * 3 + col) > 0.45 ? (
                      <polygon points={Q([[1, vvR, ww - 0.013], [1, vvR, ww + 0.013], [1, vvR + 0.08, ww + 0.013], [1, vvR + 0.08, ww - 0.013]])} fill="#FFC884" opacity={0.5} />
                    ) : null}
                  </g>
                );
              }),
            )}
          </g>
        );
      })}

      {/* Sương mờ cuối phố */}
      <rect x={0} y={450} width={1920} height={240} fill={warm ? '#3B222C' : '#0E1729'} opacity={0.35} />

      {/* Xe chạy phía trước (đèn hậu đỏ) & xe đi ngược chiều (đèn pha) */}
      <g transform={`translate(${c2.x} ${c2.y}) scale(${s2})`}>
        <ellipse cx={0} cy={6} rx={125} ry={16} fill="#000" opacity={0.55} />
        <path d="M -110 -12 L -100 -54 L -65 -96 L 65 -96 L 100 -54 L 110 -12 L 100 4 L -100 4 Z" fill="#1A1E2B" />
        <path d="M -56 -88 L 56 -88 L 84 -54 L -84 -54 Z" fill="#10131C" />
        <rect x={-92} y={-42} width={32} height={11} rx={3} fill="#FF3B30" />
        <rect x={60} y={-42} width={32} height={11} rx={3} fill="#FF3B30" />
        <Glow x={-76} y={-36} r={85} kind="red" o={0.65} />
        <Glow x={76} y={-36} r={85} kind="red" o={0.65} />
      </g>

      <g transform={`translate(${c1.x} ${c1.y}) scale(${s1})`}>
        <ellipse cx={0} cy={6} rx={130} ry={18} fill="#000" opacity={0.55} />
        <path d="M -115 -14 L -105 -54 L -68 -98 L 68 -98 L 105 -54 L 115 -14 L 104 4 L -104 4 Z" fill="#1F2738" />
        <path d="M -60 -90 L 60 -90 L 90 -54 L -90 -54 Z" fill="#2A3852" />
        <ellipse cx={-82} cy={-36} rx={18} ry={9} fill="#FFF2D6" />
        <ellipse cx={82} cy={-36} rx={18} ry={9} fill="#FFF2D6" />
        <Cone d="M -82 -36 L -190 90 L -15 90 Z" o={0.32} />
        <Cone d="M 82 -36 L 15 90 L 190 90 Z" o={0.32} />
        <Glow x={-82} y={-36} r={95} kind="warm" o={0.75} />
        <Glow x={82} y={-36} r={95} kind="warm" o={0.75} />
      </g>

      {/* Đèn cao áp & phản chiếu mặt đường */}
      {lampDepths.map((w, idx) => {
        const bL = P(0.12, 1, w), tL = P(0.12, -0.35, w), aL = P(0.24, -0.32, w);
        const bR = P(0.88, 1, w), tR = P(0.88, -0.35, w), aR = P(0.76, -0.32, w);
        const sw = r.s(w);
        return (
          <g key={`lp${idx}`}>
            <path d={`M ${bL.x} ${bL.y} L ${tL.x} ${tL.y} Q ${tL.x} ${tL.y - 20 * sw} ${aL.x} ${aL.y}`} stroke="#1D2230" strokeWidth={4.5 * sw} fill="none" />
            <ellipse cx={aL.x} cy={aL.y + 4 * sw} rx={12 * sw} ry={4 * sw} fill="#FFE3B3" />
            <Cone d={`M ${aL.x - 10 * sw} ${aL.y} L ${aL.x + 10 * sw} ${aL.y} L ${aL.x + 110 * sw} ${bL.y + 15 * sw} L ${aL.x - 80 * sw} ${bL.y + 15 * sw} Z`} o={0.22} />
            <ellipse cx={aL.x} cy={bL.y + 10 * sw} rx={14 * sw} ry={65 * sw} fill="#FFC98A" opacity={0.14} style={{ mixBlendMode: 'screen' }} />
            <path d={`M ${bR.x} ${bR.y} L ${tR.x} ${tR.y} Q ${tR.x} ${tR.y - 20 * sw} ${aR.x} ${aR.y}`} stroke="#1D2230" strokeWidth={4.5 * sw} fill="none" />
            <ellipse cx={aR.x} cy={aR.y + 4 * sw} rx={12 * sw} ry={4 * sw} fill="#FFE3B3" />
            <Cone d={`M ${aR.x - 10 * sw} ${aR.y} L ${aR.x + 10 * sw} ${aR.y} L ${aR.x + 80 * sw} ${bR.y + 15 * sw} L ${aR.x - 110 * sw} ${bR.y + 15 * sw} Z`} o={0.22} />
            <ellipse cx={aR.x} cy={bR.y + 10 * sw} rx={14 * sw} ry={65 * sw} fill="#FFC98A" opacity={0.14} style={{ mixBlendMode: 'screen' }} />
          </g>
        );
      })}

      <LightVeil id={`${id}veil`} lights={lights} o={veil} />
      {lampDepths.map((w, idx) => {
        const aL = P(0.24, -0.32, w), aR = P(0.76, -0.32, w), sw = r.s(w);
        return (
          <g key={`gl${idx}`}>
            <Glow x={aL.x} y={aL.y} r={120 * sw} kind="warm" o={0.5} />
            <Glow x={aR.x} y={aR.y} r={120 * sw} kind="warm" o={0.5} />
          </g>
        );
      })}
      <Dust t={t} seed={15} x0={300} y0={120} w={1320} h={560} n={22} o={0.26} />
    </g>
  );
};