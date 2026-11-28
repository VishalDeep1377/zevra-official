'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Info,
} from 'lucide-react';
import type {
  NotificationFeedItem,
  NotificationRecord,
  NotificationSeverity,
} from '@/features/notifications/types';
import { createClient } from '@/lib/supabase/client';
import './notifications.css';

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function SeverityOrb({ severity }: { severity: NotificationSeverity }) {
  const Icon =
    severity === 'critical'
      ? AlertOctagon
      : severity === 'warning'
        ? AlertTriangle
        : severity === 'success'
          ? CheckCircle2
          : Info;

  return (
    <span className={`zd-notif-orb zd-notif-orb--${severity}`} aria-hidden="true">
      <Icon size={14} strokeWidth={1.85} />
    </span>
  );
}

const SEVERITY_LABELS: Record<NotificationSeverity, string> = {
  info: 'Info',
  success: 'Success',
  warning: 'Warning',
  critical: 'Critical',
};

export default function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const [open, setOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<NotificationFeedItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadCapped, setUnreadCapped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [pollingActive, setPollingActive] = useState(false);

  const prevPathnameRef = useRef(pathname);

  const fetchLatest = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications?limit=8', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed');
      const data = (await res.json()) as {
        items: NotificationFeedItem[];
        unreadCount: number;
        unreadCountCapped?: boolean;
      };
      setItems(data.items ?? []);
      setUnreadCount(data.unreadCount ?? 0);
      setUnreadCapped(Boolean(data.unreadCountCapped));
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLatest();
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.id) {
        setUserId(data.user.id);
      }
    });
  }, [fetchLatest]);

  // Supabase Realtime subscription with polling fallback when channel fails
  useEffect(() => {
    if (!userId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as NotificationRecord | undefined;
          if (!row?.id) return;
          const mapped: NotificationFeedItem = {
            source: 'notification',
            id: row.id,
            category: row.category,
            type: row.type,
            title: row.title,
            body: row.body,
            linkPath: row.link_path,
            severity: row.severity,
            readAt: row.read_at,
            archivedAt: row.archived_at,
            createdAt: row.created_at,
          };
          setItems((prev) => {
            if (prev.some((p) => p.source === 'notification' && p.id === mapped.id)) {
              return prev;
            }
            return [mapped, ...prev].slice(0, 8);
          });
          if (!row.read_at && !row.archived_at) {
            setUnreadCount((prev) => {
              if (prev >= 99) {
                setUnreadCapped(true);
                return 99;
              }
              return prev + 1;
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setPollingActive(false);
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          setPollingActive(true);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  // 60s polling fallback paused while document.hidden
  useEffect(() => {
    if (!pollingActive) return;
    const interval = setInterval(() => {
      if (!document.hidden) {
        void fetchLatest();
      }
    }, 60_000);

    const onVisibilityChange = () => {
      if (!document.hidden) {
        void fetchLatest();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [pollingActive, fetchLatest]);

  // Close on route change
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      setOpen(false);
    }
  }, [pathname]);

  // Outside click, focus moving elsewhere, Cmd/Ctrl+K, and Escape key
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onFocusIn = (e: FocusEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('focusin', onFocusIn);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleMarkAllRead = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((i) => ({ ...i, readAt: i.readAt ?? nowIso })));
    setUnreadCount(0);
    setUnreadCapped(false);
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
    } finally {
      setMarkingAll(false);
    }
  };

  const handleItemClick = async (item: NotificationFeedItem) => {
    if (!item.readAt) {
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((i) =>
          i.source === item.source && i.id === item.id ? { ...i, readAt: nowIso } : i
        )
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      void fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [{ source: item.source, id: item.id }] }),
      });
    }
    setOpen(false);
    if (item.linkPath) {
      router.push(item.linkPath);
    }
  };

  const badgeText = unreadCount >= 99 && unreadCapped ? '99+' : String(unreadCount);

  return (
    <div className="zd-notif-wrap" ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        className="zd-icon-btn zd-notif-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          unreadCount > 0 ? `Notifications (${badgeText} unread)` : 'Notifications'
        }
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void fetchLatest();
        }}
      >
        <Bell size={15} strokeWidth={1.75} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="zd-notif-badge" aria-hidden="true">
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          className="zd-notif-popover"
          role="dialog"
          aria-label="Recent notifications"
        >
          <div className="zd-notif-pop-head">
            <h2 className="zd-notif-pop-title">Notifications</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                className="zd-notif-btn-ghost"
                disabled={markingAll}
                onClick={() => void handleMarkAllRead()}
              >
                <CheckCheck size={14} aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="zd-notif-pop-list">
            {loading ? (
              <>
                <div className="zd-notif-skeleton" />
                <div className="zd-notif-skeleton" />
              </>
            ) : loadError ? (
              <div className="zd-notif-error">
                <span>Unable to load notifications.</span>
                <button
                  type="button"
                  className="zd-notif-btn-glass"
                  onClick={() => void fetchLatest()}
                >
                  Retry
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="zd-notif-empty">
                <span className="zd-notif-empty-icon" aria-hidden="true">
                  <Bell size={18} strokeWidth={1.75} />
                </span>
                <span>You&apos;re all caught up.</span>
              </div>
            ) : (
              items.map((item) => {
                const isUnread = !item.readAt;
                return (
                  <div
                    key={`${item.source}:${item.id}`}
                    className={`zd-notif-row${isUnread ? ' is-unread' : ''}`}
                  >
                    <button
                      type="button"
                      className="zd-notif-row-link"
                      onClick={() => void handleItemClick(item)}
                    >
                      <SeverityOrb severity={item.severity} />
                      <div className="zd-notif-content">
                        <div className="zd-notif-meta-row">
                          <span className="zd-notif-row-title">{item.title}</span>
                          <span className="zd-notif-sev-label">
                            {SEVERITY_LABELS[item.severity]}
                          </span>
                        </div>
                        <p className="zd-notif-row-body">{item.body}</p>
                        <span className="zd-notif-time">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="zd-notif-pop-foot">
            <Link
              href="/dashboard/settings?tab=notifications"
              className="zd-notif-btn-ghost"
              onClick={() => setOpen(false)}
            >
              Preferences
            </Link>
            <Link
              href="/dashboard/notifications"
              className="zd-notif-btn-glass"
              onClick={() => setOpen(false)}
            >
              View all
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
