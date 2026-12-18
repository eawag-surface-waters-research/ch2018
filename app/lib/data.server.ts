// Build-time data access. Only route loaders use this; loaders run during prerendering.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Lake, LakeData } from "./data";

const DATA_DIR = join(process.cwd(), "public", "data");

let lakesCache: Lake[] | undefined;

export function readLakes(): Lake[] {
  lakesCache ??= JSON.parse(readFileSync(join(DATA_DIR, "lakes.json"), "utf8")) as Lake[];
  return lakesCache;
}

export function readLakeData(slug: string): LakeData {
  return JSON.parse(readFileSync(join(DATA_DIR, "lakes", `${slug}.json`), "utf8")) as LakeData;
}
