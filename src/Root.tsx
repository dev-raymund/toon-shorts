import React from 'react';
import {Composition} from 'remotion';
import sample from '../episodes/ep001.json';
import {Episode, type EpisodeProps} from './Episode';
import {episodeSchema} from './schema';
import {FPS, HEIGHT, layoutEpisode, WIDTH} from './timing';
import sukarapSample from '../episodes/sukarap/sk002.json';
import {layoutSukarap, SukarapEpisode, type SukarapProps} from './sukarap/SukarapEpisode';
import {episodeSchema as sukarapSchema} from './sukarap/schema';
import animeSample from '../episodes/sukarap/sa001.json';
import {AnimeEpisode, layoutAnime, type AnimeProps} from './sukarap/AnimeEpisode';
import {animeEpisodeSchema} from './sukarap/animeSchema';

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
  <Composition
    id="SukarapAnime"
    component={AnimeEpisode}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
    durationInFrames={300}
    defaultProps={{episode: animeEpisodeSchema.parse(animeSample)} satisfies AnimeProps}
    calculateMetadata={({props}: {props: AnimeProps}) => {
      const episode = animeEpisodeSchema.parse(props.episode);
      return {durationInFrames: layoutAnime(episode).total, props: {...props, episode}};
    }}
  />
  </>
);
