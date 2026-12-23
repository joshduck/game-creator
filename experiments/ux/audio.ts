import { Soundtrack as StudioSoundtrack } from "../../src/runtime/audio";

// A quick Stop can close the context while WebKit is still resuming it.
// Keep sound optional in the lab, including on devices with no audio output.
export class Soundtrack extends StudioSoundtrack {
  private starting = false;
  override async unlock() {
    if (this.starting || this.context?.state === "running") return;
    this.starting = true;
    try {
      this.context ??= new AudioContext();
      await this.context.resume();
    } catch {
      this.enabled = false;
    } finally {
      this.starting = false;
    }
  }
  override async dispose() {
    const context = this.context;
    this.context = undefined;
    if (!context || context.state === "closed") return;
    try {
      await context.close();
    } catch {
      // The browser may have already torn down an unavailable destination.
      this.enabled = false;
    }
  }
}
