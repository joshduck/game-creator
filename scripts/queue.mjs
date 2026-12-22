import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { gate } from "./gate.mjs";

const [, , number, sha] = process.argv;
if (!/^\d+$/.test(number) || !/^[a-f\d]{40}$/.test(sha))
  throw Error("Usage: npm run queue -- PR_NUMBER HEAD_SHA");
function api(path, ...args) {
  return JSON.parse(
    execFileSync("gh", ["api", `repos/joshduck/game-creator/${path}`, ...args], {
      encoding: "utf8",
    }),
  );
}
const path = `pulls/${number}`;
for (let attempt = 0; attempt < 90; attempt++) {
  const pr = api(path);
  const { workflow_runs } = api(`actions/runs?event=pull_request&head_sha=${sha}&per_page=100`);
  const run = workflow_runs.find(
    (r) =>
      r.path === ".github/workflows/studio.yml" &&
      r.pull_requests.some((p) => p.number === pr.number),
  );
  const { check_runs, total_count } = api(`commits/${sha}/check-runs?per_page=100`);
  if (total_count > 100) throw Error("Inspect additional checks manually");
  const decision = gate(pr, sha, check_runs, run);
  console.log(`#${number} ${sha.slice(0, 8)} ${decision}`);
  if (decision === "stop" || decision === "stacked") process.exit(1);
  if (decision === "merge") {
    const status = api(`commits/${sha}/status`);
    if (status.total_count && status.state !== "success")
      throw Error("Commit statuses are not green");
    if (api("branches/main").commit.sha !== pr.base.sha) throw Error("Base advanced");
    const result = api(
      `${path}/merge`,
      "--method",
      "PUT",
      "-f",
      "merge_method=merge",
      "-f",
      `sha=${sha}`,
    );
    if (!result.merged) throw Error(result.message);
    console.log(result.sha);
    process.exit(0);
  }
  await wait(10000);
}
throw Error("Timed out. Check the run and refresh the base before retrying.");
