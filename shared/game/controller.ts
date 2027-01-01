import { UIManager } from "../ui/ui-manager.ts";
import { SoundEngine } from "./audio/sound-engine.ts";
import { SkatyngPlaytestBot } from "./bot/playtest-bot.ts";
import { PHYSICS_CONFIG } from "./config/constants.ts";
import type { UpgradeId } from "./config/upgrades.ts";
import { InputController } from "./input/input-controller.ts";
import { SceneRenderer } from "./render/scene-renderer.ts";
import { SkatyngSimulation } from "./simulation/engine.ts";
import type { PlayerActionInput, SimulationEvent, SimulationSnapshot } from "./simulation/types.ts";
import { HistoryStore, type PlayerSettings } from "./storage/history-store.ts";

export interface SkatyngDebugHandle {
	startRun: (seed?: number) => void;
	queueAction: (action: PlayerActionInput) => void;
	activatePowerUp: (kind: "magnet" | "multiplier" | "springs" | "shield" | "turbo") => void;
	getSnapshot: () => SimulationSnapshot;
	togglePause: () => void;
}

export class GameController {
	private readonly store: HistoryStore;
	private readonly simulation: SkatyngSimulation;
	private readonly renderer: SceneRenderer;
	private readonly audio: SoundEngine;
	private readonly ui: UIManager;
	private readonly input: InputController;

	private rafId: number | null = null;
	private lastFrameTime = 0;
	private accumulator = 0;
	private hitStopTimer = 0;
	private recordedCurrentCrash = false;
	private watchBotEnabled = false;
	private targetFps: 60 | 120 | 0 = 60;
	private fpsFrameCount = 0;
	private fpsLastSampleTime = 0;
	private expertBot: SkatyngPlaytestBot | null = null;

	public constructor(canvasContainer: HTMLElement, uiRoot: HTMLElement) {
		this.store = new HistoryStore();
		this.simulation = new SkatyngSimulation({
			personalBestDistance: this.store.getBestDistance(),
			upgrades: this.store.getUpgrades(),
		});
		this.renderer = new SceneRenderer(canvasContainer);
		this.audio = new SoundEngine();

		this.ui = new UIManager(uiRoot, {
			onStartRun: () => this.startRun(),
			onRestartRun: () => this.startRun(),
			onReturnToMenu: () => this.returnToMenu(),
			onTogglePause: () => this.togglePause(),
			onActivateShield: () => this.simulation.queueAction("shield"),
			onPurchaseUpgrade: (id: UpgradeId) => this.purchaseUpgrade(id),
			onUpdateSettings: (patch) => this.updateSettings(patch),
			onClearHistory: () => {
				this.store.clearHistory();
				this.simulation.setPersonalBestDistance(0);
				this.simulation.setUpgrades(this.store.getUpgrades());
				this.ui.syncProfile(this.store.getProfile());
			},
		});

		this.input = new InputController(canvasContainer, {
			getMode: () => this.simulation.getSnapshot().mode,
			onAction: (action) => this.simulation.queueAction(action),
			onPauseToggle: () => this.togglePause(),
			onPrimaryConfirm: () => this.startRun(),
			onToggleFullscreen: () => this.ui.toggleFullscreen(),
			onUserGesture: () => this.audio.unlock(),
			onGamepadStatusChange: (name) => this.ui.setGamepadStatus(name),
		});

		this.applySettings(this.store.getSettings());
		this.ui.syncProfile(this.store.getProfile());
		this.ui.update(this.simulation.getSnapshot());

		window.addEventListener("resize", this.handleResize);
		document.addEventListener("visibilitychange", this.handleVisibilityChange);

		// Expose a clean read/control hook for automated headless browser verification
		(window as unknown as { __SKATYNG__?: SkatyngDebugHandle }).__SKATYNG__ = {
			startRun: (seed) => this.startRun(seed),
			queueAction: (action) => this.simulation.queueAction(action),
			activatePowerUp: (kind) => this.simulation.activatePowerUp(kind),
			getSnapshot: () => this.simulation.getSnapshot(),
			togglePause: () => this.togglePause(),
		};
	}

	private applySettings(settings: Readonly<PlayerSettings>): void {
		this.audio.setPreferences(settings.sfxEnabled, settings.musicEnabled);
		this.renderer.setCameraShakeEnabled(settings.cameraShakeEnabled);
		this.renderer.applyGraphicsOptions({
			highQuality: settings.highQuality,
			graphicsPreset: settings.graphicsPreset,
			shadowsEnabled: settings.shadowsEnabled,
			bloomEnabled: settings.bloomEnabled,
			windEnabled: settings.windEnabled,
			weatherEffectsEnabled: settings.weatherEffectsEnabled,
		});
		this.targetFps = settings.targetFps;
		this.ui.setFpsCounterVisible(settings.showFpsCounter);
		this.watchBotEnabled = settings.watchBotEnabled;
		this.ui.setBotModeActive(this.watchBotEnabled);
		if (this.watchBotEnabled && !this.expertBot) {
			this.expertBot = new SkatyngPlaytestBot("expert", this.simulation.getSnapshot().seed);
		}
	}

	private updateSettings(patch: Partial<PlayerSettings>): void {
		const updated = this.store.updateSettings(patch);
		this.applySettings(updated);
		this.ui.syncProfile(this.store.getProfile());
	}

	private purchaseUpgrade(id: UpgradeId): void {
		const res = this.store.purchaseUpgrade(id);
		if (res.ok) {
			this.simulation.setUpgrades(this.store.getUpgrades());
			this.ui.syncProfile(this.store.getProfile());
		}
	}

	public startRun(seed?: number): void {
		this.audio.unlock();
		this.recordedCurrentCrash = false;
		this.hitStopTimer = 0;
		this.accumulator = 0;
		this.simulation.setPersonalBestDistance(this.store.getBestDistance());
		this.simulation.setUpgrades(this.store.getUpgrades());
		this.simulation.startRun(seed);
		const snap = this.simulation.getSnapshot();
		this.expertBot = this.watchBotEnabled ? new SkatyngPlaytestBot("expert", snap.seed) : null;
		this.ui.setBotModeActive(this.watchBotEnabled);
		this.ui.update(snap, this.renderer.getWeatherLabel());
	}

	public returnToMenu(): void {
		this.recordedCurrentCrash = false;
		this.hitStopTimer = 0;
		this.simulation.returnToMenu();
		this.ui.syncProfile(this.store.getProfile());
		this.ui.update(this.simulation.getSnapshot());
	}

	public togglePause(): void {
		this.simulation.togglePause();
		this.ui.update(this.simulation.getSnapshot());
	}

	public start(): void {
		if (this.rafId !== null) {
			return;
		}
		this.lastFrameTime = performance.now();
		this.fpsLastSampleTime = this.lastFrameTime;
		this.fpsFrameCount = 0;
		this.rafId = window.requestAnimationFrame(this.loop);
	}

	private loop = (now: number): void => {
		const elapsedMs = now - this.lastFrameTime;
		// Clean 60 / 120 FPS frame pacer (with 1.5 ms vsync tolerance so 60 Hz displays never skip frames)
		if (this.targetFps > 0) {
			const minFrameMs = 1000 / this.targetFps - 1.5;
			if (elapsedMs < minFrameMs) {
				this.rafId = window.requestAnimationFrame(this.loop);
				return;
			}
		}

		const rawDt = elapsedMs / 1000;
		this.lastFrameTime = now;
		const dt = Math.max(0, Math.min(rawDt, PHYSICS_CONFIG.maxFrameDeltaSeconds));

		this.fpsFrameCount += 1;
		if (now - this.fpsLastSampleTime >= 500) {
			const fps = Math.round((this.fpsFrameCount * 1000) / (now - this.fpsLastSampleTime));
			this.ui.updateFps(fps);
			this.fpsFrameCount = 0;
			this.fpsLastSampleTime = now;
		}

		this.input.pollGamepad();

		if (this.hitStopTimer > 0) {
			this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
			const snap = this.simulation.getSnapshot();
			this.renderer.render(snap, dt * 0.2);
			this.rafId = window.requestAnimationFrame(this.loop);
			return;
		}

		const events: SimulationEvent[] = [];
		this.accumulator += dt;
		const fixedStep = PHYSICS_CONFIG.fixedStepSeconds;
		while (this.accumulator >= fixedStep) {
			if (this.watchBotEnabled && this.expertBot) {
				const botAction = this.expertBot.decide(this.simulation.getSnapshot(), fixedStep);
				if (botAction) {
					this.simulation.queueAction(botAction);
				}
			}
			events.push(...this.simulation.step(fixedStep));
			this.accumulator -= fixedStep;
		}

		const snapshot = this.simulation.getSnapshot();

		if (events.length > 0) {
			this.renderer.triggerEvents(events);
			this.audio.handleEvents(events);
			this.ui.pushEvents(events);

			for (const event of events) {
				if (event.type === "crash") {
					this.hitStopTimer = 0.055;
					this.input.triggerRumble(260, 0.85, 0.55);
				} else if (event.type === "shield_break") {
					this.hitStopTimer = 0.055;
					this.input.triggerRumble(180, 0.65, 0.45);
				} else if (event.type === "land" && event.hardSlam) {
					this.input.triggerRumble(75, 0.35, 0.2);
				}
			}
		}

		if (snapshot.mode === "gameover" && snapshot.summary && !this.recordedCurrentCrash) {
			this.recordedCurrentCrash = true;
			this.store.recordRun(snapshot.summary);
			this.ui.syncProfile(this.store.getProfile());
		}

		this.audio.updateAmbience(snapshot.mode, snapshot.speed, snapshot.player.grounded, dt);
		this.renderer.render(snapshot, dt);
		this.ui.update(snapshot, this.renderer.getWeatherLabel());

		this.rafId = window.requestAnimationFrame(this.loop);
	};

	private handleResize = (): void => {
		this.renderer.resize();
	};

	private handleVisibilityChange = (): void => {
		if (document.hidden && this.simulation.getSnapshot().mode === "playing") {
			this.simulation.setPaused(true);
			this.ui.update(this.simulation.getSnapshot());
		}
	};

	public dispose(): void {
		if (this.rafId !== null) {
			window.cancelAnimationFrame(this.rafId);
			this.rafId = null;
		}
		window.removeEventListener("resize", this.handleResize);
		document.removeEventListener("visibilitychange", this.handleVisibilityChange);
		this.input.dispose();
		this.audio.dispose();
		this.renderer.dispose();
	}
}
