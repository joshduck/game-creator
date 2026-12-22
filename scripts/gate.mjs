// An agent queues exactly the revision it pushed. GitHub also checks the SHA
// atomically when accepting the merge.
export function gate(pr, expected, checks, run) {
  if (
    pr.state !== "open" ||
    pr.draft ||
    pr.head.sha !== expected ||
    pr.head.repo?.full_name !== pr.base.repo.full_name ||
    !pr.head.ref.startsWith("studio/")
  )
    return "stop";
  if (pr.base.ref !== "main") return "stacked";
  if (
    !run ||
    run.head_sha !== expected ||
    run.event !== "pull_request" ||
    !run.pull_requests.some((item) => item.number === pr.number && item.base.sha === pr.base.sha)
  )
    return "waiting";
  if (run.status !== "completed") return "waiting";
  if (run.conclusion !== "success" || pr.mergeable === false) return "stop";
  for (const name of ["check", "pages"]) {
    if (
      !checks.some(
        (check) =>
          check.name === name &&
          check.app?.slug === "github-actions" &&
          check.details_url?.includes(`/actions/runs/${run.id}/`) &&
          check.conclusion === "success",
      )
    )
      return "stop";
  }
  if (checks.some((check) => check.status !== "completed")) return "waiting";
  if (checks.some((check) => !["success", "neutral", "skipped"].includes(check.conclusion)))
    return "stop";
  if (pr.mergeable_state === "blocked" && pr.mergeable === true) return "verify-permission";
  return pr.mergeable_state === "clean" ? "merge" : "waiting";
}

// GitHub reports BLOCKED for "Restrict updates" even when the authenticated
// owner has been granted permission. Recognize only this specific rule shape.
// The same ordinary SHA-checked merge endpoint still makes the final decision.
export function ownerMayUpdate(pr, user, rules, policy) {
  if (!user.id || user.id !== pr.user.id || user.id !== pr.base.repo.owner.id) return false;
  if (
    !policy.bypass_actors?.some(
      (a) => a.actor_type === "User" && a.actor_id === user.id && a.bypass_mode === "always",
    )
  )
    return false;
  if (!rules.some((r) => r.type === "update") || !rules.some((r) => r.type === "pull_request"))
    return false;
  return rules.every((rule) => {
    if (rule.ruleset_source_type !== "Repository" || rule.ruleset_id !== policy.id) return false;
    if (["update", "deletion", "creation", "non_fast_forward"].includes(rule.type)) return true;
    const p = rule.parameters;
    return (
      rule.type === "pull_request" &&
      p?.required_approving_review_count === 0 &&
      !p.require_code_owner_review &&
      !p.require_last_push_approval &&
      !p.require_review_thread_resolution &&
      !p.required_reviewers?.length &&
      p.allowed_merge_methods?.includes("merge")
    );
  });
}
