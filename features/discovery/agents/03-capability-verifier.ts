import type { CapabilityAuditEntry, CapabilityMatchStatus, DiscoveryBlackboard } from './types';

export async function runCapabilityVerifierAgent(
  blackboard: DiscoveryBlackboard
): Promise<{ modelUsed: string; summary: string }> {
  const task = blackboard.taskUnderstanding!;
  const minPages = task.inputConstraints.minPages;
  const maxDuration = task.inputConstraints.maxDurationMinutes;
  const inputType = task.inputConstraints.fileType;
  const outputFormat = task.outputFormat;

  const audits: CapabilityAuditEntry[] = blackboard.candidates.map((item) => {
    const inputs = item.capabilities.input_formats ?? [];
    const outputs = item.capabilities.output_formats ?? [];
    const maxPages = item.free_plan_limits.max_pdf_pages;

    const matchesInputFormat = !inputType || inputs.includes(inputType);
    const matchesOutputFormat = !outputFormat || outputs.includes(outputFormat);
    const meetsPageCapacity =
      !minPages || maxPages === null || maxPages >= minPages;

    const evidenceParts: string[] = [];

    if (minPages && inputType === 'pdf') {
      if (maxPages === null) {
        evidenceParts.push('No hard page cap documented (local/self-hosted or context-bound).');
      } else if (maxPages >= minPages) {
        evidenceParts.push(`Supports up to ~${maxPages} pages (meets ${minPages}-page requirement).`);
      } else {
        evidenceParts.push(
          `Free plan capped at ${maxPages} pages — fails ${minPages}-page PDF requirement.`
        );
      }
    }

    if (maxDuration && inputType === 'audio') {
      if (item.pricing_tier === 'open_source') {
        evidenceParts.push('Unlimited local audio duration (handles 2h+ lectures).');
      } else {
        evidenceParts.push(`Cloud free-tier limit: ${item.free_plan_limits.daily_or_monthly_credits}.`);
      }
    }

    if (inputType && !matchesInputFormat) {
      evidenceParts.push(`Does not directly ingest ${inputType.toUpperCase()} files.`);
    }
    if (outputFormat && !matchesOutputFormat) {
      evidenceParts.push(
        `Outputs ${outputs.join(', ')} rather than ${outputFormat} directly.`
      );
    }

    let status: CapabilityMatchStatus = 'partial_match';
    if (!meetsPageCapacity) {
      status = 'fails_capacity';
    } else if (matchesInputFormat && matchesOutputFormat) {
      status = 'full_match';
    } else if (matchesInputFormat || matchesOutputFormat) {
      status = 'workflow_component';
    }

    if (evidenceParts.length === 0) {
      evidenceParts.push(item.free_plan_limits.summary);
    }

    return {
      slug: item.slug,
      name: item.name,
      status,
      evidence: evidenceParts.join(' '),
      matchesInputFormat,
      matchesOutputFormat,
      meetsPageCapacity,
    };
  });

  blackboard.capabilityAudits = audits;

  const fullCount = audits.filter((a) => a.status === 'full_match').length;
  const workflowCount = audits.filter((a) => a.status === 'workflow_component').length;
  const failedCount = audits.filter((a) => a.status === 'fails_capacity').length;

  return {
    modelUsed: 'deterministic-spec-engine',
    summary: `Specs audited: ${fullCount} full match, ${workflowCount} workflow components, ${failedCount} failed capacity checks.`,
  };
}
