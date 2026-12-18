import { readFileSync } from "node:fs";
import type { Config } from "@react-router/dev/config";

const lakes: { slug: string }[] = JSON.parse(
  readFileSync(new URL("./public/data/lakes.json", import.meta.url), "utf8"),
);

export default {
  // Static site: every page is rendered to HTML at build time, there is no runtime server.
  ssr: false,
  // Served from https://eawag-surface-waters-research.github.io/ch2018/
  basename: "/ch2018/",
  prerender: [
    "/",
    "/about",
    "/sitemap.xml",
    ...lakes.map((lake) => `/lakes/${lake.slug}`),
  ],
} satisfies Config;
