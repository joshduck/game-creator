import assert from "node:assert/strict";
import test from "node:test";
import { gate, ownerMayUpdate } from "./gate.mjs";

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
test("requires green checks even for a named owner with update permission", () => {
  const blocked = { ...pr, mergeable: true, mergeable_state: "blocked" };
  assert.equal(gate(blocked, "abc", checks, run), "verify-permission");
  assert.equal(gate(blocked, "abc", [], run), "stop");
  assert.equal(gate(blocked, "abc", checks, { ...run, conclusion: "failure" }), "stop");
});
test("does not generalize owner permission to other actors or rules", () => {
  const user = { id: 12 };
  const pull = { user, base: { repo: { owner: user } } };
  const policy = {
    id: 5,
    bypass_actors: [{ actor_type: "User", actor_id: 12, bypass_mode: "always" }],
  };
  const update = { type: "update", ruleset_id: 5, ruleset_source_type: "Repository" };
  const review = {
    ...update,
    type: "pull_request",
    parameters: { required_approving_review_count: 0, allowed_merge_methods: ["merge"] },
  };
  const rules = [update, review];
  assert.equal(ownerMayUpdate(pull, user, rules, policy), true);
  assert.equal(ownerMayUpdate(pull, user, rules, { ...policy, bypass_actors: [] }), false);
  assert.equal(ownerMayUpdate(pull, { id: 42 }, rules, policy), false);
  assert.equal(
    ownerMayUpdate(pull, user, [...rules, { ...update, type: "required_status_checks" }], policy),
    false,
  );
  assert.equal(
    ownerMayUpdate(
      pull,
      user,
      [
        update,
        { ...review, parameters: { ...review.parameters, required_approving_review_count: 1 } },
      ],
      policy,
    ),
    false,
  );
});
