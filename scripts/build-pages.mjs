import { createHash } from "node:crypto";
import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { fuelFeedPath, FUEL_FEED, FUEL_TILES } from "../src/Routes.ts";
import { fuelConsumptionFixtures } from "../src/modules/mockData.ts";

const dist = new URL("../dist/", import.meta.url);
const worker = await readFile(new URL("service-worker.js", import.meta.url), "utf8");
const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && !entry.name.endsWith(".md"))
  .map((entry) => relative(fileURLToPath(dist), join(entry.parentPath, entry.name)).replaceAll("\\", "/"))
  .sort();
const version = createHash("sha256").update(worker);
for (const file of files) {
  version.update(file).update(await readFile(new URL(file, dist)));
}

const routes = [FUEL_TILES, FUEL_FEED, ...fuelConsumptionFixtures.map(({ id }) => fuelFeedPath(id))]
  .map((path) => path.slice(1));
const index = new URL("index.html", dist);
for (const route of routes) {
  const dir = new URL(route + "/", dist);
  await mkdir(dir, { recursive: true });
  await cp(index, new URL("index.html", dir));
}
await cp(index, new URL("404.html", dist));
await writeFile(new URL(".nojekyll", dist), "");
await writeFile(new URL("service-worker.js", dist), worker
  .replace("__CACHE_VERSION__", version.digest("hex").slice(0, 16))
  .replace("__PRECACHE_FILES__", JSON.stringify(files))
  .replace("__PAGE_ROUTES__", JSON.stringify(["", ...routes])));
