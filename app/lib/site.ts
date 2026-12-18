// Site-wide constants: where the site lives and how the data should be cited.

export const SITE_URL = "https://eawag-surface-waters-research.github.io/ch2018";
export const SITE_NAME = "CH2018 Swiss Lakes";
export const REPO_URL = "https://github.com/eawag-surface-waters-research/ch2018";

export const DATASET_DOI = "10.25678/0002SF";
export const DATASET_DOI_URL = `https://doi.org/${DATASET_DOI}`;
export const DATASET_CITATION =
  "Råman Vinnå, L., Medhaug, I., Schmid, M., & Bouffard, D. (2020). Data for: The vulnerability of lakes along an altitudinal gradient to climate change (Version 1.0) [Data set]. Eawag: Swiss Federal Institute of Aquatic Science and Technology.";
export const DATASET_AUTHORS = [
  "Love Råman Vinnå",
  "Iselin Medhaug",
  "Martin Schmid",
  "Damien Bouffard",
];

export const PAPER_DOI_URL = "https://doi.org/10.1038/s43247-021-00106-w";
export const PAPER_TITLE =
  "The vulnerability of lakes along an altitudinal gradient to climate change";
export const PAPER_JOURNAL = "Communications Earth & Environment (2021)";

export const NCCS_URL =
  "https://www.nccs.admin.ch/nccs/en/home/the-nccs/priority-themes/hydro-ch2018/hydro-ch2018-forschungsprojekte.html";

// TODO(confirm): Datalakes lists this dataset under the MIT License, a software licence.
// CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) is the usual choice for data.
export const LICENSE = {
  name: "MIT License",
  url: "https://choosealicense.com/licenses/mit/",
};

/** Absolute URL of a page. Pages are folders on GitHub Pages, so the URL ends in a slash. */
export function pageUrl(path: string): string {
  return `${SITE_URL}${path.endsWith("/") ? path : `${path}/`}`;
}

/** Absolute URL of a file in public/. */
export function fileUrl(path: string): string {
  return `${SITE_URL}/${path.replace(/^\//, "")}`;
}

/** URL of a file in public/, with the site's base path. */
export function asset(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;
}
