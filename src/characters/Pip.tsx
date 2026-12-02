import React from 'react';
import {isBlinking, mouthOpen, type PuppetProps} from './types';

// Pip: an overconfident inventor hamster. Warm orange, goggles always on the forehead.
const FUR = '#E9A766';
const FUR_DARK = '#C9813F';
const BELLY = '#F8E0BF';
const INK = '#2B1B12';
const CHEEK = '#F29B9B';
const LENS = '#7FD3F5';

const Eye: React.FC<{cx: number; emotion: PuppetProps['emotion']; blink: boolean; flip?: boolean}> = ({cx, emotion, blink, flip}) => {
  const cy = 290;
  if (blink || emotion === 'happy') {
    return <path d={`M${cx - 20} ${cy + 4} Q${cx} ${cy - 18} ${cx + 20} ${cy + 4}`} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />;
  }
  const r = emotion === 'shocked' ? 30 : 22;
  const pr = emotion === 'shocked' ? 7 : 12;
  const s = flip ? -1 : 1;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#fff" stroke={INK} strokeWidth={5} />
      <circle cx={cx + 4 * s} cy={cy + 3} r={pr} fill={INK} />
      <circle cx={cx + 8 * s} cy={cy - 3} r={pr / 3} fill="#fff" />
      {emotion === 'smug' && <rect x={cx - r - 3} y={cy - r - 3} width={2 * r + 6} height={r + 3} fill={FUR} />}
      {emotion === 'smug' && <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke={INK} strokeWidth={5} strokeLinecap="round" />}
      {emotion === 'sad' && <line x1={cx - 22 * s} y1={cy - 34} x2={cx + 18 * s} y2={cy - 46} stroke={INK} strokeWidth={6} strokeLinecap="round" />}
      {emotion === 'angry' && <line x1={cx - 22 * s} y1={cy - 46} x2={cx + 18 * s} y2={cy - 30} stroke={INK} strokeWidth={7} strokeLinecap="round" />}
    </g>
  );
};

const Mouth: React.FC<{emotion: PuppetProps['emotion']; open: number}> = ({emotion, open}) => {
  const cx = 200;
  const cy = 352;
  if (open > 0) {
    const h = 6 + open * 30;
    return (
      <g>
        <ellipse cx={cx} cy={cy + h / 2} rx={22 + open * 6} ry={h} fill="#7A2E2E" stroke={INK} strokeWidth={5} />
        <ellipse cx={cx} cy={cy + h * 1.1} rx={12} ry={Math.max(2, h * 0.35)} fill="#E86B6B" />
      </g>
    );
  }
  switch (emotion) {
    case 'happy':
      return <path d={`M${cx - 30} ${cy} Q${cx} ${cy + 34} ${cx + 30} ${cy}`} stroke={INK} strokeWidth={6} fill="#7A2E2E" strokeLinejoin="round" />;
    case 'smug':
      return <path d={`M${cx - 24} ${cy + 8} Q${cx + 6} ${cy + 16} ${cx + 28} ${cy - 4}`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
    case 'shocked':
      return <ellipse cx={cx} cy={cy + 10} rx={14} ry={18} fill="#7A2E2E" stroke={INK} strokeWidth={5} />;
    case 'sad':
      return <path d={`M${cx - 22} ${cy + 16} Q${cx} ${cy - 4} ${cx + 22} ${cy + 16}`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
    case 'angry':
      return <path d={`M${cx - 24} ${cy + 10} L${cx + 24} ${cy + 10}`} stroke={INK} strokeWidth={7} strokeLinecap="round" />;
    default:
      return <path d={`M${cx - 18} ${cy + 4} Q${cx} ${cy + 16} ${cx + 18} ${cy + 4}`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
  }
};

export const Pip: React.FC<PuppetProps> = ({emotion, talking, frame, globalFrame}) => {
  const blink = isBlinking(globalFrame, 0);
  const open = mouthOpen(talking, frame);
  return (
    <svg viewBox="0 0 400 520" width="100%" height="100%" overflow="visible">
      {/* feet */}
      <ellipse cx={140} cy={492} rx={46} ry={20} fill={FUR_DARK} stroke={INK} strokeWidth={6} />
      <ellipse cx={260} cy={492} rx={46} ry={20} fill={FUR_DARK} stroke={INK} strokeWidth={6} />
      {/* ears */}
      <circle cx={95} cy={178} r={42} fill={FUR} stroke={INK} strokeWidth={6} />
      <circle cx={95} cy={178} r={22} fill={CHEEK} />
      <circle cx={305} cy={178} r={42} fill={FUR} stroke={INK} strokeWidth={6} />
      <circle cx={305} cy={178} r={22} fill={CHEEK} />
      {/* body */}
      <ellipse cx={200} cy={330} rx={150} ry={165} fill={FUR} stroke={INK} strokeWidth={7} />
      <ellipse cx={200} cy={400} rx={95} ry={90} fill={BELLY} />
      {/* goggles on forehead */}
      <path d="M62 222 Q200 186 338 222" stroke="#4A4A4A" strokeWidth={16} fill="none" />
      <circle cx={158} cy={212} r={30} fill={LENS} stroke={INK} strokeWidth={7} />
      <circle cx={242} cy={212} r={30} fill={LENS} stroke={INK} strokeWidth={7} />
      <circle cx={150} cy={204} r={8} fill="#fff" opacity={0.8} />
      <circle cx={234} cy={204} r={8} fill="#fff" opacity={0.8} />
      {/* face */}
      <Eye cx={150} emotion={emotion} blink={blink} />
      <Eye cx={250} emotion={emotion} blink={blink} flip />
      <ellipse cx={112} cy={340} rx={24} ry={15} fill={CHEEK} opacity={0.85} />
      <ellipse cx={288} cy={340} rx={24} ry={15} fill={CHEEK} opacity={0.85} />
      <ellipse cx={200} cy={325} rx={14} ry={10} fill={INK} />
      <Mouth emotion={emotion} open={open} />
      {/* tiny arms */}
      <ellipse cx={78} cy={395} rx={22} ry={34} fill={FUR} stroke={INK} strokeWidth={6} transform="rotate(20 78 395)" />
      <ellipse cx={322} cy={395} rx={22} ry={34} fill={FUR} stroke={INK} strokeWidth={6} transform="rotate(-20 322 395)" />
    </svg>
  );
};
