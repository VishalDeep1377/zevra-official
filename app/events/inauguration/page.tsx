import type { Metadata } from "next";
import Link from "next/link";
import InaugurationReveal from "@/components/ui/InaugurationReveal";

export const metadata: Metadata = {
  title: "Inauguration | ZEVRA Community Event 01",
  description:
    "Relive ZEVRA's first official community event — the Club Inauguration at SRMIST Kattankulathur.",
};

const INAUGURATION_IMAGES = [
  "/images/inauguration/my-photo-01.jpg",
  "/images/inauguration/my-photo-02.jpg",
  "/images/inauguration/my-photo-03.jpg",
  "/images/inauguration/my-photo-04.jpg",
  "/images/inauguration/my-photo-05.jpg",
  "/images/inauguration/my-photo-06.jpg",
  "/images/inauguration/my-photo-07.jpg",
  "/images/inauguration/my-photo-08.jpg",
  "/images/inauguration/my-photo-09.jpg",
  "/images/inauguration/my-photo-10.jpg",
  "/images/inauguration/my-photo-11.jpg",
  "/images/inauguration/my-photo-12.jpg",
  "/images/inauguration/my-photo-13.jpg",
  "/images/inauguration/my-photo-14.jpg",
  "/images/inauguration/my-photo-15.jpg",
  "/images/inauguration/my-photo-16.jpg",
];

export default function InaugurationPage() {
  return (
    <main style={{ background: "#04060f", minHeight: "100vh" }}>
      <Link
        href="/"
        style={{
          position: "fixed",
          top: "16px",
          left: "16px",
          zIndex: 50,
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          minHeight: "36px",
          padding: "8px 14px",
          borderRadius: "9999px",
          border: "1px solid rgba(212, 168, 83, 0.35)",
          background: "rgba(4, 6, 15, 0.68)",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
          color: "#f0d28e",
          fontSize: "12px",
          fontWeight: 600,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          textDecoration: "none",
        }}
      >
        ← Back to Home
      </Link>
      <InaugurationReveal images={INAUGURATION_IMAGES} />
    </main>
  );
}
