import type { Palette } from '../data/levels';

export interface Colors {
  f1: string; f2: string; tuft: string; dot: string; tree: string; tree2: string;
  m1: string; m2: string; cap: string; w1: string; w2: string; foam: string; r1: string; r2: string;
  trees: 'round' | 'pine' | 'cactus' | 'snowpine';
}

export const PALETTES: Record<Palette, Colors> = {
  grass: { f1: '#86b84f', f2: '#79ab45', tuft: '#5f9136', dot: '#f4e27c', tree: '#2f7d3b', tree2: '#215f2c', m1: '#b0a48c', m2: '#857a64', cap: '#f6f3ea', w1: '#3b8ed0', w2: '#62acea', foam: '#d6eefa', r1: '#c4a675', r2: '#9b7d50', trees: 'round' },
  pine: { f1: '#6fa64a', f2: '#649943', tuft: '#4d7f31', dot: '#d9e8a0', tree: '#24653a', tree2: '#174a29', m1: '#9d9a8f', m2: '#74716a', cap: '#ffffff', w1: '#2f7fb8', w2: '#58a2d6', foam: '#cfe6f3', r1: '#b79f78', r2: '#8d774f', trees: 'pine' },
  sand: { f1: '#e4c27e', f2: '#d9b56f', tuft: '#b8935a', dot: '#c96f4a', tree: '#5f8a3c', tree2: '#46692b', m1: '#c06f3c', m2: '#8e4b26', cap: '#e8a36d', w1: '#2fa4c4', w2: '#5cc3dc', foam: '#e4f6f7', r1: '#a8916c', r2: '#7d6a4c', trees: 'cactus' },
  snow: { f1: '#e9eff4', f2: '#dce5ec', tuft: '#c2ced8', dot: '#ffffff', tree: '#2b5e45', tree2: '#1d4532', m1: '#8f98a6', m2: '#666e7b', cap: '#ffffff', w1: '#4d93c4', w2: '#8cc3e6', foam: '#f4fbff', r1: '#a9a39a', r2: '#7f7a72', trees: 'snowpine' },
};

export const TEAM_COLORS = [
  { name: 'Azure', main: '#3b82d6', dark: '#1c4a86', light: '#a8d0f8' },
  { name: 'Ember', main: '#e2552d', dark: '#8a2611', light: '#f8b294' },
] as const;

export const TILE = 48;
