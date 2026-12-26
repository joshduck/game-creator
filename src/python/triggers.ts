export const triggers = {
  start: ["When I start", "Set things up before playing.", "self"],
  touch: [
    "Touches",
    "Choose an object type. other is the instance that touched self.",
    "self, other",
  ],
  timer: ["Timer", "Run when my named timer finishes. Check timer for its name.", "self, timer"],
  every: ["Every", "Repeat after each interval in seconds.", "self"],
  key_down: ["Key down", "Once when a button goes down.", "self, key"],
  key_pressed: ["Key pressed", "Every update for each held button.", "self, key"],
  key_up: ["Key up", "Once when a button is released.", "self, key"],
  touch_wall: ["Touches wall", "When a wall stops me, side is left or right.", "self, side"],
  land: ["Lands", "Once when my feet land after falling.", "self"],
  collision: [
    "When we touch",
    "Runs once when two objects first touch. self is me. other is the object I touched.",
    "self, other",
  ],
  tap: ["When I’m tapped", "Run when you tap or click this object.", "self"],
  key_press: [
    "When a key goes down",
    'Runs once per press. Check key for "a", "b" or a direction.',
    "self, key",
  ],
  key_release: ["When a key goes up", "Run once when a button is released.", "self, key"],
  message: [
    "When I get a message",
    "Check message for the name sent by a timer or broadcast. value is None when no extra information was sent.",
    "self, message, value",
  ],
  second: ["Every second", "Make a countdown or a repeating surprise.", "self"],
  screen_tap: [
    "Tap the screen",
    "x counts pixels from the left. y counts pixels from the top.",
    "self, x, y",
  ],
  edge: [
    "When I reach an edge",
    "Drift tells you which level edge I reached. Check side for left, right, top or bottom.",
    "self, side",
  ],
  jump: ["When I jump", "Runs when the player leaves the ground.", "self"],
  update: ["Every game step", "Runs up to 60 times a second. Keep it short.", "self"],
} as const;
export type Trigger = keyof typeof triggers;
