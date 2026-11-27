'use client';

import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Cpu, Loader2 } from 'lucide-react';
import type { AgentId, AgentTraceStep } from '../agents/types';

export interface AgentNodeUiState {
  agentNumber: AgentId;
  shortLabel: string;
  name: string;
  status: 'idle' | 'running' | 'done';
  durationMs?: number;
  modelUsed?: string;
  summary?: string;
  tracePayload?: unknown;
}

export const INITIAL_AGENT_NODES: AgentNodeUiState[] = [
  { agentNumber: 1, shortLabel: '01 Task', name: 'Task Understanding', status: 'idle' },
  { agentNumber: 2, shortLabel: '02 Discover', name: 'Tool Discovery', status: 'idle' },
  { agentNumber: 3, shortLabel: '03 Specs', name: 'Capability Verifier', status: 'idle' },
  { agentNumber: 4, shortLabel: '04 Free Audit', name: 'Free-Plan Auditor', status: 'idle' },
  { agentNumber: 5, shortLabel: '05 Ranker', name: 'Option Ranker', status: 'idle' },
  { agentNumber: 6, shortLabel: '06 Critic', name: 'Limitation Critic', status: 'idle' },
  { agentNumber: 7, shortLabel: '07 Links', name: 'Official Link Verifier', status: 'idle' },
];

function formatModelBadge(modelUsed?: string): string {
  if (!modelUsed) return 'Standby';
  if (modelUsed.includes('3.8')) return 'Flash 3.8';
  if (modelUsed.includes('3.6')) return 'Flash 3.6';
  if (modelUsed.includes('3.5')) return 'Flash-Lite 3.5';
  if (modelUsed.includes('3.1')) return 'Flash-Lite 3.1';
  if (modelUsed.includes('verified-db')) return 'Verified DB';
  if (modelUsed.includes('whitelist')) return 'Link Grounder';
  if (modelUsed.includes('policy')) return 'Zero Fake-Free';
  if (modelUsed.includes('spec')) return 'Spec Engine';
  if (modelUsed.includes('redis')) return 'Redis Cache';
  return modelUsed;
}

interface MissionControlStripProps {
  nodes: AgentNodeUiState[];
  isRunning: boolean;
  cached?: boolean;
  totalDurationMs?: number | null;
  trace?: AgentTraceStep[];
}

export default function MissionControlStrip({
  nodes,
  isRunning,
  cached,
  totalDurationMs,
  trace,
}: MissionControlStripProps) {
  const [traceOpen, setTraceOpen] = useState(false);
  const completedCount = nodes.filter((n) => n.status === 'done').length;

  return (
    <section className="zd-disc-mission zd-glass" aria-label="7-Agent Mission Control">
      <div className="zd-disc-mission-head">
        <div className="zd-disc-mission-title">
          <Cpu size={16} color="#38bdf8" />
          <span>7-Agent Mission Control</span>
          <span className="zd-disc-chip">
            {isRunning
              ? `Running (${completedCount}/7)`
              : completedCount === 7
                ? `Completed in ${totalDurationMs ?? 0}ms${cached ? ' · Cached' : ''}`
                : 'Ready'}
          </span>
        </div>

        {(trace?.length || completedCount > 0) && (
          <button
            type="button"
            className="zd-disc-trace-toggle"
            onClick={() => setTraceOpen((prev) => !prev)}
          >
            <span>Inspect Agent Handoff Trace</span>
            {traceOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        )}
      </div>

      <div className="zd-disc-stepper">
        {nodes.map((node) => (
          <div
            key={node.agentNumber}
            className={`zd-disc-node ${node.status === 'running' ? 'is-running' : ''} ${
              node.status === 'done' ? 'is-done' : ''
            }`}
          >
            <div className="zd-disc-node-top">
              <span>{node.shortLabel}</span>
              {node.status === 'running' && <Loader2 size={13} className="animate-spin" />}
              {node.status === 'done' && <CheckCircle2 size={13} />}
            </div>
            <div className="zd-disc-node-name">{node.name}</div>
            <div className="zd-disc-node-meta">
              {node.status === 'done'
                ? `${formatModelBadge(node.modelUsed)} · ${node.durationMs ?? 0}ms`
                : node.status === 'running'
                  ? formatModelBadge(node.modelUsed)
                  : 'Idle'}
            </div>
          </div>
        ))}
      </div>

      {traceOpen && (
        <div className="zd-disc-trace-panel">
          {nodes
            .filter((n) => n.status === 'done' || n.summary)
            .map((node) => (
              <div key={node.agentNumber} className="zd-disc-trace-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong style={{ fontSize: '0.8rem', color: '#bae6fd' }}>
                    Agent 0{node.agentNumber} · {node.name}
                  </strong>
                  <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                    {node.modelUsed} ({node.durationMs ?? 0}ms)
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: '#e2e8f0' }}>{node.summary}</p>
              </div>
            ))}
        </div>
      )}
    </section>
  );
}
