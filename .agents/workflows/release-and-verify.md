# Skatyng — Verification, CI/CD & Release Workflow

Use this workflow before creating a commit, opening a PR, or cutting a SemVer release.

## 1. Local Quality Gates (Bun >= 1.5.0 Native)

Git hooks (`.githooks/pre-commit` and `.githooks/pre-push`) are installed via `bun run prepare`:

```bash
bun run fmt
bun run verify          # fmt:check + lint + check + bun test + bun run build
bun run compile         # Standalone native binary at dist/skatyng
cd site && bun run build # Astro 7.5.4 GitHub Pages build
```

## 2. Live Browser Visual Audit & Gameplay Recording

```bash
bun run scripts/verify-browser.ts      # 0 console/page errors + 5 screenshots in .screenshots/
bun run scripts/record-bot-video.ts    # Records 60s Expert Bot MP4 in site/public/media/
```

## 3. Known Pitfalls & Lessons Learned (Do Not Repeat!)

1. **Simulation Event Queue:** Never reset `this.pendingEvents = []` at the start of `SkatyngSimulation.step()` — it silently drops `lane_switch`, `jump`, `duck`, and `shield_activate` events queued via `queueAction()`. Always drain at the end of `step()`.
2. **GitHub README Inline Media Limit:** GitHub's image proxy rejects animated GIFs > 10 MB and strips arbitrary `<video>` tags. Keep `site/public/media/expert-bot-gameplay.gif` under **8 MB** for guaranteed inline autoplay, paired with the full 60s MP4 inside `<details>`.
3. **GitHub Actions Android SDK (`ubuntu-latest`):** Do NOT use `android-actions/setup-android@v3` (it fails trying to install the removed `tools` package). Use the preinstalled `/usr/local/lib/android/sdk`, accept licenses via `sdkmanager --licenses`, and run `./gradlew assembleDebug --no-daemon`.
4. **GitHub Actions Inno Setup (`windows-latest`):** Do NOT hardcode `C:\Program Files (x86)\Inno Setup 7\ISCC.exe`; dynamically search `C:\Program Files (x86)\Inno Setup *` and `C:\Program Files\Inno Setup *` after installing Inno Setup.
5. **Ramp Extrusion Geometry:** Always verify `getRampGeometry()` places the low entry (`y = 0`) at `+threeZ` (facing the skater) and high exit (`y = 2.35`) at `-threeZ` (flush with the van roof).

## 4. Release Checklist & Changelog Standard

Every GitHub Release and `CHANGELOG.md` entry MUST follow the clean `stuarty` release format:

- Release title is the exact SemVer tag (`vX.Y.Z`).
- Use **ONLY** these 5 headings (omit empty sections): `### Added`, `### Changed`, `### Fixed`, `### Removed`, `### Security`.
- Format every bullet cleanly with bold scope and linked full-SHA microcommit:
  `- **scope:** Concise description ([shortsha](https://github.com/AlexGalhardo/skatyng/commit/<fullsha>))`

1. Update `STATUS.md`, `ROADMAP.md`, `CHANGELOG.md`, and `package.json` version.
2. Push to `release/X.Y.Z` branch and open a Pull Request to `main` with the exact title format: `chore(release): vX.Y.Z`.
3. Verify **all** GitHub Actions checks (`CI Verify`, `Windows Installer`, `macOS Disk Image (.dmg)`, `Linux AppImage (.AppImage)`, `Android APK`) are 100% green before merging.
4. Merge PR, tag `vX.Y.Z`, publish the GitHub Release with clean linked-microcommit changelog notes + downloadable binaries (Windows `.exe`, macOS `.dmg`, Linux `.AppImage`, Android `.apk`), and verify `.github/workflows/pages.yml` deploys `site/` + `/play/` to `https://alexgalhardo.github.io/skatyng`.
