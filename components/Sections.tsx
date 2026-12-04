"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import SafeImage from "./SafeImage";
import HoloMosaic from "./HoloMosaic";
import GradientASCII, { type GradientASCIIShape } from "./GradientASCII";
import NetworkGlobe from "./NetworkGlobe";
import LaserFlow from "./LaserFlow";
import ShaderCard from "./ShaderCard";
import DomeGallery from "./DomeGallery";
import { activities, focusAreas, identityItems, memberGalleryImages, JOIN_ENDPOINT } from "@/lib/config";

function ASCIIBackground({ shape = "horizon" }: { shape?: GradientASCIIShape }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((e) => e.isIntersecting));
      },
      { rootMargin: "450px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrapRef} className="section-ascii-wrap" aria-hidden="true">
      {inView && (
        <GradientASCII
          colors={['#1e3fd8', '#f6f8ff', '#a5d8ff', '#38bdf8']}
          shape={shape}
          characters=" =+xX0S8#@"
          cellSize={18}
          density={0.8}
          intro={false}
        />
      )}
      <div className="section-ascii-vignette" />
    </div>
  );
}

function JoinModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error" | "unconnected">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!JOIN_ENDPOINT) return setStatus("unconnected");
    setStatus("sending");
    setErrorMessage("");
    try {
      const payload = {
        ...Object.fromEntries(new FormData(e.currentTarget)),
        phone: phone.trim(),
      };
      const res = await fetch(JOIN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setStatus("sent");
        setPhone("");
        formRef.current?.reset();
      } else {
        const data = await res.json().catch(() => null);
        setErrorMessage(data?.error || "That did not go through. Please try again.");
        setStatus("error");
      }
    } catch {
      setErrorMessage("Network error. Please try again.");
      setStatus("error");
    }
  }

  return (
    <dialog ref={ref} className="modal" onClose={() => { setStatus("idle"); setErrorMessage(""); onClose(); }} onClick={(e) => e.target === ref.current && onClose()}>
      <form ref={formRef} onSubmit={onSubmit} className="modal__body">
        <h3>Become a member</h3>
        <p className="muted">Tell us who you are and what you want to build. We will get back to you.</p>
        <label>Full name<input name="name" required autoComplete="name" /></label>
        <label>SRM email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Phone number<input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} required /></label>
        <label>Register number<input name="registerNumber" required /></label>
        <label>Year and programme<input name="programme" placeholder="e.g. 2nd year, BCA" required /></label>
        <label>What are you most keen to work on?
          <select name="interest" defaultValue="" required>
            <option value="" disabled>Choose one</option>
            <option value="Artificial intelligence">Artificial intelligence</option>
            <option value="Software development">Software development</option>
            <option value="Research">Research</option>
            <option value="Not sure yet">Not sure yet</option>
          </select>
        </label>
        {status === "unconnected" && <p role="status" className="note">Sign-up is not connected yet. Set NEXT_PUBLIC_JOIN_ENDPOINT to turn this form on.</p>}
        {status === "error" && <p role="alert" className="note note--err">{errorMessage || "That did not go through. Please try again."}</p>}
        {status === "sent" && <p role="status" className="note note--ok">Thanks, your details are in.</p>}
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>Close</button>
          <button type="submit" className="btn btn--gold" disabled={status === "sending" || status === "sent"}>
            {status === "sending" ? "Sending" : "Send application"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default function Sections() {
  const router = useRouter();
  const [joinOpen, setJoinOpen] = useState(false);
  const focusCardRef = useRef<HTMLElement | null>(null);

  return (
    <>
      <section id="about" className="sec sec--about sec--has-ascii">
        <ASCIIBackground shape="horizon" />
        <div className="wrap wrap--split">
          <div>
            <p className="eyebrow">About ZEVRA</p>
            <h2>A new wave of thinking.</h2>
          </div>
          <div className="prose">
            <p className="lead">
              ZEVRA AI &amp; Software Development Club is a community of innovators, builders, and dreamers, exploring the limitless possibilities of AI and technology.
            </p>
            <p>
              Step into a world of innovation, where ideas turn into impact. Together, let&rsquo;s explore, create, and grow, because at ZEVRA, intelligence never stops evolving.
            </p>
            <p className="pillars">Code. Learn. Innovate.</p>
          </div>
        </div>
      </section>

      <section id="focus" className="sec sec--navy sec--focus-laser">
        {/* LaserFlow WebGL beam — fills entire section, card is the target surface */}
        <div className="focus-laser__bg" aria-hidden="true">
          <LaserFlow
            surfaceRef={focusCardRef}
            beamPosition={0.56}
            color="#3847ff"
            intensity={1.9}
            flare={1.4}
            spread={1.6}
            spill={1.1}
            fog={0.25}
            dust={1.5}
            streaks={1.4}
            dots={1.1}
            pulse={1.2}
            speed={1.2}
            mouseInteraction={true}
            intro={false}
          />
        </div>

        <div className="wrap focus-laser__wrap">
          {/* Left column — headline + lead */}
          <div className="focus-laser__left">
            <p className="eyebrow">Our focus</p>
            <h2>Ideas into<br />impact.</h2>
            <p className="lead focus-laser__lead">
              From foundational machine learning to scalable full-stack software, we turn technical ambition into production-ready engineering.
            </p>
            <div className="focus-laser__actions">
              <a href="#join" className="btn btn--gold">Join the club</a>
              <Link href="/login" className="btn btn--glass">
                <span>Sign In to MY ZEVRA</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right column — the floating UI card that LaserFlow lands on */}
          <div className="focus-laser__right">
            <div className="focus-ui-card" ref={focusCardRef as React.RefObject<HTMLDivElement>}>
              {/* Card title bar */}
              <div className="focus-ui-card__bar">
                <span className="focus-ui-card__dot focus-ui-card__dot--red" />
                <span className="focus-ui-card__dot focus-ui-card__dot--yellow" />
                <span className="focus-ui-card__dot focus-ui-card__dot--green" />
                <span className="focus-ui-card__title">ZEVRA | Focus Areas</span>
              </div>

              {/* Bento grid of focus areas */}
              <div className="focus-bento">
                {[
                  { icon: "⚡", num: "01", label: "INTELLIGENCE", sub: "AI Command Center" },
                  { icon: "◎", num: "02", label: "DISCOVERY", sub: "AI tools and models" },
                  { icon: "◈", num: "03", label: "LEARNING", sub: "AI Academy" },
                  { icon: "</>", num: "04", label: "DEVELOPMENT", sub: "Code Studio and Builder" },
                  { icon: "✦", num: "05", label: "CREATIVITY", sub: "Creative Studio" },
                  { icon: "⟳", num: "06", label: "RESEARCH", sub: "Research and Data Lab" },
                  { icon: "⚙", num: "07", label: "AUTOMATION", sub: "Agent and workflow studio" },
                  { icon: "⬡", num: "08", label: "COMMUNITY", sub: "People, projects and careers" },
                ].map((item) => (
                  <div key={item.label} className="focus-bento__cell">
                    <div className="focus-bento__meta">
                      <span className="focus-bento__icon">{item.icon}</span>
                      <span className="focus-bento__num">{item.num}</span>
                    </div>
                    <p className="focus-bento__label">{item.label}</p>
                    <p className="focus-bento__sub">{item.sub}</p>
                  </div>
                ))}
              </div>

              {/* Footer strip */}
              <div className="focus-ui-card__footer">
                <span className="focus-ui-card__pill">MY ZEVRA</span>
                <span className="focus-ui-card__footer-text">Personal dashboard · Saved work · Knowledge vault · Portfolio</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="activities" className="sec sec--activities sec--has-ascii">
        <ASCIIBackground shape="horizon" />
        <div className="wrap">
          <div className="activities-header">
            <p className="eyebrow">Club activities</p>
            <h2>Explore. Learn. Build. Create.</h2>
            <p className="lead activities-lead">
              Hands-on technical initiatives designed to turn curiosity into production-ready software and intelligent systems.
            </p>
          </div>

          <div className="activities-shader-grid">
            <ShaderCard
              variant="cyan"
              tag="Network · Showcase"
              icon="⬡"
              title="Community Events"
              subtitle="Networking sessions, showcases, and campus-wide tech initiatives."
              features={[
                "Semester project demo days",
                "Peer code reviews & pair builds",
                "Tech mixers & community meetups",
                "Campus-wide innovation summits",
              ]}
              buttonText="Explore Inauguration →"
              onButtonClick={() => router.push("/events/inauguration")}
            />

            <ShaderCard
              variant="blue"
              tag="Sprint · Ship"
              icon="⚙"
              title="Hackathons & Projects"
              subtitle="Collaborative sprints turning bold concepts into working prototypes."
              features={[
                "48-hour campus hack sprints",
                "Open-source repo contributions",
                "Full-stack prototype builds",
                "Direct dev-team mentorship",
              ]}
              buttonText="View Projects"
            />

            <ShaderCard
              variant="gold"
              tag="Hands-on · Architecture"
              icon="⚡"
              title="Workshops & Tech Talks"
              subtitle="Practical deep-dives into AI tools, frameworks, and modern software architecture."
              features={[
                "Generative AI & LLM integration",
                "Scalable microservices & cloud",
                "Live coding & architecture reviews",
                "Guest sessions from industry leads",
              ]}
              buttonText="Explore Workshops"
            />

            <ShaderCard
              variant="amber"
              tag="Competitive · Benchmarks"
              icon="✦"
              title="AI & Dev Challenges"
              subtitle="Competitive coding, model building, and engineering challenges."
              features={[
                "Algorithmic & DSA battlegrounds",
                "Model fine-tuning benchmarks",
                "Bug hunts & optimization races",
                "Leaderboard awards & recognition",
              ]}
              buttonText="Join Challenges"
            />
          </div>
        </div>
      </section>

      <section id="members" className="sec sec--members-dome" aria-label="ZEVRA Member Gallery">
        <div className="wrap members-dome__header">
          <p className="eyebrow">Club community</p>
          <h2>The builders behind ZEVRA.</h2>
          <p className="lead members-dome__lead">
            Drag to explore our 3D member dome. Click any tile to inspect and meet the contributors shaping the club.
          </p>
        </div>

        <div className="members-dome__stage">
          <DomeGallery
            images={memberGalleryImages}
            fit={0.55}
            minRadius={460}
            overlayBlurColor="#030303"
            imageBorderRadius="22px"
            openedImageBorderRadius="24px"
            openedImageWidth="min(360px, 84vw)"
            openedImageHeight="min(360px, 84vw)"
            grayscale={true}
          />
        </div>
      </section>

      <section id="identity" className="sec sec--navy sec--identity-stage">
        <div className="identity__globe-bg" aria-hidden="true">
          <NetworkGlobe interactive={false} autoRotateSpeed={0.0015} />
        </div>
        <div className="wrap identity__content">
          <div className="identity__header">
            <p className="eyebrow">Club identity</p>
            <h2>Crafted with purpose.</h2>
            <p className="lead identity__lead">
              Physical tokens, publication archives, and creative artifacts that embody the spirit of innovation.
            </p>
          </div>
          <div className="identity__bento">
            {identityItems.map((it, idx) => {
              const isLandscape = idx === 1 || idx === 2;
              return (
                <figure
                  key={it.title}
                  className={`ident-card ${isLandscape ? "ident-card--landscape" : "ident-card--portrait"}`}
                >
                  <div className="ident-card__top">
                    <span className="ident-card__badge">Artifact 0{idx + 1}</span>
                    <span className="ident-card__tag">{it.tag}</span>
                  </div>
                  <div className="ident-card__frame">
                    <SafeImage
                      src={it.src}
                      alt={`${it.title}: ${it.note}`}
                      fallback={
                        <div className="ident__empty" role="img" aria-label={`${it.title} image coming soon`}>
                          Artwork to be added<br />
                          <code>{it.src}</code>
                        </div>
                      }
                    />
                  </div>
                  <figcaption className="ident-card__caption">
                    <strong>{it.title}</strong>
                    <span>{it.note}</span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </div>
      </section>

      <section className="sec sec--event sec--has-ascii" aria-labelledby="event-h">
        <ASCIIBackground shape="horizon" />
        <div className="wrap event">
          <div>
            <p className="eyebrow">Milestone 01 · Completed</p>
            <h2 id="event-h">AI Club Inauguration</h2>
            <div style={{ marginTop: 20 }}>
              <Link href="/events/inauguration" className="btn btn--gold">
                <span>Relive the Inauguration</span>
                <ArrowRight size={15} aria-hidden="true" style={{ marginLeft: 8 }} />
              </Link>
            </div>
          </div>
          <dl className="event__facts">
            <div><dt>Date</dt><dd>02 December 2026</dd></div>
            <div><dt>Venue</dt><dd>FSH Block 2 Seminar Hall, SRMIST KTR</dd></div>
            <div><dt>Impact</dt><dd>200+ Student Builders &amp; Innovators</dd></div>
          </dl>
          <ul className="event__people">
            <li><span>Organizing chair</span>Dr. S. Albert Antony Raj, Professor and Deputy Dean, College of Liberal Arts and Business Science, SRMIST KTR</li>
            <li><span>Convenor</span>Dr. P. J. Arul Leena Rose, Professor and Head, Department of Computer Applications, SRMIST KTR</li>
          </ul>
        </div>
      </section>

      <section id="vision" className="sec sec--vision sec--has-ascii">
        <ASCIIBackground shape="horizon" />
        <div className="wrap wrap--center">
          <p className="eyebrow">Our vision</p>
          <h2>Together, we evolve.</h2>
          <p className="lead">To build a future-ready community where ideas turn into innovation, and intelligence evolves beyond limits.</p>
        </div>
      </section>

      <section id="join" className="sec sec--join">
        <div className="join__mosaic-wrap" aria-hidden="true">
          <HoloMosaic
            color="#070d1c"
            metalColor="#e8ebf1"
            spectrum="full"
            tileSize={1}
            gap={0.08}
            scatter={0.3}
            tilt={0.35}
            saturation={0.1}
            intensity={1.25}
            ripple={0.6}
            glitter={0.85}
            sheen={0.8}
            grain={0.08}
            speed={0.5}
            intro={true}
            mouseInteraction={true}
            flipOnClick={true}
          />
        </div>
        <div className="join__vignette" aria-hidden="true" />
        <div className="wrap wrap--center join__content">
          <h2>Join ZEVRA</h2>
          <p className="lead">Be a part of the next big step in technology.</p>
          <button className="btn btn--gold btn--lg" onClick={() => setJoinOpen(true)}>Become a member</button>
          <p className="join__signin-prompt">
            Already a member?
            <Link href="/login" className="join__signin-link">
              Sign in to MY ZEVRA &rarr;
            </Link>
          </p>
        </div>
      </section>

      <JoinModal open={joinOpen} onClose={() => setJoinOpen(false)} />
    </>
  );
}
