---
name: skatyng-renderer
description: Guidance for maintaining Skatyng's Three.js r188 procedural PBR 3D visuals, 30-degree downhill slope camera, winding mountain curves, dynamic weather, and performance budget.
---

# Skatyng 3D PBR Renderer Skill

## When to Use

Use this skill whenever modifying `shared/game/render/` or `shared/styles/app.css`.

## Visual & Performance Standards

- **Procedural PBR Materials:** Use `shared/game/render/pbr-materials.ts` (`createStandardMaterial`, `createPhysicalMaterial`, cached `CanvasTexture` generators, `createAlpineEnvironmentMap`, `enableShadows`) with `ACESFilmicToneMapping` and `PCFSoftShadowMap`.
- **30° Downhill Slope & Winding Curves:** `worldRoot` is pitched at `-30°` (`ROAD_CONFIG.slopeDegrees`). Keep `environment.backdropRoot` attached directly to `scene` (non-tilted) so the alpine sky & valley horizon frame the steep plunge. Apply `sampleRoadCurve(threeZ, curvature)` from `road-curve.ts` to road segments, obstacles, coins, and power-ups.
- **Ramp Extrusion Orientation:** In `obstacle-meshes.ts`, `ExtrudeGeometry` rotated `+Math.PI / 2` around Y maps shape `-x` -> `+threeZ` (near skater, low entry `y = 0`) and `+x` -> `-threeZ` (far end, flush with van roof `y = 2.35`). Always visually verify ramp orientation in Chromium screenshots if editing ramp geometry.
- **Dynamic Weather & Wildlife:** `weather.ts` manages 15–30s cycles (Sunny, Cloudy, Snowfall, Rain) + flying 3D bird flocks using pooled `InstancedMesh` with zero per-frame allocations.
- **Visual Verification:** After visual changes, run `bun run build && bun run scripts/verify-browser.ts` and inspect `.screenshots/` to verify 0 console/WebGL errors and crisp framing.
