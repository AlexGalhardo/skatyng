import { rmSync } from "node:fs";
import tailwind from "bun-plugin-tailwind";

rmSync("dist", { recursive: true, force: true });

const result = await Bun.build({
	entrypoints: ["web/index.html"],
	outdir: "dist",
	minify: true,
	sourcemap: "linked",
	plugins: [tailwind],
});

if (!result.success) {
	console.error("Production build failed:");
	for (const log of result.logs) {
		console.error(log);
	}
	process.exit(1);
}

console.log(`Built ${result.outputs.length} production artifacts into dist/:`);
for (const output of result.outputs) {
	console.log(`  - ${output.path} (${(output.size / 1024).toFixed(1)} KB)`);
}
