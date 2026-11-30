"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import { useDrag } from "@use-gesture/react";
import {
  ArrowRight,
  ChevronRight,
  Code2,
  Compass,
  Cpu,
  FlaskConical,
  GraduationCap,
  Layers,
  LogIn,
  Orbit,
  Rocket,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import SafeImage from "./SafeImage";
import { createClient, getSupabasePublicConfig } from "@/lib/supabase/client";

/* ---------------------------------------------------------------
   Desktop mega-panel & scroll-spy sections (id must match section id)
---------------------------------------------------------------- */
const sections = [
  {
    id: "about",
    label: "About",
    desc: "Who ZEVRA is: the AI & Software Development Club of the Department of Computer Applications, SRMIST.",
    tags: ["Mission", "Community", "Our story"],
  },
  {
    id: "focus",
    label: "Focus areas",
    desc: "The domains we learn, build and experiment with, from machine learning to full-stack engineering.",
    tags: ["AI / ML", "Web dev", "Open source"],
  },
  {
    id: "activities",
    label: "Activities",
    desc: "Workshops, hackathons, talks and hands-on projects that turn learning into shipped work.",
    tags: ["Workshops", "Hackathons", "Projects"],
  },
  {
    id: "identity",
    label: "Identity",
    desc: "The brand behind the club: our name, logo and the idea of intelligence that keeps evolving.",
    tags: ["Brand", "Logo", "Values"],
  },
  {
    id: "vision",
    label: "Vision",
    desc: "Where we are heading: a student community that builds the next generation of intelligent software.",
    tags: ["Roadmap", "Goals", "Impact"],
  },
  {
    id: "join",
    label: "Join the club",
    desc: "Ready to build with us? Become a member of ZEVRA and evolve with the community.",
    tags: ["Apply", "Get involved"],
  },
] as const;

const links = sections.filter((s) => s.id !== "join");

const drawerNavCards = [
  {
    id: "about",
    num: "01",
    label: "About",
    subtitle: "AI & Software Club, SRMIST",
    Icon: Sparkles,
  },
  {
    id: "focus",
    num: "02",
    label: "Focus Areas",
    subtitle: "ML, GenAI & Full-Stack",
    Icon: Cpu,
  },
  {
    id: "activities",
    num: "03",
    label: "Activities",
    subtitle: "Workshops & Hackathons",
    Icon: Rocket,
  },
  {
    id: "identity",
    num: "04",
    label: "Identity",
    subtitle: "Brand & Evolving Intelligence",
    Icon: Compass,
  },
  {
    id: "vision",
    num: "05",
    label: "Vision",
    subtitle: "Next-Gen Student Builders",
    Icon: Orbit,
  },
] as const;

const ecosystemChips = [
  { label: "Intelligence", href: "/dashboard/intelligence", Icon: Sparkles },
  { label: "Academy", href: "/dashboard/learning", Icon: GraduationCap },
  { label: "Code Studio", href: "/dashboard/development", Icon: Code2 },
  { label: "Research", href: "/dashboard/research", Icon: FlaskConical },
  { label: "8 Pillars →", href: "/dashboard", Icon: Layers },
] as const;

const pad = (n: number) => String(n + 1).padStart(2, "0");

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [mega, setMega] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("");
  const [authUser, setAuthUser] = useState<{ label: string; avatarUrl: string | null } | null>(null);

  const headerRef = useRef<HTMLElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const linksRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const isClosingRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  /* ---------- client-only auth hydration (keeps `/` static & cacheable) ---------- */
  useEffect(() => {
    if (!getSupabasePublicConfig()) return;
    let isAlive = true;
    const supabase = createClient();

    const syncUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (!isAlive) return;
      if (data.user) {
        const meta = data.user.user_metadata as Record<string, string | undefined> | undefined;
        const name = meta?.full_name || meta?.name || data.user.email || "Member";
        const avatarUrl = meta?.avatar_url || meta?.picture || null;
        setAuthUser({ label: name, avatarUrl });
      } else {
        setAuthUser(null);
      }
    };

    syncUser();
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isAlive) return;
      if (session?.user) {
        const meta = session.user.user_metadata as Record<string, string | undefined> | undefined;
        const name = meta?.full_name || meta?.name || session.user.email || "Member";
        const avatarUrl = meta?.avatar_url || meta?.picture || null;
        setAuthUser({ label: name, avatarUrl });
      } else {
        setAuthUser(null);
      }
    });

    return () => {
      isAlive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  /* ---------- desktop mega panel open / close ---------- */
  const openMega = useCallback((id?: string) => {
    window.clearTimeout(closeTimer.current);
    setMega(true);
    if (id) setHover(id);
  }, []);

  const closeMega = useCallback((delay = 0) => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      setMega(false);
      setHover(null);
    }, delay);
  }, []);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useEffect(() => {
    if (!mega) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMega();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mega, closeMega]);

  /* ---------- sliding pill behind the hovered / active link ---------- */
  useEffect(() => {
    const wrap = linksRef.current;
    if (!wrap) return;
    const id = hover ?? active;
    const el = id ? wrap.querySelector<HTMLElement>(`[data-id="${id}"]`) : null;
    if (!el) {
      wrap.style.setProperty("--pill-o", "0");
      return;
    }
    wrap.style.setProperty("--pill-x", `${el.offsetLeft}px`);
    wrap.style.setProperty("--pill-w", `${el.offsetWidth}px`);
    wrap.style.setProperty("--pill-o", "1");
  }, [hover, active]);

  /* ---------- 3D card tilt (pointer position -> CSS variables) ---------- */
  const tilt = (e: PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--ry", `${((x - 0.5) * 14).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${((0.5 - y) * 14).toFixed(2)}deg`);
    el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
  };
  const untilt = (e: PointerEvent<HTMLAnchorElement>) => {
    const s = e.currentTarget.style;
    s.setProperty("--rx", "0deg");
    s.setProperty("--ry", "0deg");
    s.setProperty("--mx", "50%");
    s.setProperty("--my", "50%");
  };

  /* ---------- scroll state + reading-progress bar ---------- */
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      setScrolled(y > 24);
      if (y < 120) setActive("");
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, y / max) : 0;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  /* ---------- highlight the link for the section in view ---------- */
  useEffect(() => {
    const els = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  /* ---------- open & smooth GSAP exit choreography ---------- */
  const openDrawer = useCallback(() => {
    isClosingRef.current = false;
    setRendered(true);
    setOpen(true);
  }, []);

  const closeDrawer = useCallback((options?: { restoreFocus?: boolean; targetHash?: string }) => {
    const restoreFocus = options?.restoreFocus ?? true;
    const targetHash = options?.targetHash;

    const finishClose = () => {
      isClosingRef.current = false;
      setOpen(false);
      setRendered(false);
      setSearchQuery("");
      document.body.style.overflow = "";

      if (targetHash) {
        const normalizedHash = targetHash.startsWith("#")
          ? targetHash
          : `#${targetHash.replace(/^\/?#?/, "")}`;
        if (pathname !== "/") {
          router.push(`/${normalizedHash}`);
          return;
        }
        const el = document.getElementById(normalizedHash.slice(1));
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
      }
      if (restoreFocus) {
        toggleRef.current?.focus();
      }
    };

    if (isClosingRef.current) return;
    isClosingRef.current = true;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || !drawerRef.current || !scrimRef.current) {
      finishClose();
      return;
    }

    gsap.killTweensOf([drawerRef.current, scrimRef.current]);
    gsap.to(scrimRef.current, {
      opacity: 0,
      duration: 0.22,
      ease: "power2.in",
    });
    gsap.to(drawerRef.current, {
      x: "100%",
      duration: 0.26,
      ease: "power3.in",
      onComplete: finishClose,
    });
  }, [pathname, router]);

  /* ---------- GSAP staggered entrance (wrapped in gsap.context for React 19 Strict Mode) ---------- */
  useEffect(() => {
    if (!rendered || !open || !drawerRef.current || !scrimRef.current) return;

    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      gsap.set(scrimRef.current, { opacity: 1 });
      gsap.set(drawerRef.current, { x: 0 });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        scrimRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.28, ease: "power2.out" }
      );
      gsap.fromTo(
        drawerRef.current,
        { x: "100%" },
        { x: "0%", duration: 0.42, ease: "power4.out" }
      );
      gsap.fromTo(
        ".nav-drawer__stagger",
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.34,
          stagger: 0.04,
          delay: 0.08,
          ease: "power3.out",
          clearProps: "opacity,transform",
        }
      );
    }, drawerRef);

    return () => ctx.revert();
  }, [rendered, open]);

  /* ---------- mobile drawer: scroll lock, Escape, focus trap ---------- */
  useEffect(() => {
    if (!rendered) return;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      drawerRef.current?.querySelector<HTMLElement>("button, input, a")?.focus({
        preventScroll: true,
      });
    }, 40);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeDrawer({ restoreFocus: true });
        return;
      }
      if (e.key !== "Tab" || !drawerRef.current) return;
      const items = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input")
      ).filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [rendered, closeDrawer]);

  /* ---------- close drawer when viewport grows to desktop width ---------- */
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 769px)");
    const onChange = () => {
      if (mq.matches && rendered) {
        closeDrawer({ restoreFocus: false });
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [rendered, closeDrawer]);

  /* ---------- horizontal swipe-to-close (@use-gesture/react) ---------- */
  const bindDrawerDrag = useDrag(
    ({ down, movement: [mx], velocity: [vx], event }) => {
      const target = event?.target as HTMLElement | null;
      if (target?.closest("[data-no-drawer-drag]")) return;
      if (!drawerRef.current || isClosingRef.current) return;

      const offset = Math.max(0, mx);
      if (down) {
        gsap.set(drawerRef.current, { x: offset });
      } else if (offset > 85 || vx > 0.45) {
        closeDrawer({ restoreFocus: true });
      } else {
        gsap.to(drawerRef.current, {
          x: 0,
          duration: 0.28,
          ease: "power3.out",
        });
      }
    },
    {
      axis: "x",
      filterTaps: true,
      bounds: { left: 0 },
    }
  );

  /* ---------- filtered cards & ecosystem chips ---------- */
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredCards = useMemo(() => {
    if (!normalizedQuery) return drawerNavCards;
    return drawerNavCards.filter(
      (c) =>
        c.label.toLowerCase().includes(normalizedQuery) ||
        c.subtitle.toLowerCase().includes(normalizedQuery) ||
        c.num.includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const filteredChips = useMemo(() => {
    if (!normalizedQuery) return ecosystemChips;
    return ecosystemChips.filter((chip) =>
      chip.label.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const closeAll = () => {
    if (rendered) closeDrawer({ restoreFocus: false });
    closeMega();
  };

  const hl = hover ?? active;

  return (
    <>
      <header
        ref={headerRef}
        className={`nav${scrolled ? " is-scrolled" : ""}${open ? " is-open" : ""}${mega ? " is-mega" : ""}`}
        onPointerEnter={() => window.clearTimeout(closeTimer.current)}
        onPointerLeave={(e) => e.pointerType === "mouse" && closeMega(140)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeMega();
        }}
      >
        <div className="nav__scrim" aria-hidden="true" />

        <a
          href="/#top"
          className="nav__brand"
          aria-label="ZEVRA home"
          onClick={closeAll}
          onPointerEnter={(e) => e.pointerType === "mouse" && closeMega(60)}
        >
          <SafeImage
            src="/brand/zevra-z-mark.png"
            alt=""
            className="nav__mark"
            fallback={<span className="nav__mark nav__mark--text" aria-hidden="true">Z</span>}
          />
          <span className="nav__name">ZEVRA</span>
        </a>

        <nav className="nav__links" aria-label="Primary" ref={linksRef}>
          {links.map((l) => (
            <a
              key={l.id}
              data-id={l.id}
              href={`/#${l.id}`}
              className={active === l.id ? "is-active" : undefined}
              aria-current={active === l.id ? "location" : undefined}
              onPointerEnter={(e) => e.pointerType === "mouse" && openMega(l.id)}
              onFocus={() => openMega(l.id)}
              onClick={closeAll}
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="nav__auth">
          {authUser ? (
            <Link
              href="/dashboard"
              className="nav__dash-chip"
              onClick={closeAll}
              onPointerEnter={(e) => e.pointerType === "mouse" && closeMega(60)}
            >
              {authUser.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={authUser.avatarUrl} alt="" className="nav__avatar" />
              ) : (
                <span className="nav__avatar nav__avatar--initial" aria-hidden="true">
                  {authUser.label.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span>Dashboard</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="nav__cta"
              onClick={closeAll}
              onPointerEnter={(e) => e.pointerType === "mouse" && closeMega(60)}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <LogIn size={14} aria-hidden="true" />
                <span>Sign In</span>
              </span>
            </Link>
          )}
        </div>

        <button
          ref={toggleRef}
          type="button"
          className="nav__toggle"
          aria-expanded={open}
          aria-controls="nav-drawer"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => (rendered ? closeDrawer({ restoreFocus: true }) : openDrawer())}
        >
          <span />
          <span />
        </button>

        {/* ---------- desktop: 3D mega panel showing every section ---------- */}
        <div className="mega" aria-hidden={!mega}>
          <div className="mega__sheet" inert={!mega}>
            <div className="mega__head" aria-hidden="true">
              <span>Explore ZEVRA</span>
              <span>Where intelligence evolves</span>
            </div>
            {sections.map((s, i) => (
              <a
                key={s.id}
                href={`/#${s.id}`}
                className={`mega__card${hl === s.id ? " is-hl" : ""}${s.id === "join" ? " mega__card--join" : ""}`}
                style={{ "--i": i } as CSSProperties}
                onClick={closeAll}
                onPointerEnter={() => setHover(s.id)}
                onPointerMove={tilt}
                onPointerLeave={untilt}
                onFocus={() => setHover(s.id)}
              >
                <span className="mega__glare" aria-hidden="true" />
                <span className="mega__num" aria-hidden="true">{pad(i)}</span>
                <span className="mega__title">{s.label}</span>
                <span className="mega__desc">{s.desc}</span>
                <span className="mega__tags">
                  {s.tags.slice(0, 2).map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </span>
                <span className="mega__go" aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
        </div>

        <div className="nav__progress" aria-hidden="true">
          <span ref={progressRef} />
        </div>
      </header>

      {/* ---------- Advance++ Mobile Drawer (Portaled to document.body) ---------- */}
      {mounted &&
        rendered &&
        createPortal(
          <div className="nav-drawer-root">
            <div
              ref={scrimRef}
              className="nav-drawer__scrim"
              aria-hidden="true"
              onClick={() => closeDrawer({ restoreFocus: true })}
            />

            <aside
              id="nav-drawer"
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Mobile Navigation"
              className="nav-drawer"
              {...bindDrawerDrag()}
            >
              {/* Zone 1: Sticky Glass Header + Search */}
              <div className="nav-drawer__head">
                <div className="nav-drawer__head-row">
                  <Link
                    href="/"
                    className="nav-drawer__brand"
                    onClick={() => closeDrawer({ restoreFocus: false })}
                  >
                    <span className="nav-drawer__logo-halo">
                      <SafeImage
                        src="/brand/zevra-z-mark.png"
                        alt="ZEVRA"
                        className="nav-drawer__logo"
                        fallback={<span className="nav__mark--text">Z</span>}
                      />
                    </span>
                    <span className="nav-drawer__wordmark">ZEVRA</span>
                    <span className="nav-drawer__pill">
                      <span className="nav-drawer__pill-dot" aria-hidden="true" />
                      <span>SRMIST · LIVE</span>
                    </span>
                  </Link>

                  <button
                    type="button"
                    className="nav-drawer__close"
                    aria-label="Close navigation drawer"
                    onClick={() => closeDrawer({ restoreFocus: true })}
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>

                <div className="nav-drawer__search-wrap" data-no-drawer-drag="true">
                  <Search size={16} className="nav-drawer__search-icon" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Explore ZEVRA..."
                    aria-label="Filter navigation and ecosystem"
                    className="nav-drawer__search-input"
                  />
                  {searchQuery.length > 0 ? (
                    <button
                      type="button"
                      className="nav-drawer__search-clear"
                      aria-label="Clear search"
                      onClick={() => setSearchQuery("")}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  ) : (
                    <kbd className="nav-drawer__kbd" aria-hidden="true">⌘K</kbd>
                  )}
                </div>
              </div>

              {/* Zone 2: Scrollable Middle Body */}
              <div className="nav-drawer__body">
                {filteredCards.length > 0 && (
                  <div className="nav-drawer__section">
                    <p className="nav-drawer__label nav-drawer__stagger">NAVIGATION</p>
                    <nav
                      aria-label="Mobile sections"
                      className={`nav-drawer__cards${normalizedQuery ? "" : " nav-drawer__bento"}`}
                    >
                      {filteredCards.map((card, idx) => {
                        const Icon = card.Icon;
                        const isActive = active === card.id;
                        const isHero = !normalizedQuery && idx === 0;
                        const isSplit = !normalizedQuery && (idx === 1 || idx === 2);
                        return (
                          <a
                            key={card.id}
                            href={`/#${card.id}`}
                            className={`nav-drawer__card nav-drawer__stagger${isActive ? " is-active" : ""}${isHero ? " is-hero" : ""}${isSplit ? " is-split" : ""}`}
                            aria-current={isActive ? "location" : undefined}
                            onClick={(e) => {
                              e.preventDefault();
                              closeDrawer({ restoreFocus: false, targetHash: `#${card.id}` });
                            }}
                          >
                            <span className="nav-drawer__card-icon" aria-hidden="true">
                              <Icon size={17} />
                            </span>
                            <span className="nav-drawer__card-meta">
                              <span className="nav-drawer__card-top">
                                <span className="nav-drawer__card-num">{card.num}</span>
                                <span className="nav-drawer__card-title">{card.label}</span>
                              </span>
                              <span className="nav-drawer__card-sub">{card.subtitle}</span>
                            </span>
                            <ChevronRight size={16} className="nav-drawer__card-arrow" aria-hidden="true" />
                          </a>
                        );
                      })}
                    </nav>
                  </div>
                )}

                {filteredChips.length > 0 && (
                  <div className="nav-drawer__section">
                    <p className="nav-drawer__label nav-drawer__stagger">ECOSYSTEM</p>
                    <div
                      className="nav-drawer__eco-strip nav-drawer__ecosystem nav-drawer__stagger"
                      data-no-drawer-drag="true"
                    >
                      {filteredChips.map((chip, idx) => {
                        const ChipIcon = chip.Icon;
                        const tone = idx % 2 === 0 ? "gold" : "blue";
                        return (
                          <Link
                            key={chip.href}
                            href={chip.href}
                            className={`nav-drawer__eco-chip nav-drawer__eco-chip--${tone}`}
                            onClick={() => closeDrawer({ restoreFocus: false })}
                          >
                            <ChipIcon size={14} aria-hidden="true" />
                            <span>{chip.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}

                {filteredCards.length === 0 && filteredChips.length === 0 && (
                  <div className="nav-drawer__empty">
                    <p>No matches for &ldquo;{searchQuery}&rdquo;</p>
                    <button
                      type="button"
                      className="nav-drawer__empty-btn"
                      onClick={() => setSearchQuery("")}
                    >
                      Reset filter
                    </button>
                  </div>
                )}
              </div>

              {/* Zone 3: Sticky Bottom Floating Action Dock */}
              <div className="nav-drawer__dock">
                {authUser ? (
                  <div className="nav-drawer__dock-auth">
                    <div className="nav-drawer__user-chip">
                      {authUser.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={authUser.avatarUrl} alt="" className="nav__avatar" />
                      ) : (
                        <span className="nav__avatar nav__avatar--initial" aria-hidden="true">
                          {authUser.label.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="nav-drawer__user-name">{authUser.label}</span>
                    </div>
                    <Link
                      href="/dashboard"
                      className="nav-drawer__btn nav-drawer__btn--gold"
                      onClick={() => closeDrawer({ restoreFocus: false })}
                    >
                      <span>Open Dashboard</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <div className="nav-drawer__dock-grid">
                    <a
                      href="/#join"
                      className="nav-drawer__btn nav-drawer__btn--glass"
                      onClick={(e) => {
                        e.preventDefault();
                        closeDrawer({ restoreFocus: false, targetHash: "#join" });
                      }}
                    >
                      <span>Join Club</span>
                    </a>
                    <Link
                      href="/login"
                      className="nav-drawer__btn nav-drawer__btn--gold"
                      onClick={() => closeDrawer({ restoreFocus: false })}
                    >
                      <span>Sign In</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                )}

                <div className="nav-drawer__micro">
                  <div className="nav-drawer__socials">
                    <a
                      href="https://www.instagram.com/zevra._official/"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="ZEVRA Instagram"
                      className="nav-drawer__social"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="2" y="2" width="20" height="20" rx="5" />
                        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                      </svg>
                    </a>
                    <a
                      href="mailto:zevra.srm.official@gmail.com"
                      aria-label="Email ZEVRA"
                      className="nav-drawer__social"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                    </a>
                  </div>
                  <span className="nav-drawer__motto">Where Intelligence Evolves</span>
                </div>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </>
  );
}
