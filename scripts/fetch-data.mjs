// Copies the ch2018 summary data from the Datalakes S3 bucket into public/data.
// Run with `npm run fetch-data` to refresh the data.
//
// Output:
//   public/data/lakes.json         normalised lake list (trimmed names, numbers, slug, coordinates)
//   public/data/lakes/<slug>.json  per-lake summary, byte-for-byte copy of the source file
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE = "https://datalakes-eawag.s3.eu-central-1.amazonaws.com/ch2018";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "data");

// Approximate lake centres (WGS84, 0.1°) from the README of the full dataset on ERIC Open,
// https://doi.org/10.25678/0002SF
const COORDINATES = {
  "Lower-Constance": [47.7, 9.1],
  Klontaler: [47.0, 9.0],
  Joux: [46.6, 6.3],
  Maggiore: [46.0, 8.6],
  "Lower-Lugano": [46.0, 8.9],
  "Upper-Lugano": [46.0, 9.0],
  Pfaffikon: [47.4, 8.8],
  StMoritz: [46.5, 9.8],
  "Lucerne-Alpnacher": [47.0, 8.3],
  "Lucerne-Gersauer": [47.0, 8.5],
  "Lucerne-Kreuztrichter": [47.0, 8.4],
  "Lucerne-Urnersee": [47.0, 8.6],
  Walen: [47.1, 9.2],
  "Upper-Zurich": [47.2, 8.9],
  Poschiavo: [46.3, 10.1],
  Silvaplana: [46.4, 9.8],
  Sils: [46.4, 9.7],
  Rot: [47.1, 8.3],
  LakeDavos: [46.5, 9.9],
  LacdelHongrin: [46.4, 7.0],
  Oeschinensee: [46.3, 7.7],
  Biel: [47.1, 7.2],
  "Upper-Constance": [47.7, 9.4],
  Brienz: [46.7, 8.0],
  Geneva: [46.5, 6.5],
  Greifen: [47.3, 8.7],
  Murten: [46.9, 7.1],
  Neuchatel: [46.9, 6.9],
  "Lower-Zurich": [47.3, 8.7],
};

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  return res;
}

const raw = await (await get(`${SOURCE}/lakes.json`)).json();
await mkdir(join(OUT, "lakes"), { recursive: true });

const lakes = [];
for (const lake of raw) {
  const coords = COORDINATES[lake.id];
  if (!coords) throw new Error(`No coordinates for ${lake.id}`);
  const slug = lake.id.toLowerCase();
  const body = await (await get(`${SOURCE}/files/${lake.id}.json`)).text();
  JSON.parse(body); // fail loudly on a corrupt file
  await writeFile(join(OUT, "lakes", `${slug}.json`), body);
  lakes.push({
    id: lake.id,
    slug,
    name: lake.name.trim(),
    altitude: Number(lake.altitude),
    area: Number(lake.area),
    volume: Number(lake.volume),
    latitude: coords[0],
    longitude: coords[1],
  });
  console.log(`  ${lake.id} -> lakes/${slug}.json`);
}

await writeFile(join(OUT, "lakes.json"), JSON.stringify(lakes, null, 2) + "\n");
console.log(`Wrote ${lakes.length} lakes to ${OUT}`);
