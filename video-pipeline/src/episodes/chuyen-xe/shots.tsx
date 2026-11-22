import React from 'react';
import { basePose, CHARACTERS, Pose, ShotProps, push } from '../../engine';
import { BackOfDriver, BigMirror, BikeLying, CabinV, CABIN_HAND_SCALE, CABIN_WHEEL, Clock, DashcamHud, DashcamRearEmpty, DriverAtWheel, MirrorV, PhoneGripHand, PhoneHeld, RoadV, TaxiSide, TV, VideoNoise, PovWheelHands, TwistDialHand, WomanInGlass } from '../../engine/taxi';


// "CHUYẾN XE KHÔNG CÓ KHÁCH" — 33 shots, 540s, 1080x1920.
// Every shot is a pure function of t. The mirror rule is geometry, not a prompt: before T21 the woman
// exists only inside mirror/reflection surfaces, never in a seat.
//
// Built: T01-T17, T33. Pending: T18-T32. Keep visuals consistent with the engine (realistic proportions,
// physically plausible light/rain/glass, and continuity across shots).

const FONT = 'Anton, Be Vietnam Pro, sans-serif';
const CARD = { x: 420, y: -420, w: 1080, h: 1920 };

// T03 · POV-H · 23:34
export const T03: React.FC<ShotProps> = ({ t, len }) => {
  return (
    <g transform={push(t, len, 1.0, 1.025)}>
      <RoadV t={t} rain={0.7} speed={0.35} lamps={3} />
      <CabinV t={t} speed={0.35} wheel={Math.sin(t / 38) * 2} />
      {/* near rim sits BELOW the hands: the grip must read on top of the wheel, not behind it */}
      <g transform={`translate(${CABIN_WHEEL.cx} ${CABIN_WHEEL.cy}) rotate(${Math.sin(t / 38) * 2})`}>
        <path d={`M ${-CABIN_WHEEL.rx} 0 A ${CABIN_WHEEL.rx} ${CABIN_WHEEL.ry} 0 0 1 ${CABIN_WHEEL.rx} 0`} stroke="#1B2838" strokeWidth={40} fill="none" strokeLinecap="round" />
      </g>
      <PovWheelHands look={CHARACTERS.hung.look} t={t} wheel={Math.sin(t / 38) * 2} />
      <Clock text="23:34" x={1290} y={1178} />
      <MirrorV t={t} occupant="none" />
      {/* blood: a smear at the very front of the lens, out of focus, running down from the brow */}
      <g opacity={0.55}>
        <path d="M 560 -420 q 26 120 16 240 q -8 90 -30 170 l 46 -26 q 24 -120 18 -220 q -6 -90 -18 -164 Z" fill="#B3261E" />
        <path d="M 606 -160 q 10 60 2 120 l 18 -12 q 6 -60 -6 -110 Z" fill="#8E1B15" opacity={0.7} />
      </g>
    </g>
  );
};

// T04 · INS · the radio dies, and that is when he hears her
export const T04: React.FC<ShotProps> = ({ t, len }) => {
  const flick = 0.34 + 0.1 * Math.sin(t / 6) - 0.12 * (t / 300);
  return (
    <g transform={push(t, len, 1.0, 1.05)}>
      <rect x={420} y={-420} width={1080} height={1920} fill="#04070C" />
      {/* the unit fills the frame: this is a close-up, not a panel in a room */}
      <rect x={420} y={-420} width={1080} height={1560} fill="#0A111B" />
      <rect x={420} y={-420} width={1080} height={6} fill="#1B2C3E" opacity={0.6} />
      {/* display */}
      <rect x={470} y={-300} width={980} height={300} rx={16} fill="#050C12" stroke="#16303F" strokeWidth={3} />
      <text x={960} y={-100} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={128} letterSpacing={8} fill={TV.amber} opacity={Math.max(0, flick)}>
        FM 103.5
      </text>
      <text x={960} y={-40} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={22} letterSpacing={4} fill="#7A6134" opacity={0.7}>
        STEREO · CH 03
      </text>
      {/* preset row, numbered so the object reads as a car radio */}
      {[1, 2, 3, 4].map((n, i) => (
        <g key={n} transform={`translate(${560 + i * 130} 60)`}>
          <rect x={-44} y={-26} width={88} height={52} rx={8} fill="#0B1420" stroke="#1D3046" strokeWidth={2} />
          <text y={8} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={22} fill="#5C7A9B" opacity={0.8}>
            {n}
          </text>
        </g>
      ))}
      {/* tuning slot */}
      <rect x={470} y={170} width={620} height={12} rx={6} fill="#050A11" stroke="#16283A" strokeWidth={2} />
      <rect x={560} y={172} width={70} height={8} rx={4} fill="#3C5A78" />
      {/* VẶN NÚM · DIAL — action mới của sheet: 4 ngón gập sâu quanh núm, núm nằm dưới đầu ngón.
          Bán kính/góc/xoay ngón lấy từ DIAL_TWIST_ACTION, màu từ HandSpec của Hùng. */}
      <g transform={`translate(0 ${Math.sin(t / 40) * 2})`}>
        <TwistDialHand
          x={1094}
          y={566}
          look={CHARACTERS.hung.look}
          s={1.5}
          rot={12}
          turn={Math.min(40, t * 0.8)}
        />
      </g>
      {/* the rest of the dash below the unit */}
      <rect x={420} y={1140} width={1080} height={360} fill="#070C13" />
      <rect x={420} y={1140} width={1080} height={4} fill="#1B2C3E" opacity={0.5} />
      <text x={960} y={1290} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={20} letterSpacing={4} fill="#2A4056">
        TAXI · 51B-234.56
      </text>
    </g>
  );
};

// T05 · POV-H · the mirror, and her inside it
export const T05: React.FC<ShotProps> = ({ t, len }) => (
  <g transform={push(t, len, 1.0, 1.045)}>
    <RoadV t={t} rain={0.55} speed={0.3} lamps={2} />
    <CabinV t={t} speed={0.3} wheel={Math.sin(t / 40) * 1.5} />
    {/* near rim sits BELOW the hands: the grip must read on top of the wheel, not behind it */}
    <g transform={`translate(${CABIN_WHEEL.cx} ${CABIN_WHEEL.cy}) rotate(${Math.sin(t / 40) * 1.5})`}>
      <path d={`M ${-CABIN_WHEEL.rx} 0 A ${CABIN_WHEEL.rx} ${CABIN_WHEEL.ry} 0 0 1 ${CABIN_WHEEL.rx} 0`} stroke="#1B2838" strokeWidth={40} fill="none" strokeLinecap="round" />
    </g>
    <PovWheelHands look={CHARACTERS.hung.look} t={t} wheel={Math.sin(t / 40) * 1.5} />
    <BigMirror t={t} occupant="woman" />
    <Clock text="23:34" x={1290} y={1178} />
  </g>
);

// T09 · INS · wet rear side window from outside: her face as a pale reflection layered on rain (no direct body)
export const T09: React.FC<ShotProps> = ({ t, len }) => {
  const tap = Math.abs(Math.sin(t / 16));
  return (
    <g transform={push(t, len, 1.0, 1.05)}>
      <defs>
        <linearGradient id="t09g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0E2236" />
          <stop offset="55%" stopColor="#081521" />
          <stop offset="100%" stopColor="#04080D" />
        </linearGradient>
        <linearGradient id="t09fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#04080D" stopOpacity={0} />
          <stop offset="100%" stopColor="#04080D" stopOpacity={0.97} />
        </linearGradient>
        <radialGradient id="t09lamp">
          <stop offset="0%" stopColor={TV.amber} stopOpacity={0.18} />
          <stop offset="100%" stopColor={TV.amber} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect x={420} y={-420} width={1080} height={1920} fill="url(#t09g)" />
      {/* one lamp outside, out of focus */}
      <circle cx={650} cy={330} r={120} fill="url(#t09lamp)" />
      <circle cx={650} cy={330} r={7} fill={TV.amber} opacity={0.26} />

      {/* her face pressed against the inside of wet glass, visible only as a pale reflection layered on streaks */}
      <g transform="translate(920 360) scale(2.3)" opacity={0.34}>
        <WomanInGlass t={t} face />
      </g>
      <g transform="translate(926 366) scale(2.3)" opacity={0.1} style={{ mixBlendMode: 'screen' }}>
        <WomanInGlass t={t} face />
      </g>
      {/* cyan edge light on the reflection */}
      <ellipse cx={930} cy={430} rx={180} ry={220} fill="#9FD3F5" opacity={0.05} />

      {/* fog from her breath on the inside surface */}
      <ellipse cx={930} cy={520} rx={165 + tap * 16} ry={115 + tap * 12} fill="#BFD6E6" opacity={0.07} />

      {/* the bottom of the window goes to black before the hand, no hard seam; rear seat behind her out of focus/empty */}
      <rect x={420} y={760} width={1080} height={740} fill="url(#t09fade)" />
      <path d="M 470 1460 q 490 -50 980 0 l 0 40 l -980 0 Z" fill="#060B12" opacity={0.45} />

      {/* fingertips pressing from the inside, palm out of frame */}
      <g transform={`translate(${1010 + tap * 5} ${1290 + tap * 14})`} opacity={0.92}>
        {[0, 1, 2, 3].map((i) => {
          const h = 176 - Math.abs(i - 1.4) * 22;
          const x = -88 + i * 48;
          const tilt = (i - 1.5) * 3;
          return (
            <g key={i} transform={`translate(${x} 0) rotate(${tilt})`}>
              <path d={`M -17 120 L -17 ${-h + 20} Q -17 ${-h} 0 ${-h} Q 17 ${-h} 17 ${-h + 20} L 17 120 Z`} fill="#D5DDE5" opacity={0.9} />
              <path d={`M -15 -8 L -15 ${-h + 26} Q -15 ${-h + 6} 0 ${-h + 6} Q 15 ${-h + 6} 15 ${-h + 26} L 15 -8 Z`} fill="#EEF4F9" opacity={0.28} />
              <ellipse cx={0} cy={-h + 10} rx={14} ry={8} fill="#BFD6E6" opacity={0.12 + tap * 0.1} />
            </g>
          );
        })}
        <path d="M -124 34 q 32 -30 124 -30 q 92 0 124 30 l 0 140 l -248 0 Z" fill="#CFD8E0" opacity={0.82} />
        {/* thumb, angled away on the right */}
        <g transform="rotate(16 150 40)">
          <rect x={132} y={-64} width={42} height={120} rx={21} fill="#D5DDE5" opacity={0.88} />
          <rect x={132} y={-64} width={42} height={26} rx={13} fill="#EEF4F9" opacity={0.3} />
        </g>
      </g>

      {/* wet pane and rain running down the glass, in front of everything */}
      <rect x={420} y={-420} width={1080} height={1920} fill="#0A1A28" opacity={0.12} />
      {Array.from({ length: 52 }).map((_, i) => {
        const x = 440 + ((i * 137) % 1040);
        const y = -380 + ((i * 271 + t * (14 + (i % 5) * 7)) % 1880);
        return <rect key={i} x={x} y={y} width={2.2} height={12 + (i % 5) * 14} rx={1.1} fill="#CFE6FF" opacity={0.1 + (i % 4) * 0.04} />;
      })}
      {/* the rear window: rubber frame + sill */}
      <path d="M 430 -414 Q 960 -400 1490 -414 L 1490 1490 Q 960 1476 430 1490 Z" fill="none" stroke="#0A121C" strokeWidth={34} />
      <path d="M 430 -420 L 1490 -420 L 1490 -330 Q 960 -300 430 -330 Z" fill="#080F17" opacity={0.9} />
      <path d="M 430 1240 Q 960 1210 1490 1240 L 1490 1490 L 430 1490 Z" fill="#080F17" opacity={0.9} />
    </g>
  );
};
// T06 · dashboard camera looking back at him, the rear bench empty
export const T06: React.FC<ShotProps> = ({ t, len }) => {
  const turn = Math.min(1, t / 26);
  const pose: Pose = {
    ...basePose,
    x: 960,
    y: 800,
    scale: 5.0,
    facing: 1,
    yaw: -0.2 + turn * 0.4,
    look: -0.4,
    expr: 'worried',
    armL: { a: 8, b: -18 },
    armR: { a: 6, b: -20 },
    legL: { a: 4, b: 2 },
    legR: { a: -4, b: 2 },
  };
  return (
    <g transform={push(t, len, 1.0, 1.03)}>
      <rect x={420} y={-420} width={1080} height={1920} fill="#050A11" />
      {/* rear window */}
      <rect x={500} y={-320} width={920} height={620} rx={28} fill="#071320" stroke="#16283A" strokeWidth={4} />
      <rect x={500} y={-30} width={920} height={2} fill="#2E4A66" opacity={0.35} />
      <circle cx={1250} cy={-52} r={5} fill={TV.amber} opacity={0.3} />
      {Array.from({ length: 34 }).map((_, i) => {
        const x = 520 + ((i * 149) % 880);
        const y = -310 + ((i * 223 + t * (10 + (i % 4) * 6)) % 600);
        return <rect key={i} x={x} y={y} width={2} height={11 + (i % 3) * 8} rx={1} fill="#CFE6FF" opacity={0.12} />;
      })}
      {/* rear bench, empty */}
      <path d="M 470 520 q 490 -48 980 0 l 0 190 l -980 0 Z" fill="#080E17" />
      <path d="M 510 522 q 450 -38 900 0" stroke="#16283A" strokeWidth={3} fill="none" opacity={0.6} />
      {/* him, at the wheel, turning to look back */}
      <g transform={`translate(0 ${Math.sin(t / 40) * 1.5})`}>
        <DriverAtWheel
          t={t}
          pose={pose}
          look={{ ...CHARACTERS.hung.look, browStraight: true }}
          light={{ x: 0.12, y: -0.3, rim: 0.28, shade: 0.26, warm: '#FFE7C2' }}
          wheelFromBody
          gripAngle={30}
          thumbsInward
          handS={CABIN_HAND_SCALE}
          faceDread
          faceAge="adult"
          tornTone="#C24A3E"
          quietBackLeft
        />
      </g>
      <rect x={420} y={1380} width={1080} height={700} fill="#070C13" />
    </g>
  );
};

// T07 · POV-W · over his shoulder: the mirror hands his own fear back to him
export const T07: React.FC<ShotProps> = ({ t, len }) => (
  <g transform={push(t, len, 1.0, 1.02)}>
    <RoadV t={t} rain={0.8} speed={0.5} lamps={3} />
    <CabinV t={t} speed={0.5} wheel={Math.sin(t / 44) * 1.6} />
    {/* the mirror, and his eyes in it: for once he is the one being looked back at */}
    <BigMirror t={t} occupant="hung" x={760} y={-220} w={560} h={250} />
    {/* his two hands on the rim, seen over his shoulder */}
    <PovWheelHands look={CHARACTERS.hung.look} t={t} wheel={Math.sin(t / 44) * 1.6} />
    {/* and him between us and the road: no face, only the back of the head and the shoulders */}
    <BackOfDriver x={980} y={1300} s={1.02} />
  </g>
);

// T08 · 3P · the taxi in profile, in the rain, her bowed head inside the mirror
export const T08: React.FC<ShotProps> = ({ t, len }) => (
  <g transform={push(t, len, 1.0, 1.05)}>
    <TaxiSide t={t} speed={0.62} rain={0.9} driver mirror="woman" x={950} y={60} s={1.3} />
    {/* rain past the lens, in front of the car */}
    {Array.from({ length: 90 }).map((_, i) => {
      const x = 420 + ((i * 173) % 1120);
      const y = -420 + ((i * 311 + t * (820 + (i % 5) * 240)) % 2400);
      return <line key={i} x1={x} y1={y} x2={x - 14} y2={y + 60} stroke="#CFE6FF" strokeWidth={2} opacity={0.06 + (i % 4) * 0.03} />;
    })}
  </g>
);

// T10 · INS · phone in hand, dashcam app opening, only screen light
export const T10: React.FC<ShotProps> = ({ t, len }) => {
  const fade = Math.min(1, t / 18);
  const tap = t > len * 0.45 ? 1 : 0;
  return (
    <g transform={push(t, len, 1.0, 1.03)}>
      <rect x={420} y={-420} width={1080} height={1920} fill="#020407" />
      {/* faint rain on the side window behind, barely caught by screen light */}
      {Array.from({ length: 26 }).map((_, i) => {
        const x = 430 + ((i * 151) % 1060);
        const y = -420 + ((i * 277 + t * 40) % 2000);
        return <rect key={i} x={x} y={y} width={2} height={12 + (i % 4) * 10} rx={1} fill="#7FE8FF" opacity={0.03} />;
      })}
      {/* cold spill from the screen onto the cabin void */}
      <ellipse cx={940} cy={760} rx={380} ry={460} fill="#7FE8FF" opacity={0.07 * fade} />

      <PhoneHeld x={720} y={280} w={420} rot={-6}>
        <rect width={382} height={787} fill="#040A12" />
        {/* dashcam app opening */}
        <rect x={24} y={40} width={334} height={60} rx={10} fill="#0C1A28" />
        <circle cx={54} cy={70} r={10} fill="#7FE8FF" opacity={0.8} />
        <text x={76} y={78} fontFamily="ui-monospace, Consolas, monospace" fontSize={22} letterSpacing={2} fill="#CFE6FF" opacity={0.9}>CAMERA HÀNH TRÌNH</text>
        <rect x={24} y={130} width={334} height={420} rx={8} fill="#050B12" stroke="#163048" strokeWidth={2} />
        {/* a live preview suggestion: dark road streaks */}
        <rect x={24} y={300} width={334} height={120} fill="#07131F" />
        <path d={`M ${191 + Math.sin(t / 18) * 14} 360 L 120 520 L 262 520 Z`} fill="#0B1E30" opacity={0.7} />
        <circle cx={191} cy={520} r={5} fill="#E24B3B" opacity={0.75 + 0.25 * Math.sin(t / 7)} />
        <text x={206} y={526} fontFamily="ui-monospace, Consolas, monospace" fontSize={16} fill="#E24B3B" opacity={0.85}>REC</text>
        <rect x={54} y={590} width={274} height={64} rx={32} fill={tap ? '#163048' : '#0C1A28'} stroke="#2A4A66" strokeWidth={2} />
        <text x={191} y={630} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={24} fill="#EAF4FF" opacity={0.95}>MỞ VIDEO</text>
        <VideoNoise w={382} h={787} t={t} o={0.6} />
      </PhoneHeld>

      {/* one hand, one palette: the phone grip is part of the character contract, not shot-local hex */}
      <g opacity={fade}>
        <PhoneGripHand x={720} y={280} w={420} rot={-6} look={CHARACTERS.hung.look} tap={tap === 1} />
      </g>
    </g>
  );
};

// T11 · POV-CAM · phone playback: rear bench completely empty, but her voice in the audio
export const T11: React.FC<ShotProps> = ({ t, len }) => {
  const scrubbing = t < len * 0.35;
  const progress = scrubbing ? 0.25 + (t / (len * 0.35)) * 0.15 : 0.42;
  return (
    <g transform={push(t, len, 1.0, 1.02)}>
      <rect x={420} y={-420} width={1080} height={1920} fill="#020407" />
      <ellipse cx={960} cy={760} rx={420} ry={520} fill="#7FE8FF" opacity={0.06} />

      <PhoneHeld x={660} y={180} w={520} rot={-3}>
        <DashcamRearEmpty w={473} h={976} t={t} />
        <DashcamHud w={473} h={976} t={t} stamp="23:31:20" rec={false} progress={progress} />
        {/* playback UI chrome */}
        <g transform="translate(0 0)">
          <rect x={0} y={0} width={473} height={46} fill="#040A12" opacity={0.7} />
          <polygon points="26,14 26,32 42,23" fill="#EAF4FF" opacity={0.9} />
          <text x={56} y={30} fontFamily="ui-monospace, Consolas, monospace" fontSize={18} fill="#CFE6FF" opacity={0.9}>PHÁT LẠI</text>
        </g>
        {/* "audio only" hint: a small waveform at the moment her voice appears */}
        {!scrubbing ? (
          <g transform="translate(120 860)" opacity={0.5 + 0.3 * Math.sin(t / 5)}>
            {Array.from({ length: 18 }).map((_, i) => {
              const h = 6 + Math.abs(Math.sin(t / 4 + i * 0.9)) * 22;
              return <rect key={i} x={i * 14} y={-h / 2} width={6} height={h} rx={3} fill="#CFE6FF" />;
            })}
          </g>
        ) : null}
        <VideoNoise w={473} h={976} t={t} o={0.85} />
      </PhoneHeld>

      {/* fingers holding the phone at edges, lit cold */}
      <g opacity={0.7}>
        <path d="M 650 600 q -40 40 -30 120 l 30 0 q -6 -70 18 -104 Z" fill="#6E523D" />
        <path d="M 1192 620 q 36 50 22 130 l -30 0 q 8 -70 -10 -112 Z" fill="#6E523D" />
        <path d="M 700 1180 q 80 30 180 20 l -10 40 q -110 8 -190 -24 Z" fill="#5E4634" />
      </g>
    </g>
  );
};

// T12 · POV-CAM · the crash footage: red bike, living woman, Hùng still clean (pre 23:34:06)
export const T12: React.FC<ShotProps> = ({ t, len }) => {
  const impact = t > len * 0.55;
  const stamp = impact ? '23:31:40' : '23:31:08';
  return (
    <g transform={push(t, len, impact ? 1.02 : 1.0, impact ? 1.08 : 1.03)}>
      <rect x={420} y={-420} width={1080} height={1920} fill="#020407" />
      <ellipse cx={960} cy={760} rx={440} ry={540} fill="#7FE8FF" opacity={0.05} />

      <PhoneHeld x={640} y={140} w={560} rot={-2}>
        <rect width={509} height={1050} fill="#050A11" />
        {!impact ? (
          <g>
            {/* dashcam forward view: road, rain, headlights flaring, red bicycle crossing left */}
            <rect x={0} y={0} width={509} height={620} fill="#071320" />
            <rect x={0} y={420} width={509} height={220} fill="#081420" />
            <path d="M 255 420 L 60 620 L 450 620 Z" fill="#0A1C2C" opacity={0.7} />
            {/* headlight flare on wet road */}
            <ellipse cx={255} cy={560} rx={200} ry={40} fill="#F2B33D" opacity={0.16} />
            <ellipse cx={255} cy={540} rx={120} ry={22} fill="#FFE7B8" opacity={0.12} />
            {/* red bicycle crossing from left - the only red in frame */}
            <g transform={`translate(${140 + t * 1.8} 500) rotate(${-18 - t * 0.15})`} opacity={0.95}>
              <circle cx={-46} cy={0} r={28} fill="none" stroke="#C0392B" strokeWidth={6} />
              <circle cx={46} cy={0} r={28} fill="none" stroke="#C0392B" strokeWidth={6} />
              <path d="M -46 0 L 0 -34 L 46 0 L 0 10 Z" fill="none" stroke="#C0392B" strokeWidth={6} strokeLinejoin="round" />
              <line x1={0} y1={-34} x2={-6} y2={-52} stroke="#C0392B" strokeWidth={5} />
              <rect x={-18} y={-58} width={36} height={6} rx={3} fill="#C0392B" />
            </g>
            {/* woman thrown toward drain mouth at roadside, living, dark jacket */}
            <g transform={`translate(${320 + t * 0.9} ${460 - Math.min(t, 40) * 0.6}) rotate(${20 + t * 0.3})`} opacity={0.9}>
              <ellipse cx={0} cy={0} rx={18} ry={26} fill="#1A2430" />
              <circle cx={-4} cy={-30} r={10} fill="#8A6448" />
              <path d="M -14 -34 q 10 -14 24 0 q -4 10 -18 8 Z" fill="#111820" />
              <rect x={-10} y={18} width={8} height={28} rx={4} fill="#1A2430" transform="rotate(30)" />
              <rect x={6} y={16} width={8} height={26} rx={4} fill="#1A2430" transform="rotate(-20)" />
            </g>
            {/* drain mouth at roadside */}
            <rect x={360} y={585} width={90} height={18} rx={3} fill="#04080E" />
            <rect x={360} y={585} width={90} height={4} fill="#16283A" opacity={0.6} />
            {/* rain streaks across lens */}
            {Array.from({ length: 40 }).map((_, i) => {
              const x = ((i * 67 + t * 18) % 520);
              const y = ((i * 143 + t * 120) % 640);
              return <line key={i} x1={x} y1={y} x2={x - 6} y2={y + 26} stroke="#CFE6FF" strokeWidth={1.4} opacity={0.12} />;
            })}
          </g>
        ) : (
          <g>
            {/* after impact: wet road, open driver door, her hand gripping trouser leg, Hùng pulling away */}
            <rect x={0} y={0} width={509} height={620} fill="#060C14" />
            <rect x={0} y={360} width={509} height={300} fill="#071018" />
            <ellipse cx={260} cy={520} rx={220} ry={50} fill="#0A1824" />
            {/* drain mouth */}
            <rect x={40} y={500} width={120} height={22} rx={3} fill="#03060A" />
            <rect x={40} y={500} width={120} height={4} fill="#16283A" opacity={0.5} />
            {/* open driver door edge */}
            <path d="M 360 180 L 500 260 L 500 640 L 320 640 Z" fill="#0A1220" stroke="#1D2A3E" strokeWidth={3} />
            {/* Hùng's leg pulling away - no wounds, clean */}
            <g transform={`translate(${300 - Math.min((t - len * 0.55) * 1.2, 40)} 520)`}>
              <path d="M 0 0 L 120 -20 L 140 30 L 10 50 Z" fill="#1A2230" />
              <rect x={110} y={-22} width={50} height={54} rx={8} fill="#20242C" />
            </g>
            {/* her hand gripping his trouser leg, pale, fingers wrapped */}
            <g transform="translate(280 505)">
              <path d="M -10 -8 q 16 -18 40 -6 q 12 10 4 24 q -18 14 -40 2 q -10 -10 -4 -20 Z" fill="#7A8896" />
              {[0, 1, 2, 3].map((i) => (
                <rect key={i} x={-2 + i * 10} y={-18} width={8} height={26} rx={4} fill="#8694A2" transform={`rotate(${-10 + i * 6} ${2 + i * 10} -5)`} />
              ))}
            </g>
            {/* rain on road */}
            {Array.from({ length: 30 }).map((_, i) => {
              const x = ((i * 71 + t * 14) % 520);
              const y = ((i * 157 + t * 90) % 640);
              return <line key={i} x1={x} y1={y} x2={x - 4} y2={y + 18} stroke="#CFE6FF" strokeWidth={1.2} opacity={0.1} />;
            })}
          </g>
        )}
        <DashcamHud w={509} h={1050} t={t} stamp={stamp} rec={false} progress={impact ? 0.62 : 0.18} />
        <VideoNoise w={509} h={1050} t={t} o={0.9} />
      </PhoneHeld>

      <g opacity={0.65}>
        <path d="M 630 620 q -36 40 -26 120 l 30 0 q -6 -70 16 -104 Z" fill="#6E523D" />
        <path d="M 1210 640 q 34 50 20 130 l -30 0 q 8 -70 -10 -112 Z" fill="#6E523D" />
      </g>
    </g>
  );
};

// T13 · 3P · cabin: Hùng stares at phone, woman calm in mirror behind him
export const T13: React.FC<ShotProps> = ({ t, len }) => {
  const hung = basePose;
  return (
    <g transform={push(t, len, 1.0, 1.02)}>
      <rect x={420} y={-420} width={1080} height={1920} fill="#04080E" />
      {/* dark rear window suggestion */}
      <rect x={470} y={-300} width={980} height={520} rx={24} fill="#06101A" stroke="#16283A" strokeWidth={3} />
      {Array.from({ length: 24 }).map((_, i) => {
        const x = 490 + ((i * 157) % 940);
        const y = -290 + ((i * 211 + t * 8) % 500);
        return <rect key={i} x={x} y={y} width={2} height={10 + (i % 3) * 8} rx={1} fill="#CFE6FF" opacity={0.1} />;
      })}
      {/* empty rear bench */}
      <path d="M 470 380 q 490 -40 980 0 l 0 170 l -980 0 Z" fill="#080E17" />

      {/* mirror above/behind with the woman, calm, watching */}
      <BigMirror t={t} occupant="woman" x={760} y={-180} w={420} h={210} />

      {/* Hùng in driver seat, slumped forward staring down at phone in his hands */}
      <g transform="translate(0 40)">
        <DriverAtWheel
          t={t}
          pose={{ ...hung, x: 980, y: 760, scale: 3.3, yaw: 0.05, look: 0.7, expr: 'neutral', armL: { a: 22, b: 55 }, armR: { a: 20, b: 55 } }}
          look={{ ...CHARACTERS.hung.look, browStraight: true }}
          light={{ x: -0.2, y: 0.6, rim: 0.18, shade: 0.3, warm: '#7FE8FF' }}
          hands="none"
          torn
        />
        {/* phone in HIS hands — same Look as the body, no floating rectangle */}
        <g transform="translate(910 980) rotate(-8)">
          <rect width={120} height={210} rx={14} fill="#0A0E14" stroke="#1A2636" strokeWidth={3} />
          <rect x={8} y={8} width={104} height={194} rx={10} fill="#7FE8FF" opacity={0.85} />
          <rect x={8} y={8} width={104} height={194} rx={10} fill="#0C2234" opacity={0.35} />
        </g>
        <PhoneGripHand x={910} y={980} w={120} h={210} rot={-8} look={CHARACTERS.hung.look} />
        <ellipse cx={960} cy={900} rx={180} ry={140} fill="#7FE8FF" opacity={0.08} />
      </g>
      <rect x={420} y={1280} width={1080} height={700} fill="#060A10" />
    </g>
  );
};

// T02 · 3P · from behind: the taxi's tail on a road that runs away from the camera
export const T02: React.FC<ShotProps> = ({ t, len }) => (
  <g transform={push(t, len, 1.0, 1.03)}>
    <RoadV t={t} rain={0.9} speed={0.55} lamps={4} />
    {/* headlight beams, thrown left across the wet lane */}
    <g opacity={0.45}>
      <path d="M 700 1050 L 260 960 L 180 1070 L 690 1080 Z" fill={TV.amber} opacity={0.1} />
      <path d="M 706 1076 L 340 1010 L 300 1080 L 700 1090 Z" fill="#FFE7B8" opacity={0.07} />
    </g>
    <g transform={`translate(${940 + Math.sin(t / 60) * 4} 1010)`}>
      {/* ground shadow */}
      <ellipse cx={0} cy={104} rx={196} ry={24} fill="#000" opacity={0.6} />
      {/* body, seen from the back: wider at the bumper than at the roof */}
      <path d="M -150 -46 q 6 -58 44 -66 l 24 -6 q 26 -14 82 -14 q 56 0 82 14 l 24 6 q 38 8 44 66 l 8 118 q -2 18 -22 18 l -264 0 q -20 0 -22 -18 Z" fill="#0A1220" />
      {/* rear window + roof rim */}
      <path d="M -112 -44 q 8 -40 38 -46 l 14 -3 q 24 -10 60 -10 q 36 0 60 10 l 14 3 q 30 6 38 46 Z" fill="#060B12" />
      <path d="M -112 -44 q 8 -40 38 -46 l 14 -3 q 24 -10 60 -10 q 36 0 60 10 l 14 3 q 30 6 38 46" fill="none" stroke={TV.cyan} strokeWidth={3.2} opacity={0.34} />
      {/* roof sign, seen edge-on from behind */}
      <rect x={-30} y={-118} width={60} height={18} rx={4} fill={TV.amber} opacity={0.95} />
      <rect x={-30} y={-106} width={60} height={4} rx={2} fill="#7A4E12" opacity={0.7} />
      {/* boot seam + bumper */}
      <path d="M -132 22 l 264 0" stroke="#16222F" strokeWidth={3} />
      <rect x={-146} y={56} width={292} height={34} rx={10} fill="#070D16" />
      {/* plate, centred, legible */}
      <rect x={-62} y={62} width={124} height={24} rx={3} fill="#DDE4EA" opacity={0.92} />
      <text x={0} y={79} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={15} fill="#0A1119">
        51B-234.56
      </text>
      {/* tail lights: amber, never red (red is blood only) */}
      <rect x={-136} y={-6} width={34} height={44} rx={8} fill={TV.amber} opacity={0.55} />
      <rect x={102} y={-6} width={34} height={44} rx={8} fill={TV.amber} opacity={0.55} />
      <rect x={-132} y={-2} width={26} height={16} rx={5} fill="#FFE3A6" opacity={0.5} />
      <rect x={106} y={-2} width={26} height={16} rx={5} fill="#FFE3A6" opacity={0.5} />
      {/* wheels, only the outer edge shows from behind */}
      <rect x={-158} y={78} width={22} height={36} rx={6} fill="#04070C" />
      <rect x={136} y={78} width={22} height={36} rx={6} fill="#04070C" />
      {/* warm spill on the wet road behind the car */}
      <ellipse cx={0} cy={112} rx={150} ry={18} fill={TV.amber} opacity={0.05} />
    </g>
  </g>
);

// T01 / T33 · cards, drawn in the vertical window
export const T01: React.FC<ShotProps> = ({ t }) => (
  <g>
    <rect x={CARD.x} y={CARD.y} width={CARD.w} height={CARD.h} fill="#000" />
    {t >= 6 * 30 && t < 9 * 30 ? (
      <text x={960} y={548} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={54} letterSpacing={12} fill="#E9F1F8" opacity={0.92}>
        23:34
      </text>
    ) : null}
  </g>
);

export const T33: React.FC<ShotProps> = () => <rect x={CARD.x} y={CARD.y} width={CARD.w} height={CARD.h} fill="#000" />;

// T14 · 3P · wide road, KM17 sign passes, taxi alone
export const T14: React.FC<ShotProps> = ({ t, len }) => (
  <g transform={push(t, len, 1.0, 1.03)}>
    <RoadV t={t} rain={0.7} speed={0.5} lamps={3} />
    {/* low roadside shoulder in foreground */}
    <path d="M 420 1220 Q 960 1160 1500 1220 L 1500 1500 L 420 1500 Z" fill="#04090F" />
    {/* KM17 sign at roadside, sliding past */}
    <g transform={`translate(${1320 - t * 1.4} 980)`} opacity={0.85}>
      <rect x={-6} y={-180} width={12} height={240} fill="#3A4654" />
      <rect x={-70} y={-210} width={140} height={70} rx={6} fill="#1A2A3D" stroke="#3A506B" strokeWidth={3} />
      <text x={0} y={-164} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={34} fill="#DCE8F2">KM 17</text>
    </g>
    {/* taxi passing in mid distance */}
    <g transform={`translate(${760 + t * 0.6} 860) scale(0.55)`}>
      <ellipse cx={0} cy={104} rx={190} ry={22} fill="#000" opacity={0.55} />
      <path d="M -150 -46 q 6 -58 44 -66 l 24 -6 q 26 -14 82 -14 q 56 0 82 14 l 24 6 q 38 8 44 66 l 8 118 q -2 18 -22 18 l -264 0 q -20 0 -22 -18 Z" fill="#0A1220" />
      <path d="M -112 -44 q 8 -40 38 -46 l 14 -3 q 24 -10 60 -10 q 36 0 60 10 l 14 3 q 30 6 38 46 Z" fill="#060B12" />
      <rect x={-30} y={-118} width={60} height={18} rx={4} fill={TV.amber} opacity={0.95} />
      <rect x={-136} y={-6} width={34} height={44} rx={8} fill={TV.amber} opacity={0.45} />
      <rect x={102} y={-6} width={34} height={44} rx={8} fill={TV.amber} opacity={0.45} />
      <ellipse cx={0} cy={112} rx={150} ry={18} fill={TV.amber} opacity={0.05} />
    </g>
  </g>
);

// T15 · POV-H · same KM17 sign again, clock 23:34, phone on passenger seat no signal
export const T15: React.FC<ShotProps> = ({ t, len }) => (
  <g transform={push(t, len, 1.0, 1.02)}>
    <RoadV t={t} rain={0.7} speed={0.45} lamps={3} />
    {/* KM17 sign ahead again */}
    <g transform={`translate(${980 + Math.sin(t / 60) * 6} 700) scale(${0.9 + t * 0.0006})`} opacity={0.9}>
      <rect x={-5} y={-120} width={10} height={170} fill="#3A4654" />
      <rect x={-64} y={-150} width={128} height={64} rx={6} fill="#1A2A3D" stroke="#3A506B" strokeWidth={3} />
      <text x={0} y={-108} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={30} fill="#DCE8F2">KM 17</text>
    </g>
    <CabinV t={t} speed={0.45} wheel={Math.sin(t / 50) * 1.2} />
    <MirrorV t={t} occupant="none" />
    <Clock text="23:34" />
    {/* phone lying on passenger seat, no signal */}
    <g transform="translate(1320 1180) rotate(12)">
      <rect x={-36} y={-70} width={72} height={140} rx={10} fill="#0A0E14" stroke="#1A2636" strokeWidth={2} />
      <rect x={-28} y={-58} width={56} height={112} rx={6} fill="#0B1420" />
      {/* no-signal icon */}
      <g transform="translate(0 -10)" stroke="#7A93A8" strokeWidth={3} fill="none" strokeLinecap="round">
        <path d="M -18 10 l 8 -8 l 8 8 l 8 -8 l 8 8" opacity={0.25} />
        <line x1={-14} y1={-14} x2={14} y2={14} stroke="#B3261E" strokeWidth={3} />
        <line x1={14} y1={-14} x2={-14} y2={14} stroke="#B3261E" strokeWidth={3} />
      </g>
      <text x={0} y={34} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={11} fill="#7A93A8" opacity={0.8}>NO SIGNAL</text>
    </g>
  </g>
);

// T16 · 3P · roadside B3: billboard, gas station, bent red bike, taxi stopped (woman in mirror)
export const T16: React.FC<ShotProps> = ({ t, len }) => (
  <g transform={push(t, len, 1.0, 1.03)}>
    <rect x={420} y={-420} width={1080} height={1920} fill="#050910" />
    {/* night sky / far treeline */}
    <rect x={420} y={-420} width={1080} height={900} fill="#07111D" />
    <path d="M 420 420 Q 700 360 960 400 Q 1240 340 1500 410 L 1500 520 L 420 520 Z" fill="#040A12" />
    {/* abandoned gas station silhouette */}
    <g opacity={0.7}>
      <rect x={470} y={260} width={220} height={150} fill="#060B12" />
      <path d="M 450 260 L 710 260 L 700 230 L 460 230 Z" fill="#0A121C" />
      <rect x={520} y={320} width={40} height={90} fill="#04080E" />
      <rect x={600} y={300} width={60} height={40} fill="#08131E" opacity={0.5} />
    </g>
    {/* old faded billboard */}
    <g transform="translate(1180 180)" opacity={0.6}>
      <rect x={-10} y={0} width={12} height={260} fill="#2A3440" />
      <rect x={140} y={0} width={12} height={260} fill="#2A3440" />
      <rect x={-30} y={-40} width={210} height={110} rx={4} fill="#162230" stroke="#243446" strokeWidth={3} />
      <rect x={-20} y={-28} width={190} height={86} fill="#1E3042" opacity={0.7} />
      <rect x={0} y={-10} width={120} height={10} fill="#2E465C" opacity={0.5} />
      <rect x={10} y={12} width={90} height={8} fill="#2E465C" opacity={0.4} />
    </g>
    {/* wet road */}
    <rect x={420} y={520} width={1080} height={980} fill="#05090F" />
    <rect x={420} y={520} width={1080} height={4} fill="#16283A" opacity={0.4} />
    {Array.from({ length: 8 }).map((_, i) => {
      const y = 560 + i * 110;
      return <rect key={i} x={945} y={y} width={30} height={40} fill="#122334" opacity={0.25} />;
    })}

    {/* taxi stopped in middle distance, headlights on the bike */}
    <TaxiSide t={t} speed={0} rain={0.7} driver mirror="woman" x={860} y={760} s={0.68} />
    {/* headlight cones reaching the bent red bike on shoulder ahead-right */}
    <path d="M 1120 1000 L 1280 1240 L 1180 1310 Z" fill="#F2B33D" opacity={0.09} />
    <path d="M 1160 1010 L 1340 1240 L 1240 1300 Z" fill="#FFE7B8" opacity={0.06} />
    <ellipse cx={1240} cy={1290} rx={120} ry={26} fill={TV.amber} opacity={0.05} />

    {/* red bicycle lying on wet shoulder, front wheel bent - only red object */}
    <g transform="translate(1260 1290) rotate(72)">
      <BikeLying s={1} bent />
    </g>

    {/* rain */}
    {Array.from({ length: 70 }).map((_, i) => {
      const x = 420 + ((i * 163) % 1100);
      const y = -420 + ((i * 293 + t * (500 + (i % 5) * 140)) % 2200);
      return <line key={i} x1={x} y1={y} x2={x - 10} y2={y + 44} stroke="#CFE6FF" strokeWidth={1.8} opacity={0.07 + (i % 4) * 0.03} />;
    })}
  </g>
);

// T17 · POV-H · hard braking, wipers stopped mid-sweep, woman still in mirror, brake light reflected
export const T17: React.FC<ShotProps> = ({ t, len }) => (
  <g transform={push(t, len, 1.03, 1.0)}>
    <RoadV t={t} rain={0.65} speed={0.05} lamps={3} />
    {/* brake light red reflection on wet road ahead */}
    <ellipse cx={960} cy={980} rx={260} ry={50} fill="#B3261E" opacity={0.12} />
    <ellipse cx={960} cy={1010} rx={180} ry={26} fill="#B3261E" opacity={0.08} />

    <CabinV t={t} speed={0.02} wheel={-2} wipers={0} />
    <MirrorV t={t} occupant="woman" />
    <PovWheelHands look={CHARACTERS.hung.look} rimTilt={10} wheel={-2} />
  </g>
);

/** Everything not drawn yet: a card that names the shot, so the board never lies. */
const pending = (id: string, label: string): React.FC<ShotProps> => () => (
  <g>
    <rect x={CARD.x} y={CARD.y} width={CARD.w} height={CARD.h} fill="#05080F" />
    <rect x={CARD.x + 40} y={CARD.y + 40} width={CARD.w - 80} height={CARD.h - 80} fill="none" stroke="#12202E" strokeWidth={2} />
    <text x={960} y={930} textAnchor="middle" fontFamily={FONT} fontSize={64} letterSpacing={8} fill="#1E3247">
      {id}
    </text>
    <text x={960} y={986} textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize={22} letterSpacing={3} fill="#22384D">
      CHƯA DỰNG · {label}
    </text>
  </g>
);

export const SHOTS: Record<string, React.FC<ShotProps>> = {
  T01,
  T02,
  T03,
  T04,
  T05: T05,
  T06,
  T07,
  T08,
  T09: T09,
  T10,
  T11,
  T12,
  T13,
  T14,
  T15,
  T16,
  T17,
  T18: pending('T18', '3P đèn pin'),
  T19: pending('T19', 'INS bánh xe'),
  T20: pending('T20', 'POV-HW cống'),
  T21: pending('T21', '3P sau lưng'),
  T22: pending('T22', '3P hai người'),
  T23: pending('T23', 'POV-CAM đâm cây'),
  T24: pending('T24', 'INS tay áo'),
  T25: pending('T25', '3P xe nát'),
  T26: pending('T26', 'POV-HW biển số'),
  T27: pending('T27', 'INS gương nát'),
  T28: pending('T28', 'POV-HW mặt'),
  T29: pending('T29', '3P khuỵu'),
  T30: pending('T30', '3P xe hiện lại'),
  T31: pending('T31', 'POV-W đồng hồ'),
  T32: pending('T32', 'INS bàn chân'),
  T33,
};
