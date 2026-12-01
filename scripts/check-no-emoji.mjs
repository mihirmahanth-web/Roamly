import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const IGNORE_DIRS = new Set(["node_modules", ".next", ".git"]);
const TARGET_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".md", ".css"]);

// Matches Extended_Pictographic (excluding copyright \u00A9 and registered \u00AE / \u2122)
// and Regional Indicator Symbols (country flags U+1F1E6..U+1F1FF)
const EMOJI_REGEX =
  /(?:(?![\u00A9\u00AE\u2122])\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}])/u;

const violations = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else if (TARGET_EXTS.has(path.extname(entry.name))) {
      // Skip this script itself
      if (fullPath.endsWith(path.join("scripts", "check-no-emoji.mjs"))) continue;
      const content = fs.readFileSync(fullPath, "utf8");
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (EMOJI_REGEX.test(line)) {
          violations.push(`${path.relative(ROOT, fullPath)}:${idx + 1}: ${line.trim()}`);
        }
      });
    }
  }
}

walk(ROOT);

if (violations.length > 0) {
  console.error("Emoji found in source files:");
  for (const v of violations) console.error("  " + v);
  process.exit(1);
} else {
  console.log("OK: No emoji found in source files.");
}
