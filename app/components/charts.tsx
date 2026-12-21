import * as Plot from "@observablehq/plot";
import { useCallback } from "react";
import {
  DEPTH_LABEL,
  LEAP_DAY_INDEX,
  PERIOD_LABEL,
  RCPS,
  RCP_COLOR,
  RCP_LABEL,
  STRATIFICATION,
  STRATIFICATION_LABEL,
  formatChange,
  movingAverage,
  type Depth,
  type Lake,
  type LakeData,
  type Period,
  type Rcp,
  type WarmingPoint,
} from "~/lib/data";
import { PlotFigure } from "./PlotFigure";

function colorScale(rcps: readonly Rcp[]): Plot.ScaleOptions {
  return {
    domain: rcps.map((r) => RCP_LABEL[r]),
    range: rcps.map((r) => RCP_COLOR[r]),
    legend: true,
  };
}

const fmt = (v: number | null | undefined, digits = 2) =>
  v == null ? "–" : v.toFixed(digits);

interface SeriesRow {
  rcp: string;
  median: number | null;
  min: number | null;
  max: number | null;
}

// Charts use the page font (Plot defaults to system-ui).
const STYLE = { fontSize: "12px", fontFamily: "inherit" };

/**
 * One shaded min–max band and one median line per scenario. Each scenario gets its own marks
 * rather than one mark grouped by colour, which drew bands across series when they share x values.
 */
function bandsAndLines<T extends SeriesRow>(series: T[][], x: keyof T & string): Plot.Markish[] {
  return [
    ...series.map((rows) =>
      Plot.areaY(rows, { x, y1: "min", y2: "max", fill: "rcp", fillOpacity: 0.15 }),
    ),
    ...series.map((rows) => Plot.lineY(rows, { x, y: "median", stroke: "rcp", strokeWidth: 1.75 })),
  ];
}

export function YearlyChart({
  lake,
  data,
  depth,
  smoothing,
  rcps,
}: {
  lake: Lake;
  data: LakeData;
  depth: Depth;
  smoothing: number;
  rcps: readonly Rcp[];
}) {
  const build = useCallback(
    (width: number) => {
      const series: (SeriesRow & { year: number })[][] = rcps.map((rcp) => {
        const s = data.yearly[depth][rcp];
        const ave = movingAverage(s.y_ave, smoothing);
        const min = movingAverage(s.y_min, smoothing);
        const max = movingAverage(s.y_max, smoothing);
        return s.x.map((year, i) => ({
          year,
          rcp: RCP_LABEL[rcp],
          median: ave[i],
          min: min[i],
          max: max[i],
        }));
      });
      const rows = series.flat();
      const defined = rows.filter((d) => d.median != null);
      return Plot.plot({
        width,
        height: 380,
        style: STYLE,
        marginLeft: 44,
        x: { label: "Year", tickFormat: "d" },
        y: { label: `${DEPTH_LABEL[depth]} temperature (°C)`, grid: true, nice: true },
        color: colorScale(rcps),
        marks: [
          ...bandsAndLines(series, "year"),
          Plot.tip(
            defined,
            Plot.pointerX({
              x: "year",
              y: "median",
              stroke: "rcp",
              title: (d: (typeof rows)[number]) =>
                `${d.rcp}, ${d.year}\nMedian ${fmt(d.median)} °C\nRange ${fmt(d.min)} to ${fmt(d.max)} °C`,
            }),
          ),
        ],
      });
    },
    [data, depth, smoothing, rcps],
  );
  return (
    <PlotFigure
      build={build}
      height={420}
      caption={
        <>
          <strong>
            Annual mean {DEPTH_LABEL[depth].toLowerCase()} temperature, {lake.name}
          </strong>
          <span>
            Lines: median of the climate model chains. Shading: range across chains.
            {smoothing > 1 && ` Smoothed with a centred ${smoothing}-year moving average.`}
          </span>
        </>
      }
    />
  );
}

const DAY = 24 * 60 * 60 * 1000;
const YEAR_START = Date.UTC(2000, 0, 1); // a leap year, so day 366 is 31 December

export function SeasonalChart({
  lake,
  data,
  depth,
  period,
  rcps,
}: {
  lake: Lake;
  data: LakeData;
  depth: Depth;
  period: Period;
  rcps: readonly Rcp[];
}) {
  const build = useCallback(
    (width: number) => {
      const series: (SeriesRow & { date: Date })[][] = rcps.map((rcp) => {
        const s = data.seasonal[depth][period][rcp];
        return s.ave
          .map((median, i) => ({
            date: new Date(YEAR_START + i * DAY),
            rcp: RCP_LABEL[rcp],
            median,
            min: s.min[i],
            max: s.max[i],
          }))
          // 29 February covers leap years only, which drew a false spike.
          .filter((_, i) => i !== LEAP_DAY_INDEX);
      });
      const rows = series.flat();
      return Plot.plot({
        width,
        height: 320,
        style: STYLE,
        marginLeft: 44,
        x: { type: "utc", tickFormat: "%b", label: null },
        y: { label: `${DEPTH_LABEL[depth]} temperature (°C)`, grid: true, nice: true },
        color: colorScale(rcps),
        marks: [
          ...bandsAndLines(series, "date"),
          Plot.tip(
            rows.filter((d) => d.median != null),
            Plot.pointerX({
              x: "date",
              y: "median",
              stroke: "rcp",
              title: (d: (typeof rows)[number]) =>
                `${d.rcp}, ${d.date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}\nMedian ${fmt(d.median)} °C\nRange ${fmt(d.min)} to ${fmt(d.max)} °C`,
            }),
          ),
        ],
      });
    },
    [data, depth, period, rcps],
  );
  return (
    <PlotFigure
      build={build}
      height={360}
      caption={
        <>
          <strong>
            Seasonal cycle of {DEPTH_LABEL[depth].toLowerCase()} temperature, {lake.name},{" "}
            {PERIOD_LABEL[period]}
          </strong>
          <span>
            Each day is the median over the years of the period. Lines: median of the climate model
            chains. Shading: range across chains. 29 February is left out, as it covers leap years
            only.
          </span>
        </>
      }
    />
  );
}

export function StratificationChart({
  lake,
  data,
  period,
  rcps,
}: {
  lake: Lake;
  data: LakeData;
  period: Period;
  rcps: readonly Rcp[];
}) {
  const build = useCallback(
    (width: number) => {
      const rows = STRATIFICATION.flatMap((category) =>
        rcps.map((rcp) => ({
          category: STRATIFICATION_LABEL[category],
          rcp: RCP_LABEL[rcp],
          days: data.stratification[period][rcp][category],
        })),
      );
      return Plot.plot({
        width,
        height: 60 + STRATIFICATION.length * (rcps.length * 18 + 16),
        style: STYLE,
        marginLeft: width < 500 ? 120 : 170,
        marginRight: 36,
        x: { label: "Median days per year", grid: true, domain: [0, 366] },
        y: { domain: rcps.map((r) => RCP_LABEL[r]), axis: null },
        fy: {
          domain: STRATIFICATION.map((c) => STRATIFICATION_LABEL[c]),
          label: null,
          axis: "left",
        },
        color: colorScale(rcps),
        marks: [
          Plot.barX(rows, {
            x: "days",
            y: "rcp",
            fy: "category",
            fill: "rcp",
            tip: true,
            title: (d: (typeof rows)[number]) =>
              `${d.category}\n${d.rcp}: ${Math.round(d.days)} days per year`,
          }),
          Plot.text(rows, {
            x: "days",
            y: "rcp",
            fy: "category",
            text: (d: (typeof rows)[number]) => Math.round(d.days).toString(),
            textAnchor: "start",
            dx: 4,
            fill: "currentColor",
          }),
          Plot.ruleX([0]),
        ],
      });
    },
    [data, period, rcps],
  );
  return (
    <PlotFigure
      build={build}
      height={60 + STRATIFICATION.length * (rcps.length * 18 + 16) + 40}
      caption={
        <>
          <strong>
            Stratification and ice cover, {lake.name}, {PERIOD_LABEL[period]}
          </strong>
          <span>
            Median days per year. Each category has its own median, and ice cover can overlap the
            others, so they need not add up to 365. A median of 0 does not mean ice-free: ice can
            still form in up to half of the years. For some lakes the stratification values come
            from only one or two model runs, and the ice values appear to come from a single run, so
            treat them with caution.
          </span>
        </>
      }
    />
  );
}

/** The warming chart itself, separate from the figure so it can be drawn and tested on its own. */
export function warmingPlot(width: number, warming: Record<Rcp, WarmingPoint[]>) {
  const narrow = width < 520;
  const series = RCPS.map((rcp) =>
    warming[rcp].map((p) => ({ ...p, rcp: RCP_LABEL[rcp] })),
  );
  const ends = series.map((rows) => rows[rows.length - 1]);
  const firstYear = Math.min(...series.map((rows) => rows[0].year));
  const lastYear = Math.max(...ends.map((d) => d.year));
  const end = PERIOD_LABEL.p4;
  const endStart = Number(end.slice(0, 4));
  // From the plotted bands and lines, out to the next half degree. (Plot's nice rounds out to
  // whole degrees here, which leaves a quarter of the chart empty.)
  const plotted = series.flat().flatMap((d) => [d.lower, d.upper, d.median]);
  const yDomain = [
    Math.floor(Math.min(0, ...plotted) * 2) / 2,
    Math.ceil(Math.max(0, ...plotted) * 2) / 2,
  ];

  // One row per year with every scenario, for a single tooltip listing all three.
  const years = series[0].map((d, i) => ({
    year: d.year,
    values: series.map((rows) => rows[i]),
  }));

  return Plot.plot({
    width,
    height: 400,
    style: STYLE,
    marginLeft: 44,
    marginRight: narrow ? 64 : 80,
    x: { label: null, tickFormat: "d", domain: [firstYear, lastYear], ticks: narrow ? 5 : 10 },
    y: {
      label: `Change since ${PERIOD_LABEL.p1} (°C)`,
      domain: yDomain,
      grid: true,
      tickFormat: (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0"),
    },
    color: { domain: RCPS.map((r) => RCP_LABEL[r]), range: RCPS.map((r) => RCP_COLOR[r]) },
    marks: [
      // The end-of-century period that the table below compares with the reference period.
      Plot.rectX([{ x1: endStart, x2: lastYear }], {
        x1: "x1",
        x2: "x2",
        fill: "currentColor",
        fillOpacity: 0.05,
      }),
      Plot.text([end], {
        x: endStart,
        frameAnchor: "top",
        text: (d: string) => d,
        textAnchor: "start",
        dx: 4,
        dy: 2,
        fillOpacity: 0.7,
      }),
      Plot.ruleY([0]),
      ...series.map((rows) =>
        Plot.areaY(rows, { x: "year", y1: "lower", y2: "upper", fill: "rcp", fillOpacity: 0.18 }),
      ),
      ...series.map((rows) =>
        Plot.lineY(rows, { x: "year", y: "median", stroke: "rcp", strokeWidth: 2 }),
      ),
      // Name each line at its end, so the colour is not the only key.
      Plot.text(ends, {
        x: "year",
        y: "median",
        text: "rcp",
        textAnchor: "start",
        dx: 6,
        fill: "currentColor",
        fontWeight: 600,
      }),
      Plot.ruleX(years, Plot.pointerX({ x: "year", strokeOpacity: 0.25 })),
      ...series.map((rows) =>
        Plot.dot(
          rows,
          Plot.pointerX({ x: "year", y: "median", fill: "rcp", r: 4, stroke: "white", strokeWidth: 1.5 }),
        ),
      ),
      Plot.tip(
        years,
        Plot.pointerX({
          x: "year",
          frameAnchor: "top",
          title: (d: (typeof years)[number]) =>
            [
              `${d.year}`,
              ...[...d.values].reverse().map(
                (v) =>
                  `${v.rcp}: ${formatChange(v.median)} °C (lakes ${formatChange(v.min)} to ${formatChange(v.max)})`,
              ),
            ].join("\n"),
        }),
      ),
    ],
  });
}

export function WarmingChart({
  warming,
  depth,
  lakeCount,
  smoothing,
}: {
  warming: Record<Rcp, WarmingPoint[]>;
  depth: Depth;
  lakeCount: number;
  smoothing: number;
}) {
  const build = useCallback((width: number) => warmingPlot(width, warming), [warming]);
  return (
    <PlotFigure
      build={build}
      height={400}
      caption={
        <>
          <strong>
            {DEPTH_LABEL[depth]} water warming in {lakeCount} Swiss lakes under three emission
            scenarios
          </strong>
          <span>
            Change in annual mean {depth} temperature since each lake's own {PERIOD_LABEL.p1} mean,
            smoothed with a centred {smoothing}-year moving average. Lines: median across lakes.
            Shading: the middle half of the lakes (25th to 75th percentile). Each lake is the median
            of the climate model chains. Hover for the full range across lakes.
          </span>
        </>
      }
    />
  );
}
