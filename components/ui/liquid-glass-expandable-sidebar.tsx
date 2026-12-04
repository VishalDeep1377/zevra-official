"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";
import {
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from "lucide-react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(Flip, useGSAP);
}

export interface SidebarNavItem {
  id: string;
  label: string;
  href: string;
  icon?: React.ReactNode;
  children?: SidebarNavItem[];
}

export interface SidebarNavGroup {
  id: string;
  label: string;
  items: SidebarNavItem[];
  collapsible?: boolean;
  defaultOpen?: boolean;
}

export interface SidebarAccount {
  id: string;
  name: string;
  detail?: string;
  initials: string;
  avatarUrl?: string | null;
  href: string;
}

export interface SidebarGlassConfig {
  blur?: number;
  opacity?: number;
  saturation?: number;
  edge?: number;
  distortion?: number;
  tint?: string;
}

export interface LiquidGlassExpandableSidebarProps {
  theme?: "dark" | "light";
  accent?: string;
  glass?: SidebarGlassConfig;
  selectionLight?: number;
  brand: string;
  brandDetail?: string;
  brandIcon?: React.ReactNode;
  groups: SidebarNavGroup[];
  account?: SidebarAccount;
  activeId?: string;
  defaultExpanded?: boolean;
  closeable?: boolean;
  onClose?: () => void;
  onNavigate?: (
    item: { id: string; href: string },
    event: React.MouseEvent<HTMLAnchorElement>
  ) => void;
  searchPlaceholder?: string;
  className?: string;
}

function hexToRgb(hex: string): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return "229, 193, 123";
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

function useNavigationRefraction(
  distortion: number,
  enabled: boolean
): {
  filterId: string;
  displacementMapUrl: string | null;
} {
  const rawId = useId().replace(/:/g, "");
  const filterId = `gn-refract-${rawId}`;
  const [displacementMapUrl, setDisplacementMapUrl] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (!enabled || typeof document === "undefined" || distortion <= 0) {
      setDisplacementMapUrl(null);
      return;
    }

    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = ctx.createImageData(size, size);
    const data = img.data;
    const radius = 26;
    const bezel = 22;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = Math.min(x, size - 1 - x);
        const dy = Math.min(y, size - 1 - y);
        const cx = Math.max(0, radius - dx);
        const cy = Math.max(0, radius - dy);
        const cornerDist = Math.hypot(cx, cy);
        const distFromEdge =
          dx < radius && dy < radius
            ? Math.max(0, radius - cornerDist)
            : Math.min(dx, dy);

        const edgeFactor =
          distFromEdge < bezel ? Math.pow(1 - distFromEdge / bezel, 2) : 0;

        const nx = (x / size - 0.5) * 2;
        const ny = (y / size - 0.5) * 2;
        const r = Math.round(128 + nx * edgeFactor * 110);
        const g = Math.round(128 + ny * edgeFactor * 110);

        const idx = (y * size + x) * 4;
        data[idx] = Math.max(0, Math.min(255, r));
        data[idx + 1] = Math.max(0, Math.min(255, g));
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    setDisplacementMapUrl(canvas.toDataURL("image/png"));
  }, [distortion, enabled]);

  return { filterId, displacementMapUrl };
}

export default function LiquidGlassExpandableSidebar({
  theme = "dark",
  accent = "#e5c17b",
  glass,
  selectionLight = 1,
  brand,
  brandDetail,
  brandIcon,
  groups,
  account,
  activeId,
  defaultExpanded = true,
  closeable = false,
  onClose,
  onNavigate,
  searchPlaceholder = "Find a page",
  className = "",
}: LiquidGlassExpandableSidebarProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>(activeId ?? "");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const g of groups) {
      initial[g.id] = g.defaultOpen ?? true;
    }
    return initial;
  });
  const [openSubmenus, setOpenSubmenus] = useState<Record<string, boolean>>({});
  const [reducedMotion, setReducedMotion] = useState(false);
  const [reducedTransparency, setReducedTransparency] = useState(false);

  const scopeRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const selectionRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  const blur = glass?.blur ?? 10;
  const opacity = glass?.opacity ?? 0.14;
  const saturation = glass?.saturation ?? 1.4;
  const edge = glass?.edge ?? 0.85;
  const distortion = glass?.distortion ?? 20;
  const tint = glass?.tint ?? (theme === "dark" ? "#0b0e17" : "#f8fafc");

  const accentRgb = useMemo(() => hexToRgb(accent), [accent]);
  const tintRgb = useMemo(() => hexToRgb(tint), [tint]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const transMq = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const sync = () => {
      setReducedMotion(motionMq.matches);
      setReducedTransparency(transMq.matches);
    };
    sync();
    motionMq.addEventListener("change", sync);
    transMq.addEventListener("change", sync);
    return () => {
      motionMq.removeEventListener("change", sync);
      transMq.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (activeId !== undefined) {
      setSelectedId(activeId);
    }
  }, [activeId]);

  const { filterId, displacementMapUrl } = useNavigationRefraction(
    distortion,
    !reducedMotion && !reducedTransparency
  );

  const query = search.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!query) return groups;
    return groups
      .map((group) => {
        const items = group.items
          .map((item) => {
            const selfMatches = item.label.toLowerCase().includes(query);
            const matchingChildren = item.children?.filter((c) =>
              c.label.toLowerCase().includes(query)
            );
            if (selfMatches) return item;
            if (matchingChildren && matchingChildren.length > 0) {
              return { ...item, children: matchingChildren };
            }
            return null;
          })
          .filter((item): item is SidebarNavItem => item !== null);
        return { ...group, items };
      })
      .filter((group) => group.items.length > 0);
  }, [groups, query]);

  const pillTargetId = hoveredId ?? selectedId;

  const updateSelectionPill = useCallback(
    (animate: boolean) => {
      const container = scrollAreaRef.current;
      const pill = selectionRef.current;
      if (!container || !pill) return;

      const activeEl = pillTargetId
        ? container.querySelector<HTMLElement>(
            `[data-gn-item-id="${CSS.escape(pillTargetId)}"]`
          )
        : null;

      if (!activeEl || activeEl.offsetParent === null) {
        if (animate && !reducedMotion) {
          gsap.to(pill, { opacity: 0, duration: 0.16, ease: "power2.out" });
        } else {
          gsap.set(pill, { opacity: 0 });
        }
        return;
      }

      const containerRect = container.getBoundingClientRect();
      const itemRect = activeEl.getBoundingClientRect();
      const targetY =
        itemRect.top - containerRect.top + container.scrollTop;
      const targetHeight = itemRect.height;

      if (animate && !reducedMotion) {
        gsap.to(pill, {
          y: targetY,
          height: targetHeight,
          opacity: 1,
          duration: 0.28,
          ease: "power3.out",
          overwrite: "auto",
        });
      } else {
        gsap.set(pill, {
          y: targetY,
          height: targetHeight,
          opacity: 1,
        });
      }
    },
    [pillTargetId, reducedMotion]
  );

  useGSAP(
    () => {
      if (flipStateRef.current && sidebarRef.current && !reducedMotion) {
        Flip.from(flipStateRef.current, {
          duration: 0.36,
          ease: "power3.inOut",
          absolute: false,
          nested: true,
          onComplete: () => updateSelectionPill(false),
        });
        flipStateRef.current = null;
      } else {
        updateSelectionPill(true);
      }
    },
    {
      scope: scopeRef,
      dependencies: [expanded, pillTargetId, query, openGroups, openSubmenus],
    }
  );

  useEffect(() => {
    const onResize = () => updateSelectionPill(false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [updateSelectionPill]);

  const handleToggleExpand = () => {
    if (sidebarRef.current && !reducedMotion) {
      flipStateRef.current = Flip.getState(
        sidebarRef.current.querySelectorAll("[data-gn-flip]")
      );
    }
    setExpanded((prev) => !prev);
  };

  const handleItemClick = (
    item: { id: string; href: string },
    event: React.MouseEvent<HTMLAnchorElement>
  ) => {
    setSelectedId(item.id);
    onNavigate?.(item, event);
  };

  const cssVars = {
    "--gn-accent": accent,
    "--gn-accent-rgb": accentRgb,
    "--gn-tint-rgb": tintRgb,
    "--gn-blur": `${reducedTransparency ? Math.min(blur, 6) : blur}px`,
    "--gn-opacity": reducedTransparency ? Math.max(opacity, 0.86) : opacity,
    "--gn-sat": saturation,
    "--gn-edge": edge,
    "--gn-sel-light": selectionLight,
  } as React.CSSProperties;

  return (
    <div
      ref={scopeRef}
      className={`gn-scope gn-theme-${theme} ${className}`.trim()}
      style={cssVars}
    >
      {displacementMapUrl && (
        <svg className="gn-svg-defs" aria-hidden="true" focusable="false">
          <defs>
            <filter
              id={filterId}
              x="-5%"
              y="-5%"
              width="110%"
              height="110%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={displacementMapUrl}
                result="gn-map"
                preserveAspectRatio="none"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="gn-map"
                scale={distortion}
                xChannelSelector="R"
                yChannelSelector="G"
                result="gn-displaced"
              />
            </filter>
          </defs>
        </svg>
      )}

      <aside
        ref={sidebarRef}
        data-gn-flip="shell"
        className={`gn-sidebar ${expanded ? "is-expanded" : "is-collapsed"}`}
        aria-label={`${brand} navigation`}
      >
        <div
          className="gn-glass-layer"
          style={
            displacementMapUrl
              ? { backdropFilter: `url(#${filterId}) blur(var(--gn-blur)) saturate(var(--gn-sat))` }
              : undefined
          }
          aria-hidden="true"
        />
        <div className="gn-edge-sheen" aria-hidden="true" />

        <div className="gn-inner">
          {/* Header */}
          <div className="gn-header" data-gn-flip="header">
            <div className="gn-brand-wrap">
              <div className="gn-brand-icon" aria-hidden="true">
                {brandIcon ?? <span>{brand.slice(0, 1).toUpperCase()}</span>}
              </div>
              {expanded && (
                <div className="gn-brand-text">
                  <span className="gn-brand-name">{brand}</span>
                  {brandDetail && (
                    <span className="gn-brand-detail">{brandDetail}</span>
                  )}
                </div>
              )}
            </div>

            {closeable && onClose ? (
              <button
                type="button"
                className="gn-header-btn"
                onClick={onClose}
                aria-label="Close navigation menu"
              >
                <X size={18} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="gn-header-btn"
                onClick={handleToggleExpand}
                aria-expanded={expanded}
                aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
              >
                {expanded ? (
                  <PanelLeftClose size={18} aria-hidden="true" />
                ) : (
                  <PanelLeftOpen size={18} aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          {/* Search */}
          {expanded && (
            <div className="gn-search-wrap" data-gn-flip="search">
              <span className="gn-search-icon" aria-hidden="true">
                <Search size={16} />
              </span>
              <input
                ref={searchInputRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && search.length > 0) {
                    e.preventDefault();
                    e.stopPropagation();
                    setSearch("");
                  }
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="gn-search-input"
              />
              {search.length > 0 && (
                <button
                  type="button"
                  className="gn-search-clear"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch("");
                    searchInputRef.current?.focus();
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Scrollable Groups + Sliding Selection Pill */}
          <div
            ref={scrollAreaRef}
            className="gn-scroll-area"
            onPointerLeave={() => setHoveredId(null)}
          >
            <div
              ref={selectionRef}
              className="gn-sidebar-selection"
              aria-hidden="true"
            >
              <span className="gn-selection-dot" />
            </div>

            {filteredGroups.map((group) => {
              const isGroupOpen = query ? true : openGroups[group.id] ?? true;
              return (
                <div key={group.id} className="gn-group">
                  {expanded &&
                    (group.collapsible ? (
                      <button
                        type="button"
                        className="gn-group-toggle"
                        aria-expanded={isGroupOpen}
                        onClick={() =>
                          setOpenGroups((prev) => ({
                            ...prev,
                            [group.id]: !isGroupOpen,
                          }))
                        }
                      >
                        <span>{group.label}</span>
                        <span
                          className={`gn-chevron ${isGroupOpen ? "is-open" : ""}`}
                          aria-hidden="true"
                        >
                          <ChevronDown size={14} />
                        </span>
                      </button>
                    ) : (
                      <p className="gn-group-label">{group.label}</p>
                    ))}

                  {isGroupOpen && (
                    <ul className="gn-list">
                      {group.items.map((item) => {
                        const isActive = selectedId === item.id;
                        const isHighlighted = pillTargetId === item.id;
                        const hasChildren =
                          Array.isArray(item.children) &&
                          item.children.length > 0;
                        const isSubOpen = query
                          ? true
                          : openSubmenus[item.id] ?? false;

                        return (
                          <li key={item.id} className="gn-list-item">
                            <div className="gn-row-wrap">
                              <a
                                href={item.href}
                                data-gn-item-id={item.id}
                                className={`gn-item ${isActive ? "is-active" : ""} ${isHighlighted ? "is-highlighted" : ""}`}
                                aria-current={isActive ? "location" : undefined}
                                title={!expanded ? item.label : undefined}
                                onPointerEnter={(e) => {
                                  if (e.pointerType !== "touch") {
                                    setHoveredId(item.id);
                                  }
                                }}
                                onFocus={() => setHoveredId(item.id)}
                                onBlur={() => setHoveredId(null)}
                                onClick={(e) => handleItemClick(item, e)}
                              >
                                <span className="gn-item-icon" aria-hidden="true">
                                  {item.icon}
                                </span>
                                {expanded && (
                                  <span className="gn-item-label">
                                    {item.label}
                                  </span>
                                )}
                              </a>
                              {expanded && hasChildren && (
                                <button
                                  type="button"
                                  className="gn-sub-toggle"
                                  aria-expanded={isSubOpen}
                                  aria-label={`Toggle ${item.label} submenu`}
                                  onClick={() =>
                                    setOpenSubmenus((prev) => ({
                                      ...prev,
                                      [item.id]: !isSubOpen,
                                    }))
                                  }
                                >
                                  <span
                                    className={`gn-chevron ${isSubOpen ? "is-open" : ""}`}
                                    aria-hidden="true"
                                  >
                                    <ChevronDown size={15} />
                                  </span>
                                </button>
                              )}
                            </div>

                            {expanded && hasChildren && isSubOpen && (
                              <ul className="gn-sublist">
                                {item.children!.map((child) => {
                                  const isChildActive =
                                    selectedId === child.id;
                                  const isChildHighlighted =
                                    pillTargetId === child.id;
                                  return (
                                    <li key={child.id}>
                                      <a
                                        href={child.href}
                                        data-gn-item-id={child.id}
                                        className={`gn-item gn-item--child ${isChildActive ? "is-active" : ""} ${isChildHighlighted ? "is-highlighted" : ""}`}
                                        aria-current={
                                          isChildActive ? "location" : undefined
                                        }
                                        onPointerEnter={(e) => {
                                          if (e.pointerType !== "touch") {
                                            setHoveredId(child.id);
                                          }
                                        }}
                                        onFocus={() => setHoveredId(child.id)}
                                        onBlur={() => setHoveredId(null)}
                                        onClick={(e) =>
                                          handleItemClick(child, e)
                                        }
                                      >
                                        <span
                                          className="gn-item-icon"
                                          aria-hidden="true"
                                        >
                                          {child.icon}
                                        </span>
                                        <span className="gn-item-label">
                                          {child.label}
                                        </span>
                                      </a>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}

            {expanded && filteredGroups.length === 0 && (
              <div className="gn-empty">
                <p>No pages match &ldquo;{search}&rdquo;</p>
                <button
                  type="button"
                  className="gn-empty-reset"
                  onClick={() => setSearch("")}
                >
                  Clear search
                </button>
              </div>
            )}
          </div>

          {/* Bottom Account Slot */}
          {account && (
            <div className="gn-footer" data-gn-flip="footer">
              <a
                href={account.href}
                className="gn-account"
                onClick={(e) =>
                  handleItemClick(
                    { id: account.id, href: account.href },
                    e
                  )
                }
              >
                <span className="gn-avatar" aria-hidden="true">
                  {account.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={account.avatarUrl} alt="" />
                  ) : (
                    <span>{account.initials}</span>
                  )}
                </span>
                {expanded && (
                  <>
                    <span className="gn-account-meta">
                      <span className="gn-account-name">{account.name}</span>
                      {account.detail && (
                        <span className="gn-account-detail">
                          {account.detail}
                        </span>
                      )}
                    </span>
                    <span className="gn-account-chevron" aria-hidden="true">
                      <ChevronRight size={16} />
                    </span>
                  </>
                )}
              </a>
            </div>
          )}
        </div>
      </aside>

      <style jsx>{`
        .gn-scope {
          position: relative;
          display: flex;
          height: auto;
          max-height: 100%;
          width: 100%;
          font-family: inherit;
          color: #f4f6fb;
          --gn-text: #f4f6fb;
          --gn-muted: rgba(226, 232, 240, 0.72);
          --gn-border: rgba(255, 255, 255, 0.18);
        }

        .gn-scope.gn-theme-light {
          color: #0f172a;
          --gn-text: #0f172a;
          --gn-muted: rgba(15, 23, 42, 0.65);
          --gn-border: rgba(15, 23, 42, 0.14);
        }

        .gn-svg-defs {
          position: absolute;
          width: 0;
          height: 0;
          pointer-events: none;
          overflow: hidden;
        }

        .gn-sidebar {
          position: relative;
          display: flex;
          flex-direction: column;
          width: 100%;
          height: auto;
          max-height: 100%;
          border-radius: 26px;
          overflow: hidden;
          isolation: isolate;
          box-shadow:
            0 24px 60px rgba(0, 0, 0, 0.58),
            0 2px 10px rgba(0, 0, 0, 0.35);
        }

        .gn-sidebar.is-collapsed {
          width: 78px;
        }

        .gn-glass-layer {
          position: absolute;
          inset: 0;
          z-index: 0;
          border-radius: inherit;
          background: linear-gradient(
            160deg,
            rgba(var(--gn-tint-rgb), calc(var(--gn-opacity) + 0.38)),
            rgba(var(--gn-tint-rgb), calc(var(--gn-opacity) + 0.54))
          );
          backdrop-filter: blur(var(--gn-blur)) saturate(var(--gn-sat));
          -webkit-backdrop-filter: blur(var(--gn-blur)) saturate(var(--gn-sat));
        }

        .gn-edge-sheen {
          position: absolute;
          inset: 0;
          z-index: 1;
          border-radius: inherit;
          pointer-events: none;
          border: 1px solid rgba(255, 255, 255, calc(0.22 * var(--gn-edge)));
          box-shadow:
            inset 0 1px 1px rgba(255, 255, 255, calc(0.32 * var(--gn-edge))),
            inset 0 -1px 1px rgba(var(--gn-accent-rgb), calc(0.18 * var(--gn-edge))),
            inset 1px 0 1px rgba(255, 255, 255, calc(0.12 * var(--gn-edge)));
        }

        .gn-inner {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          height: 100%;
          min-height: 0;
          padding: 16px 14px 14px;
          gap: 12px;
        }

        .gn-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 2px 2px 4px;
        }

        .gn-brand-wrap {
          display: flex;
          align-items: center;
          gap: 11px;
          min-width: 0;
        }

        .gn-brand-icon {
          width: 38px;
          height: 38px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(var(--gn-accent-rgb), 0.35);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18);
          overflow: hidden;
        }

        .gn-brand-icon :global(img) {
          width: 22px;
          height: 22px;
          object-fit: contain;
        }

        .gn-brand-text {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .gn-brand-name {
          font-size: 0.96rem;
          font-weight: 800;
          letter-spacing: 0.14em;
          color: var(--gn-text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .gn-brand-detail {
          font-size: 0.72rem;
          font-weight: 600;
          letter-spacing: 0.04em;
          color: rgba(var(--gn-accent-rgb), 0.92);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .gn-header-btn {
          width: 44px;
          height: 44px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          border-radius: 13px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.06);
          color: var(--gn-text);
          cursor: pointer;
          transition: background 0.2s, border-color 0.2s, transform 0.2s;
        }

        .gn-header-btn:hover {
          background: rgba(var(--gn-accent-rgb), 0.16);
          border-color: rgba(var(--gn-accent-rgb), 0.5);
        }

        .gn-header-btn:active {
          transform: scale(0.96);
        }

        .gn-search-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }

        .gn-search-icon {
          position: absolute;
          left: 14px;
          display: grid;
          place-items: center;
          color: var(--gn-muted);
          pointer-events: none;
          z-index: 1;
        }

        .gn-search-input {
          width: 100%;
          min-height: 44px;
          padding: 10px 38px 10px 42px;
          border-radius: 14px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.06);
          color: var(--gn-text);
          font: inherit;
          font-size: 0.9rem;
          outline: none;
          transition: border-color 0.2s, background 0.2s;
        }

        .gn-search-input::placeholder {
          color: var(--gn-muted);
        }

        .gn-search-input:focus {
          border-color: rgba(var(--gn-accent-rgb), 0.65);
          background: rgba(255, 255, 255, 0.09);
        }

        .gn-search-input::-webkit-search-cancel-button {
          -webkit-appearance: none;
        }

        .gn-search-clear {
          position: absolute;
          right: 4px;
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          border: 0;
          border-radius: 10px;
          background: transparent;
          color: var(--gn-muted);
          cursor: pointer;
        }

        .gn-search-clear:hover {
          color: var(--gn-text);
          background: rgba(255, 255, 255, 0.08);
        }

        .gn-scroll-area {
          position: relative;
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          overflow-x: hidden;
          padding-right: 2px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.22) transparent;
        }

        .gn-sidebar-selection {
          position: absolute;
          top: 0;
          left: 0;
          right: 2px;
          height: 44px;
          opacity: 0;
          border-radius: 14px;
          pointer-events: none;
          z-index: 0;
          background: linear-gradient(
            135deg,
            rgba(var(--gn-accent-rgb), calc(0.18 * var(--gn-sel-light))),
            rgba(255, 255, 255, calc(0.08 * var(--gn-sel-light)))
          );
          border: 1px solid rgba(var(--gn-accent-rgb), 0.42);
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.22),
            0 6px 20px rgba(0, 0, 0, 0.28);
          display: flex;
          align-items: center;
          justify-content: flex-end;
          padding-right: 14px;
        }

        .gn-selection-dot {
          width: 6px;
          height: 6px;
          border-radius: 999px;
          background: var(--gn-accent);
          box-shadow: 0 0 10px rgba(var(--gn-accent-rgb), 0.85);
        }

        .gn-group {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .gn-group-label,
        .gn-group-toggle {
          margin: 0;
          padding: 4px 10px;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--gn-muted);
        }

        .gn-group-toggle {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          min-height: 36px;
          border: 0;
          background: transparent;
          cursor: pointer;
          text-align: left;
        }

        .gn-chevron {
          transition: transform 0.2s ease;
        }

        .gn-chevron.is-open {
          transform: rotate(180deg);
        }

        .gn-list,
        .gn-sublist {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .gn-sublist {
          margin-left: 18px;
          padding-left: 10px;
          border-left: 1px solid rgba(255, 255, 255, 0.12);
        }

        .gn-row-wrap {
          display: flex;
          align-items: center;
          gap: 4px;
        }

        .gn-item {
          position: relative;
          flex: 1;
          display: flex;
          align-items: center;
          gap: 12px;
          min-height: 44px;
          padding: 10px 12px;
          border-radius: 14px;
          overflow: hidden;
          color: var(--gn-muted);
          text-decoration: none;
          font-size: 0.93rem;
          font-weight: 600;
          transition: color 0.2s ease, transform 0.2s ease;
        }

        .gn-item::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(
            105deg,
            transparent 25%,
            rgba(255, 255, 255, 0.14) 50%,
            transparent 75%
          );
          transform: translateX(-120%);
          transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
          pointer-events: none;
        }

        .gn-item:hover::after,
        .gn-item.is-highlighted::after {
          transform: translateX(120%);
        }

        .gn-item:hover,
        .gn-item.is-highlighted,
        .gn-item.is-active {
          color: #ffffff;
        }

        .gn-item.is-active {
          font-weight: 700;
        }

        .gn-item-icon {
          display: grid;
          place-items: center;
          width: 20px;
          height: 20px;
          flex-shrink: 0;
          color: inherit;
          transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), color 0.2s ease, filter 0.2s ease;
        }

        .gn-item:hover .gn-item-icon,
        .gn-item.is-highlighted .gn-item-icon,
        .gn-item.is-active .gn-item-icon {
          color: var(--gn-accent);
          transform: scale(1.12);
          filter: drop-shadow(0 0 8px rgba(var(--gn-accent-rgb), 0.45));
        }

        .gn-item-label {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          padding-right: 16px;
          transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .gn-item:hover .gn-item-label,
        .gn-item.is-highlighted .gn-item-label {
          transform: translateX(3px);
        }

        .gn-sub-toggle {
          width: 44px;
          height: 44px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          border: 0;
          border-radius: 12px;
          background: transparent;
          color: var(--gn-muted);
          cursor: pointer;
        }

        .gn-sub-toggle:hover {
          color: var(--gn-text);
          background: rgba(255, 255, 255, 0.06);
        }

        .gn-empty {
          padding: 20px 12px;
          text-align: center;
          color: var(--gn-muted);
          font-size: 0.88rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
        }

        .gn-empty-reset {
          min-height: 44px;
          padding: 8px 16px;
          border-radius: 12px;
          border: 1px solid rgba(var(--gn-accent-rgb), 0.4);
          background: rgba(var(--gn-accent-rgb), 0.12);
          color: var(--gn-accent);
          font: inherit;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
        }

        .gn-footer {
          padding-top: 8px;
          border-top: 1px solid rgba(255, 255, 255, 0.12);
        }

        .gn-account {
          display: flex;
          align-items: center;
          gap: 12px;
          min-height: 52px;
          padding: 8px 10px;
          border-radius: 16px;
          text-decoration: none;
          color: var(--gn-text);
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          transition: background 0.2s, border-color 0.2s;
        }

        .gn-account:hover {
          background: rgba(var(--gn-accent-rgb), 0.12);
          border-color: rgba(var(--gn-accent-rgb), 0.42);
        }

        .gn-avatar {
          width: 38px;
          height: 38px;
          flex-shrink: 0;
          border-radius: 999px;
          display: grid;
          place-items: center;
          background: linear-gradient(
            135deg,
            rgba(var(--gn-accent-rgb), 0.92),
            rgba(var(--gn-accent-rgb), 0.62)
          );
          color: #080a10;
          font-size: 0.8rem;
          font-weight: 800;
          overflow: hidden;
        }

        .gn-avatar :global(img) {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .gn-account-meta {
          display: flex;
          flex-direction: column;
          min-width: 0;
          flex: 1;
        }

        .gn-account-name {
          font-size: 0.9rem;
          font-weight: 700;
          color: var(--gn-text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .gn-account-detail {
          font-size: 0.74rem;
          color: var(--gn-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .gn-account-chevron {
          color: var(--gn-muted);
          flex-shrink: 0;
        }

        @media (prefers-reduced-motion: reduce) {
          .gn-chevron,
          .gn-item,
          .gn-header-btn,
          .gn-account {
            transition: none;
          }
        }
      `}</style>
    </div>
  );
}
