"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import Link from "next/link";
import SafeImage from "./SafeImage";
import { createClient, getSupabasePublicConfig } from "@/lib/supabase/client";

/* ---------------------------------------------------------------
   EDIT THIS: the text shown in the hover "mega panel" and in the
   mobile menu. `id` must match the id of the section on your page.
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

const pad = (n: number) => String(n + 1).padStart(2, "0");

export default function Nav() {
  const [open, setOpen] = useState(false); // mobile drawer
  const [mega, setMega] = useState(false); // desktop hover panel
  const [hover, setHover] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("");
  const [authUser, setAuthUser] = useState<{ label: string; avatarUrl: string | null } | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const linksRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  /* ---------- client-only auth hydration (keeps `/` static & cacheable) ---------- */
  useEffect(() => {
    if (!getSupabasePublicConfig()) return;
    let mounted = true;
    const supabase = createClient();

    const syncUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (!mounted) return;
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
      if (!mounted) return;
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
      mounted = false;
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

  /* ---------- mobile drawer: scroll lock, Escape, focus trap ---------- */
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    drawerRef.current?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !headerRef.current) return;
      const items = Array.from(
        headerRef.current.querySelectorAll<HTMLElement>("a[href], button")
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
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  /* ---------- close drawer when the window grows to desktop width ---------- */
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 769px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const close = () => {
    setOpen(false);
    closeMega();
  };

  const hl = hover ?? active;

  return (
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
        href="#top"
        className="nav__brand"
        aria-label="ZEVRA home"
        onClick={close}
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
            href={`#${l.id}`}
            className={active === l.id ? "is-active" : undefined}
            aria-current={active === l.id ? "location" : undefined}
            onPointerEnter={(e) => e.pointerType === "mouse" && openMega(l.id)}
            onFocus={() => openMega(l.id)}
            onClick={close}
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
            onClick={close}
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
          <>
            <Link
              href="/login"
              className="nav__signin"
              onClick={close}
              onPointerEnter={(e) => e.pointerType === "mouse" && closeMega(60)}
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="nav__cta"
              onClick={close}
              onPointerEnter={(e) => e.pointerType === "mouse" && closeMega(60)}
            >
              <span>Get Started</span>
            </Link>
          </>
        )}
      </div>

      <button
        ref={toggleRef}
        type="button"
        className="nav__toggle"
        aria-expanded={open}
        aria-controls="drawer"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((v) => !v)}
      >
        <span /><span />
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
              href={`#${s.id}`}
              className={`mega__card${hl === s.id ? " is-hl" : ""}${s.id === "join" ? " mega__card--join" : ""}`}
              style={{ "--i": i } as CSSProperties}
              onClick={close}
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

      {/* ---------- mobile drawer ---------- */}
      <div id="drawer" ref={drawerRef} className="drawer" inert={!open}>
        <nav aria-label="Mobile">
          {links.map((l, i) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              className={active === l.id ? "is-active" : undefined}
              aria-current={active === l.id ? "location" : undefined}
              style={{ "--i": i } as CSSProperties}
              onClick={close}
            >
              <span className="drawer__num" aria-hidden="true">{pad(i)}</span>
              <span className="drawer__txt">
                <b>{l.label}</b>
                <small>{l.desc}</small>
              </span>
            </a>
          ))}
        </nav>
        <div className="drawer__auth">
          {authUser ? (
            <Link href="/dashboard" className="btn btn--gold" onClick={close}>
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link href="/signup" className="btn btn--gold" onClick={close}>
                Get Started
              </Link>
              <Link href="/login" className="btn btn--ghost" onClick={close}>
                Sign In
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="nav__progress" aria-hidden="true"><span ref={progressRef} /></div>
    </header>
  );
}