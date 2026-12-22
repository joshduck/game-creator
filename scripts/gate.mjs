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
  return pr.mergeable_state === "clean" ? "merge" : "waiting";
}
