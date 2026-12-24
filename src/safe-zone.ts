/**
 * Where text and faces are safe in a 1080x1920 Short.
 *
 * - Bottom: the channel name, title, description and sound ticker cover roughly the
 *   lowest quarter of the frame on phones.
 * - Right: the like / comment / share / remix buttons run down the right edge.
 * - Sides: taller phones (19.5:9, 20:9) fill the screen and crop about 100px off each side.
 * - Top: the search / menu icons sit over the first ~200px.
 */
export const SAFE = {
  top: 200,
  bottom: 560,
  left: 130,
  right: 170,
} as const;
