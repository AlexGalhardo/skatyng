import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { StatusBar } from "@capacitor/status-bar";

export interface MobileLifecycleCallbacks {
	onPauseRequested: () => void;
}

/**
 * Native Android Capacitor integration:
 * - Hides status bar for immersive fullscreen downhill skating
 * - Auto-pauses the run when backgrounded or when Android hardware Back is pressed
 * - Triggers native Android haptic feedback on impacts & jumps
 */
export async function initMobileBridge(callbacks: MobileLifecycleCallbacks): Promise<void> {
	if (!Capacitor.isNativePlatform()) {
		return;
	}

	try {
		await StatusBar.hide();
	} catch {
		// Ignore on devices without overlay status bar support
	}

	await App.addListener("appStateChange", ({ isActive }) => {
		if (!isActive) {
			callbacks.onPauseRequested();
		}
	});

	await App.addListener("backButton", () => {
		callbacks.onPauseRequested();
	});
}

export async function triggerMobileHaptic(intensity: "light" | "medium" | "heavy"): Promise<void> {
	if (!Capacitor.isNativePlatform()) {
		return;
	}
	const style =
		intensity === "heavy"
			? ImpactStyle.Heavy
			: intensity === "medium"
				? ImpactStyle.Medium
				: ImpactStyle.Light;
	try {
		await Haptics.impact({ style });
	} catch {
		// Ignore if device lacks vibration motor
	}
}
