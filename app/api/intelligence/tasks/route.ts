import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { generateWithFreeTierRouter } from '@/features/intelligence/services/model-router';
import {
  ensureUserProfile,
  logIntelligenceActivityNonFatal,
  normalizeWorkspaceUuid,
} from '@/features/intelligence/services/repository';
import type { IntelligenceTaskPlan, TaskPlanStep } from '@/features/intelligence/types';
import {
  assertQuotaAvailable,
  consumeQuotaTokens,
  estimateTokensFromChars,
  formatTimeUntilReset,
} from '@/lib/quota/user-token-quota';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const CreatePlanSchema = z.object({
  goal: z.string().trim().min(4).max(400),
  workspaceId: z.string().optional().nullable(),
});

const GeneratedStepsSchema = z.object({
  steps: z
    .array(
      z.object({
        title: z.string().min(3).max(90),
        description: z.string().min(6).max(260),
      })
    )
    .min(3)
    .max(6),
});

const PatchPlanSchema = z.object({
  id: z.string(),
  action: z.enum(['toggle_step', 'execute_step']),
  stepId: z.string(),
  goal: z.string().optional(),
  steps: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string(),
        status: z.enum(['pending', 'in_progress', 'done']),
        outputSummary: z.string().optional(),
      })
    )
    .optional(),
});

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { data, error } = await supabase
    .from('intelligence_task_plans')
    .select('*')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(15);

  if (error) {
    return NextResponse.json({ plans: [], migrated: false });
  }

  return NextResponse.json({ plans: data ?? [], migrated: true });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = CreatePlanSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a project goal (min 4 chars).' }, { status: 400 });
  }

  const quotaCheck = await assertQuotaAvailable(user);
  if (!quotaCheck.allowed) {
    return NextResponse.json(
      {
        error: `Daily token limit (${quotaCheck.quota.tokenLimit.toLocaleString()}) reached. Resets in ${formatTimeUntilReset(quotaCheck.quota.resetsAt)}.`,
        quota: quotaCheck.quota,
      },
      { status: 429 }
    );
  }

  let steps: TaskPlanStep[] = [
    {
      id: 'step-1',
      title: 'Define Scope & Constraints',
      description: `Clarify core deliverables, constraints, and acceptance criteria for: ${parsed.data.goal}`,
      status: 'pending',
    },
    {
      id: 'step-2',
      title: 'Design Architecture & Data Flow',
      description: 'Outline components, schema, and API interfaces.',
      status: 'pending',
    },
    {
      id: 'step-3',
      title: 'Implement Core Modules',
      description: 'Build the primary functional components with validation and error handling.',
      status: 'pending',
    },
    {
      id: 'step-4',
      title: 'Verify & Ship',
      description: 'Run tests, typechecks, and production readiness checks.',
      status: 'pending',
    },
  ];

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const model = process.env.GEMINI_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite';
      const res = await ai.models.generateContent({
        model,
        contents: `Break down this objective into 4 to 5 actionable execution steps: "${parsed.data.goal}"`,
        config: {
          systemInstruction: 'Return crisp, sequential engineering/project steps.',
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseJsonSchema: z.toJSONSchema(GeneratedStepsSchema) as Record<string, unknown>,
        },
      });
      if (res.text) {
        const validated = GeneratedStepsSchema.safeParse(JSON.parse(res.text));
        if (validated.success) {
          steps = validated.data.steps.map((s, idx) => ({
            id: `step-${idx + 1}`,
            title: s.title,
            description: s.description,
            status: 'pending',
          }));
        }
      }
    } catch {
      // Keep deterministic fallback steps
    }
  }

  const safeWs = normalizeWorkspaceUuid(parsed.data.workspaceId);
  await ensureUserProfile(user);
  const { data: row, error } = await supabase
    .from('intelligence_task_plans')
    .insert({
      user_id: user.id,
      workspace_id: safeWs,
      goal: parsed.data.goal,
      steps,
      status: 'active',
    })
    .select('*')
    .maybeSingle();

  const plan: IntelligenceTaskPlan = row
    ? (row as IntelligenceTaskPlan)
    : {
        id: `local-plan-${Date.now()}`,
        thread_id: null,
        goal: parsed.data.goal,
        steps,
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

  if (!error) {
    await logIntelligenceActivityNonFatal({
      userId: user.id,
      workspaceId: safeWs,
      action: 'intelligence_task_plan_created',
      metadata: { goal: parsed.data.goal.slice(0, 120), steps: steps.length },
    });
  }

  const updatedQuota = await consumeQuotaTokens(
    user,
    estimateTokensFromChars(parsed.data.goal.length + JSON.stringify(steps).length)
  );

  return NextResponse.json({ plan, quota: updatedQuota.quota }, { status: 201 });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = PatchPlanSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid task update.' }, { status: 400 });
  }

  let currentSteps: TaskPlanStep[] = parsed.data.steps ?? [];
  let goal = parsed.data.goal ?? '';

  if (!parsed.data.id.startsWith('local-')) {
    const { data: existing } = await supabase
      .from('intelligence_task_plans')
      .select('goal, steps')
      .eq('id', parsed.data.id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing) {
      goal = String(existing.goal);
      currentSteps = existing.steps as TaskPlanStep[];
    }
  }

  const targetStep = currentSteps.find((s) => s.id === parsed.data.stepId);
  if (!targetStep) {
    return NextResponse.json({ error: 'Step not found.' }, { status: 404 });
  }

  if (parsed.data.action === 'toggle_step') {
    currentSteps = currentSteps.map((s) =>
      s.id === parsed.data.stepId
        ? { ...s, status: s.status === 'done' ? 'pending' : 'done' }
        : s
    );
  } else {
    const quotaCheck = await assertQuotaAvailable(user);
    if (!quotaCheck.allowed) {
      return NextResponse.json(
        {
          error: `Daily token limit (${quotaCheck.quota.tokenLimit.toLocaleString()}) reached. Resets in ${formatTimeUntilReset(quotaCheck.quota.resetsAt)}.`,
          quota: quotaCheck.quota,
        },
        { status: 429 }
      );
    }

    const result = await generateWithFreeTierRouter({
      selectedModel: 'gemini-flash-lite',
      systemInstruction:
        'Execute the requested project step concisely with concrete deliverables, code snippets, or checklists.',
      messages: [
        {
          role: 'user',
          content: `Project Goal: ${goal}\nCurrent Step: ${targetStep.title}\nDetails: ${targetStep.description}`,
        },
      ],
      signal: request.signal,
    });

    currentSteps = currentSteps.map((s) =>
      s.id === parsed.data.stepId
        ? { ...s, status: 'done', outputSummary: result.text }
        : s
    );
  }

  const allDone = currentSteps.length > 0 && currentSteps.every((s) => s.status === 'done');
  const nextStatus = allDone ? 'completed' : 'active';

  if (!parsed.data.id.startsWith('local-')) {
    try {
      await supabase
        .from('intelligence_task_plans')
        .update({
          steps: currentSteps,
          status: nextStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', parsed.data.id)
        .eq('user_id', user.id);
    } catch {
      // Non-fatal
    }
  }

  const updatedQuota =
    parsed.data.action === 'execute_step'
      ? (
          await consumeQuotaTokens(
            user,
            estimateTokensFromChars(
              goal.length +
                targetStep.description.length +
                (currentSteps.find((s) => s.id === parsed.data.stepId)?.outputSummary?.length ?? 0)
            )
          )
        ).quota
      : undefined;

  return NextResponse.json({
    steps: currentSteps,
    status: nextStatus,
    ...(updatedQuota ? { quota: updatedQuota } : {}),
  });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const id = new URL(request.url).searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing plan id.' }, { status: 400 });
  }

  await supabase
    .from('intelligence_task_plans')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  return NextResponse.json({ ok: true, id });
}
