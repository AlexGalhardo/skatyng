import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME_PATHS = [
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
	"/Applications/Chromium.app/Contents/MacOS/Chromium",
	"/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
	"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
	"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
	"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];

async function findBrowserBinary(): Promise<string> {
	for (const candidate of CHROME_PATHS) {
		if (await Bun.file(candidate).exists()) {
			return candidate;
		}
	}
	throw new Error("No Chromium-based browser found for headless verification.");
}

interface CdpResponse {
	id?: number;
	method?: string;
	params?: Record<string, unknown>;
	result?: Record<string, unknown>;
	error?: { message: string };
}

class CdpClient {
	private ws: WebSocket;
	private nextId = 1;
	private pending = new Map<
		number,
		{ resolve: (value: Record<string, unknown>) => void; reject: (err: Error) => void }
	>();
	public readonly consoleErrors: string[] = [];
	public readonly pageExceptions: string[] = [];

	private constructor(ws: WebSocket) {
		this.ws = ws;
		ws.addEventListener("message", (event) => {
			const msg = JSON.parse(String(event.data)) as CdpResponse;
			if (msg.id !== undefined) {
				const entry = this.pending.get(msg.id);
				if (entry) {
					this.pending.delete(msg.id);
					if (msg.error) {
						entry.reject(new Error(msg.error.message));
					} else {
						entry.resolve(msg.result ?? {});
					}
				}
				return;
			}
			if (msg.method === "Runtime.exceptionThrown") {
				const details = msg.params?.["exceptionDetails"] as { text?: string } | undefined;
				this.pageExceptions.push(details?.text ?? JSON.stringify(msg.params));
			} else if (msg.method === "Runtime.consoleAPICalled") {
				const type = String(msg.params?.["type"] ?? "");
				if (type === "error") {
					this.consoleErrors.push(JSON.stringify(msg.params?.["args"] ?? []));
				}
			}
		});
	}

	public static async connect(wsUrl: string): Promise<CdpClient> {
		const ws = new WebSocket(wsUrl);
		await new Promise<void>((resolve, reject) => {
			ws.addEventListener("open", () => resolve(), { once: true });
			ws.addEventListener("error", () => reject(new Error("CDP WebSocket error")), {
				once: true,
			});
		});
		return new CdpClient(ws);
	}

	public send(
		method: string,
		params: Record<string, unknown> = {},
	): Promise<Record<string, unknown>> {
		const id = this.nextId++;
		return new Promise((resolve, reject) => {
			this.pending.set(id, { resolve, reject });
			this.ws.send(JSON.stringify({ id, method, params }));
		});
	}

	public async evalJs<T = unknown>(expression: string): Promise<T> {
		const result = await this.send("Runtime.evaluate", {
			expression,
			returnByValue: true,
			awaitPromise: true,
		});
		const inner = result["result"] as { value?: T } | undefined;
		return inner?.value as T;
	}

	public async screenshot(outputPath: string): Promise<void> {
		const res = await this.send("Page.captureScreenshot", { format: "png" });
		const data = String(res["data"] ?? "");
		const bytes = Buffer.from(data, "base64");
		await Bun.write(outputPath, bytes);
	}

	public close(): void {
		this.ws.close();
	}
}

async function waitForDevTools(port: number): Promise<string> {
	const url = `http://127.0.0.1:${port}/json/list`;
	for (let attempt = 0; attempt < 50; attempt += 1) {
		try {
			const res = await fetch(url);
			if (res.ok) {
				const targets = (await res.json()) as Array<{
					type: string;
					webSocketDebuggerUrl?: string;
				}>;
				const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
				if (page?.webSocketDebuggerUrl) {
					return page.webSocketDebuggerUrl;
				}
			}
		} catch {
			// Chrome still starting
		}
		await Bun.sleep(150);
	}
	throw new Error("Timed out waiting for Chromium DevTools endpoint.");
}

async function main(): Promise<void> {
	const distDir = join(process.cwd(), "dist");
	const shotDir = join(process.cwd(), ".screenshots");
	mkdirSync(shotDir, { recursive: true });

	const server = Bun.serve({
		port: 4179,
		async fetch(request) {
			const url = new URL(request.url);
			const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
			const file = Bun.file(join(distDir, pathname.replace(/^\/+/, "")));
			if (await file.exists()) {
				return new Response(file);
			}
			return new Response("Not Found", { status: 404 });
		},
	});

	const chromeBin = await findBrowserBinary();
	const userDataDir = join(tmpdir(), `skatyng-chrome-${Date.now()}`);
	const debugPort = 9229;

	const isMac = process.platform === "darwin";
	const chromeArgs = [
		chromeBin,
		"--headless=new",
		"--remote-debugging-address=127.0.0.1",
		`--remote-debugging-port=${debugPort}`,
		"--remote-allow-origins=*",
		`--user-data-dir=${userDataDir}`,
		"--window-size=1280,720",
		"--no-first-run",
		"--no-default-browser-check",
		"--enable-webgl",
		...(isMac
			? ["--ignore-gpu-blocklist"]
			: [
					"--disable-gpu-sandbox",
					"--use-gl=angle",
					"--use-angle=swiftshader",
					"--enable-unsafe-swiftshader",
				]),
		"about:blank",
	];

	const proc = Bun.spawn(chromeArgs, { stdout: "ignore", stderr: "pipe" });

	let stderrLog = "";
	void (async () => {
		const reader = proc.stderr.getReader();
		const decoder = new TextDecoder();
		while (true) {
			const { done, value } = await reader.read();
			if (done) {
				break;
			}
			stderrLog += decoder.decode(value, { stream: true });
		}
	})();

	let cdp: CdpClient | null = null;
	try {
		const wsUrl = await waitForDevTools(debugPort);
		cdp = await CdpClient.connect(wsUrl);
		await cdp.send("Page.enable");
		await cdp.send("Runtime.enable");
		await cdp.send("Emulation.setDeviceMetricsOverride", {
			width: 1280,
			height: 720,
			deviceScaleFactor: 1,
			mobile: false,
		});

		await cdp.send("Page.navigate", { url: "http://127.0.0.1:4179/" });
		await Bun.sleep(1600);

		const canvasDims = await cdp.evalJs<{ w: number; h: number; mode: string }>(
			`(() => {
				const c = document.querySelector("canvas");
				const s = window.__SKATYNG__?.getSnapshot();
				return { w: c?.width ?? 0, h: c?.height ?? 0, mode: s?.mode ?? "missing" };
			})()`,
		);
		console.log("Menu state:", canvasDims);
		if (canvasDims.w < 640 || canvasDims.h < 360 || canvasDims.mode !== "menu") {
			throw new Error(`Invalid canvas/menu state: ${JSON.stringify(canvasDims)}`);
		}
		await cdp.screenshot(join(shotDir, "01-menu.png"));

		// Start deterministic run and capture active downhill skating
		await cdp.evalJs(`window.__SKATYNG__.startRun(2026);`);
		await Bun.sleep(1100);
		await cdp.screenshot(join(shotDir, "02-gameplay.png"));

		// Activate power-ups + jump for action shot
		await cdp.evalJs(`
			window.__SKATYNG__.activatePowerUp("shield");
			window.__SKATYNG__.activatePowerUp("multiplier");
			window.__SKATYNG__.queueAction("right");
			window.__SKATYNG__.queueAction("jump");
		`);
		await Bun.sleep(320);
		const playSnap = await cdp.evalJs<{ mode: string; distance: number; score: number }>(
			`(() => {
				const s = window.__SKATYNG__.getSnapshot();
				return { mode: s.mode, distance: s.distanceMeters, score: s.score };
			})()`,
		);
		console.log("Active gameplay state:", playSnap);
		await cdp.screenshot(join(shotDir, "03-action-powerups.png"));

		// Start fresh unshielded run and wait briefly for a natural crash to capture Run Summary + History
		await cdp.evalJs(`window.__SKATYNG__.startRun(5555);`);
		let crashed = false;
		for (let i = 0; i < 45; i += 1) {
			await Bun.sleep(250);
			const mode = await cdp.evalJs<string>(`window.__SKATYNG__.getSnapshot().mode`);
			if (mode === "gameover") {
				crashed = true;
				break;
			}
		}
		console.log("Crash summary reached:", crashed);
		await cdp.screenshot(join(shotDir, "04-summary.png"));

		// Open Run History modal to inspect table layout
		await cdp.evalJs(`document.querySelector("#btn-summary-history")?.click();`);
		await Bun.sleep(250);
		await cdp.screenshot(join(shotDir, "05-history.png"));

		if (cdp.pageExceptions.length > 0 || cdp.consoleErrors.length > 0) {
			console.error("Page exceptions:", cdp.pageExceptions);
			console.error("Console errors:", cdp.consoleErrors);
			process.exitCode = 1;
		} else {
			console.log(
				"Browser verification PASSED: 0 console errors, 0 page exceptions, 5 screenshots captured.",
			);
		}
	} catch (err) {
		console.error("Browser stderr:", stderrLog.slice(0, 1500));
		throw err;
	} finally {
		cdp?.close();
		proc.kill();
		server.stop(true);
		await Bun.sleep(450);
		try {
			rmSync(userDataDir, { recursive: true, force: true });
		} catch {
			// Ignore transient Windows file lock on Chromium temp profile cleanup.
		}
	}
}

await main();
