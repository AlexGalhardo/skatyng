import { mkdirSync } from "node:fs";
import tailwind from "bun-plugin-tailwind";

const [major, minor] = Bun.version.split(".").map(Number);
if ((major ?? 0) < 1 || ((major ?? 0) === 1 && (minor ?? 0) < 5)) {
	console.error(`Skatyng requires Bun >= 1.5.0 (current: ${Bun.version}). Run: bun upgrade`);
	process.exit(1);
}

mkdirSync("dist", { recursive: true });
const outfile = process.platform === "win32" ? "dist/skatyng.exe" : "dist/skatyng";

const result = await Bun.build({
	entrypoints: ["web/standalone.ts"],
	plugins: [tailwind],
	minify: true,
	compile: {
		outfile,
	},
});

if (!result.success) {
	console.error("Native binary compilation failed:");
	for (const log of result.logs) {
		console.error(log);
	}
	process.exit(1);
}

const binaryFile = Bun.file(outfile);
const sizeMb = (binaryFile.size / (1024 * 1024)).toFixed(1);
console.log(`Compiled native standalone binary: ${outfile} (${sizeMb} MB)`);
