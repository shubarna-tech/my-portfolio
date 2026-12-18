import type { Metadata } from "next";
import { SITE_CONFIG } from "@/data/portfolio";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { AvatarCompanion } from "@/components/avatar-companion";
import "./globals.css";
import "@fontsource-variable/manrope/index.css";

/**
 * Begin on a white canvas by default; preserve saved user preference in localStorage.
 */
const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem("theme");var t=s==="dark"?"dark":"light";document.documentElement.setAttribute("data-theme",t);document.documentElement.style.colorScheme=t;}catch(e){}})();`;

// Clear stale anchors before the browser and the case accordion can follow them.
// Fresh deep links and history traversal keep their native behavior.
const RELOAD_INIT_SCRIPT = `(() => {
  const navigation = performance.getEntriesByType("navigation")[0];
  if (navigation?.type !== "reload") return;

  const previous = history.scrollRestoration;
  history.scrollRestoration = "manual";
  if (location.hash) {
    history.replaceState(history.state, "", location.pathname + location.search);
  }
  window.addEventListener("pageshow", () => {
    // Wait for the browser to finish restoring the previous entry's offset.
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      history.scrollRestoration = previous;
    });
  }, { once: true });
})();`;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_CONFIG.siteUrl}/#website`,
      url: `${SITE_CONFIG.siteUrl}/`,
      name: `${SITE_CONFIG.name} — ${SITE_CONFIG.role}`,
      publisher: { "@id": `${SITE_CONFIG.siteUrl}/#person` },
      inLanguage: "en",
    },
    {
      "@type": "Person",
      "@id": `${SITE_CONFIG.siteUrl}/#person`,
      name: SITE_CONFIG.name,
      jobTitle: SITE_CONFIG.role,
      url: `${SITE_CONFIG.siteUrl}/`,
      address: {
        "@type": "PostalAddress",
        addressLocality: "Kathmandu",
        addressCountry: "NP",
      },
      alumniOf: {
        "@type": "CollegeOrUniversity",
        name: SITE_CONFIG.education.institution,
      },
      knowsAbout: [...SITE_CONFIG.knowsAbout],
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.siteUrl),
  title: {
    default: `${SITE_CONFIG.name} — ${SITE_CONFIG.role}`,
    template: `%s | ${SITE_CONFIG.name}`,
  },
  description: SITE_CONFIG.tagline,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: `${SITE_CONFIG.name} — Portfolio`,
    title: `${SITE_CONFIG.name} — ${SITE_CONFIG.role}`,
    description: SITE_CONFIG.tagline,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: `${SITE_CONFIG.name} — ${SITE_CONFIG.role}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_CONFIG.name} — ${SITE_CONFIG.role}`,
    description: SITE_CONFIG.tagline,
    images: ["/opengraph-image"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: RELOAD_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body id="top" className="flex min-h-svh flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <SiteHeader />
        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <SiteFooter />
        <AvatarCompanion />
      </body>
    </html>
  );
}
