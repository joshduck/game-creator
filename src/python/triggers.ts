export const triggers = {
  start: ["When I start", "Set things up before playing.", ""],
  collision: ["When we touch", "Use other.name to find out what touched me.", "other"],
  tap: ["When I’m tapped", "Run when you tap or click this object.", ""],
  key_press: ["When a key goes down", 'Press or tap Z to set key to "action".', "key"],
  key_release: ["When a key goes up", "Run once when a button is released.", "key"],
  message: [
    "When I get a message",
    "Check the message name and use the value that came with it.",
    "message, value",
  ],
  second: ["Every second", "Make a countdown or a repeating surprise.", ""],
  screen_tap: ["Tap the screen", "x is how far across you tapped. y is how far down.", "x, y"],
  jump: ["When I jump", "Runs when the player leaves the ground.", ""],
  update: ["Every game step", "Runs up to 60 times a second. Keep it short.", ""],
} as const;
export type Trigger = keyof typeof triggers;
