import React from 'react';
import {Composition} from 'remotion';
import sample from '../episodes/ep001.json';
import {Episode, type EpisodeProps} from './Episode';
import {episodeSchema} from './schema';
import {FPS, HEIGHT, layoutEpisode, WIDTH} from './timing';
import sukarapSample from '../episodes/sukarap/sk001.json';
import {layoutSukarap, SukarapEpisode, type SukarapProps} from './sukarap/SukarapEpisode';
import {episodeSchema as sukarapSchema} from './sukarap/schema';

export const Root: React.FC = () => (
  <>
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
  {/* Sukarap Squad: separate show, separate composition */}
  <Composition
    id="Sukarap"
    component={SukarapEpisode}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
    durationInFrames={300}
    defaultProps={{episode: sukarapSchema.parse(sukarapSample)} satisfies SukarapProps}
    calculateMetadata={({props}: {props: SukarapProps}) => {
      const episode = sukarapSchema.parse(props.episode);
      return {durationInFrames: layoutSukarap(episode).totalFrames, props: {...props, episode}};
    }}
  />
  </>
);
