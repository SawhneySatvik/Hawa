import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

const git = (args) => execFileSync("git", args, { maxBuffer: 20_000_000 });
const checkout = existsSync(".git");
const ignore = new Set([
  "node_modules",
  ".qa",
  ".hawa-data",
  ".vercel",
  "__pycache__",
  ".venv",
  ".openai",
  "test-results",
  "playwright-report",
  ".DS_Store",
]);
function releaseFiles(dir = ".") {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (ignore.has(entry.name) || entry.name.startsWith(".env")) return [];
    const path = dir === "." ? entry.name : dir + "/" + entry.name;
    return entry.isDirectory()
      ? releaseFiles(path)
      : entry.isFile()
        ? [path]
        : [];
  });
}
const paths = checkout
  ? git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"])
      .toString()
      .split("\0")
      .filter((p) => p && existsSync(p))
  : releaseFiles();
const sourceBytes = paths.reduce((sum, p) => sum + statSync(p).size, 0);
const packed = checkout
  ? execFileSync("git", ["pack-objects", "--stdout", "--revs"], {
      input: "HEAD\n",
      maxBuffer: 20_000_000,
    }).length
  : null;
const shell = paths.filter(
  (p) => p.startsWith("dist/") && !/\.(webp|woff2)$/.test(p),
);
const artBytes = paths
  .filter((p) => p.startsWith("dist/") && p.endsWith(".webp"))
  .reduce((sum, p) => sum + statSync(p).size, 0);
const transfer = shell.reduce(
  (total, p) => total + gzipSync(readFileSync(p)).length,
  0,
);
console.log(
  JSON.stringify(
    {
      trackedFiles: paths.length,
      trackedBytes: sourceBytes,
      packedHistoryBytes: packed,
      gzippedFirstPartyCodeBytes: transfer,
      totalArtworkBytes: artBytes,
      fontBytes: statSync("dist/dm-sans.woff2").size,
      coverArtworkBytes: statSync("dist/winter-rooftops.webp").size,
    },
    null,
    2,
  ),
);
if (
  Math.max(sourceBytes, packed) >= 10_000_000 ||
  transfer > 55_000 ||
  artBytes > 585000 ||
  statSync("dist/dm-sans.woff2").size > 48000 ||
  statSync("dist/winter-rooftops.webp").size > 310_000
)
  process.exitCode = 1;
