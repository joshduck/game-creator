import assert from "node:assert/strict";
import test from "node:test";
import { gate } from "./gate.mjs";

const repo = { full_name: "org/studio" };
const pr = {
  number: 1,
  head: { sha: "abc", ref: "studio/demo", repo },
  state: "open",
  base: { sha: "old", ref: "main", repo },
  mergeable_state: "clean",
};
const checks = ["check", "pages"].map((name) => ({
  name,
  status: "completed",
  app: { slug: "github-actions" },
  conclusion: "success",
  details_url: "https://github.com/org/studio/actions/runs/11/job/5",
}));
const run = {
  event: "pull_request",
  status: "completed",
  id: 11,
  conclusion: "success",
  head_sha: "abc",
  pull_requests: [{ number: 1, base: { sha: "old" } }],
};
test("merges a verified preview of the queued revision", () =>
  assert.equal(gate(pr, "abc", checks, run), "merge"));
test("blocks stale or foreign code and waits for parents", () => {
  assert.equal(gate(pr, "def", checks, run), "stop");
  assert.equal(gate({ ...pr, head: { ...pr.head, repo: null } }, "abc", checks, run), "stop");
  assert.equal(gate({ ...pr, draft: true }, "abc", checks, run), "stop");
  assert.equal(
    gate({ ...pr, base: { ...pr.base, ref: "studio/parent" } }, "abc", checks, run),
    "stacked",
  );
  assert.equal(gate({ ...pr, base: { ...pr.base, sha: "new" } }, "abc", checks, run), "waiting");
});
test("fails closed on absent or failed preview, failed extras and unrelated runs", () => {
  assert.equal(gate(pr, "abc", checks.slice(0, 1), run), "stop");
  assert.equal(
    gate(pr, "abc", [...checks, { status: "completed", conclusion: "failure" }], run),
    "stop",
  );
  assert.equal(gate(pr, "abc", checks, { ...run, id: 55 }), "stop");
  assert.equal(gate(pr, "abc", checks, { ...run, status: "in_progress" }), "waiting");
});
