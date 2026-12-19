import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const outputDir = resolve(".output/public");
const indexPath = join(outputDir, "index.html");
const repositoryBase = "/sage-lunar-dune-cobalt/";

if (!existsSync(indexPath) || statSync(indexPath).size === 0) {
  throw new Error("The static build is missing a non-empty .output/public/index.html.");
}

const html = readFileSync(indexPath, "utf8");
for (const [label, pattern] of [
  ["HTML document", /<!doctype html>/i],
  ["Canvas game surface", /<canvas\\b/i],
  ["Inline game script", /<script>[\\s\\S]*requestAnimationFrame[\\s\\S]*<\\/script>/i],
  ["Game start control", /id=["']start["']/i],
  ["Touch controls", /pointerdown|pointerup/i],
]) {
  if (!pattern.test(html)) throw new Error("The standalone homepage is missing: " + label);
}

writeFileSync(join(outputDir, ".nojekyll"), "");
console.log("Verified standalone game homepage for " + repositoryBase + ".");
