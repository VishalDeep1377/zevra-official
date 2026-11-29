'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  ListTodo,
  Loader2,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  formatTimeUntilReset,
  type UserTokenQuota,
} from '@/lib/quota/types';
import type {
  IntentCategory,
  IntelligenceArtifact,
  IntelligenceDocument,
  IntelligenceMemory,
  IntelligenceMessage,
  IntelligencePromptHistoryItem,
  IntelligenceTaskPlan,
  IntelligenceThread,
  ModelOptionId,
  ResponseMode,
  VerificationReport,
} from '../types';
import { MODEL_CATALOG } from '../services/model-router';
import { RESPONSE_MODES } from '../services/modes';
import ArtifactPreviewCard, { downloadMarkdownFile } from './ArtifactPreviewCard';
import CompareModelsPane from './CompareModelsPane';
import ContextInspector from './ContextInspector';
import HistoryPromptsDrawer from './HistoryPromptsDrawer';
import MarkdownRenderer from './MarkdownRenderer';
import TaskPlannerPane from './TaskPlannerPane';
import VoiceMicButton, { speakReplyText, stopSpeakingText } from './VoiceMicButton';
import { useSaveToVault } from '@/features/vault/hooks/useSaveToVault';
import SaveToVaultButton from '@/features/vault/components/SaveToVaultButton';
import '../intelligence.css';

function SaveMessageToVaultBtn({
  msgId,
  title,
  contentMd,
  itemType,
  tags,
}: {
  msgId: string;
  title: string;
  contentMd: string;
  itemType: 'prompt' | 'thread';
  tags: string[];
}) {
  const { status, saveItem } = useSaveToVault();
  return (
    <SaveToVaultButton
      status={status}
      pillarKey="intelligence"
      variant="subtle"
      label="Save"
      onClick={() =>
        void saveItem({
          pillarKey: 'intelligence',
          itemType,
          title: title.slice(0, 140),
          summary: contentMd.slice(0, 280),
          contentMd,
          tags,
          sourceUrl: '/dashboard/intelligence',
          dedupeKey: `intelligence:${itemType}:${msgId}`,
        })
      }
    />
  );
}

interface IntelligenceWorkspaceProps {
  workspaceId: string;
  initialQuota: UserTokenQuota;
  initialThreads: IntelligenceThread[];
  initialDocuments: IntelligenceDocument[];
  initialMemories: IntelligenceMemory[];
  initialPrompts: IntelligencePromptHistoryItem[];
  initialArtifacts: IntelligenceArtifact[];
  initialTaskPlans: IntelligenceTaskPlan[];
}

const STARTER_INTENTS = [
  {
    title: 'Analyze PDF',
    prompt: 'Summarize my attached PDF and extract the key action items.',
    icon: 'pdf' as const,
  },
  {
    title: 'Debug Code',
    prompt: 'Help me debug and optimize this code snippet:\n',
    icon: 'code' as const,
  },
  {
    title: 'Web Research',
    prompt: 'Research and compare the best tools for ',
    icon: 'web' as const,
  },
  {
    title: 'Plan Project',
    prompt: 'Break down the architecture and milestones for building ',
    icon: 'plan' as const,
  },
];

export default function IntelligenceWorkspace({
  workspaceId,
  initialQuota,
  initialThreads,
  initialDocuments,
  initialMemories,
  initialPrompts,
  initialArtifacts,
  initialTaskPlans,
}: IntelligenceWorkspaceProps) {
  const [quota, setQuota] = useState<UserTokenQuota>(initialQuota);
  const [activeView, setActiveView] = useState<'chat' | 'compare' | 'tasks'>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'context' | 'history'>('context');
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const plusMenuRef = useRef<HTMLDivElement>(null);

  const [threads, setThreads] = useState<IntelligenceThread[]>(initialThreads);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<IntelligenceMessage[]>([]);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [feedbackByMsgId, setFeedbackByMsgId] = useState<Record<string, 'up' | 'down'>>({});
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [composerExpanded, setComposerExpanded] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const streamRef = useRef<HTMLDivElement>(null);

  const handleCopyMessage = async (msgId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(msgId);
      setTimeout(() => {
        setCopiedMsgId((prev) => (prev === msgId ? null : prev));
      }, 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const [modelId, setModelId] = useState<ModelOptionId>('gemini-flash');
  const [responseMode, setResponseMode] = useState<ResponseMode>('developer');
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [generateArtifact, setGenerateArtifact] = useState<'none' | 'document' | 'presentation'>('none');

  const [documents, setDocuments] = useState<IntelligenceDocument[]>(initialDocuments);
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());
  const [memories, setMemories] = useState<IntelligenceMemory[]>(initialMemories);
  const [prompts, setPrompts] = useState<IntelligencePromptHistoryItem[]>(initialPrompts);
  const [artifacts, setArtifacts] = useState<IntelligenceArtifact[]>(initialArtifacts);
  const [taskPlans, setTaskPlans] = useState<IntelligenceTaskPlan[]>(initialTaskPlans);

  const [promptInput, setPromptInput] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [streamingIntent, setStreamingIntent] = useState<IntentCategory | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [verifyingMsgId, setVerifyingMsgId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  const [imageAttachment, setImageAttachment] = useState<{
    name: string;
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
    base64Data: string;
  } | null>(null);
  const [pendingPdfs, setPendingPdfs] = useState<
    Array<{ id: string; name: string; sizeBytes: number; pageCount: number }>
  >([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [learningFromPdf, setLearningFromPdf] = useState(false);
  const [vaultSaved, setVaultSaved] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const streamEndRef = useRef<HTMLDivElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const syncTextareaHeight = (el: HTMLTextAreaElement | null, expanded: boolean) => {
    if (!el) return;
    el.style.height = 'auto';
    const maxPx = expanded
      ? Math.max(280, Math.round((typeof window !== 'undefined' ? window.innerHeight : 800) * 0.5))
      : 240;
    el.style.height = `${Math.min(el.scrollHeight, maxPx)}px`;
  };

  useEffect(() => {
    syncTextareaHeight(textareaRef.current, composerExpanded);
  }, [promptInput, composerExpanded]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPlusMenuOpen(false);
        setSidebarOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setPlusMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      stopSpeakingText();
    };
  }, []);

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingText]);

  const tokenEstimate = useMemo(() => {
    const msgChars = messages.reduce((acc, m) => acc + m.content.length, 0);
    const memChars = memoryEnabled
      ? memories.filter((m) => m.is_enabled).reduce((acc, m) => acc + m.fact_text.length, 0)
      : 0;
    const docChars = selectedDocIds.size * 4200;
    const webChars = webSearchEnabled ? 1800 : 0;
    return Math.round((msgChars + memChars + docChars + webChars + promptInput.length) / 4);
  }, [messages, memories, memoryEnabled, selectedDocIds.size, webSearchEnabled, promptInput.length]);

  const activePlan = useMemo(
    () => taskPlans.find((p) => p.status === 'active') ?? taskPlans[0] ?? null,
    [taskPlans]
  );

  async function loadThread(thread: IntelligenceThread) {
    setActiveThreadId(thread.id);
    setResponseMode(thread.response_mode);
    setModelId(thread.default_model);
    setMemoryEnabled(thread.memory_enabled);
    setWebSearchEnabled(thread.web_search_enabled);
    setActiveView('chat');
    setErrorMsg('');

    try {
      const res = await fetch(`/api/intelligence/threads?threadId=${encodeURIComponent(thread.id)}`);
      if (res.ok) {
        const data = (await res.json()) as { messages?: IntelligenceMessage[] };
        setMessages(data.messages ?? []);
      }
    } catch {
      // Non-fatal
    }
  }

  function handleNewThread() {
    abortRef.current?.abort();
    setActiveThreadId(null);
    setMessages([]);
    setStreamingText('');
    setStreamingIntent(null);
    setErrorMsg('');
    setActiveView('chat');
  }

  async function handleDeleteThread(id: string) {
    setThreads((prev) => prev.filter((t) => t.id !== id));
    if (activeThreadId === id) handleNewThread();
    try {
      await fetch(`/api/intelligence/threads?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      // Non-fatal
    }
  }

  async function handleAddMemory(factText: string) {
    try {
      const res = await fetch('/api/intelligence/memories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ factText, workspaceId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { memory?: IntelligenceMemory };
        if (data.memory) {
          setMemories((prev) => [data.memory!, ...prev]);
          return;
        }
      }
    } catch {
      // Fallback local
    }
    setMemories((prev) => [
      {
        id: `local-mem-${Date.now()}`,
        fact_text: factText,
        category: 'general',
        is_enabled: true,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
  }

  async function handleToggleMemoryFact(mem: IntelligenceMemory) {
    const next = !mem.is_enabled;
    setMemories((prev) => prev.map((m) => (m.id === mem.id ? { ...m, is_enabled: next } : m)));
    if (!mem.id.startsWith('local-')) {
      try {
        await fetch('/api/intelligence/memories', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: mem.id, isEnabled: next }),
        });
      } catch {
        // Non-fatal
      }
    }
  }

  async function handleDeleteMemory(id: string) {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    if (!id.startsWith('local-')) {
      try {
        await fetch(`/api/intelligence/memories?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch {
        // Non-fatal
      }
    }
  }

  async function handleTogglePinPrompt(p: IntelligencePromptHistoryItem) {
    const next = !p.is_pinned;
    setPrompts((prev) => prev.map((x) => (x.id === p.id ? { ...x, is_pinned: next } : x)));
    try {
      await fetch('/api/intelligence/prompts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: p.id, isPinned: next }),
      });
    } catch {
      // Non-fatal
    }
  }

  async function handleDeletePrompt(id: string) {
    setPrompts((prev) => prev.filter((p) => p.id !== id));
    try {
      await fetch(`/api/intelligence/prompts?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      // Non-fatal
    }
  }

  function handleImageSelect(file: File) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Supported image formats: PNG, JPEG, WEBP.');
      return;
    }
    if (file.size > 3.5 * 1024 * 1024) {
      setErrorMsg('Image exceeds 3.5 MB serverless upload limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setImageAttachment({
        name: file.name,
        mimeType: file.type as 'image/png' | 'image/jpeg' | 'image/webp',
        base64Data: base64,
      });
      setErrorMsg('');
    };
    reader.readAsDataURL(file);
  }

  async function handleDeleteDoc(docId: string) {
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    setSelectedDocIds((prev) => {
      const next = new Set(prev);
      next.delete(docId);
      return next;
    });
    setPendingPdfs((prev) => prev.filter((p) => p.id !== docId));
    try {
      await fetch(`/api/intelligence/documents?id=${encodeURIComponent(docId)}`, {
        method: 'DELETE',
      });
    } catch {
      // Non-fatal
    }
  }

  function handleAttachDoc(doc: IntelligenceDocument) {
    setSelectedDocIds((prev) => new Set(prev).add(doc.id));
    setPendingPdfs((prev) => [
      ...prev.filter((p) => p.id !== doc.id),
      {
        id: doc.id,
        name: doc.file_name,
        sizeBytes: doc.file_size_bytes,
        pageCount: doc.page_count,
      },
    ]);
  }

  async function handleLearnFromPdf() {
    if (selectedDocIds.size === 0 || learningFromPdf) return;
    setLearningFromPdf(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/intelligence/memories/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docIds: Array.from(selectedDocIds),
          workspaceId,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        memories?: IntelligenceMemory[];
        error?: string;
      } | null;
      if (res.ok && data?.memories?.length) {
        setMemories((prev) => [...data.memories!, ...prev]);
      } else if (data?.error) {
        setErrorMsg(data.error);
      }
    } catch {
      setErrorMsg('Unable to extract memory facts from PDF.');
    } finally {
      setLearningFromPdf(false);
    }
  }

  async function handleSaveChatToVault() {
    if (messages.length === 0 || vaultSaved) return;
    const title = messages.find((m) => m.role === 'user')?.content.slice(0, 120) || 'Intelligence Session';
    const md = messages
      .map((m) => `### ${m.role === 'user' ? 'User' : 'ZEVRA'}\n\n${m.content}`)
      .join('\n\n---\n\n');
    try {
      const res = await fetch('/api/vault/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourcePillar: 'intelligence',
          itemKind: 'research_note',
          title,
          summary: messages[messages.length - 1]?.content.slice(0, 400) || title,
          tags: ['intelligence', responseMode, modelId],
          payload: { markdown: md, messageCount: messages.length },
        }),
      });
      if (res.ok) setVaultSaved(true);
    } catch {
      // Non-fatal
    }
  }

  function handleExportChatMd() {
    if (messages.length === 0) return;
    const title = messages.find((m) => m.role === 'user')?.content.slice(0, 60) || 'zevra-chat';
    const md = messages
      .map((m) => `## ${m.role === 'user' ? 'User' : 'ZEVRA'}\n\n${m.content}`)
      .join('\n\n---\n\n');
    downloadMarkdownFile(title, md);
  }

  async function handlePdfUpload(file: File) {
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('PDF exceeds 4 MB Vercel upload limit.');
      return;
    }
    setUploadingDoc(true);
    setErrorMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('workspaceId', workspaceId);
      const res = await fetch('/api/intelligence/documents/upload', {
        method: 'POST',
        body: fd,
      });
      const data = (await res.json().catch(() => null)) as {
        document?: IntelligenceDocument;
        quota?: UserTokenQuota;
        error?: string;
      } | null;
      if (data?.quota) setQuota(data.quota);
      if (!res.ok || !data?.document) {
        setErrorMsg(data?.error || 'PDF upload endpoint will be enabled in Milestone 2.');
        return;
      }
      setDocuments((prev) => [data.document!, ...prev]);
      setSelectedDocIds((prev) => new Set(prev).add(data.document!.id));
      setPendingPdfs((prev) => [
        ...prev.filter((p) => p.id !== data.document!.id),
        {
          id: data.document!.id,
          name: data.document!.file_name,
          sizeBytes: data.document!.file_size_bytes,
          pageCount: data.document!.page_count,
        },
      ]);
    } catch {
      setErrorMsg('Unable to upload PDF.');
    } finally {
      setUploadingDoc(false);
    }
  }

  async function handleVerifyClaims(msg: IntelligenceMessage) {
    if (verifyingMsgId) return;
    setVerifyingMsgId(msg.id);
    try {
      const res = await fetch('/api/intelligence/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messageId: msg.id,
          content: msg.content,
          selectedDocIds: Array.from(selectedDocIds),
          webSearchEnabled,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        report?: VerificationReport;
        quota?: UserTokenQuota;
        error?: string;
      } | null;
      if (data?.quota) setQuota(data.quota);
      if (res.ok && data?.report) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, verification_report: data.report! } : m))
        );
      } else if (data?.error) {
        setErrorMsg(data.error);
      }
    } catch {
      setErrorMsg('Unable to verify claims right now.');
    } finally {
      setVerifyingMsgId(null);
    }
  }

  async function sendPrompt(overridePrompt?: string) {
    if (quota.isExhausted) {
      setErrorMsg(
        `Daily token limit (${quota.tokenLimit.toLocaleString()}) reached. Resets in ${formatTimeUntilReset(quota.resetsAt)}.`
      );
      return;
    }
    const rawText = (overridePrompt ?? promptInput).trim();
    const pendingImage = imageAttachment;
    const attachedPdfs = pendingPdfs;
    const text =
      rawText ||
      (pendingImage
        ? 'Analyze this image in detail.'
        : attachedPdfs.length > 0
          ? 'Summarize and analyze the attached PDF.'
          : '');
    if (!text || isStreaming) return;

    if (!overridePrompt) setPromptInput('');
    setImageAttachment(null);
    setPendingPdfs([]);
    setErrorMsg('');
    setStreamingText('');
    setStreamingIntent(null);
    setIsStreaming(true);

    const activeDocIds = Array.from(
      new Set([...Array.from(selectedDocIds), ...attachedPdfs.map((p) => p.id)])
    );

    const userMsg: IntelligenceMessage = {
      id: `user-${Date.now()}`,
      thread_id: activeThreadId ?? 'pending',
      role: 'user',
      content: text,
      model_used: null,
      intent_tag: null,
      citations: [],
      verification_report: null,
      artifact_id: null,
      attachments: [
        ...attachedPdfs.map((p) => ({
          name: p.name,
          mimeType: 'application/pdf',
          sizeBytes: p.sizeBytes,
          documentId: p.id,
        })),
        ...(pendingImage
          ? [
              {
                name: pendingImage.name,
                mimeType: pendingImage.mimeType,
                sizeBytes: Math.round((pendingImage.base64Data.length * 3) / 4),
                previewDataUrl: `data:${pendingImage.mimeType};base64,${pendingImage.base64Data}`,
              },
            ]
          : []),
      ],
      latency_ms: null,
      created_at: new Date().toISOString(),
    };

    const historySnapshot = messages.slice(-10).map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/intelligence/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId: activeThreadId,
          prompt: text,
          history: historySnapshot,
          modelId,
          responseMode,
          memoryEnabled,
          webSearchEnabled,
          selectedDocIds: activeDocIds,
          generateArtifact,
          imageAttachment: pendingImage,
          workspaceId,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
          quota?: UserTokenQuota;
        } | null;
        if (err?.quota) setQuota(err.quota);
        setErrorMsg(err?.error || `Request failed (${res.status}).`);
        setIsStreaming(false);
        return;
      }

      if (!res.body) {
        setErrorMsg('Streaming unavailable.');
        setIsStreaming(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';

        for (const block of blocks) {
          const lines = block.split('\n');
          const evLine = lines.find((l) => l.startsWith('event: '));
          const dataLine = lines.find((l) => l.startsWith('data: '));
          if (!evLine || !dataLine) continue;
          const evType = evLine.slice(7).trim();
          const payload = JSON.parse(dataLine.slice(6));

          if (evType === 'intent') {
            setStreamingIntent(payload.intent as IntentCategory);
          } else if (evType === 'message_chunk') {
            setStreamingText((prev) => prev + String(payload.delta ?? ''));
          } else if (evType === 'message_complete') {
            const completeMsg = payload.message as IntelligenceMessage;
            const nextThreadId = String(payload.threadId);
            const savedThread = payload.thread as IntelligenceThread | undefined;
            setActiveThreadId(nextThreadId);
            if (savedThread) {
              setThreads((prev) => [
                savedThread,
                ...prev.filter((t) => t.id !== savedThread.id),
              ]);
            }
            setMessages((prev) => [...prev, completeMsg]);
            setStreamingText('');
            setIsStreaming(false);
            if (payload.quota) {
              setQuota(payload.quota as UserTokenQuota);
            }
            if (payload.memoryAdded) {
              setMemories((prev) => [payload.memoryAdded as IntelligenceMemory, ...prev]);
            }
            if (payload.artifact) {
              setArtifacts((prev) => [payload.artifact as IntelligenceArtifact, ...prev]);
            }
            setPrompts((prev) => [
              {
                id: `local-p-${Date.now()}`,
                prompt_text: text,
                intent_tag: completeMsg.intent_tag,
                folder_tag: 'general',
                is_pinned: false,
                created_at: new Date().toISOString(),
              },
              ...prev,
            ]);
          } else if (evType === 'error') {
            setErrorMsg(String(payload.message || 'AI error'));
            setIsStreaming(false);
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setErrorMsg('Connection interrupted. Please try again.');
    } finally {
      if (abortRef.current === controller) {
        setIsStreaming(false);
      }
    }
  }

  return (
    <div className="zd-intel-shell">
      {/* 1. Slim Single-Row Interior Control Bar */}
      <header className="zd-intel-toolbar zd-intel-glass">
        <div className="zd-intel-segmented" role="tablist" aria-label="Intelligence views">
          <span
            aria-hidden="true"
            className={`zd-intel-segmented-thumb ${
              activeView === 'compare' ? 'is-compare' : activeView === 'tasks' ? 'is-tasks' : ''
            }`}
          />
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'chat'}
            className={`zd-intel-seg-btn ${activeView === 'chat' ? 'is-active' : ''}`}
            onClick={() => setActiveView('chat')}
          >
            <Sparkles size={13} />
            <span>Command Chat</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'compare'}
            className={`zd-intel-seg-btn ${activeView === 'compare' ? 'is-active' : ''}`}
            onClick={() => setActiveView('compare')}
          >
            <Layers size={13} />
            <span>Compare Models</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'tasks'}
            className={`zd-intel-seg-btn ${activeView === 'tasks' ? 'is-active' : ''}`}
            onClick={() => setActiveView('tasks')}
          >
            <ListTodo size={13} />
            <span>Task Planner</span>
          </button>
        </div>

        <div className="zd-intel-controls">
          <select
            className="zd-intel-select"
            value={modelId}
            onChange={(e) => setModelId(e.target.value as ModelOptionId)}
            aria-label="Select AI model"
          >
            {Object.values(MODEL_CATALOG).map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            className="zd-intel-select"
            value={responseMode}
            onChange={(e) => setResponseMode(e.target.value as ResponseMode)}
            aria-label="Select response mode"
          >
            {Object.values(RESPONSE_MODES).map((mode) => (
              <option key={mode.id} value={mode.id}>
                Mode: {mode.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="zd-intel-sidebar-trigger"
            onClick={() => setSidebarOpen((p) => !p)}
            title={sidebarOpen ? 'Close workspace sidebar' : 'Open Context & History'}
            aria-label={sidebarOpen ? 'Close workspace sidebar' : 'Open Context & History'}
            aria-expanded={sidebarOpen}
          >
            {sidebarOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
          </button>
        </div>
      </header>

      {/* 2. Full-Width Spatial Cockpit */}
      {activeView === 'chat' && (
        <div className="zd-intel-main-grid">
          <section className="zd-intel-stage" aria-label="Command Chat Stage">
            <div
              ref={streamRef}
              className="zd-intel-stream"
              onScroll={(e) => {
                const el = e.currentTarget;
                const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
                setShowJumpToLatest(distFromBottom > 180);
              }}
            >
              {messages.length === 0 && !isStreaming ? (
                <div className="zd-intel-welcome">
                  <span className="zd-intel-welcome-badge">
                    <Sparkles size={13} />
                    <span>ZEVRA Intelligence</span>
                  </span>
                  <h2 className="zd-intel-welcome-title">What are we building today?</h2>
                  <p className="zd-intel-welcome-sub">
                    Ask anything, attach a PDF or image, or pick a quick starter below.
                  </p>

                  <div className="zd-intel-chip-row">
                    {STARTER_INTENTS.map((s) => (
                      <button
                        key={s.title}
                        type="button"
                        className="zd-intel-chip zd-intel-glass"
                        onClick={() => {
                          setPromptInput(s.prompt);
                          textareaRef.current?.focus();
                        }}
                      >
                        {s.icon === 'pdf' && <FileText size={15} color="#fde68a" />}
                        {s.icon === 'code' && <Code2 size={15} color="#7dd3fc" />}
                        {s.icon === 'web' && <Globe size={15} color="#6ee7b7" />}
                        {s.icon === 'plan' && <ListTodo size={15} color="#ddd6fe" />}
                        <span>{s.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg, msgIdx) => (
                    <article
                      key={msg.id}
                      className={`zd-intel-msg ${
                        msg.role === 'user' ? 'zd-intel-msg--user' : 'zd-intel-msg--assistant zd-intel-glass'
                      }`}
                    >
                      {msg.role === 'assistant' && (
                        <div className="zd-intel-msg-meta">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                            {msg.intent_tag && (
                              <span className="zd-intel-intent-badge">
                                <Sparkles size={11} />
                                <span>Intent: {msg.intent_tag}</span>
                              </span>
                            )}
                            {msg.model_used && (
                              <span style={{ color: '#94a3b8' }}>
                                {msg.model_used}
                                {msg.latency_ms ? ` · ${msg.latency_ms}ms` : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {msg.role === 'user' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, maxWidth: '100%' }}>
                          {msg.attachments?.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, minWidth: 0, maxWidth: '100%' }}>
                              {msg.attachments.map((att, idx) =>
                                att.previewDataUrl ? (
                                  <img
                                    key={idx}
                                    src={att.previewDataUrl}
                                    alt={att.name}
                                    style={{
                                      maxWidth: 220,
                                      maxHeight: 160,
                                      borderRadius: 10,
                                      objectFit: 'cover',
                                      border: '1px solid rgba(255,255,255,0.18)',
                                    }}
                                  />
                                ) : (
                                  <span key={idx} className="zd-intel-cite-pill">
                                    {att.mimeType === 'application/pdf' ? (
                                      <FileText size={12} />
                                    ) : (
                                      <ImageIcon size={12} />
                                    )}
                                    <span>{att.name}</span>
                                  </span>
                                )
                              )}
                            </div>
                          )}
                          <p style={{ fontSize: '0.9rem', margin: 0 }}>{msg.content}</p>
                          <div className="zd-intel-user-actions">
                            <button
                              type="button"
                              className="zd-intel-mini-btn"
                              onClick={() => void handleCopyMessage(msg.id, msg.content)}
                              title="Copy prompt"
                            >
                              {copiedMsgId === msg.id ? (
                                <Check size={11} color="#86efac" />
                              ) : (
                                <Copy size={11} />
                              )}
                              <span>{copiedMsgId === msg.id ? 'Copied' : 'Copy'}</span>
                            </button>
                            <button
                              type="button"
                              className="zd-intel-mini-btn"
                              onClick={() => {
                                setPromptInput(msg.content);
                                textareaRef.current?.focus();
                              }}
                              title="Edit and resend prompt"
                            >
                              <Pencil size={11} />
                              <span>Edit</span>
                            </button>
                            <SaveMessageToVaultBtn
                              msgId={msg.id}
                              title={`Prompt: ${msg.content.slice(0, 80)}`}
                              contentMd={msg.content}
                              itemType="prompt"
                              tags={['intelligence', 'prompt']}
                            />
                          </div>
                        </div>
                      ) : (
                        <>
                          <MarkdownRenderer
                            content={msg.content}
                            onCodeAction={(action, code, lang) => {
                              void sendPrompt(
                                `${action.toUpperCase()} this ${lang} code concisely:\n\`\`\`${lang}\n${code}\n\`\`\``
                              );
                            }}
                          />
                          <div className="zd-intel-msg-actions" role="toolbar" aria-label="Response actions">
                            <button
                              type="button"
                              className={`zd-intel-mini-btn${copiedMsgId === msg.id ? ' is-success' : ''}`}
                              onClick={() => void handleCopyMessage(msg.id, msg.content)}
                              title="Copy full response"
                            >
                              {copiedMsgId === msg.id ? (
                                <Check size={12} color="#86efac" />
                              ) : (
                                <Copy size={12} />
                              )}
                              <span>{copiedMsgId === msg.id ? 'Copied' : 'Copy'}</span>
                            </button>

                            <button
                              type="button"
                              className="zd-intel-mini-btn"
                              disabled={isStreaming}
                              onClick={() => {
                                const prevUser = [...messages.slice(0, msgIdx)]
                                  .reverse()
                                  .find((m) => m.role === 'user');
                                if (prevUser?.content) {
                                  void sendPrompt(prevUser.content);
                                }
                              }}
                              title="Regenerate response"
                            >
                              <RotateCcw size={12} />
                              <span>Regenerate</span>
                            </button>

                            <button
                              type="button"
                              className="zd-intel-mini-btn"
                              onClick={() => {
                                if (speakingMsgId === msg.id) {
                                  stopSpeakingText();
                                  setSpeakingMsgId(null);
                                } else if (speakReplyText(msg.content)) {
                                  setSpeakingMsgId(msg.id);
                                }
                              }}
                            >
                              {speakingMsgId === msg.id ? <VolumeX size={12} /> : <Volume2 size={12} />}
                              <span>{speakingMsgId === msg.id ? 'Stop' : 'Speak'}</span>
                            </button>

                            <button
                              type="button"
                              className="zd-intel-mini-btn"
                              disabled={verifyingMsgId === msg.id}
                              onClick={() => void handleVerifyClaims(msg)}
                            >
                              {verifyingMsgId === msg.id ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <ShieldCheck size={12} />
                              )}
                              <span>
                                {verifyingMsgId === msg.id ? 'Checking...' : 'Verify'}
                              </span>
                            </button>

                            <button
                              type="button"
                              className="zd-intel-mini-btn"
                              onClick={() =>
                                downloadMarkdownFile(
                                  `zevra-reply-${msg.id.slice(0, 8)}.md`,
                                  msg.content
                                )
                              }
                              title="Download as Markdown"
                            >
                              <Download size={12} />
                              <span>.md</span>
                            </button>

                            <SaveMessageToVaultBtn
                              msgId={msg.id}
                              title={
                                threads.find((t) => t.id === activeThreadId)?.title ||
                                msg.content.split('\n')[0] ||
                                'Intelligence Response'
                              }
                              contentMd={msg.content}
                              itemType="thread"
                              tags={['intelligence', msg.model_used || modelId]}
                            />

                            <div className="zd-intel-feedback-pair">
                              <button
                                type="button"
                                className={`zd-intel-mini-btn${
                                  feedbackByMsgId[msg.id] === 'up' ? ' is-liked' : ''
                                }`}
                                aria-label="Helpful response"
                                onClick={() =>
                                  setFeedbackByMsgId((prev) => ({
                                    ...prev,
                                    [msg.id]: prev[msg.id] === 'up' ? (undefined as unknown as 'up') : 'up',
                                  }))
                                }
                              >
                                <ThumbsUp size={12} />
                              </button>
                              <button
                                type="button"
                                className={`zd-intel-mini-btn${
                                  feedbackByMsgId[msg.id] === 'down' ? ' is-disliked' : ''
                                }`}
                                aria-label="Unhelpful response"
                                onClick={() =>
                                  setFeedbackByMsgId((prev) => ({
                                    ...prev,
                                    [msg.id]: prev[msg.id] === 'down' ? (undefined as unknown as 'down') : 'down',
                                  }))
                                }
                              >
                                <ThumbsDown size={12} />
                              </button>
                            </div>
                          </div>
                        </>
                      )}

                      {msg.citations?.length > 0 && (
                        <div className="zd-intel-citations">
                          {Array.from(
                            new Map(msg.citations.map((c) => [c.label, c])).values()
                          ).map((c) =>
                            c.url ? (
                              <a
                                key={c.id}
                                href={c.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="zd-intel-cite-pill"
                                title={c.label}
                              >
                                <span>{c.label}</span>
                              </a>
                            ) : (
                              <span key={c.id} className="zd-intel-cite-pill" title={c.label}>
                                <span>{c.label}</span>
                              </span>
                            )
                          )}
                        </div>
                      )}

                      {msg.verification_report && (
                        <VerificationStrip report={msg.verification_report} />
                      )}

                      {msg.artifact && <ArtifactPreviewCard artifact={msg.artifact} />}
                    </article>
                  ))}

                  {isStreaming && (
                    <article className="zd-intel-msg zd-intel-msg--assistant zd-intel-glass">
                      <div className="zd-intel-msg-meta">
                        <span className="zd-intel-intent-badge">
                          <Loader2 size={11} className="animate-spin" />
                          <span>
                            {streamingIntent ? `Intent: ${streamingIntent}` : 'Thinking...'}
                          </span>
                        </span>
                      </div>
                      {streamingText ? (
                        <MarkdownRenderer content={streamingText} />
                      ) : (
                        <p style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                          Synthesizing response with {MODEL_CATALOG[modelId].label}...
                        </p>
                      )}
                    </article>
                  )}
                  <div ref={streamEndRef} />
                </>
              )}
            </div>

            {showJumpToLatest && messages.length > 0 && (
              <button
                type="button"
                className="zd-intel-jump-btn"
                onClick={() => {
                  streamEndRef.current?.scrollIntoView({ behavior: 'smooth' });
                  setShowJumpToLatest(false);
                }}
              >
                <ArrowDown size={13} />
                <span>Latest</span>
              </button>
            )}

            {quota.isExhausted && (
              <div
                role="alert"
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'rgba(239, 68, 68, 0.14)',
                  border: '1px solid rgba(248, 113, 113, 0.42)',
                  color: '#fecaca',
                  fontSize: '0.82rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <span>
                  Daily token limit ({quota.tokensUsed.toLocaleString()} /{' '}
                  {quota.tokenLimit.toLocaleString()}) reached. Searches are locked for 24 hours.
                </span>
                <strong style={{ whiteSpace: 'nowrap' }}>
                  Resets in {formatTimeUntilReset(quota.resetsAt)}
                </strong>
              </div>
            )}

            {errorMsg && (
              <p role="alert" style={{ color: '#fca5a5', fontSize: '0.82rem', padding: '0 4px' }}>
                {errorMsg}
              </p>
            )}

            {/* Anchored Unified Liquid Glass Composer */}
            <form
              className={`zd-intel-composer zd-intel-glass${composerExpanded ? ' is-expanded' : ''}`}
              onSubmit={(e) => {
                e.preventDefault();
                setComposerExpanded(false);
                void sendPrompt();
              }}
            >
              {(imageAttachment || pendingPdfs.length > 0) && (
                <div style={{ padding: '8px 14px 0', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {pendingPdfs.map((pdf) => (
                    <span key={pdf.id} className="zd-intel-cite-pill">
                      <FileText size={12} />
                      <span>
                        {pdf.name} ({pdf.pageCount}p)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingPdfs((prev) => prev.filter((x) => x.id !== pdf.id))
                        }
                        style={{ background: 'none', border: 0, color: '#fca5a5', cursor: 'pointer' }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {imageAttachment && (
                    <span className="zd-intel-cite-pill">
                      <ImageIcon size={12} />
                      <span>{imageAttachment.name} (Vision)</span>
                      <button
                        type="button"
                        onClick={() => setImageAttachment(null)}
                        style={{ background: 'none', border: 0, color: '#fca5a5', cursor: 'pointer' }}
                      >
                        ×
                      </button>
                    </span>
                  )}
                </div>
              )}

              <div className="zd-intel-textarea-wrap">
                <textarea
                  ref={textareaRef}
                  className="zd-intel-textarea"
                  rows={1}
                  value={promptInput}
                  onChange={(e) => {
                    setPromptInput(e.target.value);
                    syncTextareaHeight(e.currentTarget, composerExpanded);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      setComposerExpanded(false);
                      void sendPrompt();
                    }
                  }}
                  placeholder="Ask ZEVRA"
                />
                {(promptInput.length > 50 || composerExpanded) && (
                  <button
                    type="button"
                    className="zd-intel-expand-btn"
                    onClick={() => {
                      setComposerExpanded((p) => !p);
                      textareaRef.current?.focus();
                    }}
                    aria-label={composerExpanded ? 'Collapse prompt box' : 'Expand prompt box'}
                    title={composerExpanded ? 'Collapse' : 'Expand'}
                  >
                    {composerExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                  </button>
                )}
              </div>

              <div className="zd-intel-composer-bar">
                <div className="zd-intel-composer-left">
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handlePdfUpload(f);
                      e.target.value = '';
                    }}
                  />
                  <input
                    ref={imgInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageSelect(f);
                      e.target.value = '';
                    }}
                  />

                  <div ref={plusMenuRef} className="zd-intel-plus-wrap">
                    <button
                      type="button"
                      className={`zd-intel-plus-btn${plusMenuOpen ? ' is-open' : ''}`}
                      onClick={() => setPlusMenuOpen((p) => !p)}
                      aria-expanded={plusMenuOpen}
                      aria-label="Open chat tools and attachments"
                      title="Tools & Attachments"
                    >
                      <Plus size={16} />
                    </button>

                    {plusMenuOpen && (
                      <div className="zd-intel-plus-menu zd-intel-glass" role="menu">
                        <button
                          type="button"
                          className="zd-intel-plus-item"
                          onClick={() => {
                            handleNewThread();
                            setPlusMenuOpen(false);
                          }}
                        >
                          <Plus size={15} color="#f3d69b" />
                          <span>New Chat</span>
                        </button>

                        <button
                          type="button"
                          className="zd-intel-plus-item"
                          disabled={uploadingDoc}
                          onClick={() => {
                            setPlusMenuOpen(false);
                            pdfInputRef.current?.click();
                          }}
                        >
                          {uploadingDoc ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Paperclip size={15} color="#fde68a" />
                          )}
                          <span>Upload PDF (Max 4 MB)</span>
                        </button>

                        <button
                          type="button"
                          className="zd-intel-plus-item"
                          onClick={() => {
                            setPlusMenuOpen(false);
                            imgInputRef.current?.click();
                          }}
                        >
                          <ImageIcon size={15} color="#7dd3fc" />
                          <span>Upload Image</span>
                        </button>

                        <div className="zd-intel-plus-sep" />

                        <button
                          type="button"
                          className="zd-intel-plus-item"
                          onClick={() => setWebSearchEnabled((p) => !p)}
                        >
                          <Globe size={15} color={webSearchEnabled ? '#6ee7b7' : '#94a3b8'} />
                          <span style={{ flex: 1 }}>Web Search</span>
                          <span className={`zd-intel-plus-tag${webSearchEnabled ? ' is-on' : ''}`}>
                            {webSearchEnabled ? 'ON' : 'OFF'}
                          </span>
                        </button>

                        <button
                          type="button"
                          className="zd-intel-plus-item"
                          onClick={() => setMemoryEnabled((p) => !p)}
                        >
                          <Sparkles size={15} color={memoryEnabled ? '#f3d69b' : '#94a3b8'} />
                          <span style={{ flex: 1 }}>Memory</span>
                          <span className={`zd-intel-plus-tag${memoryEnabled ? ' is-on' : ''}`}>
                            {memoryEnabled ? 'ON' : 'OFF'}
                          </span>
                        </button>

                        <div className="zd-intel-plus-sep" />

                        <div className="zd-intel-plus-format">
                          <span className="zd-intel-plus-format-label">Reply Format</span>
                          <div className="zd-intel-plus-format-pills">
                            {(
                              [
                                { id: 'none', label: 'Chat' },
                                { id: 'document', label: 'Doc' },
                                { id: 'presentation', label: 'Slides' },
                              ] as const
                            ).map((fmt) => (
                              <button
                                key={fmt.id}
                                type="button"
                                className={`zd-intel-mini-btn${
                                  generateArtifact === fmt.id ? ' is-liked' : ''
                                }`}
                                onClick={() => setGenerateArtifact(fmt.id)}
                              >
                                {fmt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {webSearchEnabled && (
                    <button
                      type="button"
                      className="zd-intel-pill-btn is-active"
                      onClick={() => setWebSearchEnabled(false)}
                      title="Disable Web Search"
                    >
                      <Globe size={12} />
                      <span>Web ON ×</span>
                    </button>
                  )}

                  {generateArtifact !== 'none' && (
                    <button
                      type="button"
                      className="zd-intel-pill-btn is-active"
                      onClick={() => setGenerateArtifact('none')}
                      title="Reset to Chat Reply"
                    >
                      <FileText size={12} />
                      <span>{generateArtifact === 'document' ? 'Doc' : 'Slides'} ×</span>
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <VoiceMicButton
                    onTranscript={(t) =>
                      setPromptInput((prev) => (prev ? `${prev} ${t}` : t))
                    }
                    onError={(err) => setErrorMsg(err)}
                  />
                  {isStreaming ? (
                    <button
                      type="button"
                      className="zd-intel-pill-btn"
                      style={{ borderColor: 'rgba(248,113,113,0.5)', color: '#fecaca' }}
                      onClick={() => {
                        abortRef.current?.abort();
                        setIsStreaming(false);
                      }}
                    >
                      <Square size={11} fill="currentColor" />
                      <span>Stop</span>
                    </button>
                  ) : (
                    <button type="submit" className="zd-intel-send-btn" disabled={quota.isExhausted}>
                      <Send size={13} />
                      <span>{quota.isExhausted ? 'Locked (24h)' : 'Send'}</span>
                    </button>
                  )}
                </div>
              </div>
            </form>
          </section>
        </div>
      )}

      {activeView === 'compare' && (
        <CompareModelsPane
          responseMode={responseMode}
          selectedDocIds={selectedDocIds}
          isQuotaExhausted={quota.isExhausted}
          onQuotaUpdate={setQuota}
          onContinueWithWinner={(winPrompt, winText, winModelId) => {
            setModelId(winModelId);
            setMessages([
              {
                id: `user-${Date.now()}`,
                thread_id: activeThreadId ?? 'local',
                role: 'user',
                content: winPrompt,
                model_used: null,
                intent_tag: null,
                citations: [],
                verification_report: null,
                artifact_id: null,
                attachments: [],
                latency_ms: null,
                created_at: new Date().toISOString(),
              },
              {
                id: `win-${Date.now()}`,
                thread_id: activeThreadId ?? 'local',
                role: 'assistant',
                content: winText,
                model_used: MODEL_CATALOG[winModelId].label,
                intent_tag: 'analysis',
                citations: [],
                verification_report: null,
                artifact_id: null,
                attachments: [],
                latency_ms: null,
                created_at: new Date().toISOString(),
              },
            ]);
            setActiveView('chat');
          }}
        />
      )}

      {activeView === 'tasks' && (
        <TaskPlannerPane
          workspaceId={workspaceId}
          plans={taskPlans}
          isQuotaExhausted={quota.isExhausted}
          onQuotaUpdate={setQuota}
          onPlansChange={setTaskPlans}
          onSendOutputToChat={(output) => {
            setPromptInput(`Continue from this completed task output:\n${output.slice(0, 1200)}`);
            setActiveView('chat');
          }}
        />
      )}

      {/* Smooth Unified Slide-Over Sidebar (Context + History) */}
      <div
        className={`zd-intel-slideover-backdrop${sidebarOpen ? ' is-open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden={!sidebarOpen}
      >
        <aside
          className={`zd-intel-slideover zd-intel-glass${sidebarOpen ? ' is-open' : ''}`}
          onClick={(e) => e.stopPropagation()}
          aria-label="Workspace Context and History Sidebar"
        >
          <div className="zd-intel-slideover-head">
            <div className="zd-intel-slideover-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={sidebarTab === 'context'}
                className={`zd-intel-pill-btn${sidebarTab === 'context' ? ' is-active' : ''}`}
                onClick={() => setSidebarTab('context')}
              >
                <Sparkles size={13} />
                <span>Context</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sidebarTab === 'history'}
                className={`zd-intel-pill-btn${sidebarTab === 'history' ? ' is-active' : ''}`}
                onClick={() => setSidebarTab('history')}
              >
                <History size={13} />
                <span>History ({threads.length})</span>
              </button>
            </div>
            <button
              type="button"
              className="zd-intel-mini-btn"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              ✕
            </button>
          </div>

          <div className="zd-intel-slideover-body">
            {sidebarTab === 'context' ? (
              <ContextInspector
                documents={documents}
                selectedDocIds={selectedDocIds}
                onToggleDoc={(docId) =>
                  setSelectedDocIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(docId)) next.delete(docId);
                    else next.add(docId);
                    return next;
                  })
                }
                onAttachDoc={handleAttachDoc}
                onDeleteDoc={(docId) => void handleDeleteDoc(docId)}
                imageAttachmentName={imageAttachment?.name ?? null}
                memoryEnabled={memoryEnabled}
                onToggleMemoryEnabled={() => setMemoryEnabled((p) => !p)}
                memories={memories}
                onAddMemory={(fact) => void handleAddMemory(fact)}
                onToggleMemoryFact={(m) => void handleToggleMemoryFact(m)}
                onDeleteMemory={(id) => void handleDeleteMemory(id)}
                onLearnFromPdf={() => void handleLearnFromPdf()}
                learningFromPdf={learningFromPdf}
                webSearchEnabled={webSearchEnabled}
                onToggleWebSearch={() => setWebSearchEnabled((p) => !p)}
                activePlan={activePlan}
                onExecuteNextTaskStep={() => {
                  setSidebarOpen(false);
                  setActiveView('tasks');
                }}
                onOpenPlannerTab={() => {
                  setSidebarOpen(false);
                  setActiveView('tasks');
                }}
                hasMessages={messages.length > 0}
                vaultSaved={vaultSaved}
                onSaveChatToVault={() => void handleSaveChatToVault()}
                onExportChatMd={handleExportChatMd}
                quota={quota}
              />
            ) : (
              <HistoryPromptsDrawer
                open={sidebarOpen}
                embedded={true}
                onClose={() => setSidebarOpen(false)}
                threads={threads}
                activeThreadId={activeThreadId}
                onSelectThread={(t) => {
                  void loadThread(t);
                  setSidebarOpen(false);
                }}
                onNewThread={() => {
                  handleNewThread();
                  setSidebarOpen(false);
                }}
                onDeleteThread={(id) => void handleDeleteThread(id)}
                prompts={prompts}
                onUsePrompt={(text) => {
                  setPromptInput(text);
                  setActiveView('chat');
                  setSidebarOpen(false);
                  textareaRef.current?.focus();
                }}
                onTogglePinPrompt={(p) => void handleTogglePinPrompt(p)}
                onDeletePrompt={(id) => void handleDeletePrompt(id)}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function VerificationStrip({ report }: { report: VerificationReport }) {
  return (
    <div className="zd-intel-verify-strip">
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#6ee7b7', fontWeight: 700 }}>
        <ShieldCheck size={14} />
        <span>Claim Verification · {report.summary}</span>
      </div>
      {report.claims.map((c, idx) => (
        <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <CheckCircle2
            size={13}
            color={
              c.status === 'supported'
                ? '#34d399'
                : c.status === 'needs_context'
                  ? '#fde68a'
                  : '#f87171'
            }
            style={{ marginTop: 2, flexShrink: 0 }}
          />
          <div>
            <strong>[{c.status}]</strong> {c.claim} —{' '}
            <span style={{ color: '#94a3b8' }}>{c.evidence}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
