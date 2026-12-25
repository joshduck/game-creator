import { effectsOf, roleOf, setParts, settingsOf } from "../editor/behaviors";
import type { Definition } from "../editor/model";
import { inspect } from "./inspect";
import { setting } from "./sheets";

// Convert a whole contact rule together. Stomping must take precedence over damage.
export function conversion(d: Definition, kind: "contact" | "movement") {
  const role = roleOf(d);
  const effects = effectsOf(d);
  const scan = inspect(d.code);
  if (scan.syntaxLine) return;
  let code = d.code;
  if (kind === "contact") {
    const args = effects.map((e) => JSON.stringify(e)).join(", ");
    code +=
      (code ? "\n\n" : "") +
      setting("touch") +
      "def on_touch(self, other):\n    if other is player:\n        self.apply_touch(" +
      args +
      ")";
  } else {
    const event = role === "Button" ? "tap" : "start";
    const args = settingsOf(d, role).map((k) => k + "=self." + k);
    const call =
      role === "Button"
        ? "game.load_level(self.target)"
        : role === "Label"
          ? "self.show_label(self.text)"
          : "self.start_motion(" + [JSON.stringify(role), ...args].join(", ") + ")";
    const existing = scan.handlers.find((h) => h.name === event);
    if (existing) {
      const pos = code.indexOf(":", existing.from);
      if (pos < 0 || !/^\s*(?:#.*)?$/.test(code.slice(pos + 1).split("\n")[0]!)) return;
      const body = code.indexOf("\n", pos) + 1;
      const indent = code.slice(body).match(/^[ \t]+/)?.[0] ?? "    ";
      code = code.slice(0, body) + indent + call + "\n" + code.slice(body);
    } else code += (code ? "\n\n" : "") + "def on_" + event + "(self):\n    " + call;
  }
  if (code.length > 100000) return;
  return (obj: Definition) => {
    if (kind === "contact") setParts(obj, role, []);
    else obj.scriptedRole = true;
    obj.code = code;
    delete obj.contact;
    delete obj.reward;
  };
}
