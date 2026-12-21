import { useEffect, useState } from "react";
import {
  data as routeData,
  Link,
  useNavigate,
  useSearchParams,
  type ShouldRevalidateFunctionArgs,
} from "react-router";
import type { Route } from "./+types/lake";
import { SeasonalChart, StratificationChart, YearlyChart } from "~/components/charts";
import { Citation } from "~/components/Citation";
import {
  DEFAULT_SMOOTHING,
  DEPTHS,
  DEPTH_LABEL,
  PERIODS,
  PERIOD_LABEL,
  RCPS,
  RCP_COLOR,
  RCP_LABEL,
  SMOOTHING_OPTIONS,
  describe,
  formatChange,
  summarise,
  type Depth,
  type LakeData,
  type Period,
  type Rcp,
} from "~/lib/data";
import { readLakeData, readLakes } from "~/lib/data.server";
import { downloadText, seasonalCsv, stratificationCsv, yearlyCsv } from "~/lib/csv";
import {
  DATASET_AUTHORS,
  DATASET_DOI_URL,
  LICENSE,
  SITE_NAME,
  pageUrl,
  fileUrl,
  asset,
} from "~/lib/site";

export async function loader({ params }: Route.LoaderArgs) {
  const lakes = readLakes();
  const lake = lakes.find((l) => l.slug === params.slug);
  if (!lake) throw routeData(null, { status: 404 });
  const summary = summarise(readLakeData(lake.slug));
  return {
    lake,
    summary,
    description: describe(lake, summary),
    lakes: lakes.map(({ slug, name }) => ({ slug, name })),
  };
}

// The query string only holds view settings, so changing it needs no new loader data.
export function shouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (currentUrl.pathname === nextUrl.pathname) return false;
  return defaultShouldRevalidate;
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: `Lake not found | ${SITE_NAME}` }];
  const { lake, description } = loaderData;
  const url = pageUrl(`/lakes/${lake.slug}`);
  const title = `${lake.name}: water temperature projections to 2099 | ${SITE_NAME}`;
  return [
    { title },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:type", content: "website" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: `${lake.name}: projected water temperature, stratification and ice cover, 1981–2099 (CH2018)`,
        description:
          `${description} Simulated with the one-dimensional lake model Simstrat, driven by the CH2018 ` +
          `Swiss climate scenarios (RCP 2.6, 4.5 and 8.5). Summary statistics derived from the full dataset.`,
        url,
        isBasedOn: DATASET_DOI_URL,
        isPartOf: { "@type": "Dataset", "@id": DATASET_DOI_URL, url: pageUrl("/") },
        license: LICENSE.url,
        isAccessibleForFree: true,
        creator: DATASET_AUTHORS.map((name) => ({ "@type": "Person", name })),
        publisher: {
          "@type": "Organization",
          name: "Eawag: Swiss Federal Institute of Aquatic Science and Technology",
          url: "https://www.eawag.ch",
        },
        keywords: [
          "climate change",
          "CH2018",
          "lake temperature",
          "stratification",
          "ice cover",
          "Switzerland",
          lake.name,
        ],
        temporalCoverage: "1981/2099",
        spatialCoverage: {
          "@type": "Place",
          name: `${lake.name}, Switzerland`,
          geo: {
            "@type": "GeoCoordinates",
            latitude: lake.latitude,
            longitude: lake.longitude,
            elevation: lake.altitude,
          },
        },
        variableMeasured: [
          "Surface water temperature (°C)",
          "Bottom water temperature (°C)",
          "Days of summer stratification, mixing, winter stratification and ice cover per year",
        ],
        distribution: [
          {
            "@type": "DataDownload",
            encodingFormat: "application/json",
            contentUrl: fileUrl(`data/lakes/${lake.slug}.json`),
          },
        ],
      },
    },
  ];
}

// The view is mirrored in the URL so it can be shared:
// ?depth=bottom&period=p3&smooth=10&rcp=RCP26,RCP85. Default values are left out.
interface View {
  depth: Depth;
  period: Period;
  smoothing: number;
  rcps: Rcp[];
}

const DEFAULT_VIEW: View = {
  depth: "surface",
  period: "p4",
  smoothing: DEFAULT_SMOOTHING,
  rcps: [...RCPS],
};

function readView(params: URLSearchParams): View {
  const depthParam = params.get("depth") ?? "";
  const periodParam = params.get("period") ?? "";
  const smoothParam = Number(params.get("smooth"));
  const rcpParam = params.get("rcp");
  const selected = rcpParam ? RCPS.filter((r) => rcpParam.split(",").includes(r)) : [];
  return {
    depth: (DEPTHS as readonly string[]).includes(depthParam)
      ? (depthParam as Depth)
      : DEFAULT_VIEW.depth,
    period: (PERIODS as readonly string[]).includes(periodParam)
      ? (periodParam as Period)
      : DEFAULT_VIEW.period,
    smoothing:
      params.has("smooth") && SMOOTHING_OPTIONS.some((o) => o.value === smoothParam)
        ? smoothParam
        : DEFAULT_VIEW.smoothing,
    rcps: selected.length > 0 ? selected : DEFAULT_VIEW.rcps,
  };
}

function writeView(view: View): string {
  const params = new URLSearchParams();
  if (view.depth !== DEFAULT_VIEW.depth) params.set("depth", view.depth);
  if (view.period !== DEFAULT_VIEW.period) params.set("period", view.period);
  if (view.smoothing !== DEFAULT_VIEW.smoothing) params.set("smooth", String(view.smoothing));
  if (view.rcps.length !== RCPS.length) params.set("rcp", view.rcps.join(","));
  return params.toString();
}

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: LakeData };

const cache = new Map<string, LakeData>();

function useLakeData(slug: string): LoadState {
  const [state, setState] = useState<LoadState>(() => {
    const cached = cache.get(slug);
    return cached ? { status: "ready", data: cached } : { status: "loading" };
  });
  useEffect(() => {
    const cached = cache.get(slug);
    if (cached) {
      setState({ status: "ready", data: cached });
      return;
    }
    setState({ status: "loading" });
    const controller = new AbortController();
    fetch(asset(`data/lakes/${slug}.json`), { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status}`);
        return res.json() as Promise<LakeData>;
      })
      .then((data) => {
        cache.set(slug, data);
        setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error(error);
          setState({ status: "error" });
        }
      });
    return () => controller.abort();
  }, [slug]);
  return state;
}

export default function LakePage({ loaderData }: Route.ComponentProps) {
  const { lake, summary, description, lakes } = loaderData;
  const [searchParams, setSearchParams] = useSearchParams();
  // The prerendered HTML shows the default view. After hydration the view is read from the URL
  // once, then held in state (so quick successive changes all apply) and written back to the URL.
  const [urlView, setView] = useState<View | null>(null);
  const view = urlView ?? DEFAULT_VIEW;
  useEffect(() => {
    setView(readView(new URLSearchParams(window.location.search)));
  }, []);
  const query = writeView(view);
  useEffect(() => {
    if (urlView && query !== searchParams.toString()) {
      setSearchParams(query, { replace: true, preventScrollReset: true });
    }
  }, [urlView, query, searchParams, setSearchParams]);
  const navigate = useNavigate();
  const state = useLakeData(lake.slug);

  const update = (changes: Partial<View>) =>
    setView((current) => ({ ...(current ?? DEFAULT_VIEW), ...changes }));

  const toggleRcp = (rcp: Rcp) =>
    setView((current) => {
      const v = current ?? DEFAULT_VIEW;
      const rcps = RCPS.filter((r) => (r === rcp ? !v.rcps.includes(r) : v.rcps.includes(r)));
      return rcps.length > 0 ? { ...v, rcps } : v;
    });

  const index = lakes.findIndex((l) => l.slug === lake.slug);
  const previous = lakes[(index - 1 + lakes.length) % lakes.length];
  const next = lakes[(index + 1) % lakes.length];

  return (
    <article className="lake">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">All lakes</Link> <span aria-hidden="true">/</span> {lake.name}
      </nav>

      <header className="lake-header">
        <div>
          <h1>{lake.name}</h1>
          <dl className="facts">
            <div>
              <dt>Altitude</dt>
              <dd>{lake.altitude.toLocaleString("en")} m a.s.l.</dd>
            </div>
            <div>
              <dt>Area</dt>
              <dd>
                {lake.area} km<sup>2</sup>
              </dd>
            </div>
            <div>
              <dt>Volume</dt>
              <dd>
                {lake.volume} km<sup>3</sup>
              </dd>
            </div>
          </dl>
        </div>
        <label className="lake-switcher">
          <span>Go to lake</span>
          <select
            value={lake.slug}
            onChange={(e) =>
              navigate({ pathname: `/lakes/${e.target.value}`, search: query })
            }
          >
            {lakes.map((l) => (
              <option key={l.slug} value={l.slug}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      <p className="lede">{description}</p>

      <table className="summary-table">
        <caption>
          Change in mean temperature, {PERIOD_LABEL.p1} to {PERIOD_LABEL.p4}
        </caption>
        <thead>
          <tr>
            <th scope="col">Depth</th>
            {RCPS.map((rcp) => (
              <th scope="col" key={rcp}>
                {RCP_LABEL[rcp]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DEPTHS.map((depth) => (
            <tr key={depth}>
              <th scope="row">{DEPTH_LABEL[depth]}</th>
              {RCPS.map((rcp) => (
                <td key={rcp}>{formatChange(summary.temperature[depth][rcp].change)} °C</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <section className="explore" aria-labelledby="explore-heading">
        <h2 id="explore-heading">Explore the projections</h2>
        <form className="controls" onSubmit={(e) => e.preventDefault()}>
          <fieldset>
            <legend>Depth</legend>
            <div className="segmented">
              {DEPTHS.map((depth) => (
                <label key={depth}>
                  <input
                    type="radio"
                    name="depth"
                    value={depth}
                    checked={view.depth === depth}
                    onChange={() => update({ depth })}
                  />
                  <span>{DEPTH_LABEL[depth]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Scenarios</legend>
            <div className="scenarios">
              {RCPS.map((rcp) => (
                <label key={rcp} style={{ "--swatch": RCP_COLOR[rcp] } as React.CSSProperties}>
                  <input
                    type="checkbox"
                    checked={view.rcps.includes(rcp)}
                    disabled={view.rcps.length === 1 && view.rcps.includes(rcp)}
                    onChange={() => toggleRcp(rcp)}
                  />
                  <span>{RCP_LABEL[rcp]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            <span>Smoothing (annual chart)</span>
            <select
              value={view.smoothing}
              onChange={(e) => update({ smoothing: Number(e.target.value) })}
            >
              {SMOOTHING_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Period (seasonal charts)</span>
            <select
              value={view.period}
              onChange={(e) => update({ period: e.target.value as Period })}
            >
              {PERIODS.map((p) => (
                <option key={p} value={p}>
                  {PERIOD_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
        </form>

        {state.status === "loading" && (
          <p className="status" role="status">
            Loading charts…
          </p>
        )}
        {state.status === "error" && (
          <p className="status error" role="alert">
            The data for {lake.name} could not be loaded. Check your connection and{" "}
            <button type="button" className="link-button" onClick={() => window.location.reload()}>
              reload the page
            </button>
            .
          </p>
        )}
        {state.status === "ready" && (
          <div className="charts">
            <YearlyChart
              lake={lake}
              data={state.data}
              depth={view.depth}
              smoothing={view.smoothing}
              rcps={view.rcps}
            />
            <div className="charts-pair">
              <SeasonalChart
                lake={lake}
                data={state.data}
                depth={view.depth}
                period={view.period}
                rcps={view.rcps}
              />
              <StratificationChart
                lake={lake}
                data={state.data}
                period={view.period}
                rcps={view.rcps}
              />
            </div>
          </div>
        )}
      </section>

      <section className="downloads" aria-labelledby="download-heading">
        <h2 id="download-heading">Download data for {lake.name}</h2>
        <ul>
          <li>
            <a href={asset(`data/lakes/${lake.slug}.json`)} download={`ch2018_${lake.id}.json`}>
              All summary data (JSON)
            </a>{" "}
            with annual means, seasonal cycles and stratification for every scenario and period.
          </li>
          <li>
            <button
              type="button"
              className="link-button"
              disabled={state.status !== "ready"}
              onClick={() =>
                state.status === "ready" &&
                downloadText(yearlyCsv(state.data), `ch2018_${lake.id}_annual.csv`)
              }
            >
              Annual mean temperature (CSV)
            </button>
          </li>
          <li>
            <button
              type="button"
              className="link-button"
              disabled={state.status !== "ready"}
              onClick={() =>
                state.status === "ready" &&
                downloadText(seasonalCsv(state.data), `ch2018_${lake.id}_seasonal.csv`)
              }
            >
              Seasonal cycle of temperature (CSV)
            </button>
            . Days are numbered as in a leap year: day 60 is 29 February and covers leap years only.
          </li>
          <li>
            <button
              type="button"
              className="link-button"
              disabled={state.status !== "ready"}
              onClick={() =>
                state.status === "ready" &&
                downloadText(stratificationCsv(state.data), `ch2018_${lake.id}_stratification.csv`)
              }
            >
              Stratification and ice cover (CSV)
            </button>
          </li>
        </ul>
        <p>
          The full model output (about 2.5 GB) is on <a href={DATASET_DOI_URL}>ERIC Open</a>. It has
          temperature profiles and ice thickness for every model run, and stratification dates for
          563 of the 899 runs across all lakes.
        </p>
      </section>

      <Citation />

      <nav className="pager" aria-label="Other lakes">
        <Link to={`/lakes/${previous.slug}`} rel="prev">
          ← {previous.name}
        </Link>
        <Link to={`/lakes/${next.slug}`} rel="next">
          {next.name} →
        </Link>
      </nav>
    </article>
  );
}
