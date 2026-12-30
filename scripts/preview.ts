import { join } from "node:path";

const distDir = join(process.cwd(), "dist");
const port = Number(process.env["PORT"] ?? 4173);

const server = Bun.serve({
	port,
	async fetch(request) {
		const url = new URL(request.url);
		const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
		const safePath = pathname.replace(/^\/+/, "");
		const file = Bun.file(join(distDir, safePath));
		if (await file.exists()) {
			return new Response(file);
		}
		return new Response("Not Found", { status: 404 });
	},
});

console.log(`Skatyng production preview running at ${server.url}`);
