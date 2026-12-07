// node scripts/new-video.mjs <ten-video>   (hoặc npm.cmd run new -- <ten-video>)
// Copies projects/_template to projects/<ten-video> and links the shared engine + node_modules into it
// (directory junctions: HyperFrames will not load files above a project folder, so "../../engine" cannot work).
import { cpSync, existsSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";

const name = process.argv[2];
if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) {
  console.error("usage: node scripts/new-video.mjs <ten-video>   (lowercase, digits, dashes)");
  process.exit(1);
}
const root = resolve(import.meta.dirname, "..");
const dest = join(root, "projects", name);
if (existsSync(dest)) {
  console.error(`projects/${name} already exists`);
  process.exit(1);
}
const LINKS = ["engine", "node_modules"];
cpSync(join(root, "projects", "_template"), dest, {
  recursive: true,
  filter: (src) => !LINKS.some((l) => src === join(root, "projects", "_template", l)) && !src.includes(".hyperframes"),
});
for (const l of LINKS) symlinkSync(join(root, l), join(dest, l), "junction");
console.log(`projects/${name} ready: edit storyboard.md, put files in assets/, build index.html, render to output.mp4`);
