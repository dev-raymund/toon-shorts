import React from 'react';
import {isBlinking, mouthOpen, type PuppetProps} from './types';

// Gizmo: a deadpan toaster robot who can only tell the truth. Chrome body, LED face.
const METAL = '#BCC8D2';
const METAL_DARK = '#8A99A6';
const INK = '#1E2429';
const SCREEN = '#16262E';
const LED = '#5EF2E0';
const LED_ALERT = '#FF6B6B';

const LedEyes: React.FC<{emotion: PuppetProps['emotion']; blink: boolean}> = ({emotion, blink}) => {
  const color = emotion === 'angry' || emotion === 'shocked' ? LED_ALERT : LED;
  const ys = 268;
  const eye = (cx: number, flip: boolean) => {
    if (blink) return <rect x={cx - 24} y={ys - 3} width={48} height={6} rx={3} fill={color} />;
    switch (emotion) {
      case 'happy':
        return <path d={`M${cx - 22} ${ys + 8} L${cx} ${ys - 12} L${cx + 22} ${ys + 8}`} stroke={color} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
      case 'sad':
        return <path d={`M${cx - 22} ${ys - 6} L${cx} ${ys + 12} L${cx + 22} ${ys - 6}`} stroke={color} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
      case 'smug':
        return <rect x={cx - 24} y={ys - 2} width={48} height={12} rx={6} fill={color} />;
      case 'shocked':
        return <circle cx={cx} cy={ys} r={20} fill="none" stroke={color} strokeWidth={9} />;
      case 'angry':
        return <path d={flip ? `M${cx - 24} ${ys - 14} L${cx + 24} ${ys + 6}` : `M${cx - 24} ${ys + 6} L${cx + 24} ${ys - 14}`} stroke={color} strokeWidth={11} strokeLinecap="round" />;
      default:
        return <rect x={cx - 16} y={ys - 16} width={32} height={32} rx={8} fill={color} />;
    }
  };
  return (
    <g>
      {eye(150, false)}
      {eye(250, true)}
    </g>
  );
};

const LedMouth: React.FC<{emotion: PuppetProps['emotion']; open: number; frame: number}> = ({emotion, open, frame}) => {
  const color = emotion === 'angry' ? LED_ALERT : LED;
  const y = 330;
  if (open > 0) {
    // A little audio waveform while speaking.
    const bars = Array.from({length: 9}, (_, i) => {
      const h = 6 + open * 34 * Math.abs(Math.sin(frame * 0.7 + i * 1.3));
      return <rect key={i} x={146 + i * 12} y={y - h / 2} width={7} height={h} rx={3} fill={color} />;
    });
    return <g>{bars}</g>;
  }
  if (emotion === 'happy') return <path d={`M160 ${y - 6} Q200 ${y + 18} 240 ${y - 6}`} stroke={color} strokeWidth={8} fill="none" strokeLinecap="round" />;
  if (emotion === 'sad') return <path d={`M165 ${y + 10} Q200 ${y - 10} 235 ${y + 10}`} stroke={color} strokeWidth={8} fill="none" strokeLinecap="round" />;
  if (emotion === 'shocked') return <circle cx={200} cy={y} r={12} fill="none" stroke={color} strokeWidth={7} />;
  return <rect x={165} y={y - 4} width={70} height={8} rx={4} fill={color} />;
};

export const Gizmo: React.FC<PuppetProps> = ({emotion, talking, frame, globalFrame}) => {
  const blink = isBlinking(globalFrame, 47);
  const open = mouthOpen(talking, frame);
  const steam = emotion === 'angry';
  return (
    <svg viewBox="0 0 400 520" width="100%" height="100%" overflow="visible">
      {/* toast poking out of the slots, pops up when shocked */}
      <rect x={112} y={emotion === 'shocked' ? 70 : 120} width={72} height={80} rx={18} fill="#E3B26A" stroke={INK} strokeWidth={6} />
      <rect x={216} y={emotion === 'shocked' ? 60 : 120} width={72} height={80} rx={18} fill="#E3B26A" stroke={INK} strokeWidth={6} />
      {steam && (
        <g stroke="#ffffff" strokeWidth={8} fill="none" opacity={0.85} strokeLinecap="round">
          <path d={`M140 ${100 - (frame % 20)} q-10 -15 0 -30`} />
          <path d={`M260 ${100 - ((frame + 10) % 20)} q10 -15 0 -30`} />
        </g>
      )}
      {/* legs */}
      <rect x={120} y={440} width={22} height={50} rx={8} fill={METAL_DARK} stroke={INK} strokeWidth={5} />
      <rect x={258} y={440} width={22} height={50} rx={8} fill={METAL_DARK} stroke={INK} strokeWidth={5} />
      <ellipse cx={131} cy={494} rx={34} ry={12} fill={METAL_DARK} stroke={INK} strokeWidth={5} />
      <ellipse cx={269} cy={494} rx={34} ry={12} fill={METAL_DARK} stroke={INK} strokeWidth={5} />
      {/* body */}
      <rect x={60} y={150} width={280} height={300} rx={60} fill={METAL} stroke={INK} strokeWidth={7} />
      <rect x={80} y={168} width={40} height={250} rx={18} fill="#ffffff" opacity={0.35} />
      {/* slots */}
      <rect x={106} y={148} width={84} height={16} rx={8} fill={INK} />
      <rect x={210} y={148} width={84} height={16} rx={8} fill={INK} />
      {/* screen face */}
      <rect x={100} y={210} width={200} height={170} rx={30} fill={SCREEN} stroke={INK} strokeWidth={6} />
      <LedEyes emotion={emotion} blink={blink} />
      <LedMouth emotion={emotion} open={open} frame={frame} />
      {/* lever */}
      <rect x={336} y={250} width={34} height={18} rx={8} fill={METAL_DARK} stroke={INK} strokeWidth={5} />
      <circle cx={372} cy={259} r={14} fill="#F2C14E" stroke={INK} strokeWidth={5} />
      {/* dial */}
      <circle cx={200} cy={414} r={18} fill={METAL_DARK} stroke={INK} strokeWidth={5} />
      <line x1={200} y1={414} x2={210} y2={402} stroke={INK} strokeWidth={5} strokeLinecap="round" />
    </svg>
  );
};
