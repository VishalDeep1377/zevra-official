import {
  BrainCircuit,
  Compass,
  GraduationCap,
  Code2,
  Sparkles,
  FlaskConical,
  Workflow,
  Users,
} from 'lucide-react';
import type { PillarKey } from '@/lib/pillars/registry';

export function PillarIcon({
  pillarKey,
  size = 18,
}: {
  pillarKey: PillarKey;
  size?: number;
}) {
  switch (pillarKey) {
    case 'intelligence':
      return <BrainCircuit size={size} aria-hidden="true" />;
    case 'discovery':
      return <Compass size={size} aria-hidden="true" />;
    case 'learning':
      return <GraduationCap size={size} aria-hidden="true" />;
    case 'development':
      return <Code2 size={size} aria-hidden="true" />;
    case 'creativity':
      return <Sparkles size={size} aria-hidden="true" />;
    case 'research':
      return <FlaskConical size={size} aria-hidden="true" />;
    case 'automation':
      return <Workflow size={size} aria-hidden="true" />;
    case 'community':
      return <Users size={size} aria-hidden="true" />;
  }
}
