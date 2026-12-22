export const triggers = {
  start: ["When I start", "Set things up before playing.", ""],
  collision: ["When we touch", "other is the object that touched me.", "other"],
  tap: ["When I’m tapped", "Tap this picture in Play.", ""],
  key_press: ["When a key goes down", "Try Z or tap Z. The key is called action.", "key"],
  key_release: ["When a key goes up", "Run once when a button is released.", "key"],
  message: [
    "When I get a message",
    "Check the message name and use the value that came with it.",
    "message, value",
  ],
  second: ["Every second", "Make a countdown or a repeating surprise.", ""],
  screen_tap: ["Tap the screen", "Get pixel coordinates anywhere on the screen.", "x, y"],
  jump: ["When I jump", "Runs when the player leaves the ground.", ""],
  collect: ["When I collect", "other is the prize the player picked up.", "other"],
  update: ["Every game step", "Runs up to 60 times a second. Keep it short.", ""],
} as const;
export type Trigger = keyof typeof triggers;
