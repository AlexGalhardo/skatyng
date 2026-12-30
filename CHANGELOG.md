# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-30

### Added

- **docs:** Add Game Design Document, web research report, brainstorming log, technical architecture, art direction guide, roadmap, status handoff, and AI agent guidelines
- **toolchain:** Configure Bun 1.5 native check, lint, fmt, test, and Tailwind CSS v4 production bundling with TypeScript 7.1 strict settings and 1-tab = 4-spaces `.editorconfig`
- **simulation:** Build deterministic 3-lane downhill skateboarding simulation with input buffering, ollies, aero tucks, air fast-fall slams, ramp-to-van-roof traversal, progressive speed curve, near-miss scoring, and 4 mountain descent biomes
- **patterns:** Add modular solvable obstacle and coin chunk generator verified across 1,000 deterministic seeds
- **powerups:** Implement Coin Magnet, 2x Score Multiplier, Air Springs, Crash Shield, Turbo Glide sky-boost, and coin-charged manual Board Shield
- **renderer:** Build colorful stylized Three.js r188 3D world with 3-band cel-shaded toon materials, articulated downhill skater rig, readable stylized obstacles, pooled particles, and infinite seeded procedural mountain terrain
- **input:** Add full Keyboard, Touch Swipe, and W3C Standard Gamepad support (PS4 DualShock 4, PS5 DualSense, Xbox, Switch Pro) with stick deadzone hysteresis and dual-rumble haptics
- **audio:** Add muted-by-default placeholder Web Audio synthetic SFX and procedural arcade songs ahead of planned ElevenLabs audio integration
- **ui:** Build Tailwind CSS v4 Main Menu, active downhill HUD, Pause overlay, Wipeout Summary, Settings modal, and persistent `localStorage` Run History (career stats + last 50 runs)
- **tests:** Add automated Bun test suites for simulation mechanics, procedural chunk solvability, infinite terrain generation, gamepad mapping, and history persistence, plus headless Chromium CDP visual verification script
