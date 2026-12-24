# Working on Game Studio

Use the existing checkout. Each cloud task is already isolated. Only create worktrees on explicit request. Read README.md and CONTRIBUTING.md before changing code.

## Design for the learner

- The primary designer is eleven, knows Scratch, and uses touch alone on an iPad. Keep the canvas large, labels short, touch controls at least 44 CSS pixels and every drag action available by tapping. Check landscape at 1024 × 768 and smaller. Preserve keyboard and pointer paths.
- Make an ordinary platformer playable entirely by configuring behaviors. Teach real Python with contextual recipes, event navigation and friendly errors. Do not introduce a block language.
- Use Game, Level and Object in the UI. Every placeable picture is an object. Show the scope of shared edits. Support undo and preserve work across playtests, errors and upgrades.
- Read docs/product.md and docs/architecture.md. Keep the creator independent of the demo theme. Use original or licensed assets and record their source.

## Build safely

- Keep Rust simulation independent of UI and browser APIs. Keep per-frame state out of React. Measure large, sparse worlds and crowded scenes before and after changing hot paths. Report hardware, workload and p95, including any missing device evidence.
- Keep user Python away from storage, secrets and network. A worker allows cancellation but is not a security boundary. Preserve a working Stop action. Never execute code from an imported project on open.
- Treat projects as valuable. Test migrations and recovery. Never silently reset a project, mutate its source while playing or send project content to analytics or third parties.
- Prefer a small working feature with tests. Update the docs when behavior or contracts change. Ask about material product, privacy and architecture changes. Resolve routine implementation details independently.

## Deliver

- One coherent change per PR. Branch from the nearest dependency, push and open a PR targeting it. No direct changes to main. Ordinary changes go through PR previews and the development site. Only publish a numbered edition when the owner explicitly requests a release. Never include credentials.
- Run the documented checks. Verify the actual Pages preview, provide a screenshot for UI changes, list test instructions and state the parent in the PR. Keep failed or unverified checks visible.
- Follow CONTRIBUTING.md to queue each ready revision automatically, oldest dependency first. A failed or absent preview blocks merging. Do not bypass gates or merge unrelated work.
