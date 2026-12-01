import type { Metadata } from "next";
import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import Sections from "@/components/Sections";
import Footer from "@/components/Footer";
import { SITE_URL } from "@/lib/config";
import { getMemberStats } from "@/lib/community/member-stats";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "ZEVRA",
      alternateName: "ZEVRA AI & Software Development Club",
      url: SITE_URL,
      logo: `${SITE_URL}/icons/icon-512.png`,
      description:
        "ZEVRA is the AI & Software Development Club of the Department of Computer Applications, SRMIST Kattankulathur.",
      email: "zevra.srm.official@gmail.com",
      sameAs: ["https://www.instagram.com/zevra._official/"],
      parentOrganization: {
        "@type": "CollegeOrUniversity",
        name: "SRM Institute of Science and Technology, Kattankulathur",
      },
    },
    {
      "@type": "Event",
      "@id": `${SITE_URL}/#inauguration-event`,
      name: "ZEVRA AI Club Inauguration",
      startDate: "2026-12-02T10:00:00+05:30",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      eventStatus: "https://schema.org/EventScheduled",
      location: {
        "@type": "Place",
        name: "FSH Block 2 Seminar Hall, SRMIST KTR",
        address: {
          "@type": "PostalAddress",
          streetAddress: "FLABS Block 2 Seminar Hall, SRMIST Kattankulathur",
          addressLocality: "Chennai",
          addressRegion: "TN",
          addressCountry: "IN",
        },
      },
      organizer: {
        "@id": `${SITE_URL}/#organization`,
      },
      description:
        "Inauguration of ZEVRA, the AI & Software Development Club of the Department of Computer Applications, SRMIST Kattankulathur.",
    },
  ],
};

export default async function HomePage() {
  const memberStats = await getMemberStats();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <a href="#about" className="skip-link">Skip to content</a>
      <Nav />
      <main>
        <Hero />
        <Sections memberStats={memberStats} />
      </main>
      <Footer />
    </>
  );
}
