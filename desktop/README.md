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

## Steamworks Integration

1. Place your Steamworks SDK redistributable (`steam_api64.dll`, `libsteam_api.dylib`, or `libsteam_api.so`) and `steam_appid.txt` inside `desktop/steam/`.
2. `src/bun/steamworks.ts` loads the library via `bun:ffi` automatically and falls back to offline desktop mode during local development.
