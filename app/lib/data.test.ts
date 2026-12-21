import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BASELINE_END, LEAP_DAY_INDEX, PERIOD_LABEL, describe as describeLake, formatChange, mean, median, movingAverage, quantile, summarise, warmingAcrossLakes, type Lake, type LakeData } from "./data";

describe("movingAverage", () => {
  it("returns the series unchanged for windows of 0 or 1", () => {
    expect(movingAverage([1, 2, 3], 0)).toEqual([1, 2, 3]);
    expect(movingAverage([1, 2, 3], 1)).toEqual([1, 2, 3]);
  });

  it("centres an odd window and leaves incomplete edges null", () => {
    expect(movingAverage([1, 2, 3, 4, 5], 3)).toEqual([null, 2, 3, 4, null]);
    expect(movingAverage([0, 0, 5, 0, 0, 10, 0], 5)).toEqual([null, null, 1, 3, 3, null, null]);
  });

  it("does not shift a linear trend", () => {
    const linear = Array.from({ length: 20 }, (_, i) => i);
    const smoothed = movingAverage(linear, 5);
    smoothed.forEach((v, i) => {
      if (v != null) expect(v).toBeCloseTo(i);
    });
  });

  it("handles even windows with one more point after than before", () => {
    expect(movingAverage([1, 2, 3, 4], 2)).toEqual([1.5, 2.5, 3.5, null]);
    const linear = Array.from({ length: 20 }, (_, i) => i);
    const smoothed = movingAverage(linear, 10);
    expect(smoothed.slice(0, 4)).toEqual([null, null, null, null]);
    expect(smoothed[4]).toBeCloseTo(4.5);
    expect(smoothed.slice(-5)).toEqual([null, null, null, null, null]);
  });

  it("skips nulls inside a window and returns null for an all-null window", () => {
    expect(movingAverage([1, null, 3, null, null, null], 3)).toEqual([null, 2, 3, 3, null, null]);
  });
});

describe("mean", () => {
  it("ignores nulls and returns NaN when empty", () => {
    expect(mean([1, null, 3])).toBe(2);
    expect(mean([])).toBeNaN();
  });
});

describe("formatChange", () => {
  it("signs values and avoids negative zero", () => {
    expect(formatChange(1.24)).toBe("+1.2");
    expect(formatChange(-0.36)).toBe("−0.4");
    expect(formatChange(-0.01)).toBe("0.0");
  });
});

describe("summarise (real data)", () => {
  const lake = (slug: string): LakeData =>
    JSON.parse(readFileSync(new URL(`../../public/data/lakes/${slug}.json`, import.meta.url), "utf8"));
  const lakes: Lake[] = JSON.parse(readFileSync(new URL("../../public/data/lakes.json", import.meta.url), "utf8"));

  it("projects more warming under RCP 8.5 than RCP 2.6 for every lake", () => {
    for (const l of lakes) {
      const s = summarise(lake(l.slug)).temperature.surface;
      expect(s.RCP85.change, l.slug).toBeGreaterThan(s.RCP26.change);
      expect(Number.isFinite(s.RCP85.change), l.slug).toBe(true);
    }
  });

  it("makes no claim about ice cover, which the summary data do not support", () => {
    for (const l of lakes) {
      expect(describeLake(l, summarise(lake(l.slug))), l.slug).not.toMatch(/\bice\b/i);
    }
  });

  it("places 29 February where the bottom cycle jumps", () => {
    // Day-to-day changes at the bottom are small, so on average the leap day stands out most.
    const jump = new Array(366).fill(0);
    for (const l of lakes) {
      for (const cycles of Object.values(lake(l.slug).seasonal.bottom)) {
        for (const { ave } of Object.values(cycles)) {
          for (let i = 1; i < 365; i++) jump[i] += Math.abs(ave[i]! - (ave[i - 1]! + ave[i + 1]!) / 2);
        }
      }
    }
    expect(jump.indexOf(Math.max(...jump))).toBe(LEAP_DAY_INDEX);
    expect(new Date(Date.UTC(2000, 0, 1 + LEAP_DAY_INDEX)).toISOString()).toMatch(/^2000-02-29/);
  });

  it("labels the first and last period with the years the data cover", () => {
    const years = lake("maggiore").yearly.surface.RCP85.x;
    expect(PERIOD_LABEL.p1).toBe(`${years[0]}–${BASELINE_END}`);
    expect(PERIOD_LABEL.p4).toBe(`2071–${years[years.length - 1]}`);
  });
});

describe("warmingAcrossLakes", () => {
  const series = (x: number[], y: number[]) => ({ x, y_ave: y, y_min: y, y_max: y });

  it("measures each lake from its own reference mean, then takes median and range", () => {
    const years = [2010, 2011, 2050, 2090];
    const points = warmingAcrossLakes(
      [series(years, [10, 10, 11, 13]), series(years, [5, 5, 7, 8]), series(years, [20, 20, 20.5, 21])],
      0,
    );
    expect(points.map((p) => p.year)).toEqual(years);
    expect(points[0]).toEqual({ year: 2010, median: 0, lower: 0, upper: 0, min: 0, max: 0 });
    expect(points[3]).toEqual({ year: 2090, median: 3, lower: 2, upper: 3, min: 1, max: 3 });
  });

  it("drops years where any lake has no value, including smoothing edges", () => {
    const years = [2009, 2010, 2011, 2012, 2013];
    const points = warmingAcrossLakes(
      [series(years, [1, 1, 1, 2, 3]), series(years, [1, 1, 1, 2, 3])],
      3,
    );
    expect(points.map((p) => p.year)).toEqual([2010, 2011, 2012]);
  });
});

describe("quantile", () => {
  it("interpolates between ranks", () => {
    expect(quantile([1, 2, 3, 4, 5], 0.25)).toBe(2);
    expect(quantile([1, 2, 3, 4], 0.25)).toBe(1.75);
    expect(quantile([7], 0.75)).toBe(7);
  });
});

describe("median", () => {
  it("handles odd and even counts and ignores NaN", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([NaN, 5])).toBe(5);
    expect(median([])).toBeNaN();
  });
});
