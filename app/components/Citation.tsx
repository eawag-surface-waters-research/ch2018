import {
  DATASET_CITATION,
  DATASET_DOI_URL,
  LICENSE,
  PAPER_DOI_URL,
  PAPER_JOURNAL,
  PAPER_TITLE,
} from "~/lib/site";

export function Citation() {
  return (
    <section className="citation" aria-labelledby="cite-heading">
      <h2 id="cite-heading">How to cite</h2>
      <blockquote>
        {DATASET_CITATION} <a href={DATASET_DOI_URL}>{DATASET_DOI_URL}</a>
      </blockquote>
      <p>
        Method and results are described in{" "}
        <a href={PAPER_DOI_URL}>
          <cite>{PAPER_TITLE}</cite>
        </a>
        , {PAPER_JOURNAL}.
      </p>
      <p>
        Licence: <a href={LICENSE.url}>{LICENSE.name}</a>
      </p>
    </section>
  );
}
