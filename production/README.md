# Production releases

[Release Game Creator](https://github.com/joshduck/game-creator/actions/workflows/production.yml) promotes an existing tested candidate. The first promotion on gamecreator.joshduck.com is RC3 → v1. The older Cloudflare addresses keep their own numbering and storage.

## First production promotion

The approved build is [RC3](https://game-studio-rc-4gb.pages.dev/rc3/), source commit `ceb93912636c9b7302bef2971e293d1abbb49e0c`. Its ZIP has SHA-256 `ace0b314f195d571a3c3775c2339422249da46b764250e21ec6a75a827d36fd4`. The [full release check](https://github.com/joshduck/game-creator/actions/runs/52660999332) and [GitHub identity dry run](https://github.com/joshduck/game-creator/actions/runs/52672800630) passed. The dry run skipped AWS access and publication. No local build, previous chat files or temporary CI artifacts are needed.

1. Fetch main and check access to the AWS account serving the public joshduck.com zone. Confirm the caller identity, public zone delegation, records for gamecreator.joshduck.com and status of the `gamecreator-production` stack in us-east-1. If an existing stack is creating, wait for it. If complete, verify its outputs and skip bootstrap. Investigate failures or conflicting records before making changes.
2. For a new stack follow **First setup** below. If using AWS Core directly, mirror the checks in [bootstrap.sh](bootstrap.sh). Create the stack from [site.yml](site.yml) with the public hosted zone ID in `Zone`, `CAPABILITY_NAMED_IAM`, and `CreateGitHubProvider=yes` only when the GitHub OIDC provider is absent. Reuse a provider with the sts.amazonaws.com audience. A connector needs write access for provisioning. Never put access keys in chat, workflow inputs or the repository.
3. Verify the exact archive again before dispatch. From the repo root with Python 3 and authenticated GitHub CLI, run the following read-only check. If the digest differs, stop and confirm which RC3 to publish.

```sh
CANDIDATE=rc3 VERSION=v1 RUNNER_TEMP="$(mktemp -d)" python3 -I production/promote.py prepare
```

4. Check for a previous publication at `https://gamecreator.joshduck.com/v1/release.json`. If already live with the correct digest, verify it. Otherwise use the production workflow on main with candidate `rc3`, version `v1` and `check_only=false` after setup. Leave Cloudflare candidates and legacy editions unchanged.
5. Verify HTTPS, a 302 from the root to `/v1/` with `Cache-Control: no-store`, the receipt digest, a playable starter, and offline reopening in touch WebKit. Include the workflow run and permanent URL in the release report. Remind users to back up their games in Files on the old origin and import them on the new one.

## First setup

1. Use the AWS connection for the public joshduck.com hosted zone. With AWS CLI v2 and jq installed, run `production/bootstrap.sh` once. It verifies the public delegation and vacant hostname before creating the gamecreator-production stack in us-east-1. It uses the account’s GitHub OIDC provider if present. It needs Route 53, ACM, IAM, CloudFront (including Functions and KeyValueStore), CloudFormation and S3 provisioning access. The release role cannot provision infrastructure.
2. Check the stack events for certificate validation and DNS propagation. The root returns 503 until the first verified publication. AWS charges for storage, requests, DNS and data transfer may apply.
3. In GitHub, optionally set the Actions **variable** `AWS_PRODUCTION_ACCOUNT` to the AWS account number. Otherwise enter that 12-digit number in the release form. Workflow inputs are public. Never enter secrets. The production environment needs no keys. Limit deployments to the main branch in its settings for additional protection.
4. From Actions, choose **Release Game Creator**, branch **main**, candidate **rc3**, version **v1**. Keep **check_only** on to verify the candidate and actual GitHub identity without AWS access. Start a fresh run with **check_only** off to publish.

## Routine promotion

Build and test a candidate using the existing [candidate instructions](../CONTRIBUTING.md#numbered-ipad-releases). Choose the candidate and the next consecutive production number in the same GitHub workflow. For example, after v1, promote rc4 to v2. A candidate refresh never changes an existing production address. The workflow verifies the candidate against the live inventory, GitHub prerelease digest, source revision, successful owner release check and published index and offline worker. It uploads those exact files without executing candidate code.

The GitHub owner must start a fresh manual run on main. The runner checks account ID, initiating user, repository, workflow and branch, rejects reruns, and uses pinned actions and a 15-minute OIDC session. The AWS trust policy also pins the owner’s numeric ID, repository, immutable subject, production environment, main and reusable workflow. Preserve branch protection and owner control of main. Treat any change to workflow code, IAM trust, OIDC subject configuration or the owner’s account access as a security-sensitive change.

A private S3 bucket permits create-only writes. A receipt reserves each version before upload. The index goes last. All files are checked through HTTPS before the publisher conditionally updates the CloudFront pointer. The homepage sends an uncached 302. Open /v1/ directly to stay on v1. Verify the new home redirect, previous version, play and offline reopening. Back up in Files before changing domains. Browser storage belongs to the origin, so different versions under this hostname can see the same projects.

If a run stops, dispatch again with the same version and unchanged candidate. Identical stored files can be reused. A mismatched receipt or file stops publication. If the pointer changed but verification timed out, check the redirect and retry the same pair. For a regression, publish a known good candidate under the next number. Keep past addresses and their offline caches intact.

## Local checks

Run `python3 -B -m unittest discover -s production`, `node --test scripts/production.test.mjs`, `actionlint` and `cfn-lint -r us-east-1 -t production/site.yml`. AWS authorization and DNS routing require a connected account for end-to-end verification.

## Check the live site

After publishing, run `gh workflow run production-smoke.yml --ref main` or use `node production/smoke.mjs` with the repository dependencies and Playwright WebKit installed. This read-only check prints the latest receipt, checks redirects and v1 availability, then plays and stops a level online and after an offline reload in a fresh touch browser. It uses no AWS credentials. Physical iPad installation and backup checks remain separate.
