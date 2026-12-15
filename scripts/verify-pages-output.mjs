import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const outputDir = resolve(".output/public");
const indexPath = join(outputDir, "index.html");
const repositoryBase = "/sage-lunar-dune-cobalt/";

if (!existsSync(indexPath) || statSync(indexPath).size === 0) {
  throw new Error("The static build is missing a non-empty .output/public/index.html.");
}

const html = readFileSync(indexPath, "utf8");
if (!/<script\b/i.test(html)) {
  throw new Error("The generated page does not reference a JavaScript entry point.");
}
if (!/<link\b[^>]*\brel=["']stylesheet["']/i.test(html)) {
  throw new Error("The generated page does not reference a stylesheet.");
}

const references = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)]
  .map((match) => match[1])
  .filter((value) => value && !/^(?:https?:|data:|mailto:|tel:|#|javascript:)/i.test(value));

const missing = [];
const outsideBase = [];

for (const reference of references) {
  const url = new URL(reference, `https://pages.invalid${repositoryBase}`);
  if (url.origin !== "https://pages.invalid") continue;

  let relativePath = decodeURIComponent(url.pathname);
  if (relativePath.startsWith(repositoryBase)) {
    relativePath = relativePath.slice(repositoryBase.length);
  } else if (relativePath.startsWith("/")) {
    outsideBase.push(reference);
    continue;
  }

  relativePath = relativePath.replace(/^\/+/, "");
  const target = resolve(outputDir, relativePath || "index.html");
  if (target !== outputDir && !target.startsWith(outputDir + sep)) {
    missing.push(reference);
    continue;
  }
  const filePath = relativePath.endsWith("/") ? join(target, "index.html") : target;
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    missing.push(reference);
  }
}

if (outsideBase.length) {
  throw new Error(`Generated root-relative URLs bypass the GitHub Pages repository base: ${outsideBase.join(", ")}`);
}
if (missing.length) {
  throw new Error(`Generated HTML references missing files: ${missing.join(", ")}`);
}

writeFileSync(join(outputDir, ".nojekyll"), "");
console.log(`Verified static HTML and ${references.length} local asset references for ${repositoryBase}.`);
