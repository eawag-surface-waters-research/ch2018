import { Link } from "react-router";
import type { Route } from "./+types/about";
import { Citation } from "~/components/Citation";
import { PERIODS, PERIOD_LABEL, RCPS, RCP_DESCRIPTION, RCP_LABEL } from "~/lib/data";
import { DATASET_DOI_URL, NCCS_URL, PAPER_DOI_URL, REPO_URL, SITE_NAME, pageUrl } from "~/lib/site";

const DESCRIPTION =
  "How the CH2018 Swiss lake projections were produced: the Simstrat lake model, the climate scenarios, " +
  "the periods and statistics shown, and how to download and cite the data.";

export function meta(_: Route.MetaArgs) {
  return [
    { title: `About the data | ${SITE_NAME}` },
    { name: "description", content: DESCRIPTION },
    { tagName: "link", rel: "canonical", href: pageUrl("/about") },
  ];
}

export default function About() {
  return (
    <article className="prose">
      <h1>About the data</h1>

      <h2>What was modelled</h2>
      <p>
        Within the framework of the Swiss climate scenarios CH2018, water temperature,
        stratification and ice cover were simulated for 29 Swiss lakes from the start of 1981 to the
        end of 2099. The lakes span an altitudinal gradient from Lago Maggiore (193 m a.s.l.) to the
        lakes of the Upper Engadine (about 1,800 m a.s.l.). The work was part of the{" "}
        <a href={NCCS_URL}>Hydro-CH2018</a> project of the National Centre for Climate Services.
      </p>
      <p>
        Each lake was simulated with the one-dimensional physical lake model{" "}
        <a href="https://github.com/Eawag-AppliedSystemAnalysis/Simstrat">Simstrat</a> (v2.1.2),
        forced by regional climate model chains from the EURO-CORDEX ensemble used in CH2018 (17 for
        RCP 8.5, 7 each for RCP 2.6 and RCP 4.5), under three greenhouse gas scenarios:
      </p>
      <ul>
        {RCPS.map((rcp) => (
          <li key={rcp}>
            <strong>{RCP_LABEL[rcp]}</strong>: {RCP_DESCRIPTION[rcp].toLowerCase()}.
          </li>
        ))}
      </ul>

      <h2>What this site shows</h2>
      <p>For each lake and scenario, the summary data contain:</p>
      <ul>
        <li>
          the annual mean surface and bottom water temperature, as the median of the climate
          model chains with their minimum and maximum;
        </li>
        <li>
          the median seasonal cycle of surface and bottom temperature for four periods (
          {PERIODS.map((p) => PERIOD_LABEL[p]).join(", ")}), again with the range across
          chains;
        </li>
        <li>
          the median number of days per year with summer stratification, full mixing, winter
          stratification and ice cover, for the same periods.
        </li>
      </ul>
      <p>
        Temperature changes quoted on this site compare the last period with the first period of
        the same scenario, using the median seasonal cycle averaged over the year. Annual curves
        can be smoothed with a centred moving average; the seasonal and stratification statistics are
        not smoothed.
      </p>

      <h2>Downloads</h2>
      <p>
        Every <Link to="/">lake page</Link> offers the summary data for that lake as JSON and as
        CSV. The full model output (about 2.5 GB) is published on ERIC Open:{" "}
        <a href={DATASET_DOI_URL}>{DATASET_DOI_URL}</a>. It has temperature profiles and ice thickness
        for every model run, but stratification dates for only 563 of the 899 runs. The
        stratification statistics on this site use the runs that have them, which for some lakes is
        only one or two per scenario.
      </p>

      <h2>Further reading</h2>
      <ul>
        <li>
          Råman Vinnå, L., Medhaug, I., Schmid, M. & Bouffard, D. (2021).{" "}
          <a href={PAPER_DOI_URL}>
            The vulnerability of lakes along an altitudinal gradient to climate change
          </a>
          . <cite>Communications Earth & Environment</cite>.
        </li>
        <li>
          <a href="https://www.nccs.admin.ch">National Centre for Climate Services</a>, publisher of
          the CH2018 Swiss climate scenarios
        </li>
        <li>
          <a href="https://www.alplakes.eawag.ch">Alplakes</a> for current conditions and forecasts
          in Swiss and alpine lakes
        </li>
      </ul>

      <Citation />

      <p className="muted">
        Questions about the data: Damien Bouffard, Eawag. Problems with this website:{" "}
        <a href={`${REPO_URL}/issues`}>open an issue on GitHub</a>.
      </p>
    </article>
  );
}
