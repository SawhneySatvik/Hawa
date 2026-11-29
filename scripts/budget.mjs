import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

const git = (args) => execFileSync("git", args, { maxBuffer: 20_000_000 });
const paths = git(["ls-files", "-z"]).toString().split("\0").filter(Boolean);
const sourceBytes = paths.reduce((sum, p) => sum + statSync(p).size, 0);
const packed = execFileSync("git", ["pack-objects", "--stdout", "--revs"], {
  input: "HEAD\n",
  maxBuffer: 20_000_000,
}).length;
const shell = paths.filter((p) => p.startsWith("dist/"));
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
      gzippedFirstPartyAssetsBytes: transfer,
    },
    null,
    2,
  ),
);
if (Math.max(sourceBytes, packed) >= 10_000_000 || transfer > 40_000)
  process.exitCode = 1;
