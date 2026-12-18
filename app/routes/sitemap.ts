import { readLakes } from "~/lib/data.server";
import { pageUrl } from "~/lib/site";

// Prerendered to build/client/sitemap.xml
export function loader() {
  const paths = ["/", "/about", ...readLakes().map((l) => `/lakes/${l.slug}`)];
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    paths.map((p) => `  <url><loc>${pageUrl(p)}</loc></url>`).join("\n") +
    `\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml" } });
}
