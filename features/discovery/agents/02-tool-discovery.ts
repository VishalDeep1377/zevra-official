import type { DiscoveryCatalogItem } from '../types';
import type { DiscoveryBlackboard } from './types';

function scoreCandidate(
  item: DiscoveryCatalogItem,
  taskSlugs: string[],
  keywords: string[],
  inputFileType: string | null,
  outputFormat: string | null
): number {
  let score = 0;
  const itemTasks = item.capabilities.tasks ?? [];
  const inputs = item.capabilities.input_formats ?? [];
  const outputs = item.capabilities.output_formats ?? [];

  for (const slug of taskSlugs) {
    if (itemTasks.includes(slug)) score += 35;
  }

  if (inputFileType && inputs.includes(inputFileType)) {
    score += 22;
  }
  if (outputFormat && outputs.includes(outputFormat)) {
    score += 22;
  }

  const textBlob = `${item.name} ${item.category} ${item.tagline} ${itemTasks.join(' ')}`.toLowerCase();
  for (const kw of keywords) {
    if (textBlob.includes(kw.toLowerCase())) {
      score += 10;
    }
  }

  // Slight boost so popular free_trial_only items still get pulled into candidates
  // when relevant, allowing Agent 04 to visibly reject & audit them for transparency.
  if (item.pricing_tier === 'free_trial_only' && score >= 25) {
    score += 8;
  }

  return score + item.trending_score * 0.1;
}

export async function runToolDiscoveryAgent(
  blackboard: DiscoveryBlackboard
): Promise<{ modelUsed: string; summary: string }> {
  const task = blackboard.taskUnderstanding!;
  const scored = blackboard.allItems
    .map((item) => ({
      item,
      score: scoreCandidate(
        item,
        task.taskSlugs,
        task.keywords,
        task.inputConstraints.fileType,
        task.outputFormat
      ),
    }))
    .filter((entry) => entry.score > 12)
    .sort((a, b) => b.score - a.score)
    .slice(0, 14)
    .map((entry) => entry.item);

  blackboard.candidates =
    scored.length > 0 ? scored : blackboard.allItems.slice(0, 10);

  blackboard.matchingWorkflows = blackboard.allWorkflows.filter((wf) =>
    task.taskSlugs.includes(wf.task_slug)
  );

  return {
    modelUsed: `verified-db (${blackboard.catalogSource})`,
    summary: `Retrieved ${blackboard.candidates.length} catalog candidates and ${blackboard.matchingWorkflows.length} workflow template(s).`,
  };
}
