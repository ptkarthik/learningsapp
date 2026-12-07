import { Badge } from '@devskill/ui';
import { STATUS_LABELS, type ContentStatus } from '@devskill/shared';

const TONE: Record<ContentStatus, 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'> = {
  draft: 'neutral',
  ai_generated: 'warning',
  in_review: 'info',
  verified: 'accent',
  published: 'success',
  deprecated: 'neutral',
};

export function StatusBadge({ status, className }: { status: ContentStatus; className?: string }) {
  return (
    <Badge tone={TONE[status]} className={className}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}
