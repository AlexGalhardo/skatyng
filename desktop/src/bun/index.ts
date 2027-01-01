import { BrowserWindow } from "electrobun/bun";
import { SteamworksBridge } from "./steamworks.ts";

const steam = new SteamworksBridge();
steam.init();

const mainWindow = new BrowserWindow({
	title: "Skatyng — Alpine Downhill Skateboard Runner",
	url: "views://mainview/index.html",
	frame: {
		width: 1280,
		height: 720,
		x: 120,
		y: 80,
	},
});

mainWindow.on("close", () => {
	steam.shutdown();
	process.exit(0);
});

process.on("SIGINT", () => {
	steam.shutdown();
	process.exit(0);
});
