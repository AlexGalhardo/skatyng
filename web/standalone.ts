import index from "./index.html";

const args = new Set(process.argv.slice(2));
const portArg = process.argv.find((a) => a.startsWith("--port="));
const port = Number(portArg ? portArg.slice("--port=".length) : (process.env["PORT"] ?? 3000));
const shouldOpen = !args.has("--no-open");

const server = Bun.serve({
	port,
	routes: {
		"/": index,
	},
});

const url = String(server.url);
console.log(`Skatyng native binary running at ${url}`);
console.log("Press Ctrl+C to quit.");

if (shouldOpen) {
	const openCmd =
		process.platform === "darwin"
			? ["open", url]
			: process.platform === "win32"
				? ["cmd", "/c", "start", "", url]
				: ["xdg-open", url];
	try {
		Bun.spawn(openCmd, { stdout: "ignore", stderr: "ignore" });
	} catch {
		// Ignore if no desktop browser opener is available
	}
}
