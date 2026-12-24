import React from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import type {Scene} from '../schema';

const INK = '#2B1B12';

const Workshop: React.FC = () => (
  <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    <rect width={1080} height={1920} fill="#F4D9A8" />
    <rect y={1380} width={1080} height={540} fill="#B9794A" />
    <rect y={1370} width={1080} height={20} fill="#8C5530" />
    {/* pegboard */}
    <rect x={90} y={260} width={900} height={560} rx={24} fill="#E7C089" stroke={INK} strokeWidth={8} />
    {Array.from({length: 8}, (_, r) =>
      Array.from({length: 15}, (_, c) => <circle key={`${r}-${c}`} cx={140 + c * 57} cy={310 + r * 66} r={7} fill="#C99B5E" />),
    )}
    {/* tools */}
    <path d="M230 360 L230 600" stroke={INK} strokeWidth={22} strokeLinecap="round" />
    <rect x={190} y={330} width={80} height={60} rx={10} fill="#D64545" stroke={INK} strokeWidth={8} />
    <circle cx={480} cy={470} r={90} fill="none" stroke="#5B6E7A" strokeWidth={24} />
    <path d="M760 340 l60 0 l-20 240 l-20 0z" fill="#F2C14E" stroke={INK} strokeWidth={8} />
    {/* blueprint */}
    <rect x={620} y={880} width={330} height={240} rx={10} fill="#3C79C6" stroke={INK} strokeWidth={8} transform="rotate(4 785 1000)" />
    <path d="M660 960 h200 M660 1010 h150 M660 1060 h230" stroke="#BFE3FF" strokeWidth={8} transform="rotate(4 785 1000)" />
    {/* lamp */}
    <path d="M140 0 L140 120" stroke={INK} strokeWidth={8} />
    <path d="M70 200 L210 200 L170 120 L110 120Z" fill="#4E8D6B" stroke={INK} strokeWidth={8} />
  </svg>
);

const Kitchen: React.FC = () => (
  <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    <rect width={1080} height={1920} fill="#CDEBE1" />
    {Array.from({length: 12}, (_, r) => Array.from({length: 9}, (_, c) => (
      <rect key={`${r}-${c}`} x={c * 120 + (r % 2) * 60 - 60} y={300 + r * 80} width={116} height={76} fill="#E2F4EE" />
    )))}
    <rect y={1300} width={1080} height={620} fill="#E9E1D3" />
    <rect y={1300} width={1080} height={40} fill="#A88C6A" />
    <rect x={80} y={120} width={360} height={260} rx={20} fill="#FFFFFF" stroke={INK} strokeWidth={8} />
    <path d="M260 120 V380 M80 250 H440" stroke={INK} strokeWidth={8} />
    <circle cx={850} cy={240} r={110} fill="#fff" stroke={INK} strokeWidth={8} />
    <path d="M850 240 L850 170 M850 240 L900 270" stroke={INK} strokeWidth={10} strokeLinecap="round" />
  </svg>
);

const Rooftop: React.FC = () => (
  <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    <rect width={1080} height={1920} fill="#2C2F6B" />
    <circle cx={820} cy={300} r={120} fill="#FFF3C4" />
    {[[120, 200], [300, 420], [540, 160], [960, 600], [700, 520], [200, 700]].map(([x, y]) => (
      <circle key={`${x}`} cx={x} cy={y} r={7} fill="#FFF3C4" />
    ))}
    <path d="M0 1100 h160 v-260 h140 v180 h120 v-340 h180 v300 h140 v-200 h200 v320 h140 V1920 H0Z" fill="#1B1D45" />
    <rect y={1380} width={1080} height={540} fill="#6E6E7E" />
    <rect y={1370} width={1080} height={24} fill="#4A4A58" />
  </svg>
);

const Park: React.FC = () => (
  <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    <rect width={1080} height={1920} fill="#9FD8F5" />
    <ellipse cx={260} cy={260} rx={150} ry={60} fill="#fff" />
    <ellipse cx={800} cy={420} rx={180} ry={70} fill="#fff" />
    <ellipse cx={540} cy={1250} rx={900} ry={300} fill="#7CC36E" />
    <rect y={1350} width={1080} height={570} fill="#68B25A" />
    <rect x={820} y={700} width={60} height={520} fill="#8C5A35" stroke={INK} strokeWidth={8} />
    <circle cx={850} cy={640} r={190} fill="#3E9B4F" stroke={INK} strokeWidth={8} />
  </svg>
);

const BACKGROUNDS: Record<Scene['background'], React.FC> = {
  workshop: Workshop,
  kitchen: Kitchen,
  rooftop: Rooftop,
  park: Park,
  // Same places after dark: the component below lays a night tint over them.
  'workshop-night': Workshop,
  'kitchen-night': Kitchen,
  'park-night': Park,
};

/** Background with a slow push-in so still art never feels frozen. */
export const Background: React.FC<{kind: Scene['background']; frame: number; duration: number}> = ({kind, frame, duration}) => {
  const Bg = BACKGROUNDS[kind];
  const scale = interpolate(frame, [0, duration], [1.0, 1.06], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{transform: `scale(${scale})`}}>
      <Bg />
      {kind.endsWith('-night') && <AbsoluteFill style={{backgroundColor: '#2A2F6E', mixBlendMode: 'multiply', opacity: 0.88}} />}
    </AbsoluteFill>
  );
};
