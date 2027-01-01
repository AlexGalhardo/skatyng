import { describe, expect, test } from "bun:test";
import {
	GamepadMapper,
	formatGamepadName,
	type GamepadButtonLike,
	type GamepadStateLike,
} from "../shared/game/input/gamepad-mapper.ts";

function makePad(
	pressedIndices: number[] = [],
	axes: number[] = [0, 0, 0, 0],
	id = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)",
): GamepadStateLike {
	const buttons: GamepadButtonLike[] = Array.from({ length: 16 }, (_, idx) => ({
		pressed: pressedIndices.includes(idx),
		value: pressedIndices.includes(idx) ? 1 : 0,
	}));
	return { id, connected: true, buttons, axes };
}

describe("GamepadMapper (PS4 / DualSense / Xbox / Generic)", () => {
	test("identifies DualSense, DualShock 4, Xbox, Switch Pro, and generic controllers", () => {
		expect(
			formatGamepadName("DualSense Wireless Controller (Vendor: 054c Product: 0ce6)"),
		).toBe("PS5 DualSense");
		expect(formatGamepadName("Wireless Controller (STANDARD GAMEPAD Vendor: 054c)")).toBe(
			"PS4 DualShock",
		);
		expect(formatGamepadName("Xbox Wireless Controller (XINPUT)")).toBe("Xbox Controller");
		expect(formatGamepadName("Nintendo Switch Pro Controller")).toBe("Switch Pro");
		expect(formatGamepadName("Generic USB Joystick")).toBe("Gamepad");
	});

	test("edge-triggers D-pad and face buttons during gameplay without repeating while held", () => {
		const mapper = new GamepadMapper();

		// Press D-Pad Left (14) + Cross/A Jump (0)
		expect(mapper.poll(makePad([14, 0]), "playing")).toEqual([
			{ kind: "action", action: "left" },
			{ kind: "action", action: "jump" },
		]);

		// Holding same buttons on next frame emits nothing
		expect(mapper.poll(makePad([14, 0]), "playing")).toEqual([]);

		// Release, then press Circle/B Duck (1) and R1/RB Shield (5)
		expect(mapper.poll(makePad([]), "playing")).toEqual([]);
		expect(mapper.poll(makePad([1, 5]), "playing")).toEqual([
			{ kind: "action", action: "duck" },
			{ kind: "action", action: "shield" },
		]);
	});

	test("applies clean deadzone hysteresis on left analog stick X and Y axes", () => {
		const mapper = new GamepadMapper();

		// Small stick drift inside deadzone emits nothing
		expect(mapper.poll(makePad([], [0.25, -0.2]), "playing")).toEqual([]);

		// Push stick right past engage threshold
		expect(mapper.poll(makePad([], [0.8, 0]), "playing")).toEqual([
			{ kind: "action", action: "right" },
		]);

		// Still tilted right at 0.35 (above release threshold 0.22): should not re-trigger
		expect(mapper.poll(makePad([], [0.35, 0]), "playing")).toEqual([]);

		// Return to center, then push right again: cleanly triggers a second lane switch
		expect(mapper.poll(makePad([], [0.05, 0]), "playing")).toEqual([]);
		expect(mapper.poll(makePad([], [0.75, 0]), "playing")).toEqual([
			{ kind: "action", action: "right" },
		]);

		// Push stick down for tuck / fast-fall
		expect(mapper.poll(makePad([], [0, 0.85]), "playing")).toEqual([
			{ kind: "action", action: "duck" },
		]);
	});

	test("maps Cross/A and Start/Options to confirm in menu/gameover and pause/resume in play", () => {
		const mapper = new GamepadMapper();

		expect(mapper.poll(makePad([0]), "menu")).toEqual([{ kind: "confirm" }]);
		expect(mapper.poll(makePad([]), "playing")).toEqual([]);

		// Options/Start (9) pauses run
		expect(mapper.poll(makePad([9]), "playing")).toEqual([{ kind: "pause" }]);
		expect(mapper.poll(makePad([]), "paused")).toEqual([]);

		// Cross/A (0) resumes run
		expect(mapper.poll(makePad([0]), "paused")).toEqual([{ kind: "pause" }]);
		expect(mapper.poll(makePad([]), "gameover")).toEqual([]);

		// Cross/A restarts from gameover
		expect(mapper.poll(makePad([0]), "gameover")).toEqual([{ kind: "confirm" }]);
	});

	test("resets cleanly on controller disconnect", () => {
		const mapper = new GamepadMapper();
		expect(mapper.poll(makePad([0]), "playing")).toEqual([{ kind: "action", action: "jump" }]);
		expect(mapper.poll(null, "playing")).toEqual([]);
		// Reconnecting with button pressed registers cleanly again
		expect(mapper.poll(makePad([0]), "playing")).toEqual([{ kind: "action", action: "jump" }]);
	});
});
