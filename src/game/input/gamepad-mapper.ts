import type { GameMode, PlayerActionInput } from "../simulation/types.ts";

export interface GamepadButtonLike {
	pressed: boolean;
	value: number;
}

export interface GamepadStateLike {
	id: string;
	connected: boolean;
	buttons: readonly GamepadButtonLike[];
	axes: readonly number[];
}

export type GamepadMappedCommand =
	{ kind: "action"; action: PlayerActionInput } | { kind: "pause" } | { kind: "confirm" };

const STICK_ENGAGE_THRESHOLD = 0.48;
const STICK_RELEASE_THRESHOLD = 0.22;

/**
 * Pure W3C Standard Gamepad mapper supporting PS4 (DualShock 4), PS5 (DualSense),
 * Xbox Series/One, Switch Pro, and generic standard controllers.
 * Edge-triggers actions cleanly so holding a button or stick never spams inputs.
 */
export class GamepadMapper {
	private prevButtons: boolean[] = [];
	private prevStickX: -1 | 0 | 1 = 0;
	private prevStickY: -1 | 0 | 1 = 0;

	public reset(): void {
		this.prevButtons = [];
		this.prevStickX = 0;
		this.prevStickY = 0;
	}

	public poll(pad: GamepadStateLike | null, mode: GameMode): GamepadMappedCommand[] {
		if (!pad || !pad.connected) {
			this.reset();
			return [];
		}

		const commands: GamepadMappedCommand[] = [];
		const pressed = (index: number): boolean => {
			const btn = pad.buttons[index];
			return Boolean(btn && (btn.pressed || btn.value > 0.5));
		};
		const justPressed = (index: number): boolean =>
			pressed(index) && !(this.prevButtons[index] ?? false);

		// Horizontal analog stick hysteresis (Left Stick X = axes[0])
		const rawX = pad.axes[0] ?? 0;
		let stickX: -1 | 0 | 1 = this.prevStickX;
		if (rawX <= -STICK_ENGAGE_THRESHOLD) {
			stickX = -1;
		} else if (rawX >= STICK_ENGAGE_THRESHOLD) {
			stickX = 1;
		} else if (Math.abs(rawX) < STICK_RELEASE_THRESHOLD) {
			stickX = 0;
		}

		// Vertical analog stick hysteresis (Left Stick Y = axes[1], negative = Up)
		const rawY = pad.axes[1] ?? 0;
		let stickY: -1 | 0 | 1 = this.prevStickY;
		if (rawY <= -STICK_ENGAGE_THRESHOLD) {
			stickY = -1;
		} else if (rawY >= STICK_ENGAGE_THRESHOLD) {
			stickY = 1;
		} else if (Math.abs(rawY) < STICK_RELEASE_THRESHOLD) {
			stickY = 0;
		}

		// Standard W3C Gamepad indices:
		// 0: Cross / A | 1: Circle / B | 2: Square / X | 3: Triangle / Y
		// 4: L1 / LB   | 5: R1 / RB    | 9: Options / Start
		// 12: D-Up     | 13: D-Down    | 14: D-Left    | 15: D-Right
		const pauseEdge = justPressed(9);
		const confirmEdge = justPressed(0) || justPressed(9);

		if (mode === "menu" || mode === "gameover") {
			if (confirmEdge) {
				commands.push({ kind: "confirm" });
			}
		} else if (mode === "paused") {
			if (pauseEdge || justPressed(0) || justPressed(1)) {
				commands.push({ kind: "pause" });
			}
		} else if (mode === "playing") {
			if (pauseEdge) {
				commands.push({ kind: "pause" });
			} else {
				if (justPressed(14) || (stickX === -1 && this.prevStickX !== -1)) {
					commands.push({ kind: "action", action: "left" });
				}
				if (justPressed(15) || (stickX === 1 && this.prevStickX !== 1)) {
					commands.push({ kind: "action", action: "right" });
				}
				if (
					justPressed(0) ||
					justPressed(12) ||
					(stickY === -1 && this.prevStickY !== -1)
				) {
					commands.push({ kind: "action", action: "jump" });
				}
				if (justPressed(1) || justPressed(13) || (stickY === 1 && this.prevStickY !== 1)) {
					commands.push({ kind: "action", action: "duck" });
				}
				if (justPressed(2) || justPressed(3) || justPressed(4) || justPressed(5)) {
					commands.push({ kind: "action", action: "shield" });
				}
			}
		}

		this.prevButtons = pad.buttons.map((_, idx) => pressed(idx));
		this.prevStickX = stickX;
		this.prevStickY = stickY;
		return commands;
	}
}

export function formatGamepadName(id: string): string {
	const lower = id.toLowerCase();
	if (lower.includes("xbox") || lower.includes("xinput") || lower.includes("045e")) {
		return "Xbox Controller";
	}
	if (lower.includes("dualsense") || (lower.includes("054c") && lower.includes("0ce6"))) {
		return "PS5 DualSense";
	}
	if (
		lower.includes("dualshock") ||
		lower.includes("054c") ||
		lower.includes("wireless controller")
	) {
		return "PS4 DualShock";
	}
	if (lower.includes("pro controller") || lower.includes("nintendo")) {
		return "Switch Pro";
	}
	return "Gamepad";
}
