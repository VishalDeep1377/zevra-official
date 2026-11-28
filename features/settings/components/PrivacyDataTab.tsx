'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Lock,
  Trash2,
  X,
} from 'lucide-react';
import type { PrivacySettingsData, UploadedFileSummary } from '../types';

interface PrivacyDataTabProps {
  onToast: (msg: string) => void;
  onJumpToDeleteAccount: () => void;
}

type VisibilityValue = 'public' | 'club_only' | 'private';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseDownloadFilename(header: string | null): string {
  if (header) {
    const match = header.match(/filename="?([^"]+)"?/i);
    if (match?.[1]) return match[1];
  }
  return `zevra-export-${new Date().toISOString().slice(0, 10)}.json`;
}

const AI_PROVIDERS = [
  {
    name: 'Google Gemini API',
    purpose: 'Chat, intent detection, memory extraction, claim verification, PDF embeddings, fallback voice transcription',
    data: 'Prompts, active chat context, extracted memory facts, PDF text chunks, audio clips (fallback)',
  },
  {
    name: 'GroqCloud',
    purpose: 'Chat responses (GPT-OSS, Qwen) and primary voice dictation (Whisper)',
    data: 'Prompts, active chat context, audio clips for voice-to-text',
  },
  {
    name: 'OpenRouter',
    purpose: 'Free-tier selectable and fallback chat routing',
    data: 'Prompts and active chat context when selected or during fallback',
  },
  {
    name: 'Tavily Search',
    purpose: 'Live web search and claim-verification snippets (when Web Search is ON)',
    data: 'Search query text derived from your prompt',
  },
];

const INFRA_PROCESSORS = [
  {
    name: 'Supabase',
    purpose: 'Authentication, Postgres database, and avatar file storage',
    data: 'Account details, profile, chats, memories, PDF chunks, activity logs, encrypted OAuth tokens',
  },
  {
    name: 'Vercel',
    purpose: 'Application hosting and serverless API execution',
    data: 'HTTP request metadata and transient request payloads',
  },
  {
    name: 'Upstash',
    purpose: 'Redis search cache (6h) and sliding-window rate limiting',
    data: 'Normalized web-search cache keys/results and rate-limit counters keyed to user ID or IP',
  },
];

export function PrivacyDataTab({
  onToast,
  onJumpToDeleteAccount,
}: PrivacyDataTabProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [inlineError, setInlineError] = useState('');

  const [settings, setSettings] = useState<PrivacySettingsData>({
    save_chat_history: true,
    allow_ai_memory: true,
    updated_at: null,
  });
  const [files, setFiles] = useState<UploadedFileSummary[]>([]);
  const [totalBytes, setTotalBytes] = useState(0);
  const [username, setUsername] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<VisibilityValue>('public');
  const [savingVisibility, setSavingVisibility] = useState(false);

  const [copiedLink, setCopiedLink] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);

  const [deleteFileTarget, setDeleteFileTarget] = useState<UploadedFileSummary | null>(null);
  const [deletingFile, setDeletingFile] = useState(false);

  const [origin, setOrigin] = useState(
    (process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://zevra-official.vercel.app').replace(
      /\/+$/,
      ''
    )
  );

  const clearModalRef = useRef<HTMLDivElement>(null);
  const fileModalRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SITE_URL?.trim() && typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  const fetchPrivacy = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/settings/privacy');
      const json = (await res.json().catch(() => ({}))) as {
        settings?: PrivacySettingsData;
        files?: UploadedFileSummary[];
        totalBytes?: number;
        share?: { username?: string | null; profile_visibility?: VisibilityValue };
        error?: string;
      };
      if (!res.ok || !json.settings) {
        setLoadError(json.error || 'Unable to load privacy settings.');
        return;
      }
      setSettings(json.settings);
      setFiles(Array.isArray(json.files) ? json.files : []);
      setTotalBytes(typeof json.totalBytes === 'number' ? json.totalBytes : 0);
      setUsername(json.share?.username ?? null);
      setVisibility(json.share?.profile_visibility ?? 'public');
    } catch {
      setLoadError('Network error loading privacy settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPrivacy();
  }, [fetchPrivacy]);

  // Shared focus-trap & Escape handler for modals
  useEffect(() => {
    const activeRef = clearModalOpen
      ? clearModalRef
      : deleteFileTarget
        ? fileModalRef
        : null;
    if (!activeRef) return;

    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => {
      activeRef.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus();
    }, 30);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setClearModalOpen(false);
        setDeleteFileTarget(null);
        return;
      }
      if (e.key === 'Tab' && activeRef.current) {
        const btns = activeRef.current.querySelectorAll<HTMLElement>('button:not([disabled])');
        if (btns.length === 0) return;
        const first = btns[0];
        const last = btns[btns.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      prevFocusRef.current?.focus();
    };
  }, [clearModalOpen, deleteFileTarget]);

  const handleToggle = async (field: 'save_chat_history' | 'allow_ai_memory') => {
    const prev = settings;
    const nextValue = !prev[field];
    setInlineError('');
    setSettings({ ...prev, [field]: nextValue });

    try {
      const res = await fetch('/api/settings/privacy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: nextValue }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        settings?: PrivacySettingsData;
        error?: string;
      };
      if (!res.ok || !json.settings) {
        setSettings(prev);
        onToast(json.error || 'Unable to update setting. Reverted.');
        return;
      }
      setSettings(json.settings);
    } catch {
      setSettings(prev);
      onToast('Network error updating setting. Reverted.');
    }
  };

  const handleVisibilityChange = async (nextVis: VisibilityValue) => {
    if (nextVis === visibility || savingVisibility) return;
    const prevVis = visibility;
    setInlineError('');
    setVisibility(nextVis);
    setSavingVisibility(true);

    try {
      // Fetch live profile first so we never send stale fields
      const currentRes = await fetch('/api/profile');
      const currentJson = (await currentRes.json().catch(() => ({}))) as {
        profile?: {
          full_name?: string;
          username?: string;
          department?: string | null;
          graduation_year?: number | null;
          availability_status?: string;
          social_links?: Record<string, string | undefined>;
        };
      };
      const live = currentJson.profile;
      if (!currentRes.ok || !live) {
        setVisibility(prevVis);
        setInlineError('Unable to load current profile before updating visibility.');
        return;
      }

      const patchRes = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: live.full_name || 'Member',
          username: live.username,
          department: live.department ?? null,
          graduation_year: live.graduation_year ?? null,
          availability_status: live.availability_status ?? 'open_hackathon',
          profile_visibility: nextVis,
          social_links: live.social_links ?? {},
        }),
      });
      if (!patchRes.ok) {
        setVisibility(prevVis);
        setInlineError('Unable to update profile visibility.');
        return;
      }
      onToast('Profile visibility updated.');
    } catch {
      setVisibility(prevVis);
      setInlineError('Network error updating profile visibility.');
    } finally {
      setSavingVisibility(false);
    }
  };

  const handleClearHistory = async () => {
    setClearingHistory(true);
    setInlineError('');
    try {
      const res = await fetch('/api/settings/privacy/clear-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        deletedThreads?: number;
        deletedMessages?: number;
        deletedPrompts?: number;
        deletedArtifacts?: number;
        error?: string;
      };
      if (!res.ok) {
        setInlineError(json.error || 'Unable to clear conversation history.');
        return;
      }
      setClearModalOpen(false);
      onToast(
        `Cleared ${json.deletedThreads ?? 0} threads, ${json.deletedMessages ?? 0} messages, ${json.deletedPrompts ?? 0} prompts, and ${json.deletedArtifacts ?? 0} artifacts.`
      );
    } catch {
      setInlineError('Network error clearing conversation history.');
    } finally {
      setClearingHistory(false);
    }
  };

  const handleDeleteFile = async () => {
    if (!deleteFileTarget) return;
    setDeletingFile(true);
    setInlineError('');
    try {
      const res = await fetch(`/api/settings/privacy/files/${deleteFileTarget.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setInlineError(json.error || 'Unable to delete file.');
        return;
      }
      setFiles((prev) => prev.filter((f) => f.id !== deleteFileTarget.id));
      setTotalBytes((prev) => Math.max(0, prev - (deleteFileTarget.file_size_bytes || 0)));
      setDeleteFileTarget(null);
      onToast('Document deleted.');
    } catch {
      setInlineError('Network error deleting file.');
    } finally {
      setDeletingFile(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setInlineError('');
    try {
      const res = await fetch('/api/settings/privacy/export');
      if (res.status === 429) {
        setInlineError('Export limit reached. Try again later.');
        return;
      }
      if (!res.ok) {
        setInlineError('Unable to export your data right now.');
        return;
      }
      const blob = await res.blob();
      const filename = parseDownloadFilename(res.headers.get('Content-Disposition'));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      onToast('Data export downloaded.');
    } catch {
      setInlineError('Network error exporting data.');
    } finally {
      setExporting(false);
    }
  };

  const publicUrl = username ? `${origin}/u/${username}` : null;

  const handleCopyPublicUrl = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  if (loading) {
    return (
      <div className="zd-set-stack">
        <div className="zd-set-card">
          <div className="zd-set-skeleton" style={{ width: '40%' }} />
          <div className="zd-set-skeleton" style={{ width: '100%', height: 52 }} />
          <div className="zd-set-skeleton" style={{ width: '100%', height: 52 }} />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <article className="zd-set-card">
        <div className="zd-set-alert zd-set-alert--err" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span>{loadError}</span>
          <button type="button" className="zd-set-btn-glass" onClick={() => void fetchPrivacy()}>
            Retry
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="zd-set-stack">
      {inlineError && <div className="zd-set-alert zd-set-alert--err">{inlineError}</div>}

      {/* 1. Chat History & AI Memory */}
      <article className="zd-set-card">
        <div className="zd-set-card-head">
          <div>
            <span className="zd-set-eyebrow">INTELLIGENCE CONTROLS</span>
            <h2 className="zd-set-card-title">Chat History &amp; AI Memory</h2>
          </div>
          <button
            type="button"
            className="zd-set-btn-danger"
            onClick={() => setClearModalOpen(true)}
          >
            <Trash2 size={14} />
            <span>Clear Conversation History</span>
          </button>
        </div>

        <div className="zd-set-switch-row">
          <div className="zd-set-switch-info">
            <label htmlFor="zd-toggle-history" className="zd-set-switch-label">
              Save Chat History
            </label>
            <p className="zd-set-card-desc">
              When off, new chats are not saved in ZEVRA. Your prompts are still sent to AI
              providers to generate replies.
            </p>
          </div>
          <button
            id="zd-toggle-history"
            type="button"
            role="switch"
            aria-checked={settings.save_chat_history}
            className={`zd-set-switch${settings.save_chat_history ? ' is-on' : ''}`}
            onClick={() => void handleToggle('save_chat_history')}
          >
            <span className="zd-set-switch-knob" />
          </button>
        </div>

        <div className="zd-set-switch-row">
          <div className="zd-set-switch-info">
            <label htmlFor="zd-toggle-memory" className="zd-set-switch-label">
              AI Memory
            </label>
            <p className="zd-set-card-desc">
              When off, ZEVRA won&apos;t read or create memories from your chats. This is
              separate from chat history: with history off but memory on, ZEVRA can still
              save short facts as memories.
            </p>
          </div>
          <button
            id="zd-toggle-memory"
            type="button"
            role="switch"
            aria-checked={settings.allow_ai_memory}
            className={`zd-set-switch${settings.allow_ai_memory ? ' is-on' : ''}`}
            onClick={() => void handleToggle('allow_ai_memory')}
          >
            <span className="zd-set-switch-knob" />
          </button>
        </div>
      </article>

      {/* 2. Uploaded Files */}
      <article className="zd-set-card">
        <div className="zd-set-card-head">
          <div>
            <span className="zd-set-eyebrow">UPLOADED DOCUMENTS</span>
            <h2 className="zd-set-card-title">PDF Knowledge &amp; RAG Chunks</h2>
          </div>
          <span className="zd-set-badge zd-set-badge--mono">
            {files.length} {files.length === 1 ? 'file' : 'files'} · {formatBytes(totalBytes)}
          </span>
        </div>

        <p className="zd-set-card-desc">
          Uploaded PDFs and their extracted chunks stay stored in ZEVRA regardless of your
          chat history toggle until you delete them.
        </p>

        {files.length === 0 ? (
          <div className="zd-set-session-box">
            <span style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
              No uploaded PDF documents stored.
            </span>
          </div>
        ) : (
          <div className="zd-set-table-wrap">
            <table className="zd-set-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Type</th>
                  <th>Size</th>
                  <th>Pages</th>
                  <th>Uploaded</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <FileText size={14} color="#f3d69b" />
                        <span>{f.file_name}</span>
                      </span>
                    </td>
                    <td>{f.mime_type === 'application/pdf' ? 'PDF' : f.mime_type}</td>
                    <td>{formatBytes(f.file_size_bytes)}</td>
                    <td>{f.page_count}</td>
                    <td>{new Date(f.created_at).toLocaleDateString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="zd-set-btn-glass"
                        style={{ height: 30, padding: '0 10px', fontSize: '0.74rem' }}
                        onClick={() => setDeleteFileTarget(f)}
                        aria-label={`Delete ${f.file_name}`}
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>

      {/* 3. Shared Link & Visibility + 4. Export */}
      <div className="zd-set-grid-2">
        <article className="zd-set-card">
          <span className="zd-set-eyebrow">PUBLIC PROFILE LINK</span>
          <h2 className="zd-set-card-title">Share &amp; Visibility</h2>

          {publicUrl ? (
            <div className="zd-set-secret-box">
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {publicUrl}
              </span>
              <button
                type="button"
                className="zd-set-btn-glass"
                style={{ height: 28, padding: '0 10px', fontSize: '0.73rem', flexShrink: 0 }}
                onClick={() => void handleCopyPublicUrl()}
              >
                {copiedLink ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>
          ) : (
            <p className="zd-set-card-desc">
              Set a username in Builder Profile to enable your public `/u/username` link.
            </p>
          )}

          <div className="zd-set-vis-pills" role="group" aria-label="Profile visibility">
            {(
              [
                { id: 'public', label: 'Public' },
                { id: 'club_only', label: 'Club Only' },
                { id: 'private', label: 'Private' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`zd-set-vis-btn${visibility === opt.id ? ' is-active' : ''}`}
                disabled={savingVisibility}
                onClick={() => void handleVisibilityChange(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {visibility === 'private' && (
            <div className="zd-set-alert zd-set-alert--info">
              Your profile is set to Private — this link will not be viewable by others.
            </div>
          )}
        </article>

        <article className="zd-set-card">
          <span className="zd-set-eyebrow">PORTABILITY</span>
          <h2 className="zd-set-card-title">Export Your Data</h2>
          <p className="zd-set-card-desc">
            Includes your profile, chats, memories, prompt history, bookmarks, artifacts,
            file metadata, and connected app names. It never includes login tokens.
          </p>
          <div style={{ marginTop: 'auto' }}>
            <button
              type="button"
              className="zd-set-btn-gold"
              disabled={exporting}
              onClick={() => void handleExport()}
            >
              <Download size={14} />
              <span>{exporting ? 'Preparing Export…' : 'Export My Data (.JSON)'}</span>
            </button>
          </div>
        </article>
      </div>

      {/* 5. AI Provider & Infrastructure Disclosure */}
      <article className="zd-set-card">
        <span className="zd-set-eyebrow">DATA PROCESSORS</span>
        <h2 className="zd-set-card-title">AI Providers &amp; Infrastructure</h2>
        <p className="zd-set-card-desc">
          Each provider&apos;s own terms govern how it handles data you send, including
          retention and possible use for model improvement on free tiers.
        </p>

        <div className="zd-set-table-wrap">
          <table className="zd-set-table">
            <thead>
              <tr>
                <th>AI Provider</th>
                <th>Used For</th>
                <th>Data Sent</th>
              </tr>
            </thead>
            <tbody>
              {AI_PROVIDERS.map((p) => (
                <tr key={p.name}>
                  <td style={{ fontWeight: 650, whiteSpace: 'nowrap' }}>{p.name}</td>
                  <td>{p.purpose}</td>
                  <td>{p.data}</td>
                </tr>
              ))}
              <tr>
                <th colSpan={3} style={{ paddingTop: 14 }}>
                  Infrastructure Processors
                </th>
              </tr>
              {INFRA_PROCESSORS.map((p) => (
                <tr key={p.name}>
                  <td style={{ fontWeight: 650, whiteSpace: 'nowrap' }}>{p.name}</td>
                  <td>{p.purpose}</td>
                  <td>{p.data}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {/* 6. Data Retention + 7. Links */}
      <article className="zd-set-card">
        <span className="zd-set-eyebrow">RETENTION &amp; LINKS</span>
        <h2 className="zd-set-card-title">How Long ZEVRA Keeps Data</h2>

        <ul className="zd-set-retention-list">
          <li>
            <strong>Chats, messages, memories, uploaded PDFs &amp; chunks:</strong> Kept until
            you delete them or delete your account.
          </li>
          <li>
            <strong>Web search cache (Upstash Redis):</strong> Automatically expires after{' '}
            <strong>6 hours</strong>.
          </li>
          <li>
            <strong>Rate-limit counters (Upstash Redis):</strong> Sliding windows (1 to 60
            minutes) keyed to your user ID or IP address.
          </li>
          <li>
            <strong>Login &amp; security activity:</strong> Kept for up to{' '}
            <strong>90 days</strong> or the latest <strong>100 entries</strong> per user.
          </li>
          <li>
            <strong>Connected OAuth tokens:</strong> Stored encrypted until you disconnect
            the app or delete your account.
          </li>
        </ul>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 6 }}>
          <Link href="/privacy" className="zd-set-btn-glass">
            <Lock size={14} />
            <span>Read Full Privacy Policy</span>
            <ExternalLink size={13} />
          </Link>
          <button
            type="button"
            className="zd-set-btn-danger"
            onClick={onJumpToDeleteAccount}
          >
            <span>Delete my account</span>
          </button>
        </div>
      </article>

      {/* Clear History Modal */}
      {clearModalOpen && (
        <div
          className="zd-set-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="zd-clear-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setClearModalOpen(false);
          }}
        >
          <div ref={clearModalRef} className="zd-set-modal">
            <div className="zd-set-card-head">
              <h2 id="zd-clear-modal-title" className="zd-set-card-title">
                Clear Conversation History?
              </h2>
              <button
                type="button"
                className="zd-set-btn-glass"
                style={{ height: 30, padding: '0 10px' }}
                onClick={() => setClearModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={14} />
              </button>
            </div>
            <div className="zd-set-alert zd-set-alert--err">
              <strong>Removed permanently:</strong> All chat threads, messages, prompt
              history, and generated artifacts.
            </div>
            <div className="zd-set-alert zd-set-alert--info">
              <strong>Kept intact:</strong> Saved AI memories, uploaded PDF documents, and
              Discovery bookmarks.
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="zd-set-btn-glass"
                onClick={() => setClearModalOpen(false)}
                disabled={clearingHistory}
              >
                Cancel
              </button>
              <button
                type="button"
                className="zd-set-btn-danger"
                disabled={clearingHistory}
                onClick={() => void handleClearHistory()}
              >
                {clearingHistory ? 'Clearing…' : 'Confirm Clear History'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete File Modal */}
      {deleteFileTarget && (
        <div
          className="zd-set-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="zd-file-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteFileTarget(null);
          }}
        >
          <div ref={fileModalRef} className="zd-set-modal">
            <div className="zd-set-card-head">
              <h2 id="zd-file-modal-title" className="zd-set-card-title">
                Delete {deleteFileTarget.file_name}?
              </h2>
              <button
                type="button"
                className="zd-set-btn-glass"
                style={{ height: 30, padding: '0 10px' }}
                onClick={() => setDeleteFileTarget(null)}
                aria-label="Close modal"
              >
                <X size={14} />
              </button>
            </div>
            <p className="zd-set-card-desc">
              This deletes the document and all of its extracted RAG chunks from ZEVRA.
              Memories already created from this file are kept; manage them in
              Intelligence.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="zd-set-btn-glass"
                onClick={() => setDeleteFileTarget(null)}
                disabled={deletingFile}
              >
                Cancel
              </button>
              <button
                type="button"
                className="zd-set-btn-danger"
                disabled={deletingFile}
                onClick={() => void handleDeleteFile()}
              >
                {deletingFile ? 'Deleting…' : 'Delete File'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
