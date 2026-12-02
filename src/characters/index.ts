import type React from 'react';
import type {CharacterId} from '../schema';
import {Gizmo} from './Gizmo';
import {Pip} from './Pip';
import type {PuppetProps} from './types';

export type CharacterInfo = {
  name: string;
  component: React.FC<PuppetProps>;
  captionColor: string;
};

export const CHARACTERS: Record<CharacterId, CharacterInfo> = {
  pip: {name: 'Pip', component: Pip, captionColor: '#FFB347'},
  gizmo: {name: 'Gizmo', component: Gizmo, captionColor: '#5EF2E0'},
};
