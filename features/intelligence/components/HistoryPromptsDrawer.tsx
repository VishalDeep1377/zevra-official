'use client';

import { useMemo, useState } from 'react';
import { MessageSquare, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import type {
  IntelligencePromptHistoryItem,
  IntelligenceThread,
} from '../types';

interface HistoryPromptsDrawerProps {
  open: boolean;
  embedded?: boolean;
  onClose: () => void;
  threads: IntelligenceThread[];
  activeThreadId: string | null;
  onSelectThread: (thread: IntelligenceThread) => void;
  onNewThread: () => void;
  onDeleteThread: (id: string) => void;
  prompts: IntelligencePromptHistoryItem[];
  onUsePrompt: (promptText: string) => void;
  onTogglePinPrompt: (prompt: IntelligencePromptHistoryItem) => void;
  onDeletePrompt: (id: string) => void;
}

export default function HistoryPromptsDrawer({
  open,
  embedded = false,
  onClose,
  threads,
  activeThreadId,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  prompts,
  onUsePrompt,
  onTogglePinPrompt,
  onDeletePrompt,
}: HistoryPromptsDrawerProps) {
  const [tab, setTab] = useState<'chats' | 'prompts'>('chats');
  const [search, setSearch] = useState('');

  const filteredChats = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((t) => t.title.toLowerCase().includes(q));
  }, [threads, search]);

  const filteredPrompts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return prompts;
    return prompts.filter(
      (p) =>
        p.prompt_text.toLowerCase().includes(q) ||
        (p.intent_tag ?? '').toLowerCase().includes(q)
    );
  }, [prompts, search]);

  if (!open && !embedded) return null;

  const innerContent = (
    <>
      {!embedded && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: '0.98rem', color: '#f8fafc' }}>
            Chat History &amp; Prompts
          </strong>
          <button
            type="button"
            className="zd-intel-mini-btn"
            onClick={onClose}
            aria-label="Close drawer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`zd-intel-pill-btn ${tab === 'chats' ? 'is-active' : ''}`}
            onClick={() => setTab('chats')}
          >
            <MessageSquare size={13} />
            <span>Chats ({threads.length})</span>
          </button>
          <button
            type="button"
            className={`zd-intel-pill-btn ${tab === 'prompts' ? 'is-active' : ''}`}
            onClick={() => setTab('prompts')}
          >
            <Pin size={13} />
            <span>Prompts ({prompts.length})</span>
          </button>
          <button
            type="button"
            className="zd-intel-pill-btn is-active"
            style={{ marginLeft: 'auto' }}
            onClick={() => {
              onNewThread();
              onClose();
            }}
          >
            <Plus size={13} />
            <span>New Chat</span>
          </button>
        </div>

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search
            size={14}
            style={{ position: 'absolute', left: 10, color: '#94a3b8', pointerEvents: 'none' }}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === 'chats' ? 'Search chat history...' : 'Search prompts...'}
            style={{
              width: '100%',
              padding: '8px 10px 8px 30px',
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'rgba(6,10,20,0.68)',
              color: '#f8fafc',
              fontSize: '0.8rem',
              outline: 'none',
            }}
          />
        </div>

        {tab === 'chats' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredChats.length === 0 ? (
              <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                No saved chats yet. Start a conversation to save it automatically.
              </p>
            ) : (
              filteredChats.map((chat) => {
                const isActive = chat.id === activeThreadId;
                return (
                  <div
                    key={chat.id}
                    className="zd-intel-check-row"
                    style={{
                      padding: '10px 11px',
                      borderColor: isActive
                        ? 'rgba(243, 214, 155, 0.55)'
                        : 'rgba(255,255,255,0.09)',
                      background: isActive
                        ? 'rgba(215, 173, 98, 0.1)'
                        : 'rgba(6, 10, 20, 0.52)',
                      cursor: 'pointer',
                    }}
                    onClick={() => {
                      onSelectThread(chat);
                      onClose();
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          color: isActive ? '#fef3c7' : '#f1f5f9',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {chat.title}
                      </div>
                      <div style={{ fontSize: '0.69rem', color: '#94a3b8', marginTop: 2 }}>
                        {chat.response_mode} · {chat.last_intent ?? 'general'} ·{' '}
                        {new Date(chat.updated_at).toLocaleDateString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="zd-intel-mini-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteThread(chat.id);
                      }}
                      title="Delete chat"
                      aria-label={`Delete chat ${chat.title}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredPrompts.length === 0 ? (
              <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>No prompt history yet.</p>
            ) : (
              filteredPrompts.map((p) => (
                <div
                  key={p.id}
                  className="zd-intel-check-row"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
                >
                  <div
                    style={{ fontSize: '0.8rem', cursor: 'pointer', lineHeight: 1.38 }}
                    onClick={() => {
                      onUsePrompt(p.prompt_text);
                      onClose();
                    }}
                  >
                    {p.prompt_text}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                      {p.intent_tag ? `#${p.intent_tag}` : p.folder_tag}
                    </span>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button
                        type="button"
                        className="zd-intel-mini-btn"
                        style={{
                          color: p.is_pinned ? '#fde68a' : undefined,
                          borderColor: p.is_pinned ? 'rgba(243,214,155,0.45)' : undefined,
                        }}
                        onClick={() => onTogglePinPrompt(p)}
                      >
                        <Pin size={11} />
                        <span>{p.is_pinned ? 'Pinned' : 'Pin'}</span>
                      </button>
                      <button
                        type="button"
                        className="zd-intel-mini-btn"
                        onClick={() => onDeletePrompt(p.id)}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
    </>
  );

  if (embedded) {
    return <div className="zd-intel-embedded-history">{innerContent}</div>;
  }

  return (
    <div className="zd-intel-drawer-backdrop" onClick={onClose}>
      <aside
        className="zd-intel-drawer zd-intel-glass"
        onClick={(e) => e.stopPropagation()}
        aria-label="Chat History and Prompt Library"
      >
        {innerContent}
      </aside>
    </div>
  );
}
