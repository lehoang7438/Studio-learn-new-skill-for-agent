import React from 'react';
import { Glow, Cone, LightVeil, Dust } from '../light';
import { NightSky, Stars } from '../kit';

export const CarExterior: React.FC<{
  t: number;
  id?: string;
  veil?: number;
  headlights?: boolean;
  driverSilhouette?: boolean;
}> = ({ t, id = 'carEx', veil = 0.46, headlights = true, driverSilhouette = true }) => (
  <g>
    <NightSky id={`${id}sky`} x0={-420} y0={-420} w={2760} h={1080} horizonY={640} />
    <Stars seed={61} x0={0} y0={-220} w={1920} h={540} t={t} n={28} o={0.6} />

    {/* Đường chân trời thành phố xa */}
    <path
      d="M -200 650 L -200 490 L 140 490 L 140 410 L 310 410 L 310 510 L 540 510 L 540 440 L 760 440 L 760 530 L 1380 530 L 1380 420 L 1620 420 L 1620 495 L 2120 495 L 2120 650 Z"
      fill="#101522"
    />

    {/* Vỉa hè & mặt đường ướt */}
    <rect x={-420} y={650} width={2760} height={70} fill="#1D2230" />
    <rect x={-420} y={650} width={2760} height={4} fill="#323A50" opacity={0.7} />
    <rect x={-420} y={720} width={2760} height={780} fill="#11151E" />

    {/* Cột đèn đường */}
    <path d="M 1490 660 L 1490 130 Q 1490 85 1370 85" stroke="#181D2B" strokeWidth={14} fill="none" strokeLinecap="round" />
    <ellipse cx={1360} cy={92} rx={28} ry={11} fill="#FFE6BA" />
    <Cone d="M 1340 92 L 1380 92 L 1780 940 L 940 940 Z" o={0.24} />
    <ellipse cx={1360} cy={870} rx={45} ry={150} fill="#FFC98A" opacity={0.12} style={{ mixBlendMode: 'screen' }} />
    <ellipse cx={880} cy={830} rx={520} ry={44} fill="#040509" opacity={0.72} />

    {/* Thân xe Sedan tỷ lệ thật */}
    <g transform="translate(880 790)">
      <path d="M -520 -45 L -495 -165 L -230 -195 L -55 -345 L 285 -345 L 470 -185 L 545 -155 L 560 -30 L 520 0 L -500 0 Z" fill="#1A2232" />
      <path d="M -490 -160 L -230 -190 L -50 -338 L 280 -338 L 460 -180 L 540 -150 L 548 -115 L -495 -115 Z" fill="#232E44" />
      <path d="M -55 -345 L 285 -345 L 470 -185" stroke="#A9CEFF" strokeWidth={4} opacity={0.45} fill="none" />

      <path d="M -185 -192 L -45 -316 L 105 -316 L 105 -192 Z" fill="#0F1726" />
      <path d="M 122 -316 L 270 -316 L 415 -192 L 122 -192 Z" fill="#131E30" />
      {driverSilhouette ? (
        <g opacity={0.65}>
          <circle cx={215} cy={-255} r={26} fill="#24334C" />
          <path d="M 178 -192 Q 185 -232 215 -232 Q 245 -232 252 -192 Z" fill="#24334C" />
        </g>
      ) : null}
      <path d="M -110 -195 L -25 -312 L 18 -312 L -68 -195 Z" fill="#CFE2FF" opacity={0.14} />
      <path d="M 180 -195 L 250 -312 L 280 -312 L 210 -195 Z" fill="#CFE2FF" opacity={0.12} />

      <line x1={114} y1={-325} x2={114} y2={-16} stroke="#0C1018" strokeWidth={5} />
      <rect x={40} y={-160} width={38} height={10} rx={4} fill="#3B4760" />
      <rect x={280} y={-160} width={38} height={10} rx={4} fill="#3B4760" />

      <path d="M 485 -140 L 548 -148 L 552 -118 L 495 -112 Z" fill={headlights ? '#FFF2D6' : '#3C4454'} />
      <path d="M -510 -142 L -465 -148 L -462 -116 L -515 -114 Z" fill="#FF3B30" />
      {headlights ? <Cone d="M 550 -132 L 1140 -260 L 1140 180 L 550 -118 Z" o={0.36} /> : null}

      <g transform="translate(-310 0)">
        <circle r={76} fill="#0B0D13" />
        <circle r={48} fill="#1F2636" />
        <circle r={16} fill="#46526A" />
      </g>
      <g transform="translate(325 0)">
        <circle r={76} fill="#0B0D13" />
        <circle r={48} fill="#1F2636" />
        <circle r={16} fill="#46526A" />
      </g>
    </g>

    <LightVeil
      id={`${id}veil`}
      lights={[
        [1360, 92, 460],
        [1405, 658, headlights ? 360 : 180],
        [390, 658, 180],
      ]}
      o={veil}
    />
    <Glow x={1360} y={92} r={260} kind="warm" o={0.72} />
    {headlights ? <Glow x={1405} y={658} r={160} kind="warm" o={0.75} /> : null}
    <Glow x={390} y={658} r={130} kind="red" o={0.55} />
    <Dust t={t} seed={9} x0={980} y0={120} w={750} h={720} n={24} o={0.3} />
  </g>
);