# From a change to a playable preview

1. Fetch origin. Branch as `studio/<topic>` from `origin/main` or the parent branch. Keep each diff independently testable. Use an ordinary merge commit to retain ancestry.
2. Run the README checks. Describe the changed behavior, parent PR, exact verification, device evidence and remaining risks. Push and use `gh pr create --base <parent> --head studio/<topic>`. Keep incomplete work in draft.
3. Studio builds the proposed merge, tests that build, then hands only the static artifact to the Pages job. Find the deployment URL under **Dev** on the PR or in the job summary. Check the feature there. Every PR gets a branch named `pr-N`. Merges refresh `studio-dev`. Each origin has separate IndexedDB storage, so use the stable alias for longer-lived projects and export backups.
4. Queue the exact reviewed head from its checkout with `npm run queue -- N "$(git rev-parse HEAD)"`. This repository uses an agent-run serial queue with authenticated GitHub CLI. Keep it running to completion. It waits for the matching Studio run on the current base, successful check and pages jobs, clean mergeability and no failing additional checks or statuses. It supplies the expected SHA to GitHub. It exits on failed checks, a changed head or timeout. Inspect failures before requeueing. Only run one merge at a time. This is workflow automation, not server-enforced branch protection.
5. After the parent merges, retarget its children to main with `gh pr edit N --base main` if necessary. Merge the latest origin/main into each child and push to trigger fresh checks. Recheck its diff, deployment and SHA before queueing. Never merge a child into an unmerged parent. Leave higher levels of the stack on their immediate parent. Resolve conflicts without force pushing over someone else's changes.

## Preview costs

| When                         | Local command                                                                                  | GitHub                                                                                                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Designing                    | `npm run quick` or `npm run focus -- tests/tiles.spec.ts -g 'paint order'`                     | No push needed                                                                                                                                           |
| Feature PR                   | Run the affected cases, including touch for iPad changes. Run `npm run rust` for engine edits. | Lint, Node tests, type checking, production build and three Chrome smoke tests                                                                           |
| Combined stack               | `npm run stack` or `npm run integration` on a fresh production build                           | Name only the final branch `studio/stack-<topic>`. When it targets main, Rust and the combined desktop and touch checks replace the ordinary smoke step. |
| Release candidate or edition | `npm run check` for a local rehearsal                                                          | Run `gh workflow run studio.yml --ref main` for all Chromium and WebKit tests plus Rust, native and iOS builds.                                          |

Use the fast path for each iteration. The dev server has no offline worker or bundled UX labs. For production-only tests, run `npm run build` then `npm run e2e -- tests/portable.spec.ts`. Use Playwright tags `@quick`, `@smoke` and `@stack` on representative tests. Integration includes smoke cases. Use `--list` to inspect a selection.

For a stack, follow step 5 and push after retargeting. This runs integration once against the combined changes before merging the tip. Earlier PRs can already be on main if that check fails. A single high-risk PR can use the same branch prefix. Main pushes refresh the development site with ordinary smoke checks. A stack preview cannot qualify an edition. Manual release verification does not publish a version.

## Pages setup

Treat pull requests as untrusted. Review workflow changes before giving anyone write access. Never run fork code in a privileged workflow. The deployment job skips forks, uses the GitHub environment **Dev** and does not check out the PR. Its only input from the build is static site content. No secrets belong in client code.

Wrangler and its dependencies are locked in `.github/publisher`. After upgrading, run
`git hash-object .github/publisher/package.json .github/publisher/package-lock.json`
and update the two corresponding blob IDs in `studio.yml`. The Pages job retrieves
only these pinned files and checks their IDs before installation.

| Dev binding              | Purpose                                                                |
| ------------------------ | ---------------------------------------------------------------------- |
| CLOUDFLARE_APP_ID        | Cloudflare account ID, as a secret or variable                         |
| CLOUDFLARE_API_KEY       | Secret containing an API token scoped to Pages Edit on that account    |
| CLOUDFLARE_PAGES_PROJECT | Optional variable for the Pages project name. Defaults to game-creator |

The workflow also accepts the standard secret name `CLOUDFLARE_API_TOKEN`. A global API key and a Pages project ID are different credentials. The workflow creates a missing Pages project only on a confirmed project-not-found response. It leaves the production branch alone. Check the project name and scope before deploying. Preview URLs may be public even for a private repo. Never embed private projects or personal data in sample files.

## Numbered iPad releases

For gamecreator.joshduck.com, [promote a tested candidate to production](production/README.md). The Pages instructions below cover candidate creation and legacy Pages editions. Publishing a candidate alone never moves the production homepage.

Only run the edition workflow on an explicit release request. Routine PR and main previews do not publish numbered editions. Once an edition exists, use the versioned production link for new installations. The [original iPad address](https://studio.game-creator-4gb.pages.dev/) stays on v1, including the scrolling fix. Keep the same icon for access to its existing local saves.

For a requested **release candidate**, follow the same checks below with `gh workflow run edition.yml --ref main -f version=rc1`, then rc2 and so on. Candidates use GitHub prereleases and a separate Pages project, `game-studio-rc-4gb`. The numbered links stay pinned by default. Only when the owner explicitly requests replacement of the latest candidate, run the full check on main, verify the current candidate archive against the live editions.json digest and pass that digest as `-f replace_candidate_sha256=<digest>` alongside the same candidate number. The URL stays the same. The new ZIP has its own digest-suffixed prerelease tag and the original archive remains available. Future builds select the archive matching the live inventory. Final editions cannot be replaced. Candidates leave the original iPad link and final editions untouched. Transfer projects using Files because each site has separate browser storage.

1. Run the full release check above. Verify its success, the studio-dev URL and the browser checks at the exact commit. Within the three-day lifetime of the tested artifact, run `gh workflow run edition.yml --ref main -f version=v1` for the first release. Use v2, v3 and so on for subsequent releases. If the build artifact has expired, repeat the full release check first.
2. The release workflow runs only from main. It uses the tested main site, excludes the UX labs, records the source commit in the studio-vN tag and saves the editor ZIP in a GitHub release. It retrieves each earlier ZIP, verifies the GitHub digest, checks the live editions.json inventory and refuses to replace or omit a version. Never retag, overwrite or delete an edition. The workflow can retry the current edition from the same source after an interrupted publication.
3. A dedicated Pages project named game-studio-4gb serves every edition in its current production deployment. The original development project's production branch is untouched. Verify the edition link in the run summary online, then reopen it offline. Check an older version too. Each folder has its own manifest and offline cache. All versions on one origin share browser projects. Keep a backup before editing a project in a different edition.

Cloudflare [removes old deployments](https://developers.cloudflare.com/pages/platform/limits/#deployments) after 30 days outside the most recent 100, except for current production. Never hand out a deployment hash as a permanent address. The root of the new production site remains v1. Historical editions stay live because each production upload includes all of them. The release ZIPs provide an independent recovery source if the Pages project is damaged. The workflow refuses to publish a partial set or exceed the 20,000-file free plan limit.

The original studio address is a branch alias. The regular Pages workflow checks recent deployments and republishes the archived v1 if necessary to keep it within the retention window. This assumes deployments pass through this workflow. Manual deletion, account changes and outside deployments are beyond that protection. A different hostname has different local storage. Use Files → Back up all games before moving and Files → Import project to restore.

## Restricted updates

An owner can be explicitly listed in the default branch ruleset and still see GitHub report a blocked state. After every other check passes, the queue recognizes the existing owner grant only for that owner's own PR, a single repository ruleset with restricted updates and no additional review or check requirements, and no outstanding changes requested. It never changes protections, uses an admin flag or force pushes. Unexpected rules require investigation. In a cloud checkout that tracks only HEAD, refresh main explicitly with `git fetch origin refs/heads/main:refs/remotes/origin/main` before updating a child.
