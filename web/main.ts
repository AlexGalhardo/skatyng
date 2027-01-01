import { GameController } from "../shared/game/controller.ts";

const canvasRoot = document.getElementById("canvas-root");
const uiRoot = document.getElementById("ui-root");

if (!canvasRoot || !uiRoot) {
	throw new Error("Skatyng failed to mount: missing #canvas-root or #ui-root.");
}

const controller = new GameController(canvasRoot, uiRoot);
controller.start();
