# Skatyng — Art Direction & Visual Bible

> **Target Aesthetic:** Colorful Stylized 3D (_Subway Surfers_ meets sunny alpine downhill skateboarding).

---

## 1. Visual Principles

1. **Bold, Joyful Saturation:** High-value, clean hues inspired by arcade cartoon worlds. Avoid muddy realistic greys or dark gritty lighting.
2. **Instant Gameplay Readability (Figure-Ground Separation):**
    - **Road Asphalt:** Clean medium-cool slate (`#384152`) with crisp bright white lane dashes and vivid colored curbs so obstacles and golden coins pop immediately against the surface.
    - **Hazard Color Coding:**
        - Jumpable Low Barriers: High-vis **Safety Yellow (`#ffd43b`)** + charcoal stripes.
        - Duckable Overhead Gantries: **Alpine Red (`#ff5252`)** + crisp white chevron beams.
        - Launch Ramps: Glowing **Electric Lime-Yellow (`#d8f53b`)** chevron arrows.
        - Solid Vehicles (Vans): Saturated turquoise (`#22b8cf`), coral (`#ff6b6b`), or cobalt (`#4c6ef5`) bodies with cream roofs indicating rideable top surfaces.
        - Collectibles: Warm spinning **Gold (`#ffca28`)** coins with bright inner sparkle ring.
3. **Cel-Shaded Toon Lighting:**
    - All core 3D actors and props use `THREE.MeshToonMaterial` with a custom 3-tone crisp gradient texture (`NearestFilter`), lit by a bright directional alpine sun + warm-sky/cool-ground `HemisphereLight`.
    - Grounded dark translucent contact shadow ovals sit directly beneath the skater, vehicles, and barriers so jump height and landing alignment are effortlessly readable.
4. **Expressive Character Silhouette:**
    - Vibrant **Coral-Orange Hoodie**, crisp **Cyan Helmet**, **Yellow Backpack**, dark athletic pants, bright skate shoes, and a **Neon Teal & Yellow Deck** with bright orange urethane wheels.
    - Animated carving body lean, pumping arms, ollie kickflip board spin, compact aerodynamic downhill tuck, and celebratory glowing energy sphere when Shielded.

---

## 2. Biome Color Script

| Biome               | Distance Range  | Sky Zenith | Horizon / Fog | Cliff Accent               | Foliage / Props                              |
| ------------------- | --------------- | ---------- | ------------- | -------------------------- | -------------------------------------------- |
| **Alpine Summit**   | `0 – 600 m`     | `#2b95ff`  | `#a8e4ff`     | `#748cab` + snow `#f8fafc` | Deep alpine pine `#1f8a5b`                   |
| **Pine Ridge**      | `600 – 1400 m`  | `#1e90e6`  | `#b8f2e6`     | `#8d6e63`                  | Emerald & lime pines `#2b9348`               |
| **Sunset Canyon**   | `1400 – 2400 m` | `#7048e8`  | `#ff9e7d`     | `#d95d39`                  | Warm golden-olive pines `#5c8001`            |
| **Twilight Valley** | `2400 m+`       | `#1a1b4b`  | `#5f3dc4`     | `#3b2c66`                  | Electric teal & violet reflections `#20c997` |

---

## 3. UI & HUD Styling (Tailwind CSS v4)

- **Arcade Sticker Aesthetic:** Chunky rounded pills, crisp white/dark borders, subtle hard drop shadows (`shadow-[0_4px_0_rgba(15,23,42,0.45)]`), tabular numerals (`tabular-nums`) for jitter-free distance/score/speed readouts, and energetic bouncy button states.
- **Uncluttered Play Space:** Keep the center 70% of the viewport completely clear during active runs; anchor meters/score top-right, coins/biome top-left, active power-ups left rail, and shield charge / pause compactly at the edges.
