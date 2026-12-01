import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import { SITE_URL } from "@/lib/config";
import SiteEntryLoader from "@/components/SiteEntryLoader";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "ZEVRA | AI & Software Development Club | SRMIST Kattankulathur",
  description:
    "ZEVRA is the AI & Software Development Club of the Department of Computer Applications, SRMIST Kattankulathur. Where intelligence evolves.",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ZEVRA",
  },
  openGraph: {
    title: "ZEVRA | Where Intelligence Evolves.",
    description: "AI & Software Development Club, Department of Computer Applications, SRMIST Kattankulathur.",
    type: "website",
    images: ["/images/zevra-poster.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#030303",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SiteEntryLoader />
        {children}
      </body>
    </html>
  );
}
