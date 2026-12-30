import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Bundles the page into the app's resources, next to the data files model/pack.py writes there. The app never loads it
// from the network.
const source = join(import.meta.dir, "..", "src");
const out = join(import.meta.dir, "..", "..", "Nuo", "Resources", "Exercise3D");
mkdirSync(out, { recursive: true });
const result = await Bun.build({ entrypoints: [join(source, "main.ts")], target: "browser", format: "iife", minify: true });
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
writeFileSync(join(out, "exercise-3d.js"), await result.outputs[0]!.text());
copyFileSync(join(source, "screen.css"), join(out, "exercise-3d.css"));
copyFileSync(join(source, "screen.html"), join(out, "exercise-3d.html"));
console.log(`exercise-3d.js ${(Bun.file(join(out, "exercise-3d.js")).size / 1024).toFixed(0)} KB`);
