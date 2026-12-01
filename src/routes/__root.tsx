import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  redirect,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportVibeError } from "../lib/vibe-error-reporting";
import { SiteHeader, SiteFooter, StickyMobileCTA } from "../components/layout/SiteLayout";
import { REDIRECTS } from "../lib/redirects";
import { captureAttribution } from "../lib/attribution";

function NotFoundComponent() {
  // Green band so the floating white-text header stays readable.
  return (
    <section className="bg-primary text-white">
      <div className="wrap flex min-h-[70vh] flex-col items-center justify-center pb-24 pt-40 text-center">
        <p className="font-serif text-7xl text-gold">404</p>
        <h1 className="mt-4 font-serif text-[clamp(2rem,2vw+1rem,3rem)]">Page not found</h1>
        <p className="mt-3 max-w-md text-base text-white/85">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex h-12 items-center rounded-full bg-white px-6 text-base font-bold text-primary transition-transform hover:scale-[1.04]"
        >
          Go home
        </Link>
      </div>
    </section>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportVibeError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  beforeLoad: ({ location }) => {
    const to = REDIRECTS[location.pathname.replace(/\/+$/, "") || "/"];
    if (to) throw redirect({ href: to, statusCode: 301 });
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "robots", content: "index, follow" },
      { name: "author", content: "Nordic Green Homes" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Alice&family=Almarai:wght@300;400;700;800&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

// Page-specific canonical: https://nordicgreenhomes.ca + the final path (no trailing slash,
// except the homepage). Emitted in the initial SSR HTML and kept consistent after navigation.
function useCanonical() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const path = pathname === "/" ? "" : pathname.replace(/\/+$/, "");
  return `https://nordicgreenhomes.ca${path}`;
}

function RootShell({ children }: { children: ReactNode }) {
  const canonical = useCanonical();
  return (
    <html lang="en">
      <head>
        <HeadContent />
        <link rel="canonical" href={canonical} />
        {/* Contractor Scale feedback widget — loads globally on every page */}
        <script
          src="https://feedback.contractorscale.com/w.js"
          data-site="b6cd082e-da00-4741-8ee7-41d97d5173e2"
          async
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  // Internal tools (/audit, /audit-login) render bare, without the public site chrome.
  const internal = useRouterState({
    select: (s) => s.location.pathname.startsWith("/audit"),
  });
  // CRM attribution bridge: first-touch UTM / click-id capture on whatever page they land on.
  const href = useRouterState({ select: (s) => s.location.href });
  useEffect(() => {
    captureAttribution();
  }, [href]);

  if (internal) {
    return (
      <QueryClientProvider client={queryClient}>
        <div className="min-h-screen font-sans antialiased text-foreground">
          <Outlet />
        </div>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen flex flex-col pb-[4.25rem] font-sans antialiased text-foreground bg-primary lg:pb-0">
        <SiteHeader />
        <main className="flex-1 bg-background">
          <Outlet />
        </main>
        <SiteFooter />
        <StickyMobileCTA />
      </div>
    </QueryClientProvider>
  );
}
