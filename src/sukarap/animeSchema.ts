import {z} from 'zod';
import {RIDER_IDS, SFX} from './schema';

/** Sukarap Squad, anime motion-comic format: each beat shows one drawn panel with camera moves and effects. */
export const CAMERAS = ['zoomIn', 'zoomOut', 'panLeft', 'panRight', 'punchIn', 'shake', 'slowZoom'] as const;
export const FX = ['none', 'speedlines', 'focus', 'impact', 'slowmo'] as const;

export const animeBeatSchema = z.object({
  /** Image name under public/art/sukarap/<episode id>/ (without .png). */
  panel: z.string(),
  speaker: z.enum(RIDER_IDS),
  line: z.string().max(140),
  en: z.string().max(160).optional(),
  camera: z.enum(CAMERAS).default('zoomIn'),
  fx: z.enum(FX).default('none'),
  sfx: z.enum(SFX).optional(),
  boom: z.string().max(14).optional(),
  seconds: z.number().positive().max(6).optional(),
  audio: z.string().optional(),
  audioSeconds: z.number().positive().optional(),
});

export const animeEpisodeSchema = z.object({
  id: z.string().regex(/^sa\d{3,}$/),
  title: z.string().min(3).max(60),
  /** Panels are animated clips at public/video/sukarap/<id>/<panel>.mp4 instead of still PNGs. */
  animated: z.boolean().optional(),
  logline: z.string(),
  scenes: z.array(z.object({beats: z.array(animeBeatSchema).min(1)})).min(1),
  endCard: z.string().max(70),
  description: z.string().max(4500),
  tags: z.array(z.string()).max(15),
});

export type AnimeBeat = z.infer<typeof animeBeatSchema>;
export type AnimeEpisode = z.infer<typeof animeEpisodeSchema>;
