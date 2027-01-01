# Skatyng Desktop + Steam (Electrobun)

Native desktop build for **macOS, Windows 10/11, and Linux (Steam Deck)** powered by [Electrobun](https://electrobun.dev/) in **CEF mode** (`renderer: "cef"`) with a Bun FFI Steamworks bridge (`src/bun/steamworks.ts`).

## Quick Start

```bash
cd desktop
bun install
bun run dev
```

## Production Build (macOS / Windows / Linux)

```bash
cd desktop
bun run build:stable
```

## Release Installers (`.dmg`, `.AppImage`, `.exe`)

- **macOS (`.dmg`):** `cd desktop && bun run package:macos` -> `desktop/build/installer/Skatyng-<version>-macos-<arch>.dmg`
- **Linux (`.AppImage`):** `cd desktop && bun run package:linux` -> `desktop/build/installer/Skatyng-<version>-linux-<arch>.AppImage`
- **Windows (`.exe`):** Inno Setup 7.1.1 via `ISCC.exe desktop\installer\skatyng.iss` -> `desktop/build/installer/Skatyng-<version>-Setup.exe`

## Steamworks Integration

1. Place your Steamworks SDK redistributable (`steam_api64.dll`, `libsteam_api.dylib`, or `libsteam_api.so`) and `steam_appid.txt` inside `desktop/steam/`.
2. `src/bun/steamworks.ts` loads the library via `bun:ffi` automatically and falls back to offline desktop mode during local development.
