export const triggers = {
  start: ["When I start", "Set things up before playing.", ""],
  collision: [
    "When we touch",
    "Runs once when two objects first touch. self is me. other is the object I touched.",
    "other",
  ],
  tap: ["When I’m tapped", "Run when you tap or click this object.", ""],
  key_press: [
    "When a key goes down",
    'Runs once per press. The Z button sets key to "action".',
    "key",
  ],
  key_release: ["When a key goes up", "Run once when a button is released.", "key"],
  message: [
    "When I get a message",
    "message is the name sent with send or broadcast. value is the extra information.",
    "message, value",
  ],
  second: ["Every second", "Make a countdown or a repeating surprise.", ""],
  screen_tap: [
    "Tap the screen",
    "x counts pixels from the left. y counts pixels from the top.",
    "x, y",
  ],
  edge: [
    "When I reach an edge",
    "Drift tells you which level edge I reached. Check side for left, right, top or bottom.",
    "side",
  ],
  jump: ["When I jump", "Runs when the player leaves the ground.", ""],
  update: ["Every game step", "Runs up to 60 times a second. Keep it short.", ""],
} as const;
export type Trigger = keyof typeof triggers;
