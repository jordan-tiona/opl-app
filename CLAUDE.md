# CLAUDE.md

## Redesign rules

The frontend is being redesigned on the `redesign` branch. Every push to `main` automatically deploys both the live site and the demo.

- Redesign PRs always target `redesign`, never `main`.
- Never merge or push to `main`. Jordan does that.
- Never run `deploy.sh`, the Deploy workflow, or `start.ps1` with `-Prod` or `-ProdApi`.
- The redesign is frontend only, with no API or database changes.
- Each PR must pass typecheck, lint, unit tests, and `yarn e2e`. Run these in `opl-ui`:

  ```bash
  yarn typecheck && yarn lint && yarn test && yarn e2e
  ```
