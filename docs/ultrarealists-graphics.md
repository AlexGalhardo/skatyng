# Skatyng — Photorealistic & Ultra-Realistic 3D Graphics Architecture Guide

> **Scope:** Technical paths, rendering architecture, asset pipelines, shader strategies, and performance budgets for evolving **Skatyng** from its current procedural PBR stylized look (`v0.3.0`, Three.js r188) toward **photorealistic, non-cartoon 3D graphics** across **Web**, **Desktop/Steam (Electrobun CEF)**, and **Android Mobile (Capacitor)**.

---

## 1. Current Baseline (`v0.3.0`) vs. Why It Still Reads as Stylized

Skatyng already has a clean, decoupled rendering layer (`shared/game/render/`) separated from the deterministic simulation (`shared/game/simulation/`):

- **What we already have:**
    - `THREE.ACESFilmicToneMapping`, `THREE.PCFSoftShadowMap`, `PMREMGenerator` sky IBL (`shared/game/render/pbr-materials.ts`).
    - Procedural 256×256 `CanvasTexture` maps for asphalt, snow, rock, and wood.
    - Biome-specific geometry swapping (`Alpine Snow`, `Amazon Rainforest`, `Pantanal Wetlands`, `Sertão Drought`) with wind-swaying props, drifting clouds, and biome birds.
- **Why it still looks "cartoon / stylized" today:**
    1. **Primitive geometry silhouettes:** Trees, canopies, bushes, logs, and rocks are built from `ConeGeometry`, `DodecahedronGeometry`, `CylinderGeometry`, and `BoxGeometry` with `flatShading: true`. The human eye immediately reads faceted primitives as stylized/low-poly.
    2. **Low-frequency procedural textures:** 256×256 canvas noise lacks micro-detail, real photographic albedo variation, true tangent-space **Normal Maps**, **Ambient Occlusion (AO)**, and **Roughness/Specular micro-variation**.
    3. **Single shadow frustum & synthetic IBL:** One directional shadow map stretches over a long downhill highway, softening contact shadows; the IBL comes from a simple gradient sphere rather than a real high-dynamic-range sky/landscape light probe (`.hdr`/`.exr`).
    4. **No post-processing:** Missing Screen-Space Ambient Occlusion (GTAO/N8AO), selective bloom on sun/water glints, velocity-aware motion blur, and per-biome filmic color grading LUTs.
    5. **Rigid skater rig:** Articulated primitive limbs read as toy-like compared to a skinned, motion-captured human skater `.glb` with fabric creases and natural carving posture.

---

## 2. Core Technical Pillars for Photorealistic Graphics in Three.js r188

### Pillar 1 — Photogrammetric Assets & GPU-Compressed PBR Pipelines (`glTF 2.0` + `KTX2` + `Meshopt`)

Switching from procedural primitives to real 3D meshes and scanned PBR materials is the **#1 highest-impact leap** toward photorealism.

- **Asset Format:** Binary `glTF 2.0` (`.glb`) compressed with **Meshopt (`EXT_meshopt_compression`)** or **Draco**, paired with **KTX2 / Basis Universal (`KHR_texture_basisu`)** GPU-compressed textures (UASTC for normal/roughness maps, ETC1S for albedo).
    - **Why KTX2 matters:** A 2K PNG takes ~16 MB uncompressed in GPU VRAM and stalls the main thread on decode. The same texture in KTX2 takes **~1.5–2.5 MB in VRAM** and uploads straight to the GPU in compressed form — critical for Web and Capacitor Android.
- **Full PBR Channel Packing (ORM):**
    - `map` (sRGB): Photographic albedo (diffuse color with lighting/shadows baked out).
    - `normalMap` (Linear, OpenGL Y+): Micro-surface cracks, bark ridges, asphalt aggregate, snow ripples.
    - `ormMap` (Linear, RGB channel-packed):
        - **R:** Ambient Occlusion (`aoMap`)
        - **G:** Roughness (`roughnessMap`)
        - **B:** Metalness (`metalnessMap`)
- **Free & Commercial Photogrammetry Sources:**
    - **Poly Haven (CC0):** 2K/4K HDRIs, scanned rocks, terrain, wood, asphalt, and foliage.
    - **AmbientCG (CC0):** Complete PBR material sets (cracked red Sertão clay, wet mossy bark, weathered asphalt, alpine snow, muddy marsh banks).
    - **Quixel Megascans / Fab:** Ultra-realistic fallen mossy logs, sandstone mesas, tropical fern cards, boulders, and tree trunks (export as LOD0–LOD2 `.glb`).
    - **Blender 4.x:** Decimate hero props to target triangle budgets, bake high-to-low normal/AO maps, and export packed `.glb` with `gltf-transform` CLI (`gltf-transform optimize --texture-compress ktx2`).

### Pillar 2 — Real HDRI Environment Maps, Atmospheric Sky & Cascaded Shadow Maps (CSM)

Lighting defines 70% of perceived realism:

1. **Per-Biome HDRI IBL (`.hdr` / `.exr`):**
    - Load lightweight 512×256 or 1024×512 `.hdr` sky probes via `RGBELoader` + `PMREMGenerator` (1 per biome, cached once on startup, ~300–500 KB each).
    - Provides realistic sky bounce, horizon tinting, and physically accurate specular reflections on wet rain asphalt, Pantanal floodwater, car glass, and metallic guardrails.
2. **Physically Based Atmospheric Sky (`THREE.Sky`):**
    - Replace the 2-color gradient `skyDomeMat` with Preetham/Hosek-Wilkie **Rayleigh + Mie scattering** driven by actual sun elevation, turbidity, and biome atmosphere parameters (dusty amber turbidity in Sertão, crisp low-turbidity cobalt on Everest).
3. **Cascaded Shadow Maps (`three-csm` / `CSM`):**
    - Split the camera frustum into **3 shadow cascades** (`0–18 m`, `18–55 m`, `55–160 m`):
        - Cascade 0 gives razor-sharp skateboard wheels, skater shoes, and barrier shadows right under the camera.
        - Cascades 1–2 cast long, clean shadows from distant Amazon trees, Sertão mesas, and overhead arches without shimmering or shadow acne.
4. **Height-Based Aerial Perspective Fog:**
    - Custom fog injection (`onBeforeCompile` or TSL) that blends distance fog with altitude (`worldPos.y`), creating realistic low-lying Pantanal marsh mist and dusty Sertão horizon haze while keeping the upper sky crisp.

### Pillar 3 — GPU-Driven Foliage, Instancing & Vertex Wind Shaders

To eliminate the "low-poly cone/sphere tree" look while keeping **60–120 FPS**:

- **Alpha-Tested PBR Leaf Cards + Cross-Card Grass/Reeds:**
    - Real-time photorealistic games (Forza, Riders Republic, Unreal demos) render trees as a solid photogrammetric trunk/branch mesh paired with **alpha-tested PBR leaf cards** (`alphaTest: 0.5`, `DoubleSide`, custom normal orientation, and warm **subsurface scattering / translucency** when backlit by the sun!).
- **Single-Draw-Call `InstancedMesh` Batches per Biome:**
    - Instead of adding 60 individual `THREE.Group` meshes per road segment, maintain pooled `InstancedMesh` buffers per prop archetype (e.g., `amazonCanopyInstanced`, `pantanalReedInstanced`, `sertaoCactusInstanced`, `everestPineInstanced`) and update only their `4×4` instance matrices as segments recycle.
- **GPU Vertex-Shader Wind (Zero CPU Overhead):**
    - Move our current CPU `swayTargets` loop into a vertex shader (`onBeforeCompile` or TSL):
        - Trunk bend (low frequency, weighted by `uv.y` / height above ground).
        - Leaf/frond flutter (high frequency, driven by world-space simplex noise gusts so visible waves of wind ripple across the Amazon canopy and Pantanal reeds!).

### Pillar 4 — Photorealistic Blueprint for All 4 Skatyng Biomes

| Biome                     | Terrain & Road Surface                                                                                                                    | Hero 3D Obstacles (`.glb` + PBR)                                                                                                                                          | Signature Atmospheric / Shader FX                                                                                                                                                                                     |
| :------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Alpine Snow (Everest)** | Weathered cracked mountain asphalt with slushy snow edges, snowdrifts with micro-sparkle glints (`clearcoat` + high-freq normal glitter). | Photoreal camper vans (baked AO, tinted interior glass, snow on hood), weathered steel W-beam guardrails, realistic ski gates, granite boulders with triplanar snow caps. | Crisp cold Rayleigh sky, blowing ground spindrift snow ribbons, breath vapor & icy wheel spray particles.                                                                                                             |
| **Amazon Rainforest**     | Damp dark jungle road with fallen wet leaves, rich mud shoulders, zero mountains — continuous multi-layer canopy wall to the horizon.     | Photoscanned fallen mossy rainforest trunks (flat bark/moss rideable top), hanging vine & branch arches with alpha-tested leaves, muddy moss boulders.                    | Volumetric sun shafts (god rays) piercing dense canopy, backlit leaf translucency, humid emerald distance mist, animated scarlet macaws.                                                                              |
| **Pantanal Wetlands**     | Raised earthen/asphalt causeway flanked by flooded marshland with zero mountains.                                                         | Wet weathered driftwood rafts/logs, mossy wooden boardwalk ramps, damp timber arches with hanging marsh moss, muddy reed boulders.                                        | **Realistic reflective water shader** (`THREE.Water` / dual scrolling normal maps + Fresnel sky reflection + shoreline ripples), textured `Victoria amazonica` lily pads, swaying cattail reeds, white tuiuiú herons. |
| **Sertão Drought**        | Sun-bleached dusty asphalt with red-ochre sand drifts, cracked dry clay shoulders in yellow/orange/red/brown.                             | Layered red sandstone mesa blocks (flat rideable top), dry cracked caatinga logs, natural terracotta rock arches, jagged red-ochre boulders.                              | Scorching golden-hour Mie sun glare, subtle screen-space heat-haze shimmer near the horizon, drifting dust motes, photoscanned mandacaru cacti.                                                                       |

### Pillar 5 — Realistic Skater Character & Board Fidelity

- Replace the primitive-limb rig in `shared/game/render/skater.ts` with a **skinned `.glb` character** (~8K–15K triangles, 1K KTX2 PBR textures: matte denim/cargo pants, technical windbreaker jacket, worn skate shoes, helmet/beanie).
- Drive animations via `THREE.AnimationMixer` with smooth `crossFadeTo(action, 0.14)`:
    - `downhill_stance` (base loop with knee absorption)
    - `carve_left` / `carve_right` (additive lean blend)
    - `ollie_jump` + `air_grab`
    - `aero_tuck` (low downhill speed tuck under arches)
    - `wipeout_stumble` / `ragdoll`
- Add procedural **wheel spin**, **truck lean** on lane carving, **urethane spark/dust/water-splash contact particles** matched to the active biome surface (snow spray, mud/water splash in Pantanal, ochre dust clouds in Sertão, wet leaf spray in Amazon).

### Pillar 6 — Cinematic Post-Processing Pipeline

Use **`postprocessing` (`pmndrs/postprocessing`)** on WebGL2 (which merges multiple effects into a single Uber-pass with minimal bandwidth) or native **Three.js `PostProcessing` (TSL)** on WebGPU:

1. **GTAO / N8AO (Ambient Occlusion):** Adds realistic dark contact grounding under skateboard wheels, fallen logs, rocks, and guardrails — instantly removing the "floating toy" look.
2. **Selective HDR Bloom (Mipmap Blur):** Soft glow only on pixels above luminance `1.0` (sun glare, water speculars, wet rain asphalt reflections, power-up cores).
3. **SMAA / TAA Anti-Aliasing:** Eliminates jagged edges on thin pine needles, power lines, and guardrails.
4. **Subtle Velocity Motion Blur & Radial Speed Vignette:** Activates gently above 80 km/h to sell the 30° downhill rush without hurting obstacle readability.
5. **Per-Biome Filmic Color Grading (3D LUT):** Subtle tone shifts (cool Fuji-like blues in Everest, rich Kodak greens in Amazon, warm teal-gold in Pantanal, cinematic desert amber/terracotta in Sertão).

---

## 3. Technical Paths Compared (Decision Matrix)

| Criterion                                           | **Path A: Three.js r188 WebGL2 Photoreal PBR** (`glTF` + `KTX2` + HDRI + CSM + `postprocessing`) | **Path B: Three.js `WebGPURenderer` + TSL Node Shaders**                                                 | **Path C: Native Engine Rewrite (Unreal Engine 5 / Godot 4.4)**   |
| :-------------------------------------------------- | :----------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------- |
| **Code Reuse (`shared/game/simulation/`, UI, Bot)** | **100%** (only upgrades `shared/game/render/`)                                                   | **100%** (renderer swap + TSL materials)                                                                 | 0% (full C++/GDScript rewrite)                                    |
| **Visual Fidelity Ceiling**                         | **High / Semi-Photoreal AAA Indie** (Riders Republic / Alto-realistic / Forza-lite)              | **Very High / Next-Gen Web & Steam** (compute grass, volumetric fog, TSL water)                          | **Maximum AAA Photorealism** (Nanite + Lumen)                     |
| **Browser + Steam + Android Compatibility**         | **100% Universal** (WebGL2 works on all browsers, Electrobun CEF, and Galaxy S20 FE Android)     | Good on Desktop CEF & modern Chrome/Safari; **WebGL2 fallback still required** for older Android/Firefox | Steam Desktop strong; Web export heavy/impractical; Android heavy |
| **Asset Size & Load Time**                          | ~25–60 MB total with KTX2 + Meshopt (lazy-loaded per biome)                                      | ~35–80 MB                                                                                                | 500 MB – 3 GB+                                                    |
| **Engineering Effort**                              | **2–4 weeks** (incremental, shippable per milestone)                                             | **4–6 weeks** (after Path A assets are ready)                                                            | 4–9 months                                                        |

### Recommended Decision

1. **Immediate Recommended Path (`v0.4.0` → `v0.5.0`): Path A (Three.js r188 Photoreal PBR + KTX2 + HDRI + CSM + `postprocessing`).**
    - Preserves **100%** of Skatyng's deterministic simulation, 31 automated tests, Everest AI bot, Web `/play`, Electrobun Desktop (`.dmg`/`.AppImage`/`.exe`), and Capacitor Android (`.apk`).
    - Every upgrade is **additive and reversible** inside `shared/game/render/`.
2. **Next-Gen Upgrade (`v0.6.0+`): Path B (`WebGPURenderer` + TSL with automatic WebGL2 fallback).**
    - Once the `.glb` + KTX2 + HDRI asset library from Path A is in place, switching the renderer backend to `THREE.WebGPURenderer` unlocks compute-driven foliage, real-time volumetric fog, and superior frame pacing on Steam Desktop while seamlessly falling back to WebGL2 on older mobile WebViews.

---

## 4. Scalable Graphics Quality Presets & Performance Budgets

Because Skatyng targets **Android mobile**, **browsers**, and **Steam Desktop**, photorealism MUST ship with a Settings quality selector (`Low` / `Medium` / `High` / `Ultra`):

| Setting                       | **Low** (Mobile / Android)            | **Medium** (Web Default) | **High** (Desktop Steam)  | **Ultra** (Dedicated GPU / WebGPU)     |
| :---------------------------- | :------------------------------------ | :----------------------- | :------------------------ | :------------------------------------- |
| **Target FPS**                | 60 FPS                                | 60 FPS                   | 60–120 FPS                | 120+ FPS                               |
| **Pixel Ratio (`dpr`)**       | `min(dpr, 1.25)`                      | `min(dpr, 1.5)`          | `min(dpr, 2.0)`           | Native `2.0`                           |
| **Texture Resolution (KTX2)** | 512px                                 | 1K (1024px)              | 2K (2048px)               | 2K–4K                                  |
| **Shadow Maps**               | 1× 1024px PCF                         | 2× CSM 1024px            | 3× CSM 2048px             | 3× CSM 2048px + PCSS soft              |
| **Pantanal Water**            | Animated normal + HDRI sky reflection | Dual-normal + Fresnel    | Planar reflection + foam  | Planar reflection + SSR + caustics     |
| **Post-Processing**           | ACES Tone Mapping only                | SMAA + Selective Bloom   | SMAA + GTAO + Bloom + LUT | TAA + GTAO + Bloom + Motion Blur + LUT |
| **Draw Calls Budget**         | < 90                                  | < 140                    | < 220                     | < 300                                  |
| **Triangle Budget (Visible)** | < 120K                                | < 300K                   | < 750K                    | < 1.5M                                 |

---

## 5. Phased Implementation Roadmap (Zero Disruption to Simulation)

1. **Phase 1 — Asset & Texture Pipeline (`shared/game/render/asset-loader.ts`):**
    - Integrate `GLTFLoader`, `KTX2Loader` (with Basis transcoder in `public/basis/`), `MeshoptDecoder`, and `RGBELoader`.
    - Add a `GraphicsQuality` setting (`low` | `medium` | `high` | `ultra`) persisted in `HistoryStore`.
2. **Phase 2 — Realistic Lighting, Sky & Terrain Materials:**
    - Replace synthetic sky dome with `THREE.Sky` + 4 per-biome `.hdr` environment probes.
    - Replace 256px procedural road/shoulder/rock textures with 1K/2K KTX2 PBR sets (Albedo + Normal + ORM).
    - Upgrade `SceneRenderer` directional light to 3-cascade `CSM`.
3. **Phase 3 — Photoreal Biome Props, Pantanal Water & GPU Wind:**
    - Swap primitive obstacles (`obstacle-meshes.ts`) and roadside flora (`environment.ts`) with LOD `.glb` assets (fallen mossy logs, sandstone mesas, mandacaru cacti, Amazon canopy leaf-card trees, Pantanal reeds & lily pads).
    - Upgrade Pantanal floodwater to a dual-normal Fresnel/reflective water shader.
    - Convert foliage wind sway to a GPU vertex shader with world-space gust noise.
4. **Phase 4 — Skinned Skater Character & Post-Processing:**
    - Replace primitive skater mesh (`skater.ts`) with a rigged `.glb` skater + `AnimationMixer` state machine.
    - Enable `pmndrs/postprocessing` (GTAO + Selective Bloom + SMAA + biome LUTs) gated by the `GraphicsQuality` preset.
5. **Phase 5 — Visual & Performance Verification:**
    - Extend `scripts/verify-browser.ts` to capture high-res screenshots across all 4 biomes (`0m`, `1050m`, `2050m`, `3050m`) and assert 0 WebGL/console errors + stable frame times.
