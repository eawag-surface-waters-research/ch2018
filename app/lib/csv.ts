// CSV exports of one lake's summary data, built in the browser.
import {
  DEPTHS,
  PERIODS,
  PERIOD_LABEL,
  RCPS,
  RCP_LABEL,
  STRATIFICATION,
  type LakeData,
} from "./data";

function cell(value: string | number | null): string {
  if (value == null) return "";
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(header: string[], rows: (string | number | null)[][]): string {
  return [header, ...rows].map((row) => row.map(cell).join(",")).join("\n") + "\n";
}

export function yearlyCsv(data: LakeData): string {
  const rows: (string | number | null)[][] = [];
  for (const depth of DEPTHS) {
    for (const rcp of RCPS) {
      const s = data.yearly[depth][rcp];
      s.x.forEach((year, i) => {
        rows.push([depth, RCP_LABEL[rcp], year, s.y_ave[i], s.y_min[i], s.y_max[i]]);
      });
    }
  }
  return toCsv(
    ["depth", "scenario", "year", "median_degC", "min_degC", "max_degC"],
    rows,
  );
}

export function seasonalCsv(data: LakeData): string {
  const rows: (string | number | null)[][] = [];
  for (const depth of DEPTHS) {
    for (const period of PERIODS) {
      for (const rcp of RCPS) {
        const s = data.seasonal[depth][period][rcp];
        s.ave.forEach((ave, i) => {
          rows.push([depth, PERIOD_LABEL[period], RCP_LABEL[rcp], i + 1, ave, s.min[i], s.max[i]]);
        });
      }
    }
  }
  return toCsv(
    ["depth", "period", "scenario", "day_of_year", "median_degC", "min_degC", "max_degC"],
    rows,
  );
}

export function stratificationCsv(data: LakeData): string {
  const rows: (string | number | null)[][] = [];
  for (const period of PERIODS) {
    for (const rcp of RCPS) {
      const s = data.stratification[period][rcp];
      rows.push([PERIOD_LABEL[period], RCP_LABEL[rcp], ...STRATIFICATION.map((k) => s[k])]);
    }
  }
  return toCsv(
    [
      "period",
      "scenario",
      "summer_stratification_days",
      "mixed_days",
      "winter_stratification_days",
      "ice_cover_days",
    ],
    rows,
  );
}

export function downloadText(text: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
