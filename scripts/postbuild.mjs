// Reshape build/client for GitHub Pages, which serves the uploaded folder at /ch2018/.
//
// React Router writes prerendered pages under their full URL, basename included
// (build/client/ch2018/lakes/maggiore/index.html), while Vite writes assets and public files
// to build/client/. Move the pages up a level so that every file sits at its URL minus /ch2018/.
//
// Every route is prerendered, so React Router's SPA fallback page is not needed. GitHub Pages
// serves 404.html for paths it cannot find; write a static one in the site's style instead.
import { access, readdir, rename, rm, rmdir, writeFile } from "node:fs/promises";

const BASENAME = "ch2018";
const client = new URL("../build/client/", import.meta.url);
const pages = new URL(`${BASENAME}/`, client);

const exists = (url) => access(url).then(() => true, () => false);

// With a basename the fallback is written to build/client/index.html; without one it is
// __spa-fallback.html.
await rm(new URL("index.html", client), { force: true });
await rm(new URL("__spa-fallback.html", client), { force: true });

const css = (await readdir(new URL("assets/", client))).filter((f) => f.endsWith(".css"));
await writeFile(
  new URL("404.html", client),
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Page not found | CH2018 Swiss Lakes</title>
<link rel="icon" href="/${BASENAME}/favicon.svg" type="image/svg+xml">
${css.map((f) => `<link rel="stylesheet" href="/${BASENAME}/assets/${f}">`).join("\n")}
</head>
<body>
<header class="site-header"><div class="container header-inner">
<a href="/${BASENAME}/" class="site-title">CH2018 Swiss Lakes</a>
<nav aria-label="Main"><a href="/${BASENAME}/">Lakes</a><a href="/${BASENAME}/about/">About the data</a></nav>
</div></header>
<main id="main" class="container"><section class="error-page">
<h1>Page not found</h1>
<p>There is no page at this address.</p>
<p><a href="/${BASENAME}/">See all lakes</a></p>
</section></main>
</body>
</html>
`,
);

if (!(await exists(pages))) throw new Error(`Expected prerendered pages in build/client/${BASENAME}/`);
for (const entry of await readdir(pages)) {
  const target = new URL(entry, client);
  if (await exists(target)) throw new Error(`build/client/${entry} would be overwritten`);
  await rename(new URL(entry, pages), target);
}
await rmdir(pages);

for (const required of ["index.html", "404.html", "about/index.html", "sitemap.xml"]) {
  if (!(await exists(new URL(required, client)))) throw new Error(`Missing build/client/${required}`);
}
console.log("Prepared build/client for GitHub Pages");
