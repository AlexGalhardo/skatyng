import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME_PATHS = [
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
	"/Applications/Chromium.app/Contents/MacOS/Chromium",
	"/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
	"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
];

async function findBrowserBinary(): Promise<string> {
	for (const candidate of CHROME_PATHS) {
		if (await Bun.file(candidate).exists()) {
			return candidate;
		}
	}
	throw new Error("No Chromium binary found.");
}

interface CdpMessage {
	id?: number;
	method?: string;
	params?: Record<string, unknown>;
	result?: Record<string, unknown>;
	error?: { message: string };
}

class ScreencastClient {
	private ws: WebSocket;
	private nextId = 1;
	private pending = new Map<
		number,
		{ resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }
	>();
	public onFrame: ((data: string, timestamp: number, sessionId: number) => void) | null = null;

	private constructor(ws: WebSocket) {
		this.ws = ws;
		ws.addEventListener("message", (event) => {
			const msg = JSON.parse(String(event.data)) as CdpMessage;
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
			if (msg.method === "Page.screencastFrame" && this.onFrame) {
				const data = String(msg.params?.["data"] ?? "");
				const meta = (msg.params?.["metadata"] ?? {}) as { timestamp?: number };
				const sessionId = Number(msg.params?.["sessionId"] ?? 0);
				this.onFrame(data, meta.timestamp ?? Date.now() / 1000, sessionId);
			}
		});
	}

	public static async connect(wsUrl: string): Promise<ScreencastClient> {
		const ws = new WebSocket(wsUrl);
		await new Promise<void>((resolve, reject) => {
			ws.addEventListener("open", () => resolve(), { once: true });
			ws.addEventListener("error", () => reject(new Error("CDP WebSocket error")), {
				once: true,
			});
		});
		return new ScreencastClient(ws);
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
		const res = await this.send("Runtime.evaluate", {
			expression,
			returnByValue: true,
			awaitPromise: true,
		});
		return (res["result"] as { value?: T } | undefined)?.value as T;
	}

	public close(): void {
		this.ws.close();
	}
}

async function waitForDevTools(port: number): Promise<string> {
	const url = `http://127.0.0.1:${port}/json/list`;
	for (let i = 0; i < 60; i += 1) {
		try {
			const res = await fetch(url);
			if (res.ok) {
				const list = (await res.json()) as Array<{
					type: string;
					webSocketDebuggerUrl?: string;
				}>;
				const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
				if (page?.webSocketDebuggerUrl) {
					return page.webSocketDebuggerUrl;
				}
			}
		} catch {
			// Still booting
		}
		await Bun.sleep(150);
	}
	throw new Error("Timed out waiting for Chrome DevTools.");
}

async function main(): Promise<void> {
	const distDir = join(process.cwd(), "dist");
	const mediaDir = join(process.cwd(), "site", "public", "media");
	const frameDir = join(tmpdir(), `skatyng-frames-${Date.now()}`);
	const userDataDir = join(tmpdir(), `skatyng-rec-chrome-${Date.now()}`);
	mkdirSync(mediaDir, { recursive: true });
	mkdirSync(frameDir, { recursive: true });

	const server = Bun.serve({
		port: 4183,
		async fetch(req) {
			const pathname = new URL(req.url).pathname;
			const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
			const file = Bun.file(join(distDir, rel));
			if (await file.exists()) {
				return new Response(file);
			}
			return new Response("Not Found", { status: 404 });
		},
	});

	const chromeBin = await findBrowserBinary();
	const debugPort = 9231;
	const proc = Bun.spawn(
		[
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
			"--ignore-gpu-blocklist",
			"about:blank",
		],
		{ stdout: "ignore", stderr: "ignore" },
	);

	let cdp: ScreencastClient | null = null;
	try {
		const wsUrl = await waitForDevTools(debugPort);
		cdp = await ScreencastClient.connect(wsUrl);
		await cdp.send("Page.enable");
		await cdp.send("Runtime.enable");
		await cdp.send("Emulation.setDeviceMetricsOverride", {
			width: 1280,
			height: 720,
			deviceScaleFactor: 1,
			mobile: false,
		});

		await cdp.send("Page.navigate", { url: "http://127.0.0.1:4183/" });
		await Bun.sleep(1500);

		// Enable Expert Bot ("See Bot Playing") via localStorage and reload cleanly
		await cdp.evalJs(`(() => {
			const raw = localStorage.getItem("skatyng.profile.v1");
			const prof = raw ? JSON.parse(raw) : {
				version: 1,
				stats: { totalRuns: 0, bestDistanceMeters: 0, bestScore: 0, totalDistanceMeters: 0, totalCoins: 0, totalNearMisses: 0 },
				settings: { sfxEnabled: false, musicEnabled: false, cameraShakeEnabled: true, highQuality: true, watchBotEnabled: true },
				coinBank: 0,
				upgrades: { magnet: 5, multiplier: 5, shield: 5, springs: 5, turbo: 5 },
				runs: []
			};
			prof.settings.watchBotEnabled = true;
			prof.upgrades = { magnet: 5, multiplier: 5, shield: 5, springs: 5, turbo: 5 };
			localStorage.setItem("skatyng.profile.v1", JSON.stringify(prof));
		})()`);

		await cdp.send("Page.reload");
		await Bun.sleep(1200);

		// Start deterministic Everest Expert Bot run
		await cdp.evalJs(`window.__SKATYNG__.startRun(60000);`);
		await Bun.sleep(400);

		// Capture poster PNG
		const posterRes = await cdp.send("Page.captureScreenshot", { format: "png" });
		await Bun.write(
			join(mediaDir, "gameplay-poster.png"),
			Buffer.from(String(posterRes["data"] ?? ""), "base64"),
		);

		const frames: Array<{ path: string; ts: number }> = [];
		let frameIdx = 0;

		cdp.onFrame = (data, timestamp, sessionId) => {
			const filePath = join(frameDir, `frame_${String(frameIdx).padStart(5, "0")}.jpg`);
			frameIdx += 1;
			writeFileSync(filePath, Buffer.from(data, "base64"));
			frames.push({ path: filePath, ts: timestamp });
			void cdp?.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
		};

		console.log("Recording 60 seconds of live Expert Bot gameplay...");
		await cdp.send("Page.startScreencast", {
			format: "jpeg",
			quality: 84,
			maxWidth: 1280,
			maxHeight: 720,
			everyNthFrame: 1,
		});

		const durationMs = 60_000;
		const startWall = Date.now();
		let seedCounter = 1;
		while (Date.now() - startWall < durationMs) {
			await Bun.sleep(1000);
			// If bot ever wipes out during the 60s showcase, immediately restart a fresh run
			const mode = await cdp.evalJs<string>(`window.__SKATYNG__.getSnapshot().mode`);
			if (mode === "gameover") {
				seedCounter += 1;
				await cdp.evalJs(`window.__SKATYNG__.startRun(${60000 + seedCounter * 7919});`);
			}
		}

		await cdp.send("Page.stopScreencast");
		await Bun.sleep(300);

		const endSnap = await cdp.evalJs<{ distanceMeters: number; score: number; coins: number }>(
			`(() => { const s = window.__SKATYNG__.getSnapshot(); return { distanceMeters: s.distanceMeters, score: s.score, coins: s.coins }; })()`,
		);
		console.log(`Captured ${frames.length} frames. End snapshot:`, endSnap);

		// Build ffmpeg concat manifest with accurate inter-frame durations
		const manifestLines: string[] = [];
		for (let i = 0; i < frames.length; i += 1) {
			const cur = frames[i]!;
			const next = frames[i + 1];
			const dur = next ? Math.max(0.016, Math.min(0.25, next.ts - cur.ts)) : 0.04;
			manifestLines.push(`file '${cur.path.replace(/'/g, "'\\''")}'`);
			manifestLines.push(`duration ${dur.toFixed(4)}`);
		}
		if (frames.length > 0) {
			manifestLines.push(`file '${frames[frames.length - 1]!.path.replace(/'/g, "'\\''")}'`);
		}
		const manifestPath = join(frameDir, "frames.txt");
		writeFileSync(manifestPath, manifestLines.join("\n"));

		const outMp4 = join(mediaDir, "expert-bot-gameplay.mp4");
		const ff = Bun.spawnSync(
			[
				"ffmpeg",
				"-y",
				"-f",
				"concat",
				"-safe",
				"0",
				"-i",
				manifestPath,
				"-vf",
				"scale=1280:720:flags=lanczos,fps=30",
				"-c:v",
				"libx264",
				"-preset",
				"medium",
				"-crf",
				"24",
				"-pix_fmt",
				"yuv420p",
				"-movflags",
				"+faststart",
				"-t",
				"60",
				outMp4,
			],
			{ stdout: "pipe", stderr: "pipe" },
		);

		if (ff.exitCode !== 0) {
			throw new Error(`ffmpeg failed: ${ff.stderr.toString()}`);
		}

		const mp4File = Bun.file(outMp4);
		console.log(
			`Encoded 60s gameplay video: ${outMp4} (${(mp4File.size / (1024 * 1024)).toFixed(2)} MB)`,
		);
	} finally {
		cdp?.close();
		proc.kill();
		server.stop(true);
		await Bun.sleep(400);
		rmSync(frameDir, { recursive: true, force: true });
		rmSync(userDataDir, { recursive: true, force: true });
	}
}

await main();
