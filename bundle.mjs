import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const shared = path.join(root, "upstream", "packages", "shared", "src");
const repositoryBarrel = path.join(shared, "server", "repositories", "index.ts");
const clickhouseRepository = path.join(shared, "server", "repositories", "clickhouse.ts");

const randomSource = fs.readFileSync(clickhouseRepository, "utf8");
const randomStart = randomSource.indexOf("export function clickhouseCompliantRandomCharacters()");
const crlfEnd = randomSource.indexOf("\r\n}\r\n", randomStart);
const lfEnd = randomSource.indexOf("\n}\n", randomStart);
const randomEnd = crlfEnd >= 0 ? crlfEnd : lfEnd;
if (randomStart < 0 || randomEnd < 0) {
  throw new Error("pinned clickhouseCompliantRandomCharacters() was not found");
}
const randomFunction = randomSource.slice(randomStart, randomEnd + (crlfEnd >= 0 ? 5 : 3));

await esbuild.build({
  absWorkingDir: root,
  entryPoints: ["src/trace_filter_lab.ts"],
  outfile: "dist/trace_filter_lab.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "external",
  logLevel: "info",
  plugins: [
    {
      name: "pinned-langfuse-source",
      setup(build) {
        build.onResolve({ filter: /^@langfuse\/shared\/src\/server$/ }, () => ({
          path: path.join(shared, "server", "tableMappings", "mapTracesTable.ts"),
        }));
        build.onResolve({ filter: /^@langfuse\/shared$/ }, () => ({
          path: path.join(shared, "tableDefinitions", "types.ts"),
        }));
        build.onResolve({ filter: /.*/ }, (args) => {
          if (!args.path.includes("repositories")) return null;
          const resolved = path.resolve(args.resolveDir, args.path).replaceAll("\\", "/");
          const barrel = resolved.endsWith("/index.ts") ? resolved : `${resolved}/index.ts`;
          if (barrel !== repositoryBarrel.replaceAll("\\", "/")) return null;
          return { path: repositoryBarrel, namespace: "repository-random" };
        });
        build.onLoad({ filter: /.*/, namespace: "repository-random" }, () => ({
          contents: `${randomFunction}\n`,
          loader: "ts",
          resolveDir: path.dirname(repositoryBarrel),
        }));
      },
    },
  ],
});
