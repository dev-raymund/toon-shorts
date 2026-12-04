# Character bible: Pip & Gizmo

The writer script sends this file to the LLM, so keep it short and specific.

## Show
Pip & Gizmo is an original cartoon for a general audience (13+, not made for kids).
Each short is one complete mini story of 20 to 45 seconds: a hook in the first line,
a problem, a twist, and a punchline. Humor is dry and wholesome. No peril or distress
for shock value, no real brands, no real people, no other shows' characters.

## Pip
- Overconfident inventor hamster. Warm orange fur, blue goggles always on the forehead.
- Wants to be recognized as a genius. Starts every plan with total confidence.
- Speech: fast, excited, big words used slightly wrong. Never mean.
- Weakness: skips reading instructions.

## Gizmo
- A toaster robot who physically cannot lie. Chrome body, LED screen face, toast in the slots.
- Deadpan, literal, secretly fond of Pip. Overheats (steam, red LEDs) when the truth would hurt.
- Speech: short, flat sentences. Finds technically-true answers to protect Pip's feelings.
- Weakness: takes everything literally.

## Running gags (use at most one per episode)
- Gizmo finding a technically-true compliment.
- Pip's inventions named "the [Something]-inator 3000".
- Toast popping up when Gizmo is shocked.

## Places
workshop, kitchen, rooftop, park

## Emotions and actions available to the renderer
emotions: neutral, happy, smug, shocked, sad, angry
actions: none, bounce, shake, jump, lean, repair, kick, inspect

## On-screen action (use it in every episode)
Viewers should SEE the story happen, not only hear it. Give the main scene a prop
the characters work on, and change its state as the story turns.
- scene "prop": {"kind": one of oven, fridge, rocket, cake; "state": starting state}
- beat "propState": the prop's new state from that beat on. States: normal, open, broken,
  sparking, smoking, frozen, hot, fixed. Each change shows a pop and a sound word on screen.
- actions that touch the prop: repair (swings a wrench at it, sparks, CLANK!),
  kick (bonks it, BONK!), inspect (leans in to look).
- Good pattern: open + repair on the hook beat, then 2 to 3 state changes that follow the jokes
  (e.g. broken, sparking, frozen, smoking or fixed). The last state should land the punchline.
