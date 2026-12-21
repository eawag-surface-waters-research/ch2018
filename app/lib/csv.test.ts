import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { seasonalCsv, stratificationCsv, yearlyCsv } from "./csv";
import type { LakeData } from "./data";

const data: LakeData = JSON.parse(
  readFileSync(new URL("../../public/data/lakes/maggiore.json", import.meta.url), "utf8"),
);

describe("CSV exports", () => {
  it("writes one yearly row per depth, scenario and year", () => {
    const lines = yearlyCsv(data).trim().split("\n");
    expect(lines[0]).toBe("depth,scenario,year,median_degC,min_degC,max_degC");
    expect(lines).toHaveLength(1 + 2 * 3 * data.yearly.surface.RCP26.x.length);
    const first = data.yearly.surface.RCP26;
    expect(lines[1]).toBe(`surface,RCP 2.6,${first.x[0]},${first.y_ave[0]},${first.y_min[0]},${first.y_max[0]}`);
  });

  it("writes one seasonal row per depth, period, scenario and day", () => {
    const lines = seasonalCsv(data).trim().split("\n");
    expect(lines).toHaveLength(1 + 2 * 4 * 3 * 366);
    expect(lines[1]).toMatch(/^surface,1981–2011,RCP 2\.6,1,/);
  });

  it("writes one stratification row per period and scenario", () => {
    const lines = stratificationCsv(data).trim().split("\n");
    expect(lines).toHaveLength(1 + 4 * 3);
    const s = data.stratification.p1.RCP26;
    expect(lines[1]).toBe(`1981–2011,RCP 2.6,${s.summer},${s.mixed},${s.winter},${s.ice}`);
  });
});
