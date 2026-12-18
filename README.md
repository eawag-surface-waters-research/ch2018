# CH2018 Swiss Lakes

Website for the CH2018 lake projections: water temperature, stratification and ice cover from
1981 to 2099 for 29 Swiss lakes under RCP 2.6, 4.5 and 8.5, modelled with Simstrat.

Live site: https://eawag-surface-waters-research.github.io/ch2018/

Data: Råman Vinnå, L., Medhaug, I., Schmid, M., & Bouffard, D. (2020). Data for: The vulnerability
of lakes along an altitudinal gradient to climate change. Eawag. https://doi.org/10.25678/0002SF

## How it works

- React with React Router (framework mode) and Vite. Charts use Observable Plot.
- There is no server. Every page (home, about and one page per lake) is prerendered to static
  HTML at build time, so each lake has its own URL, title, description and schema.org `Dataset`
  markup for search engines. A `sitemap.xml` is generated too.
- The summary data live in `public/data/`: `lakes.json` and one file per lake in `lakes/`. Build-time
  loaders read them to write the page text; the browser fetches a lake's file to draw its charts.
- Chart settings (depth, period, smoothing, scenarios) are kept in the query string, so a view
  can be shared as a link.

```
app/
  routes/home.tsx      lake overview: warming-over-time chart and sortable table
  routes/lake.tsx      /lakes/:slug, one page per lake
  routes/about.tsx     method, periods, downloads, citation
  routes/sitemap.ts    prerendered to sitemap.xml
  components/          charts (Observable Plot), citation
  lib/data.ts          types, labels, moving average, summary statistics
  lib/csv.ts           CSV exports
  lib/site.ts          site URL, citation, licence
public/data/           summary data (copied from the Datalakes S3 bucket)
scripts/fetch-data.mjs refreshes public/data from S3
scripts/postbuild.mjs  reshapes build/client for GitHub Pages and writes 404.html
```

## Development

Requires Node 22.22 or later.

```sh
npm ci
npm run dev        # http://localhost:5173/ch2018/
npm test           # unit tests (Vitest)
npm run typecheck
npm run build      # static site in build/client
```

To check the production build locally, serve `build/client` under `/ch2018/`, for example by
copying it to `site/ch2018` and running `npx serve site`.

To refresh the data from S3: `npm run fetch-data`.

## Deployment

`.github/workflows/deploy.yml` typechecks, tests and builds every push and pull request, and
deploys the default branch to GitHub Pages. In the repository settings, **Pages → Source** must be set to
**GitHub Actions**.

The site is served from `/ch2018/`. To move it to a custom domain or another path, change
`basename` in `react-router.config.ts`, `base` in `vite.config.ts`, `BASENAME` in
`scripts/postbuild.mjs` and `SITE_URL` in `app/lib/site.ts`.
