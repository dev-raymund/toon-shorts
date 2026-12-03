import {z} from 'zod';

/** Sukarap Squad: a Tagalog (Taglish) cartoon about seven trail-riding friends. Kept apart from Honest Toaster. */
export const RIDER_IDS = ['mon', 'jayr', 'mico', 'bebe', 'ivan', 'bheboy', 'ramil'] as const;
export const EMOTIONS = ['neutral', 'happy', 'smug', 'shocked', 'sad', 'angry'] as const;
export const ACTIONS = ['none', 'bounce', 'shake', 'jump', 'lean'] as const;
export const PLACES = ['trail', 'mudpit', 'carinderia', 'uphill', 'hilltop'] as const;
/** talk = riders standing by their bikes; ride = riding along the trail; climb/slide/summit = uphill attempt. */
export const SHOTS = ['talk', 'ride', 'climb', 'slide', 'summit'] as const;
export const SFX = ['engine', 'rev', 'stall', 'crash', 'whoosh', 'bark'] as const;

export const beatSchema = z.object({
  speaker: z.enum(RIDER_IDS),
  /** The spoken line, in Tagalog or Taglish. Shown as the main subtitle. */
  line: z.string().max(140),
  /** English translation shown small under the Tagalog subtitle. */
  en: z.string().max(160).optional(),
  emotion: z.enum(EMOTIONS).default('neutral'),
  action: z.enum(ACTIONS).default('none'),
  listenerEmotion: z.enum(EMOTIONS).default('neutral'),
  shot: z.enum(SHOTS).default('talk'),
  /** Who rides in a ride/climb shot (defaults to the speaker, who may be cheering off screen). */
  subject: z.enum(RIDER_IDS).optional(),
  sfx: z.enum(SFX).optional(),
  /** Big comic sound word, like BRAAAP! or BLAG! */
  boom: z.string().max(14).optional(),
  slowmo: z.boolean().default(false),
  /** Seconds for a beat with no line. */
  seconds: z.number().positive().max(6).optional(),
  audio: z.string().optional(),
  audioSeconds: z.number().positive().optional(),
});

export const sceneSchema = z.object({
  place: z.enum(PLACES),
  note: z.string().optional(),
  /** Riders on screen, left to right (1 to 3). Every speaker in the scene must be listed. */
  cast: z.array(z.enum(RIDER_IDS)).min(1).max(3),
  /** Riders covered in mud in this scene (after a crash). */
  muddy: z.array(z.enum(RIDER_IDS)).default([]),
  beats: z.array(beatSchema).min(1),
});

export const episodeSchema = z
  .object({
    id: z.string().regex(/^sk\d{3,}$/),
    title: z.string().min(3).max(60),
    logline: z.string().min(10),
    scenes: z.array(sceneSchema).min(1).max(5),
    endCard: z.string().max(60),
    description: z.string().max(4500),
    tags: z.array(z.string()).max(15),
  })
  .superRefine((ep, ctx) => {
    ep.scenes.forEach((s, i) =>
      s.beats.forEach((b) => {
        if (b.shot === 'talk' && !s.cast.includes(b.speaker)) ctx.addIssue({code: 'custom', message: `Scene ${i + 1}: ${b.speaker} speaks but is not in cast`});
      }),
    );
  });

export type Beat = z.infer<typeof beatSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type Episode = z.infer<typeof episodeSchema>;
export type RiderId = (typeof RIDER_IDS)[number];
export type Emotion = (typeof EMOTIONS)[number];
export type Action = (typeof ACTIONS)[number];
