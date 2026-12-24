/**
 * The kinds of story an episode can tell. The writer takes a different one each day, so two
 * episodes in a row never share the same shape. Every type is about Pip and Gizmo as friends;
 * an invention can appear, but it is never the point (except in "it-works").
 */
export const STORY_TYPE_IDS = ['kind-truth', 'secret', 'bet', 'literal', 'role-swap', 'favor', 'it-works', 'small-disaster'] as const;
export type StoryTypeId = (typeof STORY_TYPE_IDS)[number];

export type StoryType = {id: StoryTypeId; about: string; opening: string; turn: string; ending: string};

/** Order matters: the first type that was used longest ago (or never) goes next. */
export const STORY_TYPES: StoryType[] = [
  {
    id: 'small-disaster',
    about: 'An ordinary small problem hits both of them at once, and they get each other through it.',
    opening: 'Start in the middle of the problem. Something has already gone wrong.',
    turn: 'One of them admits something they were hiding: a fear, a mistake, or that they care.',
    ending: 'They stay stuck together, and one of them is happy about it.',
  },
  {
    id: 'secret',
    about: 'Pip has a secret and begs Gizmo, who cannot lie, to keep it.',
    opening: 'Pip asks Gizmo not to tell. The viewer learns the secret, or half of it, at once.',
    turn: 'Gizmo tries every honest way around the question and makes it worse.',
    ending: 'The truth comes out, and it is kinder or stranger than Pip feared.',
  },
  {
    id: 'bet',
    about: 'They make a silly bet or contest against each other.',
    opening: 'Open on the bet itself, with something funny at stake.',
    turn: 'The one who is winning starts to feel bad, or the one who is losing cheats badly.',
    ending: 'The loser gets what they really wanted.',
  },
  {
    id: 'literal',
    about: 'Pip uses an ordinary expression and Gizmo takes it exactly at its word.',
    opening: 'Open on the result of the misunderstanding, already on screen.',
    turn: 'Pip explains, and the explanation is taken literally too.',
    ending: "Gizmo's literal version turns out to be right, or better.",
  },
  {
    id: 'role-swap',
    about: 'They swap places: Gizmo is confident and careless, Pip has to be the careful, honest one.',
    opening: 'Gizmo opens the episode with a plan. Pip is the worried one.',
    turn: 'Each one finds out what the other puts up with every day.',
    ending: 'One of them says something true about the other that they never say.',
  },
  {
    id: 'favor',
    about: 'One of them needs something from the other and is embarrassed to ask.',
    opening: 'Open on a strange request with no explanation.',
    turn: 'The real reason comes out, and it is sweet or ridiculous.',
    ending: 'The favor is done in a way nobody expected.',
  },
  {
    id: 'kind-truth',
    about: 'Gizmo must tell a truth that could hurt Pip, and looks for a way to say it kindly.',
    opening: 'Pip asks a question that has no safe honest answer.',
    turn: 'Pip sees that Gizmo is struggling and guesses the wrong reason.',
    ending: 'The honest answer is better than the lie would have been.',
  },
  {
    id: 'it-works',
    about: "One of Pip's inventions works perfectly, and that is the problem.",
    opening: 'The invention already works on the first line.',
    turn: 'It does its job too well and gets between the two of them.',
    ending: 'They choose each other over the invention.',
  },
];

/** The type to use after these episodes: never used first, then the one used longest ago. */
export const nextStoryType = (used: (StoryTypeId | undefined)[]): StoryType =>
  STORY_TYPES.reduce((best, t) => (used.lastIndexOf(t.id) < used.lastIndexOf(best.id) ? t : best));
