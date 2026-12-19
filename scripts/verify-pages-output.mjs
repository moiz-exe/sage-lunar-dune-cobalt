import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const outputDir = resolve(".output/public");
const indexPath = join(outputDir, "index.html");
const repositoryBase = "/sage-lunar-dune-cobalt/";

if (!existsSync(indexPath) || statSync(indexPath).size === 0) {
  throw new Error("The static build is missing a non-empty .output/public/index.html.");
}

const html = readFileSync(indexPath, "utf8");
const required = [
  ["HTML document", html.toLowerCase().includes("<!doctype html>")],
  ["Canvas game surface", html.includes("<canvas")],
  ["Inline game script", html.includes("<script>") && html.includes("requestAnimationFrame")],
  ["Game start control", html.includes('id="start"')],
  ["Touch controls", html.includes("pointerdown") || html.includes("pointerup")],
];
const missing = required.filter(([, present]) => !present).map(([label]) => label);
if (missing.length) {
  throw new Error("The standalone homepage is missing: " + missing.join(", "));
}

writeFileSync(join(outputDir, ".nojekyll"), "");
console.log("Verified standalone game homepage for " + repositoryBase + ".");
