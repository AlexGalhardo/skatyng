# Skatyng — Project Standards & Coding Rules

1. **100% English Policy:** Every source file, identifier, comment, test, documentation file, UI label, and git commit message MUST be written in English.
2. **Indentation & Formatting:** Always use **1 tab = 4 spaces** (`.editorconfig` and `bunfig.toml`), LF line endings, and verify with `bun run fmt:check`.
3. **Bun 1.5 Native Toolchain First:** Use native `bun test`, `bun check`, `bun lint`, `bun fmt`, `bun build`, and `Bun.serve()`. Do NOT introduce Vite, Webpack, ESLint, Prettier, or Jest unless Bun natively lacks a capability.
4. **TypeScript 7.1 Strictness:** Keep `tsconfig.json` strictly typed (`strict: true`, `noUncheckedIndexedAccess: true`, `verbatimModuleSyntax: true`). Never use legacy removed TS options (`baseUrl`, `outFile`, `node10`).
5. **Pure Simulation Boundary:** Files under `src/game/simulation/` and `src/game/config/` MUST NOT import `three`, `window`, `document`, or Web Audio APIs. Keep simulation 100% deterministic and testable under `bun test`.
6. **Zero-Allocation Render Loop:** Never allocate `THREE.Vector3`, `THREE.Matrix4`, `THREE.Color`, geometries, or materials inside per-frame render callbacks. Pool particles and recycle environment segments.
7. **Solvability Guarantee:** Any new obstacle pattern added to `src/game/simulation/patterns.ts` MUST preserve at least one reachable safe maneuver path and pass `tests/solvability.test.ts`.
8. **Session Handoff Discipline:** Read `STATUS.md` and `docs/gdd.md` before starting work; update `STATUS.md`, `ROADMAP.md`, and `CHANGELOG.md` after significant milestones.
9. **Releases & Commits:** Follow Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `docs(scope): ...`), Keep a Changelog 1.1.0, and SemVer 2.0.0.
