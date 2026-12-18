import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("lakes/:slug", "routes/lake.tsx"),
  route("about", "routes/about.tsx"),
  route("sitemap.xml", "routes/sitemap.ts"),
] satisfies RouteConfig;
