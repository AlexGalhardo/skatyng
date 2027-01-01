import type { GameMode, PlayerActionInput } from "../simulation/types.ts";
import { GamepadMapper, formatGamepadName } from "./gamepad-mapper.ts";

export interface InputCallbacks {
	getMode: () => GameMode;
	onAction: (action: PlayerActionInput) => void;
	onPauseToggle: () => void;
	onPrimaryConfirm: () => void;
	onToggleFullscreen?: () => void;
	onUserGesture: () => void;
	onGamepadStatusChange?: (connectedName: string | null) => void;
}

interface RumbleActuatorLike {
	playEffect?: (
		type: string,
		params: { duration: number; strongMagnitude: number; weakMagnitude: number },
	) => Promise<string>;
}

export class InputController {
	private readonly callbacks: InputCallbacks;
	private readonly target: HTMLElement;
	private readonly gamepadMapper = new GamepadMapper();
	private touchStartX = 0;
	private touchStartY = 0;
	private touchActive = false;
	private lastTapTime = 0;
	private activeGamepadName: string | null = null;

	public constructor(target: HTMLElement, callbacks: InputCallbacks) {
		this.target = target;
		this.callbacks = callbacks;

		window.addEventListener("keydown", this.handleKeyDown);
		window.addEventListener("gamepadconnected", this.handleGamepadConnection);
		window.addEventListener("gamepaddisconnected", this.handleGamepadConnection);
		this.target.addEventListener("touchstart", this.handleTouchStart, { passive: true });
		this.target.addEventListener("touchend", this.handleTouchEnd, { passive: true });
	}

	private getPrimaryGamepad(): Gamepad | null {
		if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") {
			return null;
		}
		const pads = navigator.getGamepads();
		for (const pad of pads) {
			if (pad && pad.connected) {
				return pad;
			}
		}
		return null;
	}

	private syncGamepadStatus(pad: Gamepad | null): void {
		const nextName = pad ? formatGamepadName(pad.id) : null;
		if (nextName !== this.activeGamepadName) {
			this.activeGamepadName = nextName;
			this.callbacks.onGamepadStatusChange?.(nextName);
		}
	}

	private handleGamepadConnection = (): void => {
		this.syncGamepadStatus(this.getPrimaryGamepad());
	};

	public pollGamepad(): void {
		const pad = this.getPrimaryGamepad();
		this.syncGamepadStatus(pad);
		if (!pad) {
			this.gamepadMapper.reset();
			return;
		}

		const commands = this.gamepadMapper.poll(pad, this.callbacks.getMode());
		if (commands.length > 0) {
			this.callbacks.onUserGesture();
		}

		for (const cmd of commands) {
			if (cmd.kind === "action") {
				this.callbacks.onAction(cmd.action);
			} else if (cmd.kind === "pause") {
				this.callbacks.onPauseToggle();
			} else if (cmd.kind === "confirm") {
				this.callbacks.onPrimaryConfirm();
			}
		}
	}

	public triggerRumble(durationMs: number, strong: number, weak: number): void {
		const pad = this.getPrimaryGamepad();
		if (!pad) {
			return;
		}
		const actuator = (pad as unknown as { vibrationActuator?: RumbleActuatorLike })
			.vibrationActuator;
		if (actuator && typeof actuator.playEffect === "function") {
			void actuator
				.playEffect("dual-rumble", {
					duration: durationMs,
					strongMagnitude: Math.max(0, Math.min(1, strong)),
					weakMagnitude: Math.max(0, Math.min(1, weak)),
				})
				.catch(() => {});
		}
	}

	private handleKeyDown = (event: KeyboardEvent): void => {
		this.callbacks.onUserGesture();
		const code = event.code;
		const mode = this.callbacks.getMode();

		if (
			code === "ArrowLeft" ||
			code === "ArrowRight" ||
			code === "ArrowUp" ||
			code === "ArrowDown" ||
			code === "Space"
		) {
			event.preventDefault();
		}

		if (event.repeat) {
			return;
		}

		if (code === "F11") {
			event.preventDefault();
			this.callbacks.onToggleFullscreen?.();
			return;
		}

		if (code === "Escape" || code === "KeyP") {
			if (mode === "playing" || mode === "paused") {
				this.callbacks.onPauseToggle();
			}
			return;
		}

		if (mode === "menu" || mode === "gameover") {
			if (code === "Space" || code === "Enter" || code === "KeyR") {
				this.callbacks.onPrimaryConfirm();
			}
			return;
		}

		if (mode !== "playing") {
			return;
		}

		switch (code) {
			case "ArrowLeft":
			case "KeyA":
				this.callbacks.onAction("left");
				break;
			case "ArrowRight":
			case "KeyD":
				this.callbacks.onAction("right");
				break;
			case "ArrowUp":
			case "KeyW":
			case "Space":
				this.callbacks.onAction("jump");
				break;
			case "ArrowDown":
			case "KeyS":
				this.callbacks.onAction("duck");
				break;
			case "KeyE":
			case "ShiftLeft":
			case "ShiftRight":
				this.callbacks.onAction("shield");
				break;
			default:
				break;
		}
	};

	private handleTouchStart = (event: TouchEvent): void => {
		this.callbacks.onUserGesture();
		const touch = event.touches[0];
		if (!touch) {
			return;
		}
		this.touchStartX = touch.clientX;
		this.touchStartY = touch.clientY;
		this.touchActive = true;
	};

	private handleTouchEnd = (event: TouchEvent): void => {
		if (!this.touchActive) {
			return;
		}
		this.touchActive = false;
		if (this.callbacks.getMode() !== "playing") {
			return;
		}
		const touch = event.changedTouches[0];
		if (!touch) {
			return;
		}
		const dx = touch.clientX - this.touchStartX;
		const dy = touch.clientY - this.touchStartY;
		const absX = Math.abs(dx);
		const absY = Math.abs(dy);
		const threshold = 28;

		if (absX < threshold && absY < threshold) {
			const now = performance.now();
			if (now - this.lastTapTime < 300) {
				this.callbacks.onAction("shield");
				this.lastTapTime = 0;
			} else {
				this.lastTapTime = now;
			}
			return;
		}

		if (absX > absY) {
			this.callbacks.onAction(dx > 0 ? "right" : "left");
		} else {
			this.callbacks.onAction(dy < 0 ? "jump" : "duck");
		}
	};

	public dispose(): void {
		window.removeEventListener("keydown", this.handleKeyDown);
		window.removeEventListener("gamepadconnected", this.handleGamepadConnection);
		window.removeEventListener("gamepaddisconnected", this.handleGamepadConnection);
		this.target.removeEventListener("touchstart", this.handleTouchStart);
		this.target.removeEventListener("touchend", this.handleTouchEnd);
	}
}
