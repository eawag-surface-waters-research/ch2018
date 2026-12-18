import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  NavLink,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import { DATASET_DOI, DATASET_DOI_URL, REPO_URL, SITE_NAME } from "./lib/site";
import "@fontsource-variable/mona-sans/wght.css";
import "./app.css";

export const links: Route.LinksFunction = () => [
  { rel: "icon", href: `${import.meta.env.BASE_URL}favicon.svg`, type: "image/svg+xml" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <header className="site-header">
          <div className="container header-inner">
            <Link to="/" className="site-title">
              {SITE_NAME}
            </Link>
            <nav aria-label="Main">
              <NavLink to="/" end>
                Lakes
              </NavLink>
              <NavLink to="/about">About the data</NavLink>
            </nav>
          </div>
        </header>
        <main id="main" className="container">
          {children}
        </main>
        <footer className="site-footer">
          <div className="container">
            <p>
              Lake model results from{" "}
              <a href="https://www.eawag.ch/en/">Eawag</a>, part of
              the Swiss climate scenarios CH2018. Data:{" "}
              <a href={DATASET_DOI_URL}>doi:{DATASET_DOI}</a>.
            </p>
            <p>
              <a href={REPO_URL}>Source code on GitHub</a>
            </p>
          </div>
        </footer>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "Something went wrong";
  let details = "The page could not be loaded.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      title = "Page not found";
      details = "There is no page at this address.";
    } else {
      details = error.statusText || details;
    }
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <section className="error-page">
      <title>{`${title} | ${SITE_NAME}`}</title>
      <meta name="robots" content="noindex" />
      <h1>{title}</h1>
      <p>{details}</p>
      <p>
        <Link to="/">See all lakes</Link>
      </p>
      {stack && (
        <pre>
          <code>{stack}</code>
        </pre>
      )}
    </section>
  );
}
