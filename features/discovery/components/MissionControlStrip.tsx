'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  Link2,
  ListChecks,
  Scale,
  Search,
} from 'lucide-react';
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

function renderAgentIcon(agentNumber: AgentId) {
  switch (agentNumber) {
    case 1:
      return <ListChecks size={15} />;
    case 2:
      return <Search size={15} />;
    case 3:
      return <Database size={15} />;
    case 4:
      return <Scale size={15} />;
    case 5:
      return <Award size={15} />;
    case 6:
      return <AlertTriangle size={15} />;
    case 7:
      return <Link2 size={15} />;
  }
}

function formatModelBadge(modelUsed?: string): string {
  if (!modelUsed) return 'Standby';
  if (modelUsed.includes('3.8')) return 'Flash 3.8';
  if (modelUsed.includes('3.6')) return 'Flash 3.6';
  if (modelUsed.includes('3.5')) return 'Flash-Lite 3.5';
  if (modelUsed.includes('3.1')) return 'Flash-Lite 3.1';
  if (modelUsed.includes('verified-db')) return 'DB';
  if (modelUsed.includes('whitelist')) return 'URL Guard';
  if (modelUsed.includes('policy')) return 'Policy';
  if (modelUsed.includes('spec')) return 'Specs';
  if (modelUsed.includes('redis')) return 'Cached';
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
  const runningNode = nodes.find((n) => n.status === 'running');

  // Center-to-center beam progress across 6 inter-node segments (0..6)
  const highestActiveIndex = runningNode
    ? runningNode.agentNumber - 1
    : Math.max(0, completedCount - 1);
  const beamPercent =
    completedCount === 0 && !runningNode ? 0 : (highestActiveIndex / 6) * 100;

  return (
    <section className="zd-disc-pipeline" aria-label="7-Agent Pipeline">
      <div className="zd-disc-pipeline-head">
        <div className="zd-disc-pipeline-title">
          <Cpu
            size={16}
            color={isRunning ? '#fde68a' : '#38bdf8'}
            className={isRunning ? 'animate-spin' : undefined}
          />
          <span>7-Agent Pipeline</span>
          <span
            className={`zd-disc-status-pill ${
              completedCount === 7 ? 'zd-disc-status-pill--done' : ''
            }`}
          >
            {isRunning
              ? `Synthesizing ${completedCount}/7`
              : completedCount === 7
                ? `Completed in ${((totalDurationMs ?? 0) / 1000).toFixed(1)}s`
                : 'Ready'}
          </span>
          {cached && completedCount === 7 && (
            <span className="zd-disc-status-pill">Cached</span>
          )}
        </div>

        {(trace?.length || completedCount > 0) && (
          <button
            type="button"
            className="zd-disc-trace-btn"
            onClick={() => setTraceOpen((prev) => !prev)}
          >
            <span>Inspect Trace</span>
            {traceOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        )}
      </div>

      <div className="zd-disc-stepper-scroll">
        <div className="zd-disc-stepper">
          <div className="zd-disc-track" aria-hidden="true">
            <div className="zd-disc-beam" style={{ width: `${beamPercent}%` }} />
          </div>

          {nodes.map((node) => (
            <div
              key={node.agentNumber}
              className={`zd-disc-node ${node.status === 'running' ? 'is-running' : ''} ${
                node.status === 'done' ? 'is-done' : ''
              }`}
            >
              <div className="zd-disc-node-orb">
                {node.status === 'done' ? (
                  <Check size={16} strokeWidth={2.5} />
                ) : (
                  renderAgentIcon(node.agentNumber)
                )}
              </div>

              <div className="zd-disc-node-copy">
                <div className="zd-disc-node-label">{node.shortLabel}</div>

                <div className="zd-disc-node-caption">
                  {node.status === 'done'
                    ? `${node.durationMs ?? 0}ms · ${formatModelBadge(node.modelUsed)}`
                    : node.status === 'running'
                      ? formatModelBadge(node.modelUsed)
                      : 'Idle'}
                </div>
              </div>

              {node.summary && (
                <div className="zd-disc-node-tooltip" role="tooltip">
                  <strong style={{ color: '#fde68a', display: 'block', marginBottom: 3 }}>
                    {node.name}
                  </strong>
                  {node.summary}
                </div>
              )}
            </div>
          ))}
        </div>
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
