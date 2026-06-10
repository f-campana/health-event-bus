# AGENTS.md

## Project

Health Event Bus is a local-only TypeScript CLI for strict JSON event validation, redaction, CSV/JSONL export, and descriptive summaries for health-adjacent personal data workflows.

## Boundaries

- Do not add cloud, network sync, analytics beacons, or remote data fetching.
- Do not add diagnosis, treatment, causality, allergy/intolerance, or safety recommendations.
- Keep summaries descriptive. Counts and grouping are allowed; medical inference is not.
- Keep redaction conservative for direct identifiers, and preserve the `--strip-free-text` path for removing notes and other free text.

## Quality Gate

Run this before reporting a change complete:

```sh
npm run check
```

For CLI-facing changes, also smoke test the built binary against `fixtures/valid-events.json`.

## Git

Use short-lived branches from `main`. Prefer Conventional Commit messages such as `feat: add csv export` or `fix: reject remote source refs`.
