import {z} from 'zod';

export const CHARACTER_IDS = ['pip', 'gizmo'] as const;
export const EMOTIONS = ['neutral', 'happy', 'smug', 'shocked', 'sad', 'angry'] as const;
export const ACTIONS = ['none', 'bounce', 'shake', 'jump', 'lean', 'repair', 'kick', 'inspect'] as const;
/** Objects that can stand on stage between the characters. */
export const PROP_KINDS = ['oven', 'fridge', 'rocket', 'cake'] as const;
export const PROP_STATES = ['normal', 'open', 'broken', 'sparking', 'smoking', 'frozen', 'hot', 'fixed'] as const;
export const BACKGROUNDS = ['workshop', 'kitchen', 'rooftop', 'park'] as const;

export const beatSchema = z.object({
  speaker: z.enum(CHARACTER_IDS),
  line: z.string().min(1).max(140),
  emotion: z.enum(EMOTIONS).default('neutral'),
  action: z.enum(ACTIONS).default('none'),
  /** What the other character's face does while listening. */
  listenerEmotion: z.enum(EMOTIONS).default('neutral'),
  /** Optional path under public/ to a voice clip. Without it, timing is estimated from the words. */
  audio: z.string().optional(),
  /** Seconds the clip lasts; filled in by the voice step. */
  audioSeconds: z.number().positive().optional(),
  voiceTag: z.string().optional(),
  /** Changes the on-stage prop from this beat on (needs a scene prop). */
  propState: z.enum(PROP_STATES).optional(),
});

export const sceneSchema = z.object({
  background: z.enum(BACKGROUNDS),
  /** Short stage direction shown nowhere; helps the writer and reviewer. */
  note: z.string().optional(),
  /** An object on stage the characters act on, e.g. the oven Pip repairs. */
  prop: z.object({kind: z.enum(PROP_KINDS), state: z.enum(PROP_STATES).default('normal')}).optional(),
  beats: z.array(beatSchema).min(1),
});

/** Set on "Ask Gizmo" episodes: the viewer comment the episode answers. */
export const askSchema = z.object({
  question: z.string().min(3).max(220),
  /** Commenter's public display name, shown on the comment bubble. */
  asker: z.string().min(1).max(60),
  commentId: z.string(),
  videoId: z.string().optional(),
});

export const episodeSchema = z.object({
  id: z.string().regex(/^ep\d{3,}$/),
  title: z.string().min(3).max(90),
  logline: z.string().min(10),
  hook: z.string().describe('What happens in the first 2 seconds'),
  scenes: z.array(sceneSchema).min(1).max(6),
  endCard: z.string().max(60).describe('One-line teaser for the next episode'),
  description: z.string().max(4500),
  tags: z.array(z.string()).max(15),
  ask: askSchema.optional(),
});

export type Ask = z.infer<typeof askSchema>;
export type Beat = z.infer<typeof beatSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type Episode = z.infer<typeof episodeSchema>;
export type CharacterId = (typeof CHARACTER_IDS)[number];
export type Emotion = (typeof EMOTIONS)[number];
export type Action = (typeof ACTIONS)[number];
export type PropKind = (typeof PROP_KINDS)[number];
export type PropState = (typeof PROP_STATES)[number];
