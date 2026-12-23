export class Soundtrack {
  context?: AudioContext;
  enabled = true;
  unlock() {
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== "running" && this.context.state !== "closed") {
        // The device can deny playback or close the player during startup.
        // Leave the context available to retry on the next gesture.
        void this.context.resume().catch(() => {});
      }
    } catch {
      this.enabled = false;
    }
  }
  play(name: string, tick = 0) {
    const c = this.context;
    if (!this.enabled || !c || c.state !== "running") return;
    const track = [440, 554, 659, 880, 740, 659, 554, 494, 370, 440, 554, 659, 554, 494, 440, 330];
    const music = name === "music";
    const f = music
      ? (track[Math.floor(tick / 24) % track.length] ?? 440)
      : name === "hurt"
        ? 160
        : name === "jump"
          ? 360
          : name === "win"
            ? 880
            : 660;
    const gain = c.createGain(),
      osc = c.createOscillator();
    const now = c.currentTime;
    osc.type = music ? "sine" : "triangle";
    osc.frequency.value = f;
    osc.frequency.exponentialRampToValueAtTime(
      music ? f : f * (name === "hurt" ? 0.4 : 1.5),
      now + 0.09,
    );
    gain.gain.setValueAtTime(music ? 0.035 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (music ? 0.5 : 0.19));
    osc.connect(gain).connect(c.destination);
    osc.start();
    osc.stop(now + 0.55);
  }
  dispose() {
    const context = this.context;
    this.context = undefined;
    if (context && context.state !== "closed") void context.close().catch(() => {});
  }
}
