'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  AlertTriangle,
  Archive,
  Bell,
  CheckCheck,
  CheckCircle2,
  Info,
  Settings,
  Trash2,
} from 'lucide-react';
import type {
  NotificationCategory,
  NotificationFeedItem,
  NotificationSeverity,
} from '@/features/notifications/types';
import '../notifications.css';

type CategoryFilter = 'all' | NotificationCategory;

const FILTER_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'security', label: 'Security' },
  { id: 'tool_completion', label: 'Tools' },
  { id: 'announcement', label: 'Updates' },
];

const SEVERITY_LABELS: Record<NotificationSeverity, string> = {
  info: 'Info',
  success: 'Success',
  warning: 'Warning',
  critical: 'Critical',
};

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
      <Icon size={15} strokeWidth={1.85} />
    </span>
  );
}

function getDateBucket(iso: string): 'Today' | 'Yesterday' | 'Earlier' {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const ts = date.getTime();
  if (ts >= startOfToday) return 'Today';
  if (ts >= startOfYesterday) return 'Yesterday';
  return 'Earlier';
}

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function NotificationsCenter() {
  const router = useRouter();
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [items, setItems] = useState<NotificationFeedItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);

  const loadFeed = useCallback(
    async (opts?: { cursor?: string | null; append?: boolean }) => {
      const append = Boolean(opts?.append);
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({ limit: '20' });
        if (category !== 'all') params.set('category', category);
        if (unreadOnly) params.set('unread', 'true');
        if (opts?.cursor) params.set('cursor', opts.cursor);

        const res = await fetch(`/api/notifications?${params.toString()}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Load failed');
        const data = (await res.json()) as {
          items: NotificationFeedItem[];
          nextCursor: string | null;
          unreadCount: number;
        };

        setItems((prev) => (append ? [...prev, ...(data.items ?? [])] : data.items ?? []));
        setNextCursor(data.nextCursor ?? null);
        setUnreadCount(data.unreadCount ?? 0);
      } catch {
        setError('Unable to load your notifications right now.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [category, unreadOnly]
  );

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const grouped = useMemo(() => {
    const buckets: Record<'Today' | 'Yesterday' | 'Earlier', NotificationFeedItem[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };
    for (const item of items) {
      buckets[getDateBucket(item.createdAt)].push(item);
    }
    return (['Today', 'Yesterday', 'Earlier'] as const)
      .map((label) => ({ label, list: buckets[label] }))
      .filter((g) => g.list.length > 0);
  }, [items]);

  const handleMarkAllRead = async () => {
    if (busyAll) return;
    setBusyAll(true);
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((i) => ({ ...i, readAt: i.readAt ?? nowIso })));
    setUnreadCount(0);
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
    } finally {
      setBusyAll(false);
    }
  };

  const handleArchive = async (item: NotificationFeedItem) => {
    setItems((prev) => prev.filter((i) => !(i.source === item.source && i.id === item.id)));
    if (!item.readAt) setUnreadCount((c) => Math.max(0, c - 1));
    await fetch('/api/notifications/archive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ source: item.source, id: item.id }] }),
    });
  };

  const handleDelete = async (item: NotificationFeedItem) => {
    if (item.source !== 'notification') return;
    setItems((prev) => prev.filter((i) => !(i.source === 'notification' && i.id === item.id)));
    if (!item.readAt) setUnreadCount((c) => Math.max(0, c - 1));
    await fetch(`/api/notifications/${item.id}`, { method: 'DELETE' });
  };

  const handleOpenItem = async (item: NotificationFeedItem) => {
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
    if (item.linkPath) {
      router.push(item.linkPath);
    }
  };

  return (
    <div className="zd-notif-root">
      <header className="zd-notif-header">
        <div>
          <p className="zd-notif-eyebrow">MY ZEVRA · INBOX</p>
          <h1 className="zd-notif-title">Notification Center</h1>
          <p className="zd-notif-sub">
            Security alerts, workspace tool updates, and ZEVRA announcements.
          </p>
        </div>

        <div className="zd-notif-header-actions">
          <Link href="/dashboard/settings?tab=notifications" className="zd-notif-btn-glass">
            <Settings size={14} aria-hidden="true" />
            <span>Notification Settings</span>
          </Link>
          <button
            type="button"
            className="zd-notif-btn-gold"
            disabled={busyAll || unreadCount === 0}
            onClick={() => void handleMarkAllRead()}
          >
            <CheckCheck size={14} aria-hidden="true" />
            <span>Mark all read</span>
          </button>
        </div>
      </header>

      <div className="zd-notif-controls">
        <div className="zd-notif-tabs-scroll">
          <div className="zd-notif-tabs" role="group" aria-label="Filter notifications by category">
            <div className={`zd-notif-tab-thumb is-${category}`} aria-hidden="true" />
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={category === tab.id}
                className="zd-notif-tab-btn"
                onClick={() => setCategory(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          aria-pressed={unreadOnly}
          className={`zd-notif-btn-glass${unreadOnly ? ' is-active' : ''}`}
          onClick={() => setUnreadOnly((v) => !v)}
        >
          <span>Unread only</span>
        </button>
      </div>

      <section className="zd-notif-panel" aria-label="Notification list">
        {loading ? (
          <div className="zd-notif-group-list">
            <div className="zd-notif-skeleton" />
            <div className="zd-notif-skeleton" />
            <div className="zd-notif-skeleton" />
          </div>
        ) : error ? (
          <div className="zd-notif-error">
            <span>{error}</span>
            <button type="button" className="zd-notif-btn-glass" onClick={() => void loadFeed()}>
              Retry
            </button>
          </div>
        ) : grouped.length === 0 ? (
          <div className="zd-notif-empty">
            <span className="zd-notif-empty-icon" aria-hidden="true">
              <Bell size={20} strokeWidth={1.75} />
            </span>
            <p style={{ margin: 0 }}>
              {unreadOnly
                ? 'No unread notifications in this view.'
                : 'No notifications yet. Activity and security alerts will appear here.'}
            </p>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.label}>
              <h2 className="zd-notif-group-title">{group.label}</h2>
              <div className="zd-notif-group-list">
                {group.list.map((item) => {
                  const isUnread = !item.readAt;
                  return (
                    <article
                      key={`${item.source}:${item.id}`}
                      className={`zd-notif-row${isUnread ? ' is-unread' : ''}`}
                    >
                      <div className="zd-notif-row-main">
                        {item.linkPath ? (
                          <button
                            type="button"
                            className="zd-notif-row-link"
                            onClick={() => void handleOpenItem(item)}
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
                                {formatTimestamp(item.createdAt)}
                              </span>
                            </div>
                          </button>
                        ) : (
                          <>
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
                                {formatTimestamp(item.createdAt)}
                              </span>
                            </div>
                          </>
                        )}
                      </div>

                      <div className="zd-notif-row-actions">
                        <button
                          type="button"
                          className="zd-notif-btn-ghost"
                          aria-label={`Archive ${item.title}`}
                          title="Archive"
                          onClick={() => void handleArchive(item)}
                        >
                          <Archive size={14} aria-hidden="true" />
                        </button>
                        {item.source === 'notification' && (
                          <button
                            type="button"
                            className="zd-notif-btn-ghost zd-notif-btn-ghost--danger"
                            aria-label={`Delete ${item.title}`}
                            title="Delete"
                            onClick={() => void handleDelete(item)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))
        )}

        {nextCursor && !loading && (
          <div className="zd-notif-footer-load">
            <button
              type="button"
              className="zd-notif-btn-gold"
              disabled={loadingMore}
              onClick={() => void loadFeed({ cursor: nextCursor, append: true })}
            >
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
