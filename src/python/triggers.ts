export const triggers = {
  start: ["When I start", "Set the starting score or show a welcome message.", "self"],
  touch: ["Touches", "Pick up a coin or open a door when two objects meet.", "self, other"],
  timer: ["Timer", "End a power-up or reload a blaster when its timer runs out.", "self, timer"],
  every: ["Every", "Drop a new obstacle or give the player a point at regular intervals.", "self"],
  key_down: ["Key down", "Jump or fire once when a button goes down.", "self, key"],
  key_pressed: ["Key held", "Keep running or charging a shot while a button is held.", "self, key"],
  key_up: [
    "Key up",
    "Stop moving or release a charged shot when the button comes up.",
    "self, key",
  ],
  touch_wall: ["Touches wall", "Turn an enemy around when it hits a wall.", "self, side"],
  land: ["Lands", "Play a thud or kick up dust when a jump ends.", "self"],
  collision: [
    "When we touch",
    "Pick up a prize or take damage when two objects meet.",
    "self, other",
  ],
  tap: ["When I’m tapped", "Open a chest or choose a level by tapping this object.", "self"],
  key_press: ["When a key goes down", "Fire one shot for each button press.", "self, key"],
  key_release: ["When a key goes up", "Stop running when the player lets go.", "self, key"],
  message: [
    "When I get a message",
    "Open a gate when a switch sends a message.",
    "self, message, value",
  ],
  second: ["Every second", "Count down the seconds left in a race.", "self"],
  screen_tap: [
    "Tap the screen",
    "Place a flower or aim a shot wherever the player taps.",
    "self, x, y",
  ],
  edge: [
    "When I reach an edge",
    "Turn a drifting object around at the edge of the level.",
    "self, side",
  ],
  jump: ["When I jump", "Play a sound or change the player’s pose at takeoff.", "self"],
  update: [
    "Every game step",
    "Keep a pet beside the player or check for a win as the game runs.",
    "self",
  ],
} as const;
export type Trigger = keyof typeof triggers;
