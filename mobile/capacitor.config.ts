import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
	appId: "com.alexgalhardo.skatyng",
	appName: "Skatyng",
	webDir: "../dist",
	backgroundColor: "#0f172a",
	android: {
		allowMixedContent: false,
		captureInput: true,
		webContentsDebuggingEnabled: false,
	},
	plugins: {
		StatusBar: {
			overlaysWebView: true,
			style: "DARK",
		},
	},
};

export default config;
