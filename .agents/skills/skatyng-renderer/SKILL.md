---
name: skatyng-renderer
description: Guidance for maintaining Skatyng's colorful stylized Three.js r188 3D visuals, toon shaders, skater animation rig, and performance budget.
---

# Skatyng Colorful Stylized 3D Renderer Skill

## When to Use

Use this skill whenever modifying `src/game/render/` or `src/styles/app.css`.

## Visual & Performance Standards

- **Stylized Palette:** Use `createToonMaterial()` from `src/game/render/toon.ts` (shared 3-band `DataTexture` gradient map with `NearestFilter`) so every mesh shares consistent cel-shading.
- **Coordinate Mapping:** The skater remains anchored at Three.js `z = 0`. Render all world objects at `threeZ = -(entity.z - player.z)` so distant marathon runs never experience float32 precision jitter.
- **No Per-Frame Allocations:** Reuse module-level scratch `THREE.Vector3`, `THREE.Object3D`, and `THREE.Color` instances.
- **Clean Disposal:** When an entity leaves the scene or the renderer disposes, remove meshes cleanly and avoid leaking GPU buffers.
- **Visual Verification:** After significant visual changes, capture a live Chromium screenshot and inspect lighting, figure-ground contrast, and HUD overlap.
