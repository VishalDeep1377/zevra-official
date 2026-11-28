'use client';

import { useState } from 'react';
import { CheckCircle2, Circle, Loader2, Play, Plus, Send } from 'lucide-react';
import type { UserTokenQuota } from '@/lib/quota/types';
import type { IntelligenceTaskPlan, TaskPlanStep } from '../types';

interface TaskPlannerPaneProps {
  workspaceId: string;
  plans: IntelligenceTaskPlan[];
  isQuotaExhausted: boolean;
  onQuotaUpdate: (quota: UserTokenQuota) => void;
  onPlansChange: (plans: IntelligenceTaskPlan[]) => void;
  onSendOutputToChat: (text: string) => void;
}

export default function TaskPlannerPane({
  workspaceId,
  plans,
  isQuotaExhausted,
  onQuotaUpdate,
  onPlansChange,
  onSendOutputToChat,
}: TaskPlannerPaneProps) {
  const [goalInput, setGoalInput] = useState('');
  const [creating, setCreating] = useState(false);
  const [executingStepId, setExecutingStepId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const activePlan = plans[0] ?? null;

  async function handleCreatePlan() {
    if (goalInput.trim().length < 4) {
      setError('Enter a project goal (min 4 characters).');
      return;
    }
    setCreating(true);
    setError('');
    try {
      const res = await fetch('/api/intelligence/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal: goalInput.trim(), workspaceId }),
      });
      const data = (await res.json().catch(() => null)) as {
        plan?: IntelligenceTaskPlan;
        quota?: UserTokenQuota;
        error?: string;
      } | null;
      if (data?.quota) onQuotaUpdate(data.quota);
      if (!res.ok || !data?.plan) {
        setError(data?.error || 'Could not generate task plan.');
        return;
      }
      onPlansChange([data.plan, ...plans]);
      setGoalInput('');
    } catch {
      setError('Failed to create task plan.');
    } finally {
      setCreating(false);
    }
  }

  async function handleStepAction(
    plan: IntelligenceTaskPlan,
    step: TaskPlanStep,
    action: 'toggle_step' | 'execute_step'
  ) {
    if (action === 'execute_step') setExecutingStepId(step.id);
    try {
      const res = await fetch('/api/intelligence/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: plan.id,
          action,
          stepId: step.id,
          goal: plan.goal,
          steps: plan.steps,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        steps?: TaskPlanStep[];
        status?: 'active' | 'completed';
        quota?: UserTokenQuota;
        error?: string;
      } | null;
      if (data?.quota) onQuotaUpdate(data.quota);
      if (!res.ok && data?.error) {
        setError(data.error);
      }
      if (res.ok && data?.steps) {
        onPlansChange(
          plans.map((p) =>
            p.id === plan.id
              ? { ...p, steps: data.steps!, status: data.status ?? p.status }
              : p
          )
        );
      }
    } finally {
      setExecutingStepId(null);
    }
  }

  return (
    <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <form
        className="zd-intel-composer zd-intel-glass"
        onSubmit={(e) => {
          e.preventDefault();
          void handleCreatePlan();
        }}
      >
        <div style={{ display: 'flex', gap: 10, padding: '10px 14px', alignItems: 'center' }}>
          <input
            type="text"
            className="zd-intel-textarea"
            style={{ minHeight: 36, padding: 4 }}
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            placeholder="Describe a complex objective to break into executable steps..."
          />
          <button type="submit" className="zd-intel-send-btn" disabled={creating || isQuotaExhausted}>
            {creating ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            <span>
              {isQuotaExhausted ? 'Limit Reached (24h)' : creating ? 'Planning...' : 'Generate Plan'}
            </span>
          </button>
        </div>
      </form>

      {error && <p style={{ color: '#fca5a5', fontSize: '0.82rem' }}>{error}</p>}

      {activePlan ? (
        <div
          className="zd-intel-glass"
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            overflowY: 'auto',
            borderRadius: 18,
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <strong style={{ fontSize: '1rem', color: '#f8fafc' }}>{activePlan.goal}</strong>
            <span className="zd-intel-intent-badge">{activePlan.status}</span>
          </div>

          {activePlan.steps.map((step, idx) => (
            <div
              key={step.id}
              className="zd-intel-check-row"
              style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, padding: 12 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => void handleStepAction(activePlan, step, 'toggle_step')}
                  style={{
                    background: 'none',
                    border: 0,
                    color: '#f8fafc',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                  }}
                >
                  {step.status === 'done' ? (
                    <CheckCircle2 size={16} color="#34d399" />
                  ) : (
                    <Circle size={16} color="#64748b" />
                  )}
                  <span>
                    0{idx + 1} · {step.title}
                  </span>
                </button>

                <button
                  type="button"
                  className="zd-intel-pill-btn is-active"
                  disabled={executingStepId === step.id || isQuotaExhausted}
                  onClick={() => void handleStepAction(activePlan, step, 'execute_step')}
                >
                  {executingStepId === step.id ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Play size={12} />
                  )}
                  <span>{executingStepId === step.id ? 'Running...' : 'Execute Step'}</span>
                </button>
              </div>

              <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: 0 }}>{step.description}</p>

              {step.outputSummary && (
                <div
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    background: 'rgba(6,10,20,0.72)',
                    border: '1px solid rgba(52,211,153,0.3)',
                    fontSize: '0.8rem',
                    color: '#e2e8f0',
                  }}
                >
                  <div style={{ whiteSpace: 'pre-wrap' }}>{step.outputSummary}</div>
                  <button
                    type="button"
                    className="zd-intel-mini-btn"
                    style={{ marginTop: 8 }}
                    onClick={() => onSendOutputToChat(step.outputSummary!)}
                  >
                    <Send size={11} />
                    <span>Continue in Chat</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="zd-intel-glass" style={{ padding: 20, borderRadius: 18 }}>
          <p style={{ fontSize: '0.88rem', color: '#94a3b8' }}>
            No active task plans yet. Enter a goal above to break it into executable steps.
          </p>
        </div>
      )}
    </div>
  );
}
