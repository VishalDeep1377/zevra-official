'use client';

import { useState } from 'react';
import {
  Archive,
  Brain,
  Check,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  Globe,
  Image as ImageIcon,
  ListTodo,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  formatTimeUntilReset,
  type UserTokenQuota,
} from '@/lib/quota/types';
import type {
  IntelligenceDocument,
  IntelligenceMemory,
  IntelligenceTaskPlan,
} from '../types';

interface ContextInspectorProps {
  documents: IntelligenceDocument[];
  selectedDocIds: Set<string>;
  onToggleDoc: (docId: string) => void;
  onAttachDoc: (doc: IntelligenceDocument) => void;
  onDeleteDoc: (docId: string) => void;
  imageAttachmentName: string | null;
  memoryEnabled: boolean;
  onToggleMemoryEnabled: () => void;
  memories: IntelligenceMemory[];
  onAddMemory: (factText: string) => void;
  onToggleMemoryFact: (mem: IntelligenceMemory) => void;
  onDeleteMemory: (id: string) => void;
  onLearnFromPdf: () => void;
  learningFromPdf: boolean;
  activePlan: IntelligenceTaskPlan | null;
  onExecuteNextTaskStep: () => void;
  onOpenPlannerTab: () => void;
  webSearchEnabled: boolean;
  onToggleWebSearch: () => void;
  hasMessages: boolean;
  vaultSaved: boolean;
  onSaveChatToVault: () => void;
  onExportChatMd: () => void;
  quota: UserTokenQuota;
}

export default function ContextInspector({
  documents,
  selectedDocIds,
  onToggleDoc,
  onAttachDoc,
  onDeleteDoc,
  imageAttachmentName,
  memoryEnabled,
  onToggleMemoryEnabled,
  memories,
  onAddMemory,
  onToggleMemoryFact,
  onDeleteMemory,
  onLearnFromPdf,
  learningFromPdf,
  activePlan,
  onExecuteNextTaskStep,
  onOpenPlannerTab,
  webSearchEnabled,
  onToggleWebSearch,
  hasMessages,
  vaultSaved,
  onSaveChatToVault,
  onExportChatMd,
  quota,
}: ContextInspectorProps) {
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [newFact, setNewFact] = useState('');

  const budgetPct = Math.min(100, Math.round((quota.tokensUsed / quota.tokenLimit) * 100));
  const resetLabel = formatTimeUntilReset(quota.resetsAt);
  const barColor = quota.isExhausted
    ? 'linear-gradient(90deg, #f87171, #ef4444)'
    : budgetPct >= 80
      ? 'linear-gradient(90deg, #f59e0b, #f87171)'
      : undefined;
  const doneSteps = activePlan?.steps.filter((s) => s.status === 'done').length ?? 0;
  const totalSteps = activePlan?.steps.length ?? 0;

  return (
    <aside className="zd-intel-inspector zd-intel-glass" aria-label="Context and Task Inspector">
      {/* 1. Persistent 24h Token Quota */}
      <div>
        <div className="zd-intel-panel-title" style={{ marginBottom: 7 }}>
          <span>Daily Token Quota</span>
          <span style={{ color: quota.isExhausted ? '#fca5a5' : '#e2e8f0' }}>
            {quota.tokensUsed.toLocaleString()} / {quota.tokenLimit.toLocaleString()}
          </span>
        </div>
        <div className="zd-intel-budget-track">
          <div
            className="zd-intel-budget-fill"
            style={{
              width: `${budgetPct}%`,
              ...(barColor ? { background: barColor } : {}),
            }}
          />
        </div>
        <div
          style={{
            marginTop: 5,
            fontSize: '0.7rem',
            color: quota.isExhausted ? '#fca5a5' : '#94a3b8',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>
            {quota.isExhausted
              ? 'Locked (24h limit reached)'
              : `${quota.remaining.toLocaleString()} left`}
          </span>
          <span>Resets in {resetLabel}</span>
        </div>
      </div>

      {/* 2. Workspace PDFs */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        <div className="zd-intel-panel-title">
          <span>Workspace PDFs ({documents.length})</span>
        </div>

        {documents.length === 0 ? (
          <div className="zd-intel-check-row" style={{ color: '#94a3b8' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <FileText size={13} />
              <span>No PDFs uploaded (Max 4 MB)</span>
            </span>
          </div>
        ) : (
          documents.map((doc) => {
            const checked = selectedDocIds.has(doc.id);
            return (
              <div key={doc.id} className="zd-intel-check-row">
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    minWidth: 0,
                    flex: 1,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDoc(doc.id)}
                  />
                  <FileText size={13} color="#7dd3fc" style={{ flexShrink: 0 }} />
                  <span
                    style={{
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={doc.file_name}
                  >
                    {doc.file_name}
                  </span>
                </label>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  <span style={{ fontSize: '0.67rem', color: '#94a3b8' }}>
                    {doc.page_count}p
                  </span>
                  <button
                    type="button"
                    className="zd-intel-mini-btn"
                    onClick={() => onAttachDoc(doc)}
                    title="Attach PDF to chat"
                    aria-label={`Attach ${doc.file_name} to chat`}
                  >
                    <Plus size={11} />
                  </button>
                  <button
                    type="button"
                    className="zd-intel-mini-btn"
                    onClick={() => onDeleteDoc(doc.id)}
                    title="Delete PDF"
                    aria-label={`Delete ${doc.file_name}`}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            );
          })
        )}

        {imageAttachmentName && (
          <div className="zd-intel-check-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ImageIcon size={13} color="#fde68a" />
              <span>{imageAttachmentName}</span>
            </span>
            <span style={{ fontSize: '0.68rem', color: '#6ee7b7' }}>Vision</span>
          </div>
        )}
      </div>

      {/* 3. Smart Memory & Web Research */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        <div className="zd-intel-panel-title">
          <span>Memory &amp; Research</span>
        </div>

        <div className="zd-intel-check-row">
          <label
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
            title="Stores your role, tech stack, and preferences across all chats"
          >
            <input
              type="checkbox"
              checked={memoryEnabled}
              onChange={onToggleMemoryEnabled}
            />
            <Brain size={13} color="#ddd6fe" />
            <span>Memory ({memories.filter((m) => m.is_enabled).length})</span>
          </label>
          <button
            type="button"
            className="zd-intel-mini-btn"
            onClick={() => setMemoryOpen((p) => !p)}
          >
            {memoryOpen ? 'Hide' : 'Manage'}
          </button>
        </div>

        {memoryOpen && (
          <div
            style={{
              padding: 9,
              borderRadius: 10,
              background: 'rgba(6,10,20,0.72)',
              border: '1px solid rgba(255,255,255,0.1)',
              display: 'flex',
              flexDirection: 'column',
              gap: 7,
            }}
          >
            <p style={{ fontSize: '0.7rem', color: '#94a3b8', margin: 0, lineHeight: 1.35 }}>
              Remembered across all chats &amp; tasks. Enable PDFs above and click below to learn
              from them:
            </p>

            {selectedDocIds.size > 0 && (
              <button
                type="button"
                className="zd-intel-pill-btn is-active"
                style={{ width: '100%', justifyContent: 'center', height: 28, fontSize: '0.72rem' }}
                onClick={onLearnFromPdf}
                disabled={learningFromPdf}
              >
                {learningFromPdf ? (
                  <Loader2 size={11} className="animate-spin" />
                ) : (
                  <Sparkles size={11} />
                )}
                <span>
                  {learningFromPdf ? 'Extracting Facts...' : 'Learn Facts from Selected PDF'}
                </span>
              </button>
            )}

            <form
              style={{ display: 'flex', gap: 5 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (newFact.trim().length >= 3) {
                  onAddMemory(newFact.trim());
                  setNewFact('');
                }
              }}
            >
              <input
                type="text"
                value={newFact}
                onChange={(e) => setNewFact(e.target.value)}
                placeholder="Add workspace memory..."
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '5px 8px',
                  borderRadius: 7,
                  border: '1px solid rgba(255,255,255,0.14)',
                  background: 'rgba(15,23,42,0.7)',
                  color: '#f8fafc',
                  fontSize: '0.74rem',
                  outline: 'none',
                }}
              />
              <button type="submit" className="zd-intel-mini-btn" aria-label="Save memory fact">
                <Plus size={12} />
              </button>
            </form>

            {memories.slice(0, 8).map((m) => (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  fontSize: '0.73rem',
                  color: m.is_enabled ? '#e2e8f0' : '#64748b',
                }}
              >
                <label
                  style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', flex: 1 }}
                >
                  <input
                    type="checkbox"
                    checked={m.is_enabled}
                    onChange={() => onToggleMemoryFact(m)}
                  />
                  <span>{m.fact_text}</span>
                </label>
                <button
                  type="button"
                  className="zd-intel-mini-btn"
                  onClick={() => onDeleteMemory(m.id)}
                  aria-label="Delete memory"
                >
                  <Trash2 size={10} />
                </button>
              </div>
            ))}
          </div>
        )}

        <label className="zd-intel-check-row" style={{ cursor: 'pointer' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Globe size={13} color="#6ee7b7" />
            <span>Web Research (Tavily)</span>
          </span>
          <input
            type="checkbox"
            checked={webSearchEnabled}
            onChange={onToggleWebSearch}
          />
        </label>
      </div>

      {/* 4. Task Plan & Quick Export */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="zd-intel-panel-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <ListTodo size={13} />
            <span>Task Plan</span>
          </span>
          {totalSteps > 0 && (
            <span style={{ color: '#fde68a' }}>
              {doneSteps}/{totalSteps}
            </span>
          )}
        </div>

        {activePlan ? (
          <>
            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#f1f5f9' }}>
              {activePlan.goal}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {activePlan.steps.slice(0, 5).map((step, idx) => (
                <div key={step.id} className="zd-intel-check-row" style={{ fontSize: '0.74rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {step.status === 'done' ? (
                      <CheckCircle2 size={13} color="#34d399" />
                    ) : (
                      <Circle
                        size={13}
                        color={step.status === 'in_progress' ? '#fde68a' : '#64748b'}
                      />
                    )}
                    <span>
                      0{idx + 1} {step.title}
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="zd-intel-pill-btn is-active"
                style={{ flex: '1 1 auto', minWidth: 0, justifyContent: 'center' }}
                onClick={onExecuteNextTaskStep}
              >
                <Play size={12} />
                <span>Execute Next Step</span>
              </button>
              <button
                type="button"
                className="zd-intel-pill-btn"
                style={{ flex: '0 0 auto' }}
                onClick={onOpenPlannerTab}
              >
                Open
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className="zd-intel-pill-btn"
            style={{ justifyContent: 'center' }}
            onClick={onOpenPlannerTab}
          >
            <ListTodo size={13} />
            <span>Create Multi-Step Plan</span>
          </button>
        )}

        {hasMessages && (
          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <button
              type="button"
              className={`zd-intel-pill-btn ${vaultSaved ? 'is-active' : ''}`}
              style={{ flex: 1, justifyContent: 'center', fontSize: '0.72rem' }}
              onClick={onSaveChatToVault}
              disabled={vaultSaved}
            >
              {vaultSaved ? <Check size={12} /> : <Archive size={12} />}
              <span>{vaultSaved ? 'Saved to Vault' : 'Save to Vault'}</span>
            </button>
            <button
              type="button"
              className="zd-intel-pill-btn"
              style={{ fontSize: '0.72rem' }}
              onClick={onExportChatMd}
              title="Export chat as Markdown"
            >
              <Download size={12} />
              <span>MD</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
