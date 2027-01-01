# Skatyng — Art Direction & Visual Bible (`v0.2.0`)

> **Target Aesthetic:** High-Detail Procedural PBR 3D Alpine Downhill (_Steep / Riders Republic_ alpine atmosphere paired with _Subway Surfers_ instant 3-lane arcade readability).

---

## 1. Visual Principles

1. **Realistic Procedural PBR Materials (Three.js r188):**
    - Replaced flat cel-shading with `MeshStandardMaterial` and `MeshPhysicalMaterial` (`clearcoat`, `metalness`, `roughness`) driven by cached procedural `CanvasTexture` generators in `shared/game/render/pbr-materials.ts`:
        - **Weathered Alpine Asphalt:** aggregate mineral speckles, subtle 3-lane tire wear tracks, transverse tar expansion seams, bump & roughness maps (turning glossy/reflective during Alpine Rain!).
        - **Wind-Swept Snow:** drift troughs + crystalline micro-sparkle bump map.
        - **Striated Alpine Granite:** layered rock fractures over high-subdivision displaced icosahedrons (`detail: 2`).
        - **Weathered Cedar Timber:** wood plank grain & seams for alpine chalets, ski gantries, and ramp supports.
        - **Reflective Hazard Stripes & Grip Tape:** crisp industrial yellow/black chevrons and fine silicon-carbide skateboard grip.
2. **AAA-Style Lighting, IBL & Shadows:**
    - **Procedural Alpine IBL (`PMREMGenerator`):** sky-to-snow studio dome with bright sun disc for authentic metallic & clearcoat reflections on trucks, helmets, vans, and gold coins.
    - **3-Point Lighting + `PCFSoftShadowMap`:** shadow-casting directional sun (`2048x2048` High-DPI / `1024x1024` standard), sky/snow `HemisphereLight`, cool valley rim fill, and `ACESFilmicToneMapping`.
3. **Dramatic `-30°` Downhill Plunge & Winding Mountain Curves:**
    - `worldRoot` is pitched at `-30°` while `backdropRoot` (sky dome, sun, clouds, distant craggy mountain ranges) remains upright in world space, creating a visceral downhill chute plunging into the valley below.
    - Wide **13.6 m** 3-lane highway (`3.6 m` lanes) fills ~90% of the lower viewport and bends continuously along multi-harmonic mountain switchbacks (`road-curve.ts`) with subtle camera banking.
4. **Instant Gameplay Readability (Color-Coded Silhouettes):**
    - **Low Barriers:** Steel A-frame + reflective yellow/black chevron board + glowing red warning beacons.
    - **Ski Gantries:** Timber/steel posts + bold alpine red/white downward chevron beam + snow-capped roof.
    - **Launch Ramps:** Unmistakable glowing **neon-lime side rails**, upward glowing yellow chevron arrows, and flush top launch lip directly mating onto van roofs.
    - **Mountain Vans:** Clearcoat metallic paint (`#0284c7`, `#dc2626`, `#2563eb`, `#d97706`), white roof with amber traction deck pad, roof rack, tinted glass, alloy wheels, and LED brake lights.
    - **Dynamic Weather & Wildlife (`weather.ts`):** 15–30s random cycles of _Sunny_, _Cloudy_ (appearing/disappearing sun), _Snowfall_ (320 snowflakes), and _Alpine Rain_ (300 rain streaks + wet reflective tarmac), plus animated flocks of 3D alpine birds.

---

## 2. Biome Color Script

| Biome               | Distance Range  | Sky Zenith | Horizon / Fog | Cliff Accent               | Foliage / Props                        |
| ------------------- | --------------- | ---------- | ------------- | -------------------------- | -------------------------------------- |
| **Alpine Summit**   | `0 – 600 m`     | `#2692ff`  | `#a6e3ff`     | `#6f86a8` + snow `#f8fbff` | Deep alpine pine `#1b998b`             |
| **Pine Ridge**      | `600 – 1400 m`  | `#1d9bf0`  | `#baf2e6`     | `#8d6e63`                  | Emerald & lime pines `#2b9348`         |
| **Sunset Canyon**   | `1400 – 2400 m` | `#6c42d9`  | `#ff9a76`     | `#d95d39`                  | Warm golden-olive pines `#709731`      |
| **Twilight Valley** | `2400 m+`       | `#18194a`  | `#6b3fa0`     | `#41326e`                  | Electric teal & cyan accents `#00bbf9` |

---

## 3. UI & HUD Styling (Tailwind CSS v4)

- **Crisp Arcade Glass Pills:** High-contrast dark translucent pills, tabular numerals (`tabular-nums`), Everest altitude (`EVEREST ALT 8,849 m`), active weather badge, live version badge (`v0.2.0`), Fullscreen (`F11`) controls, GitHub link, Upgrades shop, and optional `EXPERT BOT PLAYING` badge.
- **Uncluttered Play Space:** Center 70% of the viewport stays completely open for high-speed obstacle reading.
