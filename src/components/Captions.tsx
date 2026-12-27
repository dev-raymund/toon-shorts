import React from 'react';
import {FONT} from '../font';
import {interpolate, spring, useVideoConfig} from 'remotion';
import {CHARACTERS} from '../characters';
import {SAFE} from '../safe-zone';
import type {TimedBeat} from '../timing';

/**
 * Word-by-word captions. Without voice timestamps, words are spread evenly over the
 * spoken part of the beat, which is close enough for short lines.
 */
/** Distance from the frame's bottom edge to the caption block's bottom edge. */
const CAPTION_BOTTOM = 1040;

export const Captions: React.FC<{beat: TimedBeat; frame: number}> = ({beat, frame}) => {
  const {fps} = useVideoConfig();
  const words = beat.line.split(/\s+/);
  const spoken = beat.durationInFrames - Math.round(0.45 * fps);
  const perWord = spoken / words.length;
  const color = CHARACTERS[beat.speaker].captionColor;
  const pop = spring({frame, fps, config: {damping: 14, mass: 0.6}});

  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        right: SAFE.right,
        // Anchored by its bottom edge just above the characters' heads, so long lines grow
        // upward into the empty wall and never reach YouTube's title/description overlay.
        bottom: CAPTION_BOTTOM,
        textAlign: 'center',
        transformOrigin: '50% 100%',
        transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})`,
        fontFamily: FONT,
        fontSize: 70,
        lineHeight: 1.18,
        letterSpacing: 1,
      }}
    >
      <div style={{fontSize: 40, color, marginBottom: 12, WebkitTextStroke: '10px #111', paintOrder: 'stroke fill'}}>
        {CHARACTERS[beat.speaker].name.toUpperCase()}
      </div>
      {words.map((word, i) => {
        const start = i * perWord;
        const active = frame >= start && frame < start + perWord;
        const shown = frame >= start;
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              margin: '0 10px',
              color: active ? color : '#FFFFFF',
              opacity: shown ? 1 : 0.35,
              transform: active ? 'scale(1.12)' : 'scale(1)',
              WebkitTextStroke: '12px #111',
              paintOrder: 'stroke fill',
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};
