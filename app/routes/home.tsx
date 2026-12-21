import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/home";
import { WarmingChart } from "~/components/charts";
import { Citation } from "~/components/Citation";
import {
  DEPTHS,
  DEPTH_LABEL,
  PERIOD_LABEL,
  RCPS,
  RCP_COLOR,
  RCP_DESCRIPTION,
  RCP_LABEL,
  formatChange,
  median,
  summarise,
  warmingAcrossLakes,
  type Depth,
  type Lake,
  type LakeSummary,
  type Rcp,
  type WarmingPoint,
} from "~/lib/data";
import { readLakeData, readLakes } from "~/lib/data.server";
import {
  DATASET_AUTHORS,
  DATASET_DOI_URL,
  LICENSE,
  SITE_NAME,
  pageUrl,
} from "~/lib/site";

/** Moving-average window for the warming chart, in years. */
const WARMING_SMOOTHING = 9;

export async function loader() {
  const lakes = readLakes();
  const data = lakes.map((lake) => readLakeData(lake.slug));
  const summaries: Record<string, LakeSummary> = {};
  lakes.forEach((lake, i) => (summaries[lake.slug] = summarise(data[i])));
  // Summarised here at build time, so the page does not fetch every lake's file.
  const warming = {} as Record<Depth, Record<Rcp, WarmingPoint[]>>;
  for (const depth of DEPTHS) {
    warming[depth] = {} as Record<Rcp, WarmingPoint[]>;
    for (const rcp of RCPS) {
      warming[depth][rcp] = warmingAcrossLakes(
        data.map((d) => d.yearly[depth][rcp]),
        WARMING_SMOOTHING,
      );
    }
  }
  return { lakes, summaries, warming };
}

/** The finding the warming chart shows, in one sentence or two, from the period changes. */
function finding(lakes: Lake[], summaries: Record<string, LakeSummary>, depth: Depth): string {
  const change = (lake: Lake, rcp: Rcp) => summaries[lake.slug].temperature[depth][rcp].change;
  const extremes = (rcp: Rcp) => {
    const sorted = [...lakes].sort((a, b) => change(a, rcp) - change(b, rcp));
    return { least: sorted[0], most: sorted[sorted.length - 1] };
  };
  // "warms by 3.3 °C" needs no plus sign; a negative change keeps its minus.
  const typical = (rcp: Rcp) => formatChange(median(lakes.map((l) => change(l, rcp)))).replace(/^\+/, "");
  const { least, most } = extremes("RCP85");
  let text =
    `Compared with ${PERIOD_LABEL.p1}, ${depth} water in the median lake warms by ${typical("RCP85")} °C ` +
    `by ${PERIOD_LABEL.p4} under RCP 8.5, and by ${typical("RCP26")} °C under RCP 2.6. Under RCP 8.5 ` +
    `the change ranges from ${formatChange(change(least, "RCP85"))} °C in ${least.name} to ` +
    `${formatChange(change(most, "RCP85"))} °C in ${most.name}.`;
  // Every lake warms more under a higher scenario than any lake under a lower one.
  const separated = RCPS.slice(1).every(
    (rcp, i) => change(extremes(rcp).least, rcp) > change(extremes(RCPS[i]).most, RCPS[i]),
  );
  if (separated) {
    text +=
      " The scenario matters more than the lake: the ranges across lakes do not overlap. These figures use " +
      "the median of the climate model chains; results from individual chains do overlap between " +
      "neighbouring scenarios.";
  }
  return text;
}

type SortKey = "name" | "altitude" | "area" | "volume" | Rcp;

function SortHeader({
  label,
  column,
  sort,
  onSort,
}: {
  label: React.ReactNode;
  column: SortKey;
  sort: { key: SortKey; ascending: boolean };
  onSort: (key: SortKey) => void;
}) {
  const active = sort.key === column;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.ascending ? "ascending" : "descending") : "none"}
    >
      <button type="button" onClick={() => onSort(column)}>
        {label}
        <span aria-hidden="true" className="sort-indicator">
          {active ? (sort.ascending ? "▲" : "▼") : ""}
        </span>
      </button>
    </th>
  );
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { lakes, summaries, warming } = loaderData;
  const [depth, setDepth] = useState<Depth>("surface");
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({
    key: "altitude",
    ascending: true,
  });

  const sorted = useMemo(() => {
    const value = (lake: Lake): string | number =>
      sort.key === "name" || sort.key === "altitude" || sort.key === "area" || sort.key === "volume"
        ? lake[sort.key]
        : summaries[lake.slug].temperature[depth][sort.key].change;
    return [...lakes].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      const order = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
      return sort.ascending ? order : -order;
    });
  }, [lakes, summaries, sort, depth]);

  const onSort = (key: SortKey) =>
    setSort((s) => ({ key, ascending: s.key === key ? !s.ascending : key === "name" }));

  const minAltitude = Math.min(...lakes.map((l) => l.altitude));
  const maxAltitude = Math.max(...lakes.map((l) => l.altitude));

  return (
    <>
      <section className="intro">
        <h1>How will Swiss lakes warm this century?</h1>
        <p className="lede">
          Projections of water temperature, stratification and ice cover from 1981 to 2099 for{" "}
          {lakes.length} Swiss lakes, from {minAltitude.toLocaleString("en")} to{" "}
          {maxAltitude.toLocaleString("en")} m above sea level. Lake temperatures were simulated with
          the lake model Simstrat, driven by regional climate model chains from the Swiss climate
          scenarios CH2018: 17 for RCP 8.5 and 7 each for RCP 2.6 and RCP 4.5.
        </p>
        <ul className="scenario-list">
          {RCPS.map((rcp) => (
            <li key={rcp} style={{ "--swatch": RCP_COLOR[rcp] } as React.CSSProperties}>
              <strong>{RCP_LABEL[rcp]}</strong> {RCP_DESCRIPTION[rcp]}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="lakes-heading">
        <div className="section-header">
          <h2 id="lakes-heading">The lakes</h2>
          <fieldset className="inline">
            <legend>Depth</legend>
            <div className="segmented">
              {DEPTHS.map((d) => (
                <label key={d}>
                  <input
                    type="radio"
                    name="home-depth"
                    value={d}
                    checked={depth === d}
                    onChange={() => setDepth(d)}
                  />
                  <span>{DEPTH_LABEL[d]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <p className="finding">{finding(lakes, summaries, depth)}</p>

        <WarmingChart
          warming={warming[depth]}
          depth={depth}
          lakeCount={lakes.length}
          smoothing={WARMING_SMOOTHING}
        />

        <div className="table-scroll">
          <table className="lake-table">
            <caption>
              Change in mean {depth} temperature, {PERIOD_LABEL.p1} to {PERIOD_LABEL.p4}. Select
              a column heading to sort.
            </caption>
            <thead>
              <tr>
                <SortHeader label="Lake" column="name" sort={sort} onSort={onSort} />
                <SortHeader label="Altitude (m)" column="altitude" sort={sort} onSort={onSort} />
                <SortHeader label={<>Area (km<sup>2</sup>)</>} column="area" sort={sort} onSort={onSort} />
                <SortHeader label={<>Volume (km<sup>3</sup>)</>} column="volume" sort={sort} onSort={onSort} />
                {RCPS.map((rcp) => (
                  <SortHeader key={rcp} label={RCP_LABEL[rcp]} column={rcp} sort={sort} onSort={onSort} />
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((lake) => (
                <tr key={lake.slug}>
                  <th scope="row">
                    <Link to={`/lakes/${lake.slug}`}>{lake.name}</Link>
                  </th>
                  <td>{lake.altitude.toLocaleString("en")}</td>
                  <td>{lake.area}</td>
                  <td>{lake.volume}</td>
                  {RCPS.map((rcp) => (
                    <td key={rcp}>
                      {formatChange(summaries[lake.slug].temperature[depth][rcp].change)} °C
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Citation />
    </>
  );
}
