# Character bible: Pip & Gizmo

The writer script sends this file to the LLM, so keep it short and specific.

## Show
Pip & Gizmo is an original cartoon for a general audience (13+, not made for kids).
Each short is one complete mini story of about 20 seconds: a hook in the first line,
a problem between the two friends, a turn, and an ending that surprises. The friendship is
the story; inventions are only something that happens around it. Humor is dry and warm. No peril or distress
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

## Between them
- Pip needs Gizmo's approval more than anyone else's, and would never admit it.
- Gizmo cannot lie, so when Gizmo says something kind, it is true. That is the heart of the show.
- They tease each other, but neither ever leaves the other alone with a problem.

## Worn-out jokes (do not use)
- An invention that fails while Gizmo reports the damage.
- Lines that open with "Behold", "Alert", "Warning", "Technically" or "Disaster".
- Names ending in "-inator 3000".
- Piles of technical words ("reverse velocity provides optimal aerodynamics"). Talk like friends.

## Places
workshop, kitchen, rooftop (always at night), park, and after dark: workshop-night, kitchen-night,
park-night. Pick the one that matches the time of day in the story.

## Emotions and actions available to the renderer
emotions: neutral, happy, smug, shocked, sad, angry
actions: none, bounce, shake, jump, lean, repair, kick, inspect

## On-screen action
Viewers should SEE the story happen, not only hear it. Let the characters react with their
bodies on most beats, and pick the action that fits the feeling.
- Both characters always stand on the ground, Pip on the left and Gizmo on the right, with the
  prop between them. Only write what this picture can show: nobody is under, inside, on top of
  or holding anything, nobody leaves, and no object appears that is not in the prop list.
- A scene can have a "prop": {"kind": one of oven, fridge, rocket, cake; "state": starting state}.
  Use one only when the story needs that object.
- beat "propState": the prop's new state from that beat on. States: normal, open, broken,
  sparking, smoking, frozen, hot, fixed. Each change shows a pop and a sound word on screen.
- actions that touch the prop: repair (swings a wrench at it), kick (bonks it), inspect (leans in).
- Never use repair, inspect and kick in that order, and don't end every episode on "lean".
