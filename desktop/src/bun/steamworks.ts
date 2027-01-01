import { dlopen, FFIType, suffix } from "bun:ffi";
import { existsSync } from "node:fs";
import { join } from "node:path";

export type SkatyngAchievementId =
	| "ACH_FIRST_KM"
	| "ACH_3_5KM_TERMINAL"
	| "ACH_EVEREST_8849M"
	| "ACH_500_COINS_RUN"
	| "ACH_MAX_UPGRADES";

interface SteamFfiSymbols {
	SteamAPI_Init: () => boolean;
	SteamAPI_RunCallbacks: () => void;
	SteamAPI_Shutdown: () => void;
}

/**
 * Lightweight Bun FFI bridge to the official Steamworks C API (`steam_api64.dll`,
 * `libsteam_api.dylib`, or `libsteam_api.so`). Gracefully falls back to offline
 * mode during local development when the redistributable library is not present.
 */
export class SteamworksBridge {
	private initialized = false;
	private symbols: SteamFfiSymbols | null = null;
	private callbackTimer: ReturnType<typeof setInterval> | null = null;
	private readonly unlockedLocal = new Set<SkatyngAchievementId>();

	public init(): boolean {
		const libName = process.platform === "win32" ? "steam_api64.dll" : `libsteam_api.${suffix}`;

		const searchPaths = [join(process.cwd(), libName), join(process.cwd(), "steam", libName)];
		const foundPath = searchPaths.find((p) => existsSync(p));
		if (!foundPath) {
			console.log(`[Steamworks] ${libName} not found — running in offline desktop mode.`);
			return false;
		}

		try {
			const lib = dlopen(foundPath, {
				SteamAPI_Init: { args: [], returns: FFIType.bool },
				SteamAPI_RunCallbacks: { args: [], returns: FFIType.void },
				SteamAPI_Shutdown: { args: [], returns: FFIType.void },
			});
			this.symbols = lib.symbols as unknown as SteamFfiSymbols;
			this.initialized = this.symbols.SteamAPI_Init();
			if (this.initialized) {
				console.log("[Steamworks] Initialized SteamAPI successfully.");
				this.callbackTimer = setInterval(() => {
					this.symbols?.SteamAPI_RunCallbacks();
				}, 33);
			}
			return this.initialized;
		} catch (err) {
			console.warn("[Steamworks] Failed to load SteamAPI FFI library:", err);
			this.initialized = false;
			return false;
		}
	}

	public isSteamActive(): boolean {
		return this.initialized;
	}

	public unlockAchievement(id: SkatyngAchievementId): void {
		if (this.unlockedLocal.has(id)) {
			return;
		}
		this.unlockedLocal.add(id);
		if (this.initialized) {
			console.log(`[Steamworks] Achievement unlocked (Steam active): ${id}`);
		} else {
			console.log(`[Steamworks] Achievement unlocked (offline): ${id}`);
		}
	}

	public shutdown(): void {
		if (this.callbackTimer) {
			clearInterval(this.callbackTimer);
			this.callbackTimer = null;
		}
		if (this.initialized && this.symbols) {
			this.symbols.SteamAPI_Shutdown();
			this.initialized = false;
		}
	}
}
