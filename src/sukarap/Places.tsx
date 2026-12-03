import React from 'react';
import type {Scene} from './schema';

const INK = '#1E1A17';

export const DirtBike: React.FC<{x: number; y: number; color: string; trim?: string; trim2?: string; style?: 'dirt' | 'underbone'; label?: string; scale?: number; flip?: boolean; spin?: number}> = ({
  x, y, color, trim = '#1B1B1B', trim2, style = 'dirt', label, scale = 1, flip, spin = 0,
}) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
    <circle cx={-110} cy={0} r={62} fill="#2A2A2A" stroke={INK} strokeWidth={8} />
    <circle cx={-110} cy={0} r={22} fill="#9AA5B1" />
    <circle cx={120} cy={0} r={62} fill="#2A2A2A" stroke={INK} strokeWidth={8} />
    <circle cx={120} cy={0} r={22} fill="#9AA5B1" />
    {[-110, 120].map((cx) => (
      <g key={cx} transform={`rotate(${spin} ${cx} 0)`}>
        <path d={`M${cx - 50} 0 H${cx + 50} M${cx} -50 V50`} stroke="#9AA5B1" strokeWidth={5} />
        <circle cx={cx + 50} cy={0} r={6} fill="#C9D1D9" />
      </g>
    ))}
    {style === 'underbone' ? (
      <>
        {/* XRM-style underbone: step-through frame, leg shield, raised trail fenders */}
        <path d="M-110 0 L-60 -40 L40 -40 L120 0" stroke="#4A4A4A" strokeWidth={12} fill="none" strokeLinejoin="round" />
        <path d="M-90 -95 L-10 -95 Q10 -95 0 -70 L-80 -60 Q-110 -60 -90 -95Z" fill={trim} stroke={INK} strokeWidth={7} />
        <path d="M-10 -70 Q20 -30 70 -40 L92 -130 Q60 -140 40 -100 Q30 -70 -10 -70Z" fill={color} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
        <path d="M-150 -60 Q-110 -90 -70 -60" stroke={color} strokeWidth={14} fill="none" strokeLinecap="round" />
      </>
    ) : (
      <>
        <path d="M-110 0 L-30 -70 L60 -70 L120 0" stroke="#4A4A4A" strokeWidth={14} fill="none" strokeLinejoin="round" />
        <path d="M-60 -110 L50 -110 Q80 -110 70 -80 L-20 -70 Q-70 -70 -60 -110Z" fill={color} stroke={INK} strokeWidth={7} />
        <path d="M-40 -100 L40 -100" stroke={trim} strokeWidth={10} strokeLinecap="round" />
        {trim2 && <path d="M-30 -86 L30 -86" stroke={trim2} strokeWidth={8} strokeLinecap="round" />}
        <path d="M-140 -95 L-40 -100" stroke={trim} strokeWidth={14} strokeLinecap="round" />
        <path d="M100 -95 L160 -80 L150 -60" fill={color} stroke={INK} strokeWidth={6} />
        <rect x={-40} y={-60} width={70} height={46} rx={8} fill="#6B6B6B" stroke={INK} strokeWidth={6} />
      </>
    )}
    <path d="M90 -60 L120 0 M90 -60 L80 -150 M55 -150 L110 -150" stroke="#4A4A4A" strokeWidth={10} strokeLinecap="round" fill="none" />
    {label && (
      <text x={0} y={-118} textAnchor="middle" fontSize={30} fontFamily="Arial Black, Arial" fill="#fff" stroke={INK} strokeWidth={2} transform={flip ? 'scale(-1 1)' : undefined}>
        {label}
      </text>
    )}
  </g>
);

const Sky: React.FC<{top: string; bottom: string; id: string}> = ({top, bottom, id}) => (
  <>
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={top} />
        <stop offset="1" stopColor={bottom} />
      </linearGradient>
    </defs>
    <rect width={1080} height={1920} fill={`url(#${id})`} />
  </>
);

const Trail: React.FC<{frame: number}> = ({frame}) => (
  <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    <Sky top="#7CC6F2" bottom="#D8F1FF" id="sky-trail" />
    <circle cx={860} cy={260} r={90} fill="#FFE27A" />
    <g transform={`translate(${-(frame * 0.4) % 1200} 0)`}>
      {[0, 1200].map((o) => (
        <g key={o} transform={`translate(${o} 0)`}>
          <ellipse cx={180} cy={300} rx={120} ry={40} fill="#fff" opacity={0.9} />
          <ellipse cx={700} cy={420} rx={150} ry={46} fill="#fff" opacity={0.85} />
        </g>
      ))}
    </g>
    <path d="M0 900 Q200 620 420 820 Q620 560 860 800 Q980 700 1080 760 V1920 H0Z" fill="#4E9F5D" />
    <path d="M0 1050 Q300 880 560 1000 Q800 900 1080 980 V1920 H0Z" fill="#3B8249" />
    {/* coconut and banana trees */}
    {[[110, 1010], [960, 990]].map(([x, y]) => (
      <g key={x}>
        <path d={`M${x} ${y} Q${x + 20} ${y - 200} ${x - 10} ${y - 380}`} stroke="#7A5230" strokeWidth={26} fill="none" />
        {[-70, -25, 20, 65, 110, 160].map((a) => (
          <path key={a} d={`M${x - 10} ${y - 380} q${Math.cos((a * Math.PI) / 180) * 120} ${-Math.sin((a * Math.PI) / 180) * 60 - 20} ${Math.cos((a * Math.PI) / 180) * 220} ${60}`} stroke="#2F7A3A" strokeWidth={30} fill="none" strokeLinecap="round" />
        ))}
      </g>
    ))}
    {/* dirt trail */}
    <path d="M380 1060 Q560 1040 620 1080 Q520 1250 1080 1600 V1920 H0 V1500 Q420 1250 380 1060Z" fill="#B07A4A" />
    <path d="M430 1120 Q520 1300 300 1500" stroke="#8C5E36" strokeWidth={10} fill="none" strokeDasharray="30 26" />
    {/* "shortcut" sign */}
    <g transform="translate(560 690) rotate(6)">
      <rect x={-6} y={0} width={16} height={130} fill="#7A5230" />
      <rect x={-90} y={-30} width={190} height={60} rx={8} fill="#F4E1B0" stroke={INK} strokeWidth={6} />
      <text x={5} y={12} textAnchor="middle" fontSize={34} fontFamily="Arial Black, Arial" fill={INK}>SHORTCUT</text>
    </g>
  </svg>
);

const MudPit: React.FC<{frame: number}> = ({frame}) => (
  <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    <Sky top="#9BC9E8" bottom="#E3F0E6" id="sky-mud" />
    <path d="M0 820 Q250 640 520 780 Q760 620 1080 760 V1920 H0Z" fill="#3E7D45" />
    {Array.from({length: 7}, (_, i) => (
      <path key={i} d={`M${i * 170} 980 l60 -260 l60 260z`} fill="#2D6435" />
    ))}
    <rect y={960} width={1080} height={960} fill="#7A5531" />
    <ellipse cx={540} cy={1180} rx={620} ry={160} fill="#5E3F22" />
    {Array.from({length: 9}, (_, i) => {
      const t = (frame / 30 + i * 0.7) % 3;
      return <circle key={i} cx={80 + i * 115} cy={1150 + (i % 3) * 40} r={6 + t * 8} fill="none" stroke="#8A6440" strokeWidth={5} opacity={1 - t / 3} />;
    })}
    <g transform="translate(150 1010) rotate(-8)">
      <rect x={-6} y={0} width={14} height={110} fill="#5A3A1E" />
      <rect x={-80} y={-26} width={170} height={52} rx={6} fill="#F4E1B0" stroke={INK} strokeWidth={5} />
      <text x={5} y={10} textAnchor="middle" fontSize={26} fontFamily="Arial Black, Arial" fill={INK}>MALAPIT NA</text>
    </g>
  </svg>
);

/** Mud in front of the riders' legs, drawn above the characters. */
export const MudFront: React.FC<{frame: number}> = ({frame}) => (
  <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{position: 'absolute', inset: 0}}>
    <path d={`M0 1330 Q140 ${1300 + Math.sin(frame / 9) * 8} 270 1330 T540 1330 T810 1330 T1080 1330 V1920 H0Z`} fill="#6A4626" />
    <path d="M0 1380 Q270 1350 540 1380 T1080 1380" stroke="#4E321A" strokeWidth={10} fill="none" />
    {[[120, 1440], [420, 1500], [760, 1460], [980, 1530]].map(([x, y]) => (
      <ellipse key={x} cx={x} cy={y} rx={50} ry={14} fill="#4E321A" />
    ))}
  </svg>
);

const Carinderia: React.FC<{frame: number}> = () => (
  <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    <Sky top="#F28C5B" bottom="#FFD59A" id="sky-sunset" />
    <circle cx={540} cy={760} r={150} fill="#FFB347" opacity={0.9} />
    <path d="M0 860 Q300 760 560 840 Q820 760 1080 840 V1920 H0Z" fill="#5C7A3E" />
    {/* the carinderia */}
    <rect x={150} y={560} width={780} height={500} fill="#E9D3A6" stroke={INK} strokeWidth={8} />
    <path d="M100 580 L540 380 L980 580Z" fill="#9C4A2E" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
    <rect x={240} y={600} width={600} height={90} rx={10} fill="#FFF4D6" stroke={INK} strokeWidth={6} />
    <text x={540} y={664} textAnchor="middle" fontSize={56} fontFamily="Arial Black, Arial" fill="#C0392B">CARINDERIA</text>
    {Array.from({length: 8}, (_, i) => (
      <rect key={i} x={150 + i * 97.5} y={700} width={97.5} height={50} fill={i % 2 ? '#E63946' : '#FFFFFF'} stroke={INK} strokeWidth={4} />
    ))}
    <rect x={220} y={820} width={640} height={60} fill="#B98B5A" stroke={INK} strokeWidth={6} />
    {[290, 430, 570, 710].map((x) => (
      <g key={x}>
        <rect x={x - 45} y={786} width={90} height={40} rx={8} fill="#C7CFD6" stroke={INK} strokeWidth={4} />
        <ellipse cx={x} cy={786} rx={45} ry={10} fill={x % 280 === 10 ? '#8A3B1E' : '#D9A441'} stroke={INK} strokeWidth={3} />
      </g>
    ))}
    <rect y={1060} width={1080} height={860} fill="#A57A50" />
    <g transform="translate(860 940) rotate(4)">
      <rect x={-70} y={-40} width={150} height={74} rx={8} fill="#FFF" stroke={INK} strokeWidth={5} />
      <text x={5} y={-8} textAnchor="middle" fontSize={22} fontFamily="Arial Black, Arial" fill={INK}>ALMUSAL</text>
      <text x={5} y={20} textAnchor="middle" fontSize={22} fontFamily="Arial Black, Arial" fill="#C0392B">6AM-10AM</text>
    </g>
  </svg>
);

const Uphill: React.FC<{frame: number}> = () => (
  <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    <Sky top="#6FB6E8" bottom="#CDEBFF" id="sky-up" />
    {/* the "wall": a near-vertical climb rising out of frame */}
    <path d="M140 1100 L420 120 Q470 0 560 0 L1080 0 V1100Z" fill="#9A6A3E" />
    <path d="M140 1100 L420 120 Q470 0 560 0 L620 0 L330 1100Z" fill="#B88252" />
    {Array.from({length: 9}, (_, i) => (
      <ellipse key={i} cx={300 + i * 60 + (i % 2) * 80} cy={1000 - i * 105} rx={28} ry={14} fill="#7A5230" />
    ))}
    <path d="M380 1060 L560 160" stroke="#6B4423" strokeWidth={12} strokeDasharray="34 24" />
    <path d="M0 1100 H1080 V1920 H0Z" fill="#A57A50" />
    <g transform="translate(860 860) rotate(-4)">
      <rect x={-6} y={0} width={14} height={140} fill="#5A3A1E" />
      <rect x={-110} y={-34} width={230} height={68} rx={8} fill="#F4E1B0" stroke={INK} strokeWidth={6} />
      <text x={5} y={12} textAnchor="middle" fontSize={34} fontFamily="Arial Black, Arial" fill="#C0392B">AHON 70°</text>
    </g>
  </svg>
);

const Hilltop: React.FC<{frame: number}> = () => (
  <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    <Sky top="#5AA9E6" bottom="#E8F6FF" id="sky-top" />
    <path d="M0 980 Q300 880 540 940 Q800 880 1080 950 V1920 H0Z" fill="#7FB069" />
    {/* the smooth paved road nobody told them about */}
    <path d="M620 960 Q700 1000 1080 1000 V1140 Q760 1140 560 1000Z" fill="#555B66" />
    <path d="M700 1020 h80 M860 1050 h80 M1000 1068 h60" stroke="#F4D35E" strokeWidth={10} />
    <g transform="translate(860 900)">
      <rect x={-8} y={0} width={16} height={110} fill="#8A8A8A" />
      <rect x={-120} y={-56} width={250} height={60} rx={6} fill="#2E8B57" stroke={INK} strokeWidth={5} />
      <text x={5} y={-16} textAnchor="middle" fontSize={26} fontFamily="Arial Black, Arial" fill="#fff">SEMENTADO →</text>
    </g>
    <rect y={1100} width={1080} height={820} fill="#9C7046" />
  </svg>
);

export const Place: React.FC<{kind: Scene['place']; frame: number}> = ({kind, frame}) => {
  switch (kind) {
    case 'trail':
      return <Trail frame={frame} />;
    case 'mudpit':
      return <MudPit frame={frame} />;
    case 'carinderia':
      return <Carinderia frame={frame} />;
    case 'uphill':
      return <Uphill frame={frame} />;
    case 'hilltop':
      return <Hilltop frame={frame} />;
  }
};
