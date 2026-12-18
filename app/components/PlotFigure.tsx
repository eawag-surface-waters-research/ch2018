import { useEffect, useRef, useState } from "react";

/**
 * Renders an Observable Plot chart into a container, redrawing when the container is
 * resized or `build` changes. Charts are drawn in the browser only; the prerendered
 * HTML contains the caption and an empty frame of the right height.
 */
export function PlotFigure({
  build,
  caption,
  height,
}: {
  build: (width: number) => Element;
  caption: React.ReactNode;
  height: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || width === 0) return;
    const chart = build(width);
    el.replaceChildren(chart);
    return () => chart.remove();
  }, [build, width]);

  return (
    <figure className="chart">
      <figcaption>{caption}</figcaption>
      <div ref={ref} className="chart-body" style={{ minHeight: height }} />
    </figure>
  );
}
