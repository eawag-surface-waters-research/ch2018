// Types, labels and calculations for the CH2018 lake summary data.

export const RCPS = ["RCP26", "RCP45", "RCP85"] as const;
export type Rcp = (typeof RCPS)[number];

export const RCP_LABEL: Record<Rcp, string> = {
  RCP26: "RCP 2.6",
  RCP45: "RCP 4.5",
  RCP85: "RCP 8.5",
};

export const RCP_DESCRIPTION: Record<Rcp, string> = {
  RCP26: "Concerted mitigation: global emissions fall rapidly",
  RCP45: "Limited mitigation: emissions peak around mid-century",
  RCP85: "No mitigation: emissions keep rising",
};

// IPCC AR5 scenario colours: they differ in lightness as well as hue, so they stay
// distinguishable with the common forms of colour blindness.
export const RCP_COLOR: Record<Rcp, string> = {
  RCP26: "#003466",
  RCP45: "#709fcc",
  RCP85: "#990002",
};

export const PERIODS = ["p1", "p2", "p3", "p4"] as const;
export type Period = (typeof PERIODS)[number];

export const PERIOD_LABEL: Record<Period, string> = {
  p1: "1980–2011",
  p2: "2012–2040",
  p3: "2041–2070",
  p4: "2071–2100",
};

export const DEPTHS = ["surface", "bottom"] as const;
export type Depth = (typeof DEPTHS)[number];

export const DEPTH_LABEL: Record<Depth, string> = {
  surface: "Surface",
  bottom: "Bottom",
};

export const STRATIFICATION = ["summer", "mixed", "winter", "ice"] as const;
export type Stratification = (typeof STRATIFICATION)[number];

export const STRATIFICATION_LABEL: Record<Stratification, string> = {
  summer: "Summer stratification",
  mixed: "Mixed",
  winter: "Winter stratification",
  ice: "Ice cover",
};

export const SMOOTHING_OPTIONS = [
  { value: 0, label: "None" },
  { value: 3, label: "3-year moving average" },
  { value: 5, label: "5-year moving average" },
  { value: 10, label: "10-year moving average" },
] as const;

export const DEFAULT_SMOOTHING = 5;

export interface Lake {
  id: string;
  slug: string;
  name: string;
  /** m a.s.l. */
  altitude: number;
  /** km² */
  area: number;
  /** km³ */
  volume: number;
  /** Approximate lake centre, WGS84, 0.1° precision */
  latitude: number;
  longitude: number;
}

export interface YearlySeries {
  x: number[];
  y_ave: (number | null)[];
  y_min: (number | null)[];
  y_max: (number | null)[];
}

interface SeasonalSeries {
  ave: (number | null)[];
  min: (number | null)[];
  max: (number | null)[];
}

export interface LakeData {
  yearly: Record<Depth, Record<Rcp, YearlySeries>>;
  seasonal: Record<Depth, Record<Period, Record<Rcp, SeasonalSeries>>>;
  stratification: Record<Period, Record<Rcp, Record<Stratification, number>>>;
}

/**
 * Centred moving average. The window is centred on each point; where it would run past
 * either end of the series the result is null rather than an average of fewer values.
 * Nulls inside a window are skipped. A window of 0 or 1 returns the series unchanged.
 */
export function movingAverage(
  values: readonly (number | null)[],
  window: number,
): (number | null)[] {
  if (window <= 1) return [...values];
  const before = Math.floor((window - 1) / 2);
  const after = window - 1 - before;
  return values.map((_, i) => {
    if (i - before < 0 || i + after >= values.length) return null;
    let sum = 0;
    let count = 0;
    for (let j = i - before; j <= i + after; j++) {
      const v = values[j];
      if (v != null && Number.isFinite(v)) {
        sum += v;
        count++;
      }
    }
    return count > 0 ? sum / count : null;
  });
}

export function mean(values: readonly (number | null)[]): number {
  let sum = 0;
  let count = 0;
  for (const v of values) {
    if (v != null && Number.isFinite(v)) {
      sum += v;
      count++;
    }
  }
  return count > 0 ? sum / count : NaN;
}

export interface ScenarioSummary {
  /** Mean temperature over the first period, °C */
  start: number;
  /** Mean temperature over the last period, °C */
  end: number;
  /** end − start, °C */
  change: number;
}

export interface LakeSummary {
  temperature: Record<Depth, Record<Rcp, ScenarioSummary>>;
  /** Average days per year with ice cover, first and last period */
  ice: Record<Rcp, { start: number; end: number }>;
  /** Average days per year with summer stratification, first and last period */
  summer: Record<Rcp, { start: number; end: number }>;
}

/**
 * Change between the first (1980–2011) and last (2071–2100) period for each scenario.
 * Period means come from the seasonal cycles, which are already averaged over each period.
 */
export function summarise(data: LakeData): LakeSummary {
  const temperature = {} as LakeSummary["temperature"];
  for (const depth of DEPTHS) {
    temperature[depth] = {} as Record<Rcp, ScenarioSummary>;
    for (const rcp of RCPS) {
      const start = mean(data.seasonal[depth].p1[rcp].ave);
      const end = mean(data.seasonal[depth].p4[rcp].ave);
      temperature[depth][rcp] = { start, end, change: end - start };
    }
  }
  const ice = {} as LakeSummary["ice"];
  const summer = {} as LakeSummary["summer"];
  for (const rcp of RCPS) {
    ice[rcp] = {
      start: data.stratification.p1[rcp].ice,
      end: data.stratification.p4[rcp].ice,
    };
    summer[rcp] = {
      start: data.stratification.p1[rcp].summer,
      end: data.stratification.p4[rcp].summer,
    };
  }
  return { temperature, ice, summer };
}

/** Quantile by linear interpolation between the closest ranks (p from 0 to 1). NaN values are ignored. */
export function quantile(values: readonly number[], p: number): number {
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return NaN;
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  return sorted[lo] + (h - lo) * ((sorted[lo + 1] ?? sorted[lo]) - sorted[lo]);
}

export function median(values: readonly number[]): number {
  return quantile(values, 0.5);
}

/** Last year of the reference period that warming is measured from. */
export const BASELINE_END = 2011;

export interface WarmingPoint {
  year: number;
  /** Median across lakes of the change since each lake's own reference mean, °C */
  median: number;
  /** 25th and 75th percentiles across lakes, °C: the middle half of the lakes */
  lower: number;
  upper: number;
  /** Smallest and largest change among the lakes, °C */
  min: number;
  max: number;
}

/**
 * Warming over time across many lakes. Each lake's annual means (ensemble mean) are taken
 * relative to that lake's own mean up to BASELINE_END and smoothed with a centred moving
 * average; then, year by year, the median, quartiles and range across lakes are returned. Years in
 * which any lake has no value are left out, so the band always covers every lake.
 */
export function warmingAcrossLakes(series: readonly YearlySeries[], smoothing: number): WarmingPoint[] {
  const byYear = new Map<number, number[]>();
  for (const s of series) {
    const baseline = mean(s.y_ave.filter((_, i) => s.x[i] <= BASELINE_END));
    const smoothed = movingAverage(s.y_ave, smoothing);
    s.x.forEach((year, i) => {
      const v = smoothed[i];
      const values = byYear.get(year) ?? [];
      values.push(v != null && Number.isFinite(v) ? v - baseline : NaN);
      byYear.set(year, values);
    });
  }
  const points: WarmingPoint[] = [];
  for (const [year, values] of [...byYear].sort((a, b) => a[0] - b[0])) {
    if (values.length < series.length || values.some((v) => !Number.isFinite(v))) continue;
    points.push({
      year,
      median: median(values),
      lower: quantile(values, 0.25),
      upper: quantile(values, 0.75),
      min: Math.min(...values),
      max: Math.max(...values),
    });
  }
  return points;
}

export function formatChange(value: number, digits = 1): string {
  const rounded = value.toFixed(digits);
  // Avoid "+-0.0" and "-0.0"
  if (Number(rounded) === 0) return (0).toFixed(digits);
  return value > 0 ? `+${rounded}` : rounded.replace("-", "−");
}

/** A plain-language summary of the projections for one lake, used on the page and in its description. */
export function describe(lake: Lake, summary: LakeSummary): string {
  const s = summary.temperature.surface;
  const b = summary.temperature.bottom;
  let text =
    `By ${PERIOD_LABEL.p4}, mean surface water temperature in ${lake.name} is projected to change by ` +
    `${formatChange(s.RCP85.change)} °C under RCP 8.5 and ${formatChange(s.RCP26.change)} °C under RCP 2.6, ` +
    `compared with ${PERIOD_LABEL.p1}. Bottom water changes by ${formatChange(b.RCP85.change)} °C ` +
    `and ${formatChange(b.RCP26.change)} °C respectively.`;
  const ice = summary.ice.RCP85;
  if (ice.start >= 1) {
    text +=
      ` Ice cover falls from about ${Math.round(ice.start)} to ${Math.round(ice.end)} days a year under RCP 8.5.`;
  }
  return text;
}
