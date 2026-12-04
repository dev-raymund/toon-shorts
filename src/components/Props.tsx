import React from 'react';
import {interpolate, spring, useVideoConfig} from 'remotion';
import {FONT} from '../font';
import type {PropKind, PropState} from '../schema';

// On-stage objects the characters can fix, break, kick and inspect. All drawn in SVG,
// so they cost nothing and look the same every episode.

const INK = '#2B1B12';

export const PROP_BOX = {x: 540, bottom: 1450, width: 470, height: 540};

type ArtProps = {state: PropState; frame: number};

const Oven: React.FC<ArtProps> = ({state, frame}) => {
  const open = state === 'open' || state === 'broken';
  const hot = state === 'hot';
  const windowFill = state === 'frozen' ? '#CFEFFF' : hot ? '#FF8A3D' : state === 'fixed' ? '#FFD36E' : '#3A2A22';
  const flicker = hot ? 0.75 + 0.25 * Math.sin(frame * 0.9) : 1;
  return (
    <g>
      {/* body */}
      <rect x={20} y={60} width={340} height={340} rx={26} fill="#E9E3D6" stroke={INK} strokeWidth={8} />
      {/* control panel */}
      <rect x={20} y={60} width={340} height={80} rx={26} fill="#C9C2B4" stroke={INK} strokeWidth={8} />
      {[80, 150, 230].map((cx, i) => (
        <g key={cx} transform={`rotate(${state === 'sparking' ? Math.sin(frame * 0.8 + i) * 50 : i * 30} ${cx} 100)`}>
          <circle cx={cx} cy={100} r={22} fill="#F4F1EA" stroke={INK} strokeWidth={6} />
          <line x1={cx} y1={100} x2={cx} y2={82} stroke={INK} strokeWidth={6} strokeLinecap="round" />
        </g>
      ))}
      <rect x={272} y={84} width={64} height={32} rx={6} fill="#1E2B26" stroke={INK} strokeWidth={5} />
      <text x={304} y={109} textAnchor="middle" fontFamily={FONT} fontSize={26} fill={state === 'fixed' ? '#7CFF9B' : '#FF5D5D'}>
        {state === 'fixed' ? 'OK' : state === 'frozen' ? '-40' : state === 'broken' ? 'ERR' : '350'}
      </text>
      {open ? (
        <g>
          {/* inside of the oven, with a rack and loose wires */}
          <rect x={50} y={165} width={280} height={220} rx={12} fill="#2A1F1A" stroke={INK} strokeWidth={6} />
          <line x1={60} y1={290} x2={320} y2={290} stroke="#8A7F72" strokeWidth={8} />
          <path d="M90 190 q40 60 90 10 t100 30" stroke="#D64545" strokeWidth={8} fill="none" />
          <path d="M110 200 q60 50 120 0" stroke="#3C79C6" strokeWidth={8} fill="none" />
          {/* door dropped open toward the viewer */}
          <g transform={state === 'broken' ? 'rotate(6 190 410)' : undefined}>
            <polygon points="30,385 350,385 372,430 8,430" fill="#F4F1EA" stroke={INK} strokeWidth={8} />
            <rect x={130} y={400} width={120} height={12} rx={6} fill="#9C9486" stroke={INK} strokeWidth={4} />
          </g>
        </g>
      ) : (
        <g>
          <rect x={40} y={160} width={300} height={230} rx={18} fill="#F4F1EA" stroke={INK} strokeWidth={8} />
          <rect x={80} y={200} width={220} height={140} rx={14} fill={windowFill} opacity={flicker} stroke={INK} strokeWidth={6} />
          <rect x={110} y={172} width={160} height={14} rx={7} fill="#9C9486" stroke={INK} strokeWidth={4} />
        </g>
      )}
      {/* feet */}
      <rect x={50} y={396} width={40} height={20} rx={6} fill={INK} />
      <rect x={290} y={396} width={40} height={20} rx={6} fill={INK} />
    </g>
  );
};

const Fridge: React.FC<ArtProps> = ({state}) => {
  const open = state === 'open' || state === 'broken';
  return (
    <g>
      <rect x={60} y={0} width={260} height={410} rx={28} fill="#DDF2F0" stroke={INK} strokeWidth={8} />
      <line x1={60} y1={150} x2={320} y2={150} stroke={INK} strokeWidth={8} />
      <rect x={280} y={50} width={14} height={70} rx={7} fill="#9AB" stroke={INK} strokeWidth={4} />
      {open ? (
        <g>
          <rect x={72} y={162} width={236} height={236} rx={12} fill="#FFFBE6" />
          <rect x={90} y={250} width={200} height={10} fill="#C9C2B4" />
          <circle cx={130} cy={230} r={18} fill="#F2C14E" stroke={INK} strokeWidth={4} />
          <rect x={200} y={196} width={40} height={52} rx={8} fill="#7FD3F5" stroke={INK} strokeWidth={4} />
          <polygon points={`320,160 380,${state === 'broken' ? 230 : 180} 380,400 320,400`} fill="#DDF2F0" stroke={INK} strokeWidth={8} />
        </g>
      ) : (
        <rect x={280} y={180} width={14} height={110} rx={7} fill="#9AB" stroke={INK} strokeWidth={4} />
      )}
      <rect x={80} y={404} width={30} height={14} rx={4} fill={INK} />
      <rect x={270} y={404} width={30} height={14} rx={4} fill={INK} />
    </g>
  );
};

const Rocket: React.FC<ArtProps> = ({state, frame}) => {
  const lift = state === 'fixed' ? -Math.min(40, frame * 1.5) : 0;
  const flame = state === 'hot' || state === 'fixed';
  return (
    <g transform={`translate(0 ${lift})`}>
      {flame && (
        <path
          d={`M150 360 Q190 ${430 + Math.sin(frame) * 20} 230 360 Z`}
          fill="#FF8A3D"
          stroke="#F2C14E"
          strokeWidth={8}
        />
      )}
      <path d="M190 0 C260 60 270 200 250 340 L130 340 C110 200 120 60 190 0 Z" fill="#F4F1EA" stroke={INK} strokeWidth={8} />
      <path d="M190 0 C230 34 248 70 254 100 L126 100 C132 70 150 34 190 0 Z" fill="#D64545" stroke={INK} strokeWidth={8} />
      <circle cx={190} cy={180} r={44} fill={state === 'frozen' ? '#CFEFFF' : '#7FD3F5'} stroke={INK} strokeWidth={8} />
      <path d="M130 260 L70 360 L135 340 Z" fill="#D64545" stroke={INK} strokeWidth={8} />
      <path d="M250 260 L310 360 L245 340 Z" fill="#D64545" stroke={INK} strokeWidth={8} />
      {state === 'broken' && <path d="M160 120 l20 40 l-14 30 l22 40" stroke={INK} strokeWidth={6} fill="none" />}
      <rect x={140} y={340} width={100} height={30} rx={8} fill="#5B6E7A" stroke={INK} strokeWidth={6} />
    </g>
  );
};

const Cake: React.FC<ArtProps> = ({state, frame}) => (
  <g>
    <rect x={40} y={370} width={300} height={30} rx={14} fill="#C9C2B4" stroke={INK} strokeWidth={8} />
    <rect x={70} y={250} width={240} height={125} rx={18} fill="#F7C6D9" stroke={INK} strokeWidth={8} />
    <rect x={100} y={160} width={180} height={95} rx={16} fill={state === 'frozen' ? '#DFF4FF' : '#FFF3E0'} stroke={INK} strokeWidth={8} />
    <path d="M70 290 q30 30 60 0 q30 30 60 0 q30 30 60 0 q30 30 60 0" fill="none" stroke="#fff" strokeWidth={12} strokeLinecap="round" />
    {[150, 190, 230].map((x, i) => (
      <g key={x}>
        <rect x={x - 7} y={110} width={14} height={52} rx={4} fill="#7FD3F5" stroke={INK} strokeWidth={4} />
        {state !== 'frozen' && state !== 'broken' && (
          <ellipse cx={x} cy={98 + Math.sin(frame * 0.6 + i) * 3} rx={9} ry={16} fill="#FFB020" />
        )}
      </g>
    ))}
    {state === 'broken' && <path d="M190 160 l-20 60 l26 40 l-18 70" stroke={INK} strokeWidth={7} fill="none" />}
  </g>
);

const ART: Record<PropKind, React.FC<ArtProps>> = {oven: Oven, fridge: Fridge, rocket: Rocket, cake: Cake};

/** Smoke, sparks, frost, heat and sparkles layered over any prop. */
const StateEffects: React.FC<{state: PropState; frame: number}> = ({state, frame}) => {
  if (state === 'smoking') {
    return (
      <g>
        {Array.from({length: 6}, (_, i) => {
          const t = ((frame + i * 9) % 54) / 54;
          return <circle key={i} cx={150 + i * 18 + Math.sin(t * 6 + i) * 20} cy={60 - t * 260} r={24 + t * 40} fill="#8C8C8C" opacity={0.65 * (1 - t)} />;
        })}
      </g>
    );
  }
  if (state === 'sparking') {
    return (
      <g stroke="#FFE45E" strokeWidth={7} strokeLinecap="round">
        {Array.from({length: 10}, (_, i) => {
          const show = (frame + i * 3) % 8 < 4;
          const a = (i / 10) * Math.PI * 2 + frame * 0.3;
          const cx = 190 + Math.cos(i * 2.3) * 120;
          const cy = 140 + Math.sin(i * 1.7) * 90;
          return show ? <line key={i} x1={cx} y1={cy} x2={cx + Math.cos(a) * 34} y2={cy + Math.sin(a) * 34} /> : null;
        })}
      </g>
    );
  }
  if (state === 'frozen') {
    return (
      <g>
        <rect x={10} y={40} width={360} height={380} rx={30} fill="#BFE8FF" opacity={0.35} />
        {Array.from({length: 8}, (_, i) => (
          <path key={i} d={`M${40 + i * 42} 50 l14 0 l-7 ${40 + ((i * 37) % 50)} z`} fill="#E8F8FF" stroke="#7FB9D9" strokeWidth={4} />
        ))}
        {Array.from({length: 6}, (_, i) => {
          const t = ((frame + i * 11) % 66) / 66;
          return <circle key={`s${i}`} cx={30 + i * 60} cy={-40 + t * 460} r={7} fill="#fff" opacity={0.9} />;
        })}
      </g>
    );
  }
  if (state === 'hot') {
    return (
      <g fill="none" stroke="#FF8A3D" strokeWidth={8} strokeLinecap="round" opacity={0.8}>
        {[110, 190, 270].map((x, i) => (
          <path key={x} d={`M${x} ${30 - ((frame + i * 7) % 30)} q-18 -24 0 -48 q18 -24 0 -48`} />
        ))}
      </g>
    );
  }
  if (state === 'fixed') {
    return (
      <g fill="#FFE45E" stroke={INK} strokeWidth={4}>
        {Array.from({length: 5}, (_, i) => {
          const s = 0.6 + 0.4 * Math.abs(Math.sin(frame * 0.2 + i));
          const x = 40 + i * 75;
          const y = 30 + ((i * 53) % 80);
          return (
            <path key={i} transform={`translate(${x} ${y}) scale(${s})`} d="M0 -26 L7 -7 L26 0 L7 7 L0 26 L-7 7 L-26 0 L-7 -7 Z" />
          );
        })}
      </g>
    );
  }
  if (state === 'broken') {
    // Loose screws on the floor, a running gag source.
    return (
      <g>
        {Array.from({length: 6}, (_, i) => (
          <g key={i} transform={`translate(${-40 + i * 85} 432) rotate(${i * 47})`}>
            <rect x={-12} y={-4} width={24} height={8} rx={3} fill="#9AA6AE" stroke={INK} strokeWidth={3} />
            <circle cx={-14} cy={0} r={7} fill="#9AA6AE" stroke={INK} strokeWidth={3} />
          </g>
        ))}
      </g>
    );
  }
  return null;
};

/** The prop on stage, with a squash pop whenever its state changes and a shake while being repaired or kicked. */
export const StageProp: React.FC<{
  kind: PropKind;
  state: PropState;
  /** Frames since the state last changed. */
  sinceChange: number;
  /** Frames into the current beat. */
  frame: number;
  globalFrame: number;
  hit: boolean;
}> = ({kind, state, sinceChange, frame, globalFrame, hit}) => {
  const {fps} = useVideoConfig();
  const Art = ART[kind];
  const pop = spring({frame: sinceChange, fps, config: {damping: 8, stiffness: 180}});
  const squash = interpolate(pop, [0, 1], [0.86, 1]);
  const shake = hit ? Math.sin(frame * 2.2) * 5 : 0;
  const tilt = state === 'broken' ? -4 : 0;
  return (
    <div
      style={{
        position: 'absolute',
        left: PROP_BOX.x - PROP_BOX.width / 2,
        top: PROP_BOX.bottom - PROP_BOX.height,
        width: PROP_BOX.width,
        height: PROP_BOX.height,
        transformOrigin: '50% 100%',
        transform: `translateX(${shake}px) rotate(${tilt + shake * 0.3}deg) scale(${2 - squash}, ${squash})`,
      }}
    >
      <svg viewBox="0 0 380 440" width="100%" height="100%" overflow="visible">
        <ellipse cx={190} cy={420} rx={180} ry={20} fill="#000" opacity={0.18} />
        <Art state={state} frame={globalFrame} />
        <StateEffects state={state} frame={globalFrame} />
      </svg>
    </div>
  );
};

/** A wrench swinging at the prop from the speaker's side, with sparks where it lands. */
export const RepairTool: React.FC<{side: 'left' | 'right'; frame: number}> = ({side, frame}) => {
  const swing = Math.sin(frame * 0.7);
  const hitting = swing > 0.85;
  const s = side === 'left' ? 1 : -1;
  // Pivot at the oven's front, handle toward the character working on it.
  const pivotX = PROP_BOX.x - s * 70;
  const pivotY = PROP_BOX.bottom - 230;
  return (
    <div style={{position: 'absolute', left: pivotX - 150, top: pivotY - 150, width: 300, height: 300}}>
      <svg viewBox="-150 -150 300 300" width="100%" height="100%" overflow="visible">
        <g transform={`scale(${s * 1.5} 1.5) rotate(${-30 + swing * 45})`}>
          <rect x={-120} y={-12} width={130} height={24} rx={10} fill="#9AA6AE" stroke={INK} strokeWidth={6} />
          <path d="M10 -30 a30 30 0 1 1 0 60 l0 -18 l-14 0 l0 -24 l14 0 z" fill="#9AA6AE" stroke={INK} strokeWidth={6} />
        </g>
        {hitting && (
          <g stroke="#FFE45E" strokeWidth={7} strokeLinecap="round" transform={`translate(${s * 60} 10)`}>
            {[0, 1, 2, 3, 4].map((i) => {
              const a = -Math.PI / 2 + (i - 2) * 0.5;
              return <line key={i} x1={Math.cos(a) * 14} y1={Math.sin(a) * 14} x2={Math.cos(a) * 46} y2={Math.sin(a) * 46} />;
            })}
          </g>
        )}
      </svg>
    </div>
  );
};

/** Comic sound-word burst, e.g. CLANK! or ZZT!. */
export const Burst: React.FC<{text: string; frame: number; x: number; y: number; color?: string}> = ({text, frame, x, y, color = '#FFE45E'}) => {
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 9, stiffness: 200}});
  const fade = interpolate(frame, [fps * 0.9, fps * 1.2], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  if (fade <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: x - 200,
        top: y - 60,
        width: 400,
        textAlign: 'center',
        fontFamily: FONT,
        fontSize: 92,
        color,
        WebkitTextStroke: '14px #111',
        paintOrder: 'stroke fill',
        opacity: fade,
        transform: `scale(${p}) rotate(${-8 + (text.length % 3) * 6}deg)`,
      }}
    >
      {text}
    </div>
  );
};

export const STATE_SOUND_WORD: Partial<Record<PropState, string>> = {
  sparking: 'ZZT!',
  smoking: 'PFFT!',
  frozen: 'FWOOSH!',
  hot: 'WHOOM!',
  fixed: 'DING!',
  broken: 'CLUNK!',
  open: 'CREAK!',
};
