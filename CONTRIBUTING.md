# From a change to a playable preview

1. Fetch origin. Branch as `studio/<topic>` from `origin/main` or the parent branch. Keep each diff independently testable. Use an ordinary merge commit to retain ancestry.
2. Run the README checks. Describe the changed behavior, parent PR, exact verification, device evidence and remaining risks. Push and use `gh pr create --base <parent> --head studio/<topic>`. Keep incomplete work in draft.
3. Studio builds the proposed merge, tests that build, then hands only the static artifact to the Pages job. Find the deployment URL under **Dev** on the PR or in the job summary. Check the feature there. Every PR gets a branch named `pr-N`. Merges refresh `studio-dev`. Each origin has separate IndexedDB storage, so use the stable alias for longer-lived projects and export backups.
4. Queue the exact reviewed head from its checkout with `npm run queue -- N "$(git rev-parse HEAD)"`. This repository uses an agent-run serial queue with authenticated GitHub CLI. Keep it running to completion. It waits for the matching Studio run on the current base, successful check and pages jobs, clean mergeability and no failing additional checks or statuses. It supplies the expected SHA to GitHub. It exits on failed checks, a changed head or timeout. Inspect failures before requeueing. Only run one merge at a time. This is workflow automation, not server-enforced branch protection.
5. After the parent merges, retarget its children to main with `gh pr edit N --base main` if necessary. Merge the latest origin/main into each child and push to trigger fresh checks. Recheck its diff, deployment and SHA before queueing. Never merge a child into an unmerged parent. Leave higher levels of the stack on their immediate parent. Resolve conflicts without force pushing over someone else's changes.

## Pages setup

Use a trusted private repository. Review workflow changes before giving anyone write access. Never run fork code in a privileged workflow. The deployment job skips forks, uses the GitHub environment **Dev** and does not check out the PR. Its only input from the build is static site content. No secrets belong in client code.

| Dev binding              | Purpose                                                                |
| ------------------------ | ---------------------------------------------------------------------- |
| CLOUDFLARE_APP_ID        | Cloudflare account ID, as a secret or variable                         |
| CLOUDFLARE_API_KEY       | Secret containing an API token scoped to Pages Edit on that account    |
| CLOUDFLARE_PAGES_PROJECT | Optional variable for the Pages project name. Defaults to game-creator |

The workflow also accepts the standard secret name `CLOUDFLARE_API_TOKEN`. A global API key and a Pages project ID are different credentials. The workflow creates a missing Pages project only on a confirmed project-not-found response. It leaves the production branch alone. Check the project name and scope before deploying. Preview URLs may be public even for a private repo. Never embed private projects or personal data in sample files.

## Stable iPad release

The stable editor is [Game Studio](https://studio.game-creator-4gb.pages.dev/). Keep the same address for future releases so existing iPad saves remain accessible. Branch previews and automatic main deployments use separate origins. A release updates only the named Pages branch, leaving the production branch alone.

After checking the merged version on studio-dev, run `gh workflow run studio.yml --ref main -f publish_stable=true`. Verify the run succeeded at the intended commit. Compare index.html and sw.js with the tested assets and open the stable site. The editor should also reopen offline. No game data travels with a deployment. Have players back up their games in Files before switching sites.

## Restricted updates

An owner can be explicitly listed in the default branch ruleset and still see GitHub report a blocked state. After every other check passes, the queue recognizes the existing owner grant only for that owner's own PR, a single repository ruleset with restricted updates and no additional review or check requirements, and no outstanding changes requested. It never changes protections, uses an admin flag or force pushes. Unexpected rules require investigation. In a cloud checkout that tracks only HEAD, refresh main explicitly with `git fetch origin refs/heads/main:refs/remotes/origin/main` before updating a child.
