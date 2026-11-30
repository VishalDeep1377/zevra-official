// Central place for content that changes. Edit here, not in components.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://zevra.club").replace(/\/+$/, "");
export const JOIN_ENDPOINT = process.env.NEXT_PUBLIC_JOIN_ENDPOINT || "/api/join";

export const focusAreas = [
  { title: "Artificial Intelligence", body: "Exploring machine learning, generative AI, and intelligent systems through hands-on experimentation." },
  { title: "Software Development", body: "Building clean, scalable full-stack applications and modern engineering workflows." },
  { title: "Innovation & Research", body: "Turning curiosity into prototypes, technical papers, and real-world problem solving." },
  { title: "Community & Collaboration", body: "Growing together through peer mentorship, team builds, and shared technical curiosity." },
];

export const activities = [
  { title: "Workshops & Tech Talks", body: "Practical deep-dives into AI tools, frameworks, and software architecture." },
  { title: "Hackathons & Projects", body: "Collaborative sprints turning bold concepts into working prototypes." },
  { title: "AI & Dev Challenges", body: "Competitive coding, model building, and engineering challenges." },
  { title: "Community Events", body: "Networking sessions, showcases, and campus-wide tech initiatives." },
];

export const identityItems = [
  { title: "Official club polo", tag: "Club Apparel", note: "Midnight navy with silver-blue piping", src: "/images/zevra-polo.png?v=2" },
  { title: "Club magazine", tag: "Club Magazine · 8 Pages", note: "Eight pages: About, Focus, Activities, Vision", src: "/images/zevra-magazine.png" },
  { title: "Welcome postcard", tag: "Welcome Postcard", note: "Postmarked ZEVRA, est. 2026", src: "/images/zevra-postcard.png" },
  { title: "Crystal paperweight", tag: "Crystal Artifact", note: "Engraved with the Z monogram", src: "/images/zevra-paperweight.png" },
];

// Save club member photos as image-01.jpg through image-21.jpg inside public/images/members/
export const memberGalleryImages = Array.from({ length: 21 }, (_, idx) => {
  const num = String(idx + 1).padStart(2, "0");
  return {
    src: `/images/members/image-${num}.jpg`,
    thumbSrc: `/images/members/thumbs/image-${num}.webp`,
    alt: `ZEVRA Member ${num}`,
  };
});
