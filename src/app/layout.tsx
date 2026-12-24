import "./globals.css";
import "./nav.css";
import "./cms.css";
import type { Metadata } from "next";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import { getContent } from "@/lib/content";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent("published");
  return {
    title: c.site.title,
    description: c.site.description,
    icons: {
      icon: [
        { url: "/favicon-32.png?v=2", sizes: "32x32", type: "image/png" },
        { url: "/favicon-192.png?v=2", sizes: "192x192", type: "image/png" },
        { url: "/icon.svg?v=2", type: "image/svg+xml" },
      ],
      shortcut: "/favicon-32.png?v=2",
      apple: "/apple-icon.png?v=2",
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = await getContent("published");
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700&display=swap"
        />
      </head>
      <body>
        <SmoothScroll />
        <SiteChrome initial={{ nav: c.nav, theme: c.theme, footer: c.site.footer, faq: c.faq }}>{children}</SiteChrome>
      </body>
    </html>
  );
}
