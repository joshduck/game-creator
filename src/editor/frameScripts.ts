export const firstFrame = `def on_start(self):
    self.go_to_frame(1)`;
export const keyFrames = `${firstFrame}

def on_key_pressed(self, key):
    if key == "right":
        self.go_to_frame(1)
    if key == "down":
        self.go_to_frame(2)
    if key == "left":
        self.go_to_frame(3)
    if key == "up":
        self.go_to_frame(4)`;
export const tapFrames = `${firstFrame}

def on_tap(self):
    if self.frame == self.frame_count:
        self.go_to_frame(1)
    else:
        self.go_to_frame(self.frame + 1)`;
