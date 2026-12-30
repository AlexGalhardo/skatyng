# Skatyng — Verification & Release Workflow

Use this workflow before creating a commit or cutting a SemVer release.

## 1. Local Quality Gates (Bun 1.5 Native)

```bash
bun run fmt
bun run fmt:check
bun run lint
bun run check
bun test
bun run build
```

## 2. Live Browser Smoke Verification

1. Start the built preview server (`bun run preview`).
2. Launch headless Chromium against `http://127.0.0.1:4173` and verify:
    - Page loads cleanly with HTTP 200.
    - Zero uncaught page errors or console errors.
    - WebGL canvas renders at non-zero dimensions with visible colorful stylized mountain scene.
    - Starting a run, steering lanes, jumping, ducking, pausing, and viewing Run History work cleanly.

## 3. Documentation & SemVer Release

1. Update `ROADMAP.md` checklists and `STATUS.md` summary.
2. Move completed entries in `CHANGELOG.md` from `## [Unreleased]` under `## [X.Y.Z] - YYYY-MM-DD` with `### Added`, `### Changed`, `### Fixed`, `### Security` sections.
3. Bump `version` in `package.json`.
4. Commit with Conventional Commits (`feat(scope): ...`), create annotated git tag `vX.Y.Z`, and push commits + tags to `origin main`.
