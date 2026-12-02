import React from 'react';
import {Composition} from 'remotion';
import sample from '../episodes/ep001.json';
import {Episode, type EpisodeProps} from './Episode';
import {episodeSchema} from './schema';
import {FPS, HEIGHT, layoutEpisode, WIDTH} from './timing';

export const Root: React.FC = () => (
  <Composition
    id="Episode"
    component={Episode}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
    durationInFrames={300}
    defaultProps={{episode: episodeSchema.parse(sample)} satisfies EpisodeProps}
    calculateMetadata={({props}: {props: EpisodeProps}) => {
      const episode = episodeSchema.parse(props.episode);
      return {durationInFrames: layoutEpisode(episode).totalFrames, props: {...props, episode}};
    }}
  />
);
