import React from 'react';
import {interpolate, random} from 'remotion';
import {DirtBike} from './Places';
import {Rider, RIDERS} from './Rider';
import type {Emotion, RiderId} from './schema';

const INK = '#1E1A17';

/** A rider sitting on their own bike, side view, facing right. */
export const RiderOnBike: React.FC<{
  id: RiderId;
  x: number;
  y: number;
  scale?: number;
  rotate?: number;
  emotion: Emotion;
  talking: boolean;
  frame: number;
  globalFrame: number;
  spin: number;
  muddy?: boolean;
  lift?: number;
}> = ({id, x, y, scale = 1, rotate = 0, emotion, talking, frame, globalFrame, spin, muddy, lift = 0}) => {
  const b = RIDERS[id].bike;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) translate(0 ${-lift}) scale(${scale})`}>
      <Rider id={id} emotion={emotion} talking={talking} frame={frame} globalFrame={globalFrame} muddy={muddy} box={{x: -150, y: -400, w: 230, h: 368}} />
      <DirtBike x={0} y={0} color={b.body} trim={b.trim} trim2={b.trim2} style={b.style} spin={spin} />
    </g>
  );
};

const Dust: React.FC<{x: number; y: number; frame: number; seed: string; amount?: number}> = ({x, y, frame, seed, amount = 7}) => (
  <g>
    {Array.from({length: amount}, (_, i) => {
      const t = ((frame + i * 4) % 28) / 28;
      return (
        <circle
          key={i}
          cx={x - t * 260 - random(`${seed}${i}`) * 40}
          cy={y - t * 90 * random(`${seed}y${i}`)}
          r={14 + t * 46}
          fill="#C9A27A"
          opacity={0.55 * (1 - t)}
        />
      );
    })}
  </g>
);

/** Riders racing along the trail: parallax scenery, spinning wheels, dust and speed lines. */
export const RideShot: React.FC<{riders: RiderId[]; speaker: RiderId; emotion: Emotion; talking: boolean; frame: number; globalFrame: number}> = ({
  riders,
  speaker,
  emotion,
  talking,
  frame,
  globalFrame,
}) => {
  const g = globalFrame;
  const scroll = (speed: number, w: number) => -((g * speed) % w);
  return (
    <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="ride-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5DB3F0" />
          <stop offset="1" stopColor="#D5EEFF" />
        </linearGradient>
      </defs>
      <rect width={1080} height={1920} fill="url(#ride-sky)" />
      <g transform={`translate(${scroll(3, 1080)} 0)`}>
        {[0, 1080, 2160].map((o) => (
          <path key={o} transform={`translate(${o} 0)`} d="M0 820 Q180 560 380 760 Q600 520 800 740 Q960 600 1080 820 V1100 H0Z" fill="#5BA36A" />
        ))}
      </g>
      <g transform={`translate(${scroll(9, 540)} 0)`}>
        {Array.from({length: 6}, (_, i) => (
          <g key={i} transform={`translate(${i * 270} 0)`}>
            <path d="M80 1060 Q95 900 70 760" stroke="#7A5230" strokeWidth={22} fill="none" />
            <circle cx={70} cy={760} r={80} fill="#2F7A3A" />
            <circle cx={150} cy={1010} r={60} fill="#3B8249" />
          </g>
        ))}
      </g>
      <rect y={1040} width={1080} height={880} fill="#B07A4A" />
      <g transform={`translate(${scroll(26, 360)} 0)`}>
        {Array.from({length: 6}, (_, i) => (
          <g key={i} transform={`translate(${i * 360} 0)`}>
            <ellipse cx={60} cy={1450} rx={40} ry={14} fill="#8C5E36" />
            <ellipse cx={240} cy={1580} rx={60} ry={18} fill="#8C5E36" />
            <path d="M0 1320 h120" stroke="#9A6A3E" strokeWidth={10} />
          </g>
        ))}
      </g>
      {riders.map((id, i) => {
        const x = 700 - i * 300;
        const y = 1320 + i * 40;
        const bob = Math.sin(g * 0.9 + i * 2) * 7 + (random(`b${id}${Math.floor(g / 6)}`) > 0.85 ? -18 : 0);
        return (
          <g key={id}>
            <Dust x={x - 150} y={y + 40} frame={g} seed={id} />
            <RiderOnBike
              id={id}
              x={x}
              y={y + bob}
              scale={i === 0 ? 1.15 : 0.95}
              rotate={Math.sin(g * 0.35 + i) * 2.5}
              emotion={id === speaker ? emotion : 'happy'}
              talking={id === speaker && talking}
              frame={frame}
              globalFrame={g}
              spin={g * 47}
            />
          </g>
        );
      })}
      {Array.from({length: 10}, (_, i) => {
        const y = 200 + random(`sl${i}`) * 1500;
        const x = 1080 - ((g * 60 + i * 230) % 1600);
        return <rect key={i} x={x} y={y} width={180 + random(`slw${i}`) * 200} height={6} rx={3} fill="#fff" opacity={0.6} />;
      })}
    </svg>
  );
};

/** One rider on a steep climb. mode climb = stalls near the top, slide = slides back and crashes, summit = makes it. */
export const ClimbShot: React.FC<{
  id: RiderId;
  mode: 'climb' | 'slide' | 'summit';
  emotion: Emotion;
  talking: boolean;
  frame: number;
  duration: number;
  globalFrame: number;
}> = ({id, mode, emotion, talking, frame, duration, globalFrame}) => {
  const t = Math.min(1, frame / Math.max(1, duration - 8));
  const ease = (v: number) => 1 - Math.pow(1 - v, 2.2);
  let p: number;
  let wobble = 0;
  let tumble = 0;
  if (mode === 'climb') {
    p = interpolate(t, [0, 0.7, 1], [0, 0.74, 0.76], {extrapolateRight: 'clamp', easing: ease});
    wobble = t > 0.55 ? Math.sin(frame * 1.7) * 6 * (t - 0.55) * 4 : 0;
  } else if (mode === 'slide') {
    p = interpolate(t, [0, 0.45], [0.76, 0.02], {extrapolateRight: 'clamp', easing: (v) => v * v});
    tumble = interpolate(t, [0.35, 0.6], [0, -160], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  } else {
    p = interpolate(t, [0, 0.85], [0, 1], {extrapolateRight: 'clamp', easing: ease});
  }
  // slope from bottom-left to top-right
  const x0 = 160, y0 = 1380, x1 = 960, y1 = 420;
  const k = (y1 - y0) / (x1 - x0);
  const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  const x = x0 + (x1 - x0) * p;
  const y = y0 + (y1 - y0) * p;
  const crashed = mode === 'slide' && t > 0.45;
  const spin = mode === 'slide' ? -globalFrame * 30 : globalFrame * (mode === 'climb' && t > 0.6 ? 60 : 38);
  return (
    <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
      <rect width={1080} height={1920} fill="#8FCBF2" />
      <circle cx={180} cy={260} r={80} fill="#FFE27A" />
      <path d={`M${x0 - 500} ${y0 - 500 * k} L${x1 + 400} ${y1 + 400 * k} V1920 H-500Z`} fill="#9A6A3E" />
      <path d={`M${x0 - 500} ${y0 - 500 * k} L${x1 + 400} ${y1 + 400 * k}`} stroke="#6B4423" strokeWidth={18} />
      {Array.from({length: 8}, (_, i) => {
        const q = i / 8;
        return <ellipse key={i} cx={x0 + (x1 - x0) * q + 70} cy={y0 + (y1 - y0) * q + 90} rx={30} ry={12} fill="#7A5230" />;
      })}
      <g transform={`translate(${x1 + 60} ${y1 - 40})`}>
        <rect x={-6} y={-150} width={12} height={150} fill="#5A3A1E" />
        <path d="M6 -150 l110 30 l-110 30z" fill="#E63946" stroke={INK} strokeWidth={4} />
      </g>
      {/* bushes at the bottom, for crash landings */}
      <circle cx={70} cy={1420} r={120} fill="#2F7A3A" />
      <circle cx={230} cy={1460} r={100} fill="#3B8249" />
      {(mode !== 'slide' || t < 0.45) && <Dust x={x - 160} y={y + 30} frame={globalFrame} seed={`c${id}`} amount={mode === 'climb' && t > 0.6 ? 10 : 6} />}
      {crashed ? (
        <g>
          <g transform={`translate(${x + 330} ${y - 40}) rotate(${tumble + 70})`}>
            <DirtBike x={0} y={0} color={RIDERS[id].bike.body} trim={RIDERS[id].bike.trim} trim2={RIDERS[id].bike.trim2} style={RIDERS[id].bike.style} scale={0.9} spin={globalFrame * 12} />
          </g>
          <Rider id={id} emotion="shocked" talking={talking} frame={frame} globalFrame={globalFrame} muddy box={{x: 90, y: 1010, w: 260, h: 416}} />
          {Array.from({length: 5}, (_, i) => {
            const a = globalFrame * 0.15 + (i * Math.PI * 2) / 5;
            return <path key={i} transform={`translate(${200 + Math.cos(a) * 110} ${1460 + Math.sin(a) * 30}) scale(1.6)`} d="M0 -14 L4 -4 L14 -4 L6 3 L9 13 L0 7 L-9 13 L-6 3 L-14 -4 L-4 -4Z" fill="#FFD166" stroke={INK} strokeWidth={2} />;
          })}
        </g>
      ) : (
        <RiderOnBike id={id} x={x} y={y} lift={60} scale={1.05} rotate={angle + wobble + tumble} emotion={emotion} talking={talking} frame={frame} globalFrame={globalFrame} spin={spin} />
      )}
    </svg>
  );
};
