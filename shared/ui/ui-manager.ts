import pkg from "../../package.json";
import { UPGRADE_DEFINITIONS, getUpgradeCost, type UpgradeId } from "../game/config/upgrades.ts";

const APP_VERSION = `v${pkg.version}`;
import type {
	ActivePowerUp,
	PowerUpKind,
	SimulationEvent,
	SimulationSnapshot,
} from "../game/simulation/types.ts";
import type { PlayerProfile, PlayerSettings } from "../game/storage/history-store.ts";

export interface UICallbacks {
	onStartRun: () => void;
	onRestartRun: () => void;
	onReturnToMenu: () => void;
	onTogglePause: () => void;
	onActivateShield: () => void;
	onPurchaseUpgrade: (id: UpgradeId) => void;
	onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
	onClearHistory: () => void;
}

const POWERUP_META: Record<PowerUpKind, { label: string; colorClass: string; badge: string }> = {
	magnet: { label: "Coin Magnet", colorClass: "bg-rose-500", badge: "MAG" },
	multiplier: { label: "2x Multiplier", colorClass: "bg-amber-400", badge: "2X" },
	springs: { label: "Air Springs", colorClass: "bg-teal-400", badge: "AIR" },
	shield: { label: "Crash Shield", colorClass: "bg-sky-400", badge: "SHD" },
	turbo: { label: "Turbo Glide", colorClass: "bg-orange-500", badge: "JET" },
};

function formatDate(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) {
		return "-";
	}
	return d.toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

export class UIManager {
	private readonly root: HTMLElement;
	private readonly callbacks: UICallbacks;

	private hudEl!: HTMLElement;
	private menuEl!: HTMLElement;
	private pauseEl!: HTMLElement;
	private summaryEl!: HTMLElement;
	private historyModalEl!: HTMLElement;
	private upgradesModalEl!: HTMLElement;
	private settingsModalEl!: HTMLElement;
	private toastContainerEl!: HTMLElement;

	private hudDistanceEl!: HTMLElement;
	private hudScoreEl!: HTMLElement;
	private hudMultiplierEl!: HTMLElement;
	private hudBestEl!: HTMLElement;
	private hudCoinsEl!: HTMLElement;
	private hudSpeedEl!: HTMLElement;
	private hudBiomeEl!: HTMLElement;
	private hudElevationEl!: HTMLElement;
	private hudWeatherEl!: HTMLElement;
	private hudFpsEl!: HTMLElement;
	private hudBotBadgeEl!: HTMLElement;
	private hudPowerUpsEl!: HTMLElement;
	private hudShieldBtn!: HTMLButtonElement;
	private hudShieldFillEl!: HTMLElement;
	private hudShieldLabelEl!: HTMLElement;

	private menuBestDistanceEl!: HTMLElement;
	private menuTotalRunsEl!: HTMLElement;
	private menuTotalCoinsEl!: HTMLElement;
	private menuGamepadBadgeEl!: HTMLElement;

	private summaryContentEl!: HTMLElement;
	private historyBodyEl!: HTMLElement;
	private historyStatsEl!: HTMLElement;
	private upgradesListEl!: HTMLElement;
	private upgradesCoinBankEl!: HTMLElement;

	private lastMode: string | null = null;
	private powerUpSignature = "";

	public constructor(root: HTMLElement, callbacks: UICallbacks) {
		this.root = root;
		this.callbacks = callbacks;
		this.mountShell();
	}

	private mountShell(): void {
		this.root.innerHTML = `
			<div id="hud-layer" class="pointer-events-none fixed inset-0 z-10 hidden flex-col justify-between p-4 sm:p-6">
				<!-- Top HUD Bar -->
				<div class="flex items-start justify-between gap-3">
					<div class="flex flex-col gap-2">
						<div class="flex flex-wrap items-center gap-2">
							<div class="arcade-pill flex items-center gap-2 bg-slate-950/80 px-3.5 py-1.5 text-amber-300">
								<span class="inline-block h-3.5 w-3.5 rounded-full border-2 border-amber-100 bg-amber-400"></span>
								<span id="hud-coins" class="font-display text-lg font-black tabular-nums">0</span>
							</div>
							<div id="hud-biome" class="arcade-pill bg-sky-400 px-3.5 py-1.5 text-xs font-black tracking-wider text-slate-950 uppercase">
								Alpine Summit
							</div>
							<div class="arcade-pill hidden bg-slate-950/75 px-3 py-1.5 text-xs font-bold text-sky-200 sm:flex items-center gap-1">
								<span class="text-slate-400">EVEREST ALT</span>
								<span id="hud-elevation" class="tabular-nums">8,849 m</span>
							</div>
							<div id="hud-weather" class="arcade-pill hidden bg-slate-950/75 px-3 py-1.5 text-xs font-bold text-amber-200 md:inline-flex items-center">
								Sunny
							</div>
							<div id="hud-bot-badge" class="arcade-pill hidden bg-fuchsia-500 px-3 py-1.5 text-xs font-black tracking-wider text-slate-950 uppercase">
								Expert Bot Playing
							</div>
						</div>
						<div id="hud-powerups" class="flex flex-col gap-1.5"></div>
					</div>

					<div class="flex items-start gap-2.5">
						<div class="arcade-pill flex flex-col items-end bg-slate-950/82 px-4 py-2 text-right">
							<div class="flex items-baseline gap-1.5">
								<span id="hud-distance" class="font-display text-2xl sm:text-3xl font-black tracking-tight text-white tabular-nums">0</span>
								<span class="text-xs font-extrabold text-sky-300 uppercase">m</span>
							</div>
							<div class="flex items-center gap-2 text-xs font-bold">
								<span class="text-slate-300">SCORE <strong id="hud-score" class="text-white tabular-nums">0</strong></span>
								<span id="hud-multiplier" class="rounded-md bg-amber-400 px-1.5 py-0.5 text-[11px] font-black text-slate-950">1x</span>
							</div>
							<div class="text-[11px] font-semibold text-slate-400">
								BEST <span id="hud-best" class="text-amber-300 tabular-nums">0 m</span>
							</div>
						</div>
						<button
							id="btn-pause"
							type="button"
							aria-label="Pause run"
							class="pointer-events-auto arcade-btn flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950/85 text-white hover:bg-slate-800"
						>
							<span class="flex gap-1">
								<span class="h-4 w-1.5 rounded-full bg-white"></span>
								<span class="h-4 w-1.5 rounded-full bg-white"></span>
							</span>
						</button>
					</div>
				</div>

				<!-- Floating Event Callout Toasts -->
				<div id="hud-toasts" class="pointer-events-none fixed top-24 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2"></div>

				<!-- Bottom HUD Bar -->
				<div class="flex items-end justify-between gap-4">
					<div class="flex items-end gap-2">
						<div class="arcade-pill flex items-baseline gap-1.5 bg-slate-950/80 px-4 py-2">
							<span id="hud-speed" class="font-display text-2xl font-black text-cyan-300 tabular-nums">48</span>
							<span class="text-xs font-extrabold tracking-wide text-slate-300 uppercase">km/h</span>
						</div>
						<div id="hud-version" class="arcade-pill bg-slate-950/75 px-2.5 py-1.5 text-[11px] font-extrabold tracking-wider text-slate-300">
							${APP_VERSION}
						</div>
						<div id="hud-fps" class="arcade-pill bg-slate-950/75 px-2.5 py-1.5 text-[11px] font-extrabold tracking-wider text-emerald-300 tabular-nums">
							60 FPS
						</div>
					</div>

					<button
						id="btn-shield"
						type="button"
						class="pointer-events-auto arcade-pill relative overflow-hidden bg-slate-950/85 px-4 py-2.5 text-left transition-transform active:scale-95"
					>
						<div id="hud-shield-fill" class="absolute inset-y-0 left-0 bg-sky-400/35 transition-all duration-150" style="width: 0%"></div>
						<div class="relative flex items-center gap-2.5">
							<span class="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-400 text-xs font-black text-slate-950">E</span>
							<div>
								<div class="text-[10px] font-black tracking-wider text-sky-300 uppercase">Board Shield</div>
								<div id="hud-shield-label" class="text-xs font-extrabold text-white tabular-nums">0% Charged</div>
							</div>
						</div>
					</button>
				</div>
			</div>

			<!-- Main Menu Overlay -->
			<div id="menu-layer" class="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 bg-gradient-to-b from-slate-950/45 via-transparent to-slate-950/75">
				<div class="flex items-center justify-between">
					<div class="flex flex-wrap items-center gap-2">
						<div class="arcade-pill inline-flex items-center gap-2 bg-slate-950/75 px-3.5 py-1.5 text-xs font-extrabold tracking-wider text-cyan-300 uppercase">
							<span class="h-2 w-2 rounded-full bg-emerald-400"></span>
							Skatyng ${APP_VERSION}
						</div>
						<div id="menu-gamepad-badge" class="arcade-pill hidden items-center gap-1.5 bg-emerald-400 px-3 py-1.5 text-xs font-black tracking-wide text-slate-950 uppercase">
							Gamepad Ready
						</div>
					</div>
					<div class="flex items-center gap-2">
						<a
							id="link-menu-github"
							href="https://github.com/AlexGalhardo/skatyng"
							target="_blank"
							rel="noopener noreferrer"
							aria-label="Skatyng on GitHub"
							title="View Skatyng on GitHub"
							class="arcade-btn flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950/85 text-white hover:bg-slate-800"
						>
							<svg class="h-4.5 w-4.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M12 0.297C5.37 0.297 0 5.67 0 12.297c0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297 24 5.67 18.627.297 12 .297z"/>
							</svg>
						</a>
						<button id="btn-menu-fullscreen" type="button" title="Toggle Fullscreen (F11)" class="arcade-btn rounded-xl bg-slate-950/85 px-3.5 py-2 text-xs font-extrabold tracking-wide text-white uppercase hover:bg-slate-800">
							Fullscreen
						</button>
						<button id="btn-menu-upgrades" type="button" class="arcade-btn rounded-xl bg-amber-400 px-4 py-2 text-xs font-black tracking-wide text-slate-950 uppercase hover:bg-amber-300">
							Upgrades
						</button>
						<button id="btn-menu-history" type="button" class="arcade-btn rounded-xl bg-slate-950/85 px-4 py-2 text-xs font-extrabold tracking-wide text-white uppercase hover:bg-slate-800">
							Run History
						</button>
						<button id="btn-menu-settings" type="button" class="arcade-btn rounded-xl bg-slate-950/85 px-4 py-2 text-xs font-extrabold tracking-wide text-white uppercase hover:bg-slate-800">
							Settings
						</button>
					</div>
				</div>

				<div class="mx-auto flex max-w-xl flex-col items-center text-center">
					<div class="mb-2 inline-block -rotate-2 rounded-full border-2 border-slate-950 bg-amber-400 px-4 py-1 text-xs font-black tracking-widest text-slate-950 uppercase shadow-[0_3px_0_#0f172a]">
						3-Lane Mountain Skateboard Runner
					</div>
					<h1 class="skatyng-title font-display text-6xl sm:text-8xl font-black tracking-tight text-white uppercase select-none">
						SKATYNG
					</h1>
					<p class="mt-2 max-w-md text-sm sm:text-base font-semibold text-white/95 drop-shadow">
						Carve down alpine switchbacks, ollie barriers, tuck beneath ski gates, ride camper roofs, and push your distance record.
					</p>

					<button
						id="btn-play"
						type="button"
						class="arcade-btn-primary mt-6 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 px-10 py-4 font-display text-2xl font-black tracking-wide text-slate-950 uppercase"
					>
						Skate Downhill
					</button>
					<div class="mt-2 text-xs font-bold text-white/80 drop-shadow">
						Press <kbd class="rounded bg-slate-950/75 px-1.5 py-0.5 text-amber-300">SPACE</kbd> or <kbd class="rounded bg-slate-950/75 px-1.5 py-0.5 text-amber-300">ENTER</kbd> to drop in
					</div>
				</div>

				<div class="mx-auto flex w-full max-w-4xl flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
					<div class="grid grid-cols-3 gap-2.5">
						<div class="arcade-pill bg-slate-950/80 px-4 py-2.5 text-center">
							<div class="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">Best Run</div>
							<div id="menu-best-distance" class="font-display text-lg font-black text-amber-300 tabular-nums">0 m</div>
						</div>
						<div class="arcade-pill bg-slate-950/80 px-4 py-2.5 text-center">
							<div class="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">Total Runs</div>
							<div id="menu-total-runs" class="font-display text-lg font-black text-white tabular-nums">0</div>
						</div>
						<div class="arcade-pill bg-slate-950/80 px-4 py-2.5 text-center">
							<div class="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">Coins</div>
							<div id="menu-total-coins" class="font-display text-lg font-black text-cyan-300 tabular-nums">0</div>
						</div>
					</div>

					<div class="arcade-pill flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-slate-950/80 px-4 py-2.5 text-xs font-bold text-slate-200">
						<span><strong class="text-amber-300">A / D / Stick</strong> Carve</span>
						<span><strong class="text-amber-300">W / Space / A·✕</strong> Ollie</span>
						<span><strong class="text-amber-300">S / B·○</strong> Tuck</span>
						<span><strong class="text-sky-300">E / LB·RB</strong> Shield</span>
					</div>
				</div>
			</div>

			<!-- Pause Overlay -->
			<div id="pause-layer" class="fixed inset-0 z-30 hidden items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
				<div class="arcade-card w-full max-w-sm bg-slate-900 p-6 text-center text-white">
					<h2 class="font-display text-3xl font-black tracking-wide text-amber-300 uppercase">Run Paused</h2>
					<p class="mt-1 text-xs font-semibold text-slate-300">Catch your breath before the next switchback.</p>
					<div class="mt-6 flex flex-col gap-3">
						<button id="btn-resume" type="button" class="arcade-btn-primary rounded-xl bg-amber-400 py-3 font-display text-lg font-black text-slate-950 uppercase">
							Resume Run
						</button>
						<button id="btn-pause-restart" type="button" class="arcade-btn rounded-xl bg-cyan-500 py-2.5 text-sm font-black text-slate-950 uppercase">
							Restart Run
						</button>
						<button id="btn-pause-fullscreen" type="button" class="arcade-btn rounded-xl bg-slate-800 py-2.5 text-sm font-extrabold text-white uppercase">
							Fullscreen (F11)
						</button>
						<button id="btn-pause-settings" type="button" class="arcade-btn rounded-xl bg-slate-800 py-2.5 text-sm font-extrabold text-white uppercase">
							Settings
						</button>
						<button id="btn-pause-menu" type="button" class="arcade-btn rounded-xl bg-slate-800 py-2.5 text-sm font-extrabold text-slate-300 uppercase">
							Main Menu
						</button>
					</div>
				</div>
			</div>

			<!-- Wipeout / Run Summary Overlay -->
			<div id="summary-layer" class="fixed inset-0 z-30 hidden items-center justify-center bg-slate-950/72 p-4 backdrop-blur-sm">
				<div class="arcade-card w-full max-w-md bg-slate-900 p-6 text-white">
					<div id="summary-content"></div>
					<div class="mt-6 flex flex-col gap-2.5">
						<button id="btn-play-again" type="button" class="arcade-btn-primary rounded-2xl bg-gradient-to-b from-amber-300 to-orange-500 py-3.5 font-display text-xl font-black text-slate-950 uppercase">
							Play Again
						</button>
						<div class="grid grid-cols-3 gap-2">
							<button id="btn-summary-upgrades" type="button" class="arcade-btn rounded-xl bg-amber-400 py-2.5 text-xs font-black text-slate-950 uppercase hover:bg-amber-300">
								Upgrades
							</button>
							<button id="btn-summary-history" type="button" class="arcade-btn rounded-xl bg-slate-800 py-2.5 text-xs font-extrabold text-white uppercase hover:bg-slate-700">
								Run History
							</button>
							<button id="btn-summary-menu" type="button" class="arcade-btn rounded-xl bg-slate-800 py-2.5 text-xs font-extrabold text-slate-300 uppercase hover:bg-slate-700">
								Main Menu
							</button>
						</div>
					</div>
				</div>
			</div>

			<!-- Run History Modal -->
			<div id="history-modal" class="fixed inset-0 z-40 hidden items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
				<div class="arcade-card flex max-h-[85vh] w-full max-w-2xl flex-col bg-slate-900 p-6 text-white">
					<div class="flex items-center justify-between gap-4">
						<div>
							<h2 class="font-display text-2xl font-black tracking-wide text-amber-300 uppercase">Downhill Run History</h2>
							<p class="text-xs font-semibold text-slate-400">Your career milestones and recent mountain descents</p>
						</div>
						<button id="btn-close-history" type="button" class="arcade-btn rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-black text-white uppercase">
							Close
						</button>
					</div>

					<div id="history-stats" class="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4"></div>

					<div class="mt-4 flex-1 overflow-y-auto rounded-xl border-2 border-slate-800 bg-slate-950/70">
						<table class="w-full text-left text-xs">
							<thead class="sticky top-0 bg-slate-900 text-[11px] font-black tracking-wider text-slate-400 uppercase">
								<tr>
									<th class="px-3 py-2.5">Date</th>
									<th class="px-3 py-2.5 text-right">Distance</th>
									<th class="px-3 py-2.5 text-right">Score</th>
									<th class="px-3 py-2.5 text-right">Coins</th>
									<th class="px-3 py-2.5">Biome</th>
									<th class="px-3 py-2.5">Wipeout</th>
								</tr>
							</thead>
							<tbody id="history-body" class="divide-y divide-slate-800/80 font-semibold"></tbody>
						</table>
					</div>

					<div class="mt-4 flex items-center justify-between">
						<span class="text-[11px] font-semibold text-slate-400">Stored locally in this browser (up to 50 runs)</span>
						<button id="btn-clear-history" type="button" class="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-extrabold text-rose-300 hover:bg-rose-500/35">
							Reset History
						</button>
					</div>
				</div>
			</div>

			<!-- Roguelite Upgrades Shop Modal -->
			<div id="upgrades-modal" class="fixed inset-0 z-40 hidden items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
				<div class="arcade-card flex max-h-[85vh] w-full max-w-xl flex-col bg-slate-900 p-6 text-white">
					<div class="flex items-center justify-between gap-4">
						<div>
							<h2 class="font-display text-2xl font-black tracking-wide text-amber-300 uppercase">Board & Gear Upgrades</h2>
							<p class="text-xs font-semibold text-slate-400">Spend banked coins on permanent roguelite upgrades</p>
						</div>
						<div class="flex items-center gap-2.5">
							<div class="arcade-pill flex items-center gap-1.5 bg-slate-950 px-3 py-1.5 text-amber-300">
								<span class="inline-block h-3 w-3 rounded-full bg-amber-400"></span>
								<span id="upgrades-coin-bank" class="font-display text-sm font-black tabular-nums">0</span>
							</div>
							<button id="btn-close-upgrades" type="button" class="arcade-btn rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-black text-white uppercase">
								Done
							</button>
						</div>
					</div>
					<div id="upgrades-list" class="mt-4 flex flex-1 flex-col gap-2.5 overflow-y-auto pr-1"></div>
				</div>
			</div>

			<!-- Settings Modal -->
			<div id="settings-modal" class="fixed inset-0 z-40 hidden items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
				<div class="arcade-card flex max-h-[88vh] w-full max-w-md flex-col bg-slate-900 p-6 text-white">
					<div class="flex items-center justify-between">
						<h2 class="font-display text-2xl font-black tracking-wide text-cyan-300 uppercase">Settings</h2>
						<button id="btn-close-settings" type="button" class="arcade-btn rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-black text-white uppercase">
							Done
						</button>
					</div>
					<div class="mt-4 flex flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
						<div class="text-[11px] font-black tracking-widest text-cyan-300 uppercase">Graphics & Performance (60 FPS Target)</div>
						<div class="grid grid-cols-2 gap-2 rounded-xl bg-slate-800/80 p-3">
							<label class="flex flex-col gap-1">
								<span class="text-[11px] font-extrabold text-slate-300 uppercase">Preset</span>
								<select id="opt-preset" class="rounded-lg bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white outline-none">
									<option value="low">Low (Max FPS)</option>
									<option value="medium">Medium (Balanced)</option>
									<option value="high">High (PBR + Bloom)</option>
									<option value="ultra">Ultra (Full DPI)</option>
								</select>
							</label>
							<label class="flex flex-col gap-1">
								<span class="text-[11px] font-extrabold text-slate-300 uppercase">FPS Limit</span>
								<select id="opt-fps-limit" class="rounded-lg bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white outline-none">
									<option value="60">60 FPS (Default)</option>
									<option value="120">120 FPS</option>
									<option value="0">Unlimited</option>
								</select>
							</label>
						</div>
						<label class="flex cursor-pointer items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5">
							<div>
								<div class="text-sm font-bold">Real-Time Shadows</div>
								<div class="text-[11px] font-medium text-slate-400">Disable for +15–25% FPS on mobile/laptops</div>
							</div>
							<input id="opt-shadows" type="checkbox" class="h-5 w-5 accent-cyan-400" />
						</label>
						<label class="flex cursor-pointer items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5">
							<div>
								<div class="text-sm font-bold">HDR Bloom & Post-FX</div>
								<div class="text-[11px] font-medium text-slate-400">Selective sun, water & coin glow</div>
							</div>
							<input id="opt-bloom" type="checkbox" class="h-5 w-5 accent-cyan-400" />
						</label>
						<label class="flex cursor-pointer items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5">
							<div>
								<div class="text-sm font-bold">Branch & Leaf Wind</div>
								<div class="text-[11px] font-medium text-slate-400">Animate foliage & branches in the wind</div>
							</div>
							<input id="opt-wind" type="checkbox" class="h-5 w-5 accent-cyan-400" />
						</label>
						<label class="flex cursor-pointer items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5">
							<div>
								<div class="text-sm font-bold">Weather & Speed Particles</div>
								<div class="text-[11px] font-medium text-slate-400">Rain, snowfall, birds & wind streaks</div>
							</div>
							<input id="opt-weather" type="checkbox" class="h-5 w-5 accent-cyan-400" />
						</label>
						<label class="flex cursor-pointer items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5">
							<span class="text-sm font-bold">High-DPI Rendering</span>
							<input id="opt-quality" type="checkbox" class="h-5 w-5 accent-cyan-400" />
						</label>
						<label class="flex cursor-pointer items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5">
							<span class="text-sm font-bold">Show Live FPS Counter</span>
							<input id="opt-show-fps" type="checkbox" class="h-5 w-5 accent-emerald-400" />
						</label>

						<div class="mt-2 text-[11px] font-black tracking-widest text-amber-300 uppercase">Gameplay & Audio</div>
						<label class="flex cursor-pointer items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5">
							<div>
								<div class="text-sm font-bold">Synthetic SFX (Placeholder)</div>
								<div class="text-[11px] font-medium text-slate-400">Muted by default — ElevenLabs planned</div>
							</div>
							<input id="opt-sfx" type="checkbox" class="h-5 w-5 accent-amber-400" />
						</label>
						<label class="flex cursor-pointer items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5">
							<div>
								<div class="text-sm font-bold">Synthetic Arcade Song (Placeholder)</div>
								<div class="text-[11px] font-medium text-slate-400">Muted by default — ElevenLabs planned</div>
							</div>
							<input id="opt-music" type="checkbox" class="h-5 w-5 accent-amber-400" />
						</label>
						<label class="flex cursor-pointer items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5">
							<span class="text-sm font-bold">Camera Shake</span>
							<input id="opt-shake" type="checkbox" class="h-5 w-5 accent-amber-400" />
						</label>
						<label class="flex cursor-pointer items-center justify-between rounded-xl border border-fuchsia-500/40 bg-fuchsia-950/40 px-4 py-2.5">
							<div>
								<div class="text-sm font-bold text-fuchsia-200">See Bot Playing</div>
								<div class="text-[11px] font-medium text-fuchsia-300/80">Watch the Expert AI skate live in real time</div>
							</div>
							<input id="opt-watch-bot" type="checkbox" class="h-5 w-5 accent-fuchsia-400" />
						</label>
					</div>
				</div>
			</div>
		`;

		this.hudEl = this.root.querySelector("#hud-layer")!;
		this.menuEl = this.root.querySelector("#menu-layer")!;
		this.pauseEl = this.root.querySelector("#pause-layer")!;
		this.summaryEl = this.root.querySelector("#summary-layer")!;
		this.historyModalEl = this.root.querySelector("#history-modal")!;
		this.upgradesModalEl = this.root.querySelector("#upgrades-modal")!;
		this.settingsModalEl = this.root.querySelector("#settings-modal")!;
		this.toastContainerEl = this.root.querySelector("#hud-toasts")!;

		this.hudDistanceEl = this.root.querySelector("#hud-distance")!;
		this.hudScoreEl = this.root.querySelector("#hud-score")!;
		this.hudMultiplierEl = this.root.querySelector("#hud-multiplier")!;
		this.hudBestEl = this.root.querySelector("#hud-best")!;
		this.hudCoinsEl = this.root.querySelector("#hud-coins")!;
		this.hudSpeedEl = this.root.querySelector("#hud-speed")!;
		this.hudBiomeEl = this.root.querySelector("#hud-biome")!;
		this.hudElevationEl = this.root.querySelector("#hud-elevation")!;
		this.hudWeatherEl = this.root.querySelector("#hud-weather")!;
		this.hudFpsEl = this.root.querySelector("#hud-fps")!;
		this.hudBotBadgeEl = this.root.querySelector("#hud-bot-badge")!;
		this.hudPowerUpsEl = this.root.querySelector("#hud-powerups")!;
		this.hudShieldBtn = this.root.querySelector("#btn-shield")!;
		this.hudShieldFillEl = this.root.querySelector("#hud-shield-fill")!;
		this.hudShieldLabelEl = this.root.querySelector("#hud-shield-label")!;

		this.menuBestDistanceEl = this.root.querySelector("#menu-best-distance")!;
		this.menuTotalRunsEl = this.root.querySelector("#menu-total-runs")!;
		this.menuTotalCoinsEl = this.root.querySelector("#menu-total-coins")!;
		this.menuGamepadBadgeEl = this.root.querySelector("#menu-gamepad-badge")!;

		this.summaryContentEl = this.root.querySelector("#summary-content")!;
		this.historyBodyEl = this.root.querySelector("#history-body")!;
		this.historyStatsEl = this.root.querySelector("#history-stats")!;
		this.upgradesListEl = this.root.querySelector("#upgrades-list")!;
		this.upgradesCoinBankEl = this.root.querySelector("#upgrades-coin-bank")!;

		this.bindButtons();
	}

	private bindButtons(): void {
		this.root
			.querySelector("#btn-play")
			?.addEventListener("click", () => this.callbacks.onStartRun());
		this.root
			.querySelector("#btn-pause")
			?.addEventListener("click", () => this.callbacks.onTogglePause());
		this.root
			.querySelector("#btn-resume")
			?.addEventListener("click", () => this.callbacks.onTogglePause());
		this.root
			.querySelector("#btn-pause-restart")
			?.addEventListener("click", () => this.callbacks.onRestartRun());
		this.root
			.querySelector("#btn-pause-menu")
			?.addEventListener("click", () => this.callbacks.onReturnToMenu());
		this.root
			.querySelector("#btn-play-again")
			?.addEventListener("click", () => this.callbacks.onRestartRun());
		this.root
			.querySelector("#btn-menu-fullscreen")
			?.addEventListener("click", () => this.toggleFullscreen());
		this.root
			.querySelector("#btn-pause-fullscreen")
			?.addEventListener("click", () => this.toggleFullscreen());
		document.addEventListener("fullscreenchange", () => this.syncFullscreenLabels());
		this.root
			.querySelector("#btn-summary-menu")
			?.addEventListener("click", () => this.callbacks.onReturnToMenu());
		this.hudShieldBtn.addEventListener("click", () => this.callbacks.onActivateShield());

		const openHistory = (): void => {
			this.historyModalEl.classList.remove("hidden");
			this.historyModalEl.classList.add("flex");
		};
		const closeHistory = (): void => {
			this.historyModalEl.classList.add("hidden");
			this.historyModalEl.classList.remove("flex");
		};
		this.root.querySelector("#btn-menu-history")?.addEventListener("click", openHistory);
		this.root.querySelector("#btn-summary-history")?.addEventListener("click", openHistory);
		this.root.querySelector("#btn-close-history")?.addEventListener("click", closeHistory);
		this.root.querySelector("#btn-clear-history")?.addEventListener("click", () => {
			this.callbacks.onClearHistory();
		});

		const openUpgrades = (): void => {
			this.upgradesModalEl.classList.remove("hidden");
			this.upgradesModalEl.classList.add("flex");
		};
		const closeUpgrades = (): void => {
			this.upgradesModalEl.classList.add("hidden");
			this.upgradesModalEl.classList.remove("flex");
		};
		this.root.querySelector("#btn-menu-upgrades")?.addEventListener("click", openUpgrades);
		this.root.querySelector("#btn-summary-upgrades")?.addEventListener("click", openUpgrades);
		this.root.querySelector("#btn-close-upgrades")?.addEventListener("click", closeUpgrades);
		this.upgradesListEl.addEventListener("click", (event) => {
			const target = event.target as HTMLElement | null;
			const btn = target?.closest<HTMLButtonElement>("button[data-upgrade-id]");
			const id = btn?.dataset["upgradeId"] as UpgradeId | undefined;
			if (id) {
				this.callbacks.onPurchaseUpgrade(id);
			}
		});

		const openSettings = (): void => {
			this.settingsModalEl.classList.remove("hidden");
			this.settingsModalEl.classList.add("flex");
		};
		const closeSettings = (): void => {
			this.settingsModalEl.classList.add("hidden");
			this.settingsModalEl.classList.remove("flex");
		};
		this.root.querySelector("#btn-menu-settings")?.addEventListener("click", openSettings);
		this.root.querySelector("#btn-pause-settings")?.addEventListener("click", openSettings);
		this.root.querySelector("#btn-close-settings")?.addEventListener("click", closeSettings);

		const presetSelect = this.root.querySelector<HTMLSelectElement>("#opt-preset")!;
		const fpsLimitSelect = this.root.querySelector<HTMLSelectElement>("#opt-fps-limit")!;
		const shadowsInput = this.root.querySelector<HTMLInputElement>("#opt-shadows")!;
		const bloomInput = this.root.querySelector<HTMLInputElement>("#opt-bloom")!;
		const windInput = this.root.querySelector<HTMLInputElement>("#opt-wind")!;
		const weatherInput = this.root.querySelector<HTMLInputElement>("#opt-weather")!;
		const showFpsInput = this.root.querySelector<HTMLInputElement>("#opt-show-fps")!;
		const sfxInput = this.root.querySelector<HTMLInputElement>("#opt-sfx")!;
		const musicInput = this.root.querySelector<HTMLInputElement>("#opt-music")!;
		const shakeInput = this.root.querySelector<HTMLInputElement>("#opt-shake")!;
		const qualityInput = this.root.querySelector<HTMLInputElement>("#opt-quality")!;
		const watchBotInput = this.root.querySelector<HTMLInputElement>("#opt-watch-bot")!;

		presetSelect.addEventListener("change", () => {
			const preset = presetSelect.value as "low" | "medium" | "high" | "ultra";
			if (preset === "low") {
				this.callbacks.onUpdateSettings({
					graphicsPreset: "low",
					highQuality: false,
					shadowsEnabled: false,
					bloomEnabled: false,
					windEnabled: false,
					weatherEffectsEnabled: false,
				});
			} else if (preset === "medium") {
				this.callbacks.onUpdateSettings({
					graphicsPreset: "medium",
					highQuality: true,
					shadowsEnabled: true,
					bloomEnabled: false,
					windEnabled: true,
					weatherEffectsEnabled: true,
				});
			} else if (preset === "high") {
				this.callbacks.onUpdateSettings({
					graphicsPreset: "high",
					highQuality: true,
					shadowsEnabled: true,
					bloomEnabled: true,
					windEnabled: true,
					weatherEffectsEnabled: true,
				});
			} else {
				this.callbacks.onUpdateSettings({
					graphicsPreset: "ultra",
					highQuality: true,
					shadowsEnabled: true,
					bloomEnabled: true,
					windEnabled: true,
					weatherEffectsEnabled: true,
				});
			}
		});
		fpsLimitSelect.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({
				targetFps: Number(fpsLimitSelect.value) as 60 | 120 | 0,
			}),
		);
		shadowsInput.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({ shadowsEnabled: shadowsInput.checked }),
		);
		bloomInput.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({ bloomEnabled: bloomInput.checked }),
		);
		windInput.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({ windEnabled: windInput.checked }),
		);
		weatherInput.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({ weatherEffectsEnabled: weatherInput.checked }),
		);
		showFpsInput.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({ showFpsCounter: showFpsInput.checked }),
		);
		sfxInput.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({ sfxEnabled: sfxInput.checked }),
		);
		musicInput.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({ musicEnabled: musicInput.checked }),
		);
		shakeInput.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({ cameraShakeEnabled: shakeInput.checked }),
		);
		qualityInput.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({ highQuality: qualityInput.checked }),
		);
		watchBotInput.addEventListener("change", () =>
			this.callbacks.onUpdateSettings({ watchBotEnabled: watchBotInput.checked }),
		);
	}

	public setFpsCounterVisible(visible: boolean): void {
		this.hudFpsEl.classList.toggle("hidden", !visible);
	}

	public updateFps(fps: number): void {
		this.hudFpsEl.textContent = `${fps} FPS`;
		this.hudFpsEl.classList.toggle("text-emerald-300", fps >= 55);
		this.hudFpsEl.classList.toggle("text-amber-300", fps >= 35 && fps < 55);
		this.hudFpsEl.classList.toggle("text-rose-400", fps < 35);
	}

	public toggleFullscreen(): void {
		if (typeof document === "undefined") {
			return;
		}
		if (document.fullscreenElement) {
			void document.exitFullscreen().catch(() => {});
		} else {
			void document.documentElement.requestFullscreen?.().catch(() => {});
		}
	}

	private syncFullscreenLabels(): void {
		const isFs = Boolean(document.fullscreenElement);
		const menuBtn = this.root.querySelector<HTMLButtonElement>("#btn-menu-fullscreen");
		const pauseBtn = this.root.querySelector<HTMLButtonElement>("#btn-pause-fullscreen");
		if (menuBtn) {
			menuBtn.textContent = isFs ? "Exit Fullscreen" : "Fullscreen";
		}
		if (pauseBtn) {
			pauseBtn.textContent = isFs ? "Exit Fullscreen (F11)" : "Fullscreen (F11)";
		}
	}

	public setBotModeActive(active: boolean): void {
		this.hudBotBadgeEl.classList.toggle("hidden", !active);
		this.hudBotBadgeEl.classList.toggle("inline-flex", active);
	}

	public setGamepadStatus(connectedName: string | null): void {
		if (connectedName) {
			this.menuGamepadBadgeEl.textContent = `${connectedName} Connected`;
			this.menuGamepadBadgeEl.classList.remove("hidden");
			this.menuGamepadBadgeEl.classList.add("inline-flex");
		} else {
			this.menuGamepadBadgeEl.classList.add("hidden");
			this.menuGamepadBadgeEl.classList.remove("inline-flex");
		}
	}

	public syncProfile(profile: Readonly<PlayerProfile>): void {
		this.menuBestDistanceEl.textContent = `${profile.stats.bestDistanceMeters.toLocaleString("en-US")} m`;
		this.menuTotalRunsEl.textContent = profile.stats.totalRuns.toLocaleString("en-US");
		this.menuTotalCoinsEl.textContent = profile.coinBank.toLocaleString("en-US");
		this.renderUpgrades(profile);

		const presetSelect = this.root.querySelector<HTMLSelectElement>("#opt-preset")!;
		const fpsLimitSelect = this.root.querySelector<HTMLSelectElement>("#opt-fps-limit")!;
		const shadowsInput = this.root.querySelector<HTMLInputElement>("#opt-shadows")!;
		const bloomInput = this.root.querySelector<HTMLInputElement>("#opt-bloom")!;
		const windInput = this.root.querySelector<HTMLInputElement>("#opt-wind")!;
		const weatherInput = this.root.querySelector<HTMLInputElement>("#opt-weather")!;
		const showFpsInput = this.root.querySelector<HTMLInputElement>("#opt-show-fps")!;
		const sfxInput = this.root.querySelector<HTMLInputElement>("#opt-sfx")!;
		const musicInput = this.root.querySelector<HTMLInputElement>("#opt-music")!;
		const shakeInput = this.root.querySelector<HTMLInputElement>("#opt-shake")!;
		const qualityInput = this.root.querySelector<HTMLInputElement>("#opt-quality")!;
		const watchBotInput = this.root.querySelector<HTMLInputElement>("#opt-watch-bot")!;
		presetSelect.value = profile.settings.graphicsPreset;
		fpsLimitSelect.value = String(profile.settings.targetFps);
		shadowsInput.checked = profile.settings.shadowsEnabled;
		bloomInput.checked = profile.settings.bloomEnabled;
		windInput.checked = profile.settings.windEnabled;
		weatherInput.checked = profile.settings.weatherEffectsEnabled;
		showFpsInput.checked = profile.settings.showFpsCounter;
		sfxInput.checked = profile.settings.sfxEnabled;
		musicInput.checked = profile.settings.musicEnabled;
		shakeInput.checked = profile.settings.cameraShakeEnabled;
		qualityInput.checked = profile.settings.highQuality;
		watchBotInput.checked = profile.settings.watchBotEnabled;

		this.historyStatsEl.innerHTML = `
			<div class="rounded-xl bg-slate-800/80 p-3 text-center">
				<div class="text-[10px] font-extrabold text-slate-400 uppercase">Best Distance</div>
				<div class="font-display text-lg font-black text-amber-300 tabular-nums">${profile.stats.bestDistanceMeters.toLocaleString("en-US")} m</div>
			</div>
			<div class="rounded-xl bg-slate-800/80 p-3 text-center">
				<div class="text-[10px] font-extrabold text-slate-400 uppercase">Best Score</div>
				<div class="font-display text-lg font-black text-white tabular-nums">${profile.stats.bestScore.toLocaleString("en-US")}</div>
			</div>
			<div class="rounded-xl bg-slate-800/80 p-3 text-center">
				<div class="text-[10px] font-extrabold text-slate-400 uppercase">Total Distance</div>
				<div class="font-display text-lg font-black text-cyan-300 tabular-nums">${profile.stats.totalDistanceMeters.toLocaleString("en-US")} m</div>
			</div>
			<div class="rounded-xl bg-slate-800/80 p-3 text-center">
				<div class="text-[10px] font-extrabold text-slate-400 uppercase">Total Runs</div>
				<div class="font-display text-lg font-black text-emerald-300 tabular-nums">${profile.stats.totalRuns.toLocaleString("en-US")}</div>
			</div>
		`;

		if (profile.runs.length === 0) {
			this.historyBodyEl.innerHTML = `
				<tr>
					<td colspan="6" class="px-4 py-8 text-center text-slate-400">
						No downhill runs recorded yet. Drop in and set your first distance record!
					</td>
				</tr>
			`;
			return;
		}

		this.historyBodyEl.innerHTML = profile.runs
			.map(
				(run) => `
				<tr class="hover:bg-slate-800/45">
					<td class="px-3 py-2 text-slate-300">${formatDate(run.timestamp)}</td>
					<td class="px-3 py-2 text-right font-black text-white tabular-nums">
						${run.distanceMeters.toLocaleString("en-US")} m
						${run.isPersonalBest ? '<span class="ml-1 rounded bg-amber-400 px-1 py-0.5 text-[9px] font-black text-slate-950">PB</span>' : ""}
					</td>
					<td class="px-3 py-2 text-right text-cyan-300 tabular-nums">${run.score.toLocaleString("en-US")}</td>
					<td class="px-3 py-2 text-right text-amber-300 tabular-nums">${run.coins}</td>
					<td class="px-3 py-2 text-slate-200">${run.biomeName}</td>
					<td class="px-3 py-2 text-rose-300">${run.crashCause}</td>
				</tr>
			`,
			)
			.join("");
	}

	private renderUpgrades(profile: Readonly<PlayerProfile>): void {
		this.upgradesCoinBankEl.textContent = profile.coinBank.toLocaleString("en-US");
		this.upgradesListEl.innerHTML = UPGRADE_DEFINITIONS.map((def) => {
			const level = profile.upgrades[def.id];
			const cost = getUpgradeCost(def.id, level);
			const maxed = cost === null;
			const canAfford = cost !== null && profile.coinBank >= cost;
			const pips = Array.from({ length: def.maxLevel }, (_, idx) => {
				const filled = idx < level;
				return `<span class="h-2 w-5 rounded-full ${filled ? "bg-amber-400" : "bg-slate-700"}"></span>`;
			}).join("");

			return `
				<div class="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 p-3.5">
					<div class="min-w-0 flex-1">
						<div class="flex items-center gap-2">
							<span class="rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300">${def.shortLabel}</span>
							<span class="text-sm font-black text-white">${def.name}</span>
							<span class="text-[11px] font-bold text-slate-400">Lv ${level}/${def.maxLevel}</span>
						</div>
						<p class="mt-0.5 text-xs text-slate-300">${def.description}</p>
						<div class="mt-1.5 flex items-center gap-2">
							<div class="flex gap-1">${pips}</div>
							<span class="text-[11px] font-semibold text-cyan-300">${level > 0 ? def.effectSummary(level) : "Base level"}</span>
						</div>
					</div>
					<button
						type="button"
						data-upgrade-id="${def.id}"
						${maxed || !canAfford ? "disabled" : ""}
						class="arcade-btn shrink-0 rounded-xl px-3.5 py-2 text-xs font-black uppercase ${
							maxed
								? "bg-emerald-500/20 text-emerald-300"
								: canAfford
									? "bg-amber-400 text-slate-950 hover:bg-amber-300"
									: "bg-slate-800 text-slate-500 opacity-75"
						}"
					>
						${maxed ? "MAX" : `${cost} COINS`}
					</button>
				</div>
			`;
		}).join("");
	}

	public update(snapshot: SimulationSnapshot, weatherLabel?: string): void {
		if (snapshot.mode !== this.lastMode) {
			this.lastMode = snapshot.mode;
			this.toggleLayer(this.menuEl, snapshot.mode === "menu");
			this.toggleLayer(this.hudEl, snapshot.mode === "playing" || snapshot.mode === "paused");
			this.toggleLayer(this.pauseEl, snapshot.mode === "paused");
			this.toggleLayer(this.summaryEl, snapshot.mode === "gameover");

			if (snapshot.mode === "gameover" && snapshot.summary) {
				this.renderSummary(snapshot);
			}
		}

		if (snapshot.mode === "playing" || snapshot.mode === "paused") {
			this.hudDistanceEl.textContent = snapshot.distanceMeters.toLocaleString("en-US");
			this.hudScoreEl.textContent = snapshot.score.toLocaleString("en-US");
			this.hudMultiplierEl.textContent = `${snapshot.multiplier}x`;
			const liveBest = Math.max(snapshot.personalBestDistance, snapshot.distanceMeters);
			this.hudBestEl.textContent = `${liveBest.toLocaleString("en-US")} m`;
			this.hudCoinsEl.textContent = snapshot.coins.toLocaleString("en-US");
			this.hudSpeedEl.textContent = String(snapshot.speedKmh);
			this.hudElevationEl.textContent = `${snapshot.elevationMeters.toLocaleString("en-US")} m`;
			if (weatherLabel) {
				this.hudWeatherEl.textContent = weatherLabel;
			}

			this.hudBiomeEl.textContent = snapshot.biome.name;
			this.hudBiomeEl.className = `arcade-pill px-3.5 py-1.5 text-xs font-black tracking-wider uppercase ${snapshot.biome.accentBadgeClass}`;

			this.hudShieldFillEl.style.width = `${snapshot.shieldCharge}%`;
			const shieldReady = snapshot.shieldCharge >= 100;
			this.hudShieldLabelEl.textContent = shieldReady
				? "READY! Press E"
				: `${snapshot.shieldCharge}% Charged`;
			this.hudShieldBtn.classList.toggle("ring-2", shieldReady);
			this.hudShieldBtn.classList.toggle("ring-sky-300", shieldReady);

			this.renderPowerUps(snapshot.activePowerUps);
		}
	}

	private renderPowerUps(active: readonly ActivePowerUp[]): void {
		const sig = active.map((p) => `${p.kind}:${Math.ceil(p.remaining * 10)}`).join("|");
		if (sig === this.powerUpSignature) {
			return;
		}
		this.powerUpSignature = sig;

		if (active.length === 0) {
			this.hudPowerUpsEl.innerHTML = "";
			return;
		}

		this.hudPowerUpsEl.innerHTML = active
			.map((item) => {
				const meta = POWERUP_META[item.kind];
				const pct = Math.max(0, Math.min(100, (item.remaining / item.duration) * 100));
				return `
					<div class="arcade-pill flex w-44 items-center gap-2 bg-slate-950/82 px-2.5 py-1.5">
						<span class="flex h-6 w-8 shrink-0 items-center justify-center rounded-md ${meta.colorClass} text-[10px] font-black text-slate-950">${meta.badge}</span>
						<div class="flex-1">
							<div class="flex justify-between text-[10px] font-extrabold text-white">
								<span>${meta.label}</span>
								<span class="tabular-nums">${item.remaining.toFixed(1)}s</span>
							</div>
							<div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
								<div class="h-full rounded-full ${meta.colorClass}" style="width: ${pct.toFixed(0)}%"></div>
							</div>
						</div>
					</div>
				`;
			})
			.join("");
	}

	private renderSummary(snapshot: SimulationSnapshot): void {
		const summary = snapshot.summary;
		if (!summary) {
			return;
		}
		this.summaryContentEl.innerHTML = `
			<div class="text-center">
				${
					summary.isPersonalBest
						? '<div class="mb-2 inline-block rounded-full bg-amber-400 px-3.5 py-1 text-xs font-black tracking-widest text-slate-950 uppercase">New Personal Best!</div>'
						: '<div class="mb-2 inline-block rounded-full bg-rose-500/25 px-3 py-1 text-xs font-black tracking-wider text-rose-300 uppercase">Wipeout</div>'
				}
				<h2 class="font-display text-4xl font-black text-white tabular-nums">${summary.distanceMeters.toLocaleString("en-US")} m</h2>
				<p class="mt-1 text-xs font-bold text-slate-400">Stopped by <span class="text-rose-300">${summary.crashCause}</span> in <span class="text-sky-300">${summary.biomeName}</span></p>
			</div>

			<div class="mt-5 grid grid-cols-2 gap-2.5">
				<div class="rounded-xl bg-slate-800/85 p-3 text-center">
					<div class="text-[10px] font-extrabold text-slate-400 uppercase">Final Score</div>
					<div class="font-display text-xl font-black text-amber-300 tabular-nums">${summary.score.toLocaleString("en-US")}</div>
				</div>
				<div class="rounded-xl bg-slate-800/85 p-3 text-center">
					<div class="text-[10px] font-extrabold text-slate-400 uppercase">Coins Collected</div>
					<div class="font-display text-xl font-black text-yellow-300 tabular-nums">${summary.coins}</div>
				</div>
				<div class="rounded-xl bg-slate-800/85 p-3 text-center">
					<div class="text-[10px] font-extrabold text-slate-400 uppercase">Top Speed</div>
					<div class="font-display text-xl font-black text-cyan-300 tabular-nums">${summary.topSpeedKmh} km/h</div>
				</div>
				<div class="rounded-xl bg-slate-800/85 p-3 text-center">
					<div class="text-[10px] font-extrabold text-slate-400 uppercase">Near Misses</div>
					<div class="font-display text-xl font-black text-emerald-300 tabular-nums">${summary.nearMisses}</div>
				</div>
			</div>
		`;
	}

	public pushEvents(events: readonly SimulationEvent[]): void {
		for (const event of events) {
			switch (event.type) {
				case "near_miss":
					this.spawnToast(`NEAR MISS! +${event.bonus}`, "bg-amber-400 text-slate-950");
					break;
				case "new_best":
					this.spawnToast("NEW PERSONAL BEST!", "bg-emerald-400 text-slate-950");
					break;
				case "biome_enter":
					this.spawnToast(
						`ENTERING ${event.biomeName.toUpperCase()}`,
						"bg-sky-400 text-slate-950",
					);
					break;
				case "difficulty_milestone":
					this.spawnToast(
						`SPEED UP! ${event.label.toUpperCase()}`,
						"bg-orange-400 text-slate-950",
					);
					break;
				case "shield_break":
					this.spawnToast("SHIELD SAVED YOU!", "bg-cyan-400 text-slate-950");
					break;
				case "powerup":
					this.spawnToast(
						`${POWERUP_META[event.kind].label.toUpperCase()}!`,
						"bg-fuchsia-400 text-slate-950",
					);
					break;
				default:
					break;
			}
		}
	}

	private spawnToast(text: string, colorClass: string): void {
		const el = document.createElement("div");
		el.className = `toast-pop arcade-pill px-4 py-1.5 text-xs font-black tracking-wider uppercase ${colorClass}`;
		el.textContent = text;
		this.toastContainerEl.appendChild(el);
		window.setTimeout(() => {
			el.remove();
		}, 1250);
	}

	private toggleLayer(el: HTMLElement, visible: boolean): void {
		if (visible) {
			el.classList.remove("hidden");
			el.classList.add("flex");
		} else {
			el.classList.add("hidden");
			el.classList.remove("flex");
		}
	}
}
