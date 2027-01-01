# Skatyng — Project Standards & Coding Rules

1. **100% English Policy:** Every source file, identifier, comment, test, documentation file, UI label, and git commit message MUST be written in English.
2. **Indentation & Formatting:** Always use **1 tab = 4 spaces** (`.editorconfig` and `bunfig.toml`), LF line endings, and verify with `bun run fmt:check`.
3. **Bun >= 1.5.0 Native Toolchain First:** Use native `bun test`, `bun check`, `bun lint`, `bun fmt`, `bun build`, `bun run compile`, and `Bun.serve()`. Do NOT introduce Vite (except inside Astro `site/`), Webpack, ESLint, Prettier, or Jest.
4. **Monorepo Boundaries:**
    - Put all shared gameplay, rendering, UI, input, audio, and storage code in `shared/`.
    - Keep `shared/game/simulation/` and `shared/game/config/` 100% free of `three`, DOM, and Web Audio imports.
    - Keep platform-specific wrappers isolated in `web/`, `desktop/` (Electrobun + Steamworks + Inno Setup), `mobile/` (Capacitor Android), and `site/` (Astro 7.5.4).
5. **TypeScript 7.1 Strictness:** Keep `tsconfig.json` strictly typed (`strict: true`, `noUncheckedIndexedAccess: true`, `verbatimModuleSyntax: true`).
6. **Zero-Allocation Render Loop:** Never allocate `THREE.Vector3`, `THREE.Matrix4`, `THREE.Color`, geometries, or materials inside per-frame render callbacks. Pool particles/weather via `InstancedMesh` and recycle curved road segments.
7. **Solvability & Event Queue Invariants:**
    - Every pattern in `shared/game/simulation/patterns.ts` MUST pass `tests/solvability.test.ts` (1,000 seeds).
    - Never clear `this.pendingEvents` at the start of `SkatyngSimulation.step()` — always drain at the end so `queueAction()` events are delivered to audio and particle listeners.
8. **Git Hooks & CI Discipline:** Keep `.githooks/pre-commit` and `.githooks/pre-push` active (`bun run prepare`). Never push broken formatting, lint, types, or failing tests.
9. **Releases & Commits:** Follow Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `ci: ...`, `docs(scope): ...`), SemVer 2.0.0, release PR titles strictly formatted as `chore(release): vX.Y.Z`, and the clean `stuarty` release changelog standard: ONLY `### Added`, `### Changed`, `### Fixed`, `### Removed`, and `### Security` sections, with every bullet linking its microcommit (`- **scope:** Summary ([shortsha](https://github.com/AlexGalhardo/skatyng/commit/<fullsha>))`).
