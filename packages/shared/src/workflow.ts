/**
 * Content review state machine (docs/02-architecture.md §4.2).
 *
 *   draft ──submit──▶ in_review ──approve──▶ verified ──publish──▶ published ──(newer publish)──▶ deprecated
 *   ai_generated ─────────────────approve──▶ verified
 *   in_review | ai_generated | verified ──request_changes──▶ draft
 *
 * Rules:
 *  - Only admins edit and submit content; reviewers, admins and super admins approve.
 *  - Nobody approves a revision they wrote (four-eyes). AI-written revisions have no human author,
 *    but the person who imported or generated them is recorded as `submittedBy` and cannot approve them either.
 *  - Publishing needs admin and an approved (`verified`) revision.
 */
import type { ContentStatus } from './content.js';
import type { Role } from './constants.js';

export const REVIEW_ACTIONS = ['submit', 'approve', 'request_changes', 'publish'] as const;
export type ReviewAction = (typeof REVIEW_ACTIONS)[number];

export interface WorkflowActor {
  id: string;
  roles: readonly Role[];
}
export interface WorkflowRevision {
  status: ContentStatus;
  authorId: string | null;
  submittedBy: string | null;
}

export type TransitionResult =
  | { ok: true; to: ContentStatus }
  | { ok: false; reason: 'invalid_state' | 'forbidden' | 'own_revision'; message: string };

const isAdmin = (a: WorkflowActor) => a.roles.includes('admin') || a.roles.includes('super_admin');
const isReviewer = (a: WorkflowActor) => isAdmin(a) || a.roles.includes('reviewer');

const FROM: Record<ReviewAction, readonly ContentStatus[]> = {
  submit: ['draft'],
  approve: ['in_review', 'ai_generated'],
  request_changes: ['in_review', 'ai_generated', 'verified'],
  publish: ['verified'],
};
const TO: Record<ReviewAction, ContentStatus> = {
  submit: 'in_review',
  approve: 'verified',
  request_changes: 'draft',
  publish: 'published',
};

export function transition(
  rev: WorkflowRevision,
  action: ReviewAction,
  actor: WorkflowActor,
): TransitionResult {
  if (!FROM[action].includes(rev.status)) {
    return {
      ok: false,
      reason: 'invalid_state',
      message: `Cannot ${action.replace('_', ' ')} a revision that is ${rev.status.replace('_', ' ')}.`,
    };
  }
  const allowed = action === 'approve' || action === 'request_changes' ? isReviewer(actor) : isAdmin(actor);
  if (!allowed) {
    return {
      ok: false,
      reason: 'forbidden',
      message: `Your role cannot ${action.replace('_', ' ')} content.`,
    };
  }
  if (action === 'approve' && (rev.authorId === actor.id || rev.submittedBy === actor.id)) {
    return {
      ok: false,
      reason: 'own_revision',
      message: 'You wrote or submitted this revision, so someone else has to approve it.',
    };
  }
  return { ok: true, to: TO[action] };
}

/** Statuses that count as an open (unpublished, editable-by-new-revision) revision. */
export const OPEN_STATUSES: readonly ContentStatus[] = ['draft', 'ai_generated', 'in_review', 'verified'];
