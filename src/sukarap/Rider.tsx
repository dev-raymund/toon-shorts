import React from 'react';
import {isBlinking, mouthOpen} from '../characters/types';
import type {Emotion, RiderId} from './schema';

const INK = '#1E1A17';

export type RiderLook = {
  name: string;
  helmet: string;
  jersey: string;
  accent: string;
  skin: string;
  number: string;
  captionColor: string;
  /** Wider body for Bheboy. */
  build?: number;
  prop?: 'map' | 'camera' | 'selfie' | 'wrench' | 'snacks' | 'none';
  mustache?: boolean;
  /** Bebe's default face is calm, half-closed eyes. */
  sleepyEyes?: boolean;
  blinkOffset: number;
  /** Second accent (Jayr's USA-style stripes). */
  accent2?: string;
  /** Helmet peak color when it differs from the jersey accent. */
  helmetAccent?: string;
  bike: {model: string; body: string; trim: string; trim2?: string; style: 'dirt' | 'underbone'};
};

/**
 * Draft looks. Each friend can change their own colors, number and prop
 * (see the character sheet doc) before anything is posted.
 */
export const RIDERS: Record<RiderId, RiderLook> = {
  // Colors and bikes from Raymund (Dec 3); his rider goes by Mon. Each friend can still change their own.
  mon: {name: 'Mon', helmet: '#1C1F2A', jersey: '#1C1F2A', accent: '#FFD100', skin: '#B9825A', number: '1', captionColor: '#FFD84D', prop: 'map', blinkOffset: 0,
    bike: {model: 'KLX150', body: '#1C1F2A', trim: '#FFD100', style: 'dirt'}},
  jayr: {name: 'Jayr', helmet: '#F4F4F4', jersey: '#F4F4F4', accent: '#B22234', accent2: '#3C3B6E', skin: '#BE875C', number: '22', captionColor: '#FF8A8A', prop: 'selfie', blinkOffset: 66,
    bike: {model: 'KLX150', body: '#F4F4F4', trim: '#B22234', trim2: '#3C3B6E', style: 'dirt'}},
  mico: {name: 'Mico', helmet: '#1B1B1B', jersey: '#D62828', accent: '#1B1B1B', helmetAccent: '#D62828', skin: '#C99169', number: '7', captionColor: '#FF6B6B', prop: 'camera', blinkOffset: 31,
    bike: {model: 'KLX150', body: '#1B1B1B', trim: '#D62828', style: 'dirt'}},
  bebe: {name: 'Bebe', helmet: '#6CC24A', jersey: '#2B2D42', accent: '#6CC24A', skin: '#A8714B', number: '99', captionColor: '#9BE37A', prop: 'none', sleepyEyes: true, blinkOffset: 57,
    bike: {model: 'KLX150', body: '#6CC24A', trim: '#1B1B1B', style: 'dirt'}},
  ivan: {name: 'Ivan', helmet: '#FB8500', jersey: '#FB8500', accent: '#023047', skin: '#B47A50', number: '10', captionColor: '#FFB04D', prop: 'wrench', blinkOffset: 13,
    bike: {model: 'XRM125', body: '#C1121F', trim: '#1B1B1B', style: 'underbone'}},
  bheboy: {name: 'Bheboy', helmet: '#2D6CDF', jersey: '#2D6CDF', accent: '#FFD166', skin: '#C08A60', number: '88', captionColor: '#7FB2FF', prop: 'snacks', build: 1.18, blinkOffset: 77,
    bike: {model: 'DT125', body: '#2D6CDF', trim: '#F4F4F4', style: 'dirt'}},
  ramil: {name: 'Ramil', helmet: '#F1F1F1', jersey: '#8D99AE', accent: '#E63946', skin: '#9E6B47', number: '54', captionColor: '#E4E9F2', prop: 'none', mustache: true, blinkOffset: 44,
    bike: {model: 'Pantra', body: '#D62828', trim: '#F1F1F1', style: 'dirt'}},
};

const Eye: React.FC<{cx: number; emotion: Emotion; blink: boolean; sleepy?: boolean; skin: string; flip?: boolean}> = ({cx, emotion, blink, sleepy, skin, flip}) => {
  const cy = 292;
  if (blink || emotion === 'happy') {
    return <path d={`M${cx - 17} ${cy + 4} Q${cx} ${cy - 14} ${cx + 17} ${cy + 4}`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
  }
  const r = emotion === 'shocked' ? 24 : 17;
  const pr = emotion === 'shocked' ? 6 : 9;
  const s = flip ? -1 : 1;
  const lid = emotion === 'smug' || (sleepy && emotion === 'neutral');
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#fff" stroke={INK} strokeWidth={4.5} />
      <circle cx={cx + 3 * s} cy={cy + 3} r={pr} fill={INK} />
      <circle cx={cx + 6 * s} cy={cy - 1} r={pr / 3} fill="#fff" />
      {lid && <rect x={cx - r - 3} y={cy - r - 3} width={2 * r + 6} height={r + 2} fill={skin} />}
      {lid && <line x1={cx - r} y1={cy - 1} x2={cx + r} y2={cy - 1} stroke={INK} strokeWidth={4.5} strokeLinecap="round" />}
      {emotion === 'sad' && <line x1={cx - 18 * s} y1={cy - 28} x2={cx + 14 * s} y2={cy - 38} stroke={INK} strokeWidth={5} strokeLinecap="round" />}
      {emotion === 'angry' && <line x1={cx - 18 * s} y1={cy - 38} x2={cx + 14 * s} y2={cy - 24} stroke={INK} strokeWidth={6} strokeLinecap="round" />}
    </g>
  );
};

const Mouth: React.FC<{emotion: Emotion; open: number}> = ({emotion, open}) => {
  const cx = 200;
  const cy = 340;
  if (open > 0) {
    const h = 5 + open * 22;
    return (
      <g>
        <ellipse cx={cx} cy={cy + h / 2} rx={18 + open * 6} ry={h} fill="#6B2424" stroke={INK} strokeWidth={4.5} />
        <ellipse cx={cx} cy={cy + h * 1.05} rx={10} ry={Math.max(2, h * 0.33)} fill="#E06A6A" />
      </g>
    );
  }
  switch (emotion) {
    case 'happy':
      return <path d={`M${cx - 26} ${cy} Q${cx} ${cy + 30} ${cx + 26} ${cy}`} stroke={INK} strokeWidth={5} fill="#6B2424" strokeLinejoin="round" />;
    case 'smug':
      return <path d={`M${cx - 20} ${cy + 8} Q${cx + 6} ${cy + 14} ${cx + 24} ${cy - 4}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
    case 'shocked':
      return <ellipse cx={cx} cy={cy + 10} rx={12} ry={16} fill="#6B2424" stroke={INK} strokeWidth={4.5} />;
    case 'sad':
      return <path d={`M${cx - 20} ${cy + 14} Q${cx} ${cy - 4} ${cx + 20} ${cy + 14}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
    case 'angry':
      return <path d={`M${cx - 20} ${cy + 10} L${cx + 20} ${cy + 10}`} stroke={INK} strokeWidth={6} strokeLinecap="round" />;
    default:
      return <path d={`M${cx - 15} ${cy + 4} Q${cx} ${cy + 14} ${cx + 15} ${cy + 4}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
  }
};

const Prop: React.FC<{kind: RiderLook['prop']; accent: string}> = ({kind, accent}) => {
  switch (kind) {
    case 'map': // Jayr's "shortcut" map, held up high
      return (
        <g transform="translate(300 360) rotate(-12)">
          <rect x={0} y={-60} width={90} height={70} fill="#FFF4D6" stroke={INK} strokeWidth={4} />
          <path d="M8 -40 Q30 -10 45 -40 T82 -20" stroke="#E63946" strokeWidth={4} fill="none" strokeDasharray="6 5" />
          <path d="M70 -48 l8 8 m0 -8 l-8 8" stroke={INK} strokeWidth={4} />
        </g>
      );
    case 'selfie': // Jayr's phone on a selfie stick, always rolling
      return (
        <g transform="translate(318 560) rotate(18)">
          <rect x={-5} y={-250} width={10} height={250} fill="#555" stroke={INK} strokeWidth={3} />
          <rect x={-34} y={-318} width={68} height={92} rx={12} fill="#222" stroke={INK} strokeWidth={4} />
          <rect x={-26} y={-308} width={52} height={70} rx={6} fill="#5BC0EB" />
          <circle cx={18} cy={-300} r={5} fill="#FF3B3B" />
        </g>
      );
    case 'wrench':
      return (
        <g transform="translate(330 470) rotate(-35)">
          <rect x={-7} y={-70} width={14} height={80} rx={5} fill="#9AA5B1" stroke={INK} strokeWidth={4} />
          <path d="M-20 -78 a20 20 0 1 1 40 0 l-10 0 l0 12 l-20 0 l0 -12z" fill="#9AA5B1" stroke={INK} strokeWidth={4} />
        </g>
      );
    case 'snacks':
      return (
        <g transform="translate(300 450)">
          <path d="M0 0 L70 0 L62 80 L8 80Z" fill="#F7F3E8" stroke={INK} strokeWidth={4} />
          <path d="M14 0 Q20 -22 28 0 M42 0 Q48 -22 56 0" stroke={INK} strokeWidth={4} fill="none" />
          <ellipse cx={24} cy={8} rx={16} ry={11} fill="#D9A15B" stroke={INK} strokeWidth={3} />
          <ellipse cx={46} cy={6} rx={16} ry={11} fill="#D9A15B" stroke={INK} strokeWidth={3} />
          <text x={35} y={55} fontSize={18} textAnchor="middle" fontFamily="Arial Black, Arial" fill={accent}>PAN</text>
        </g>
      );
    default:
      return null;
  }
};

export const Rider: React.FC<{id: RiderId; emotion: Emotion; talking: boolean; frame: number; globalFrame: number; box?: {x: number; y: number; w: number; h: number}; muddy?: boolean}> = ({id, emotion, talking, frame, globalFrame, box, muddy}) => {
  const r = RIDERS[id];
  const blink = isBlinking(globalFrame, r.blinkOffset);
  const open = mouthOpen(talking, frame);
  const w = r.build ?? 1;
  return (
    <svg viewBox="0 0 400 640" x={box?.x} y={box?.y} width={box ? box.w : '100%'} height={box ? box.h : '100%'} overflow="visible">
      {/* body: jersey with chest number and sleeve stripes */}
      <g transform={`translate(200 0) scale(${w} 1) translate(-200 0)`}>
        <path d="M58 640 L66 470 Q72 404 150 392 L250 392 Q328 404 334 470 L342 640Z" fill={r.jersey} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
        <path d="M150 392 Q200 430 250 392" fill="none" stroke={r.accent} strokeWidth={12} />
        <path d="M72 470 L118 470 M282 470 L328 470" stroke={r.accent} strokeWidth={14} />
        {r.accent2 && <path d="M70 490 L116 490 M284 490 L330 490" stroke={r.accent2} strokeWidth={10} />}
        <circle cx={200} cy={520} r={52} fill={r.accent} stroke={INK} strokeWidth={5} />
      </g>
      <text x={200} y={540} textAnchor="middle" fontSize={r.number.length > 1 ? 50 : 60} fontFamily="Arial Black, Arial" fill={r.jersey === r.accent ? INK : r.jersey} stroke={INK} strokeWidth={1.5}>
        {r.number}
      </text>
      {/* gloves */}
      <circle cx={200 - 150 * w} cy={600} r={30} fill={INK} />
      <circle cx={200 + 150 * w} cy={600} r={30} fill={INK} />
      {/* head: open-face dirt bike helmet with peak and goggles pushed up */}
      <circle cx={200} cy={255} r={142} fill={r.helmet} stroke={INK} strokeWidth={7} />
      <path d="M78 300 Q86 392 200 400 Q314 392 322 300" fill={r.helmet} stroke={INK} strokeWidth={7} />
      <ellipse cx={200} cy={298} rx={96} ry={98} fill={r.skin} stroke={INK} strokeWidth={6} />
      <path d="M48 168 Q200 92 352 168 L380 150 Q200 40 30 150Z" fill={r.helmetAccent ?? r.accent} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      {r.accent2 && <path d="M120 140 Q200 118 280 140" stroke={r.accent2} strokeWidth={18} fill="none" />}
      {r.helmetAccent && <path d="M70 250 Q60 330 96 380 M330 250 Q340 330 304 380" stroke={r.helmetAccent} strokeWidth={14} fill="none" />}
      <path d="M62 214 Q200 178 338 214" stroke={INK} strokeWidth={14} fill="none" />
      <rect x={118} y={180} width={74} height={44} rx={20} fill="#9FE3FF" stroke={INK} strokeWidth={6} />
      <rect x={208} y={180} width={74} height={44} rx={20} fill="#9FE3FF" stroke={INK} strokeWidth={6} />
      <path d="M130 190 l20 0" stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.8} />
      <path d="M220 190 l20 0" stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.8} />
      {r.prop === 'camera' && (
        <g>
          <rect x={172} y={92} width={56} height={44} rx={8} fill="#2E2E2E" stroke={INK} strokeWidth={5} />
          <circle cx={200} cy={114} r={13} fill="#5BC0EB" stroke="#111" strokeWidth={4} />
          <circle cx={219} cy={100} r={4} fill={talking ? '#FF3B3B' : '#552222'} />
        </g>
      )}
      {/* face */}
      <Eye cx={164} emotion={emotion} blink={blink} sleepy={r.sleepyEyes} skin={r.skin} />
      <Eye cx={236} emotion={emotion} blink={blink} sleepy={r.sleepyEyes} skin={r.skin} flip />
      <path d="M200 300 q-10 18 4 22" stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />
      {r.mustache && <path d="M156 336 Q178 318 200 330 Q222 318 244 336 Q222 344 200 336 Q178 344 156 336Z" fill="#3A2A20" stroke={INK} strokeWidth={3} />}
      <Mouth emotion={emotion} open={open} />
      {emotion === 'angry' && <circle cx={146} cy={330} r={14} fill="#E06A6A" opacity={0.5} />}
      {/* mud splats for everyone (it's a trail show) */}
      <circle cx={110} cy={600} r={9} fill="#6B4A2B" opacity={0.7} />
      <circle cx={290} cy={570} r={7} fill="#6B4A2B" opacity={0.7} />
      {muddy && (
        <g fill="#5A3B1E" opacity={0.85}>
          <ellipse cx={140} cy={330} rx={30} ry={18} />
          <ellipse cx={260} cy={230} rx={40} ry={22} />
          <ellipse cx={200} cy={470} rx={90} ry={40} />
          <circle cx={300} cy={420} r={22} />
          <circle cx={95} cy={200} r={18} />
        </g>
      )}
      <Prop kind={r.prop} accent={r.accent} />
    </svg>
  );
};
