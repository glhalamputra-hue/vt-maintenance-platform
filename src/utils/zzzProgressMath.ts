export interface DualRatioResult {
  openPct: number;
  closePct: number;
  showOpenLabel: boolean;
  showCloseLabel: boolean;
  isEmpty: boolean;
}

/**
 * Pure calculation for ZZZ dual-ratio slanted segmented progress bars (OPEN vs CLOSE).
 * Guarantees percentages sum to 100 when total > 0 and safely clamps negative inputs.
 */
export function computeSegmentedRatio(open: number, close: number, total?: number): DualRatioResult {
  const safeOpen = Math.max(0, Number.isFinite(open) ? open : 0);
  const safeClose = Math.max(0, Number.isFinite(close) ? close : 0);
  const effectiveTotal =
    total !== undefined && Number.isFinite(total) ? Math.max(0, total) : safeOpen + safeClose;

  if (effectiveTotal <= 0) {
    return {
      openPct: 0,
      closePct: 0,
      showOpenLabel: false,
      showCloseLabel: false,
      isEmpty: true
    };
  }

  const rawOpenPct = Math.round((safeOpen / effectiveTotal) * 100);
  const openPct = Math.min(100, Math.max(0, rawOpenPct));
  const closePct = Math.max(0, 100 - openPct);

  return {
    openPct,
    closePct,
    showOpenLabel: openPct >= 18,
    showCloseLabel: closePct >= 18,
    isEmpty: false
  };
}

export interface SingleBarResult {
  pct: number;
  litSegments: number;
  totalSegments: number;
}

/**
 * Pure calculation for single-value ZZZ segmented energy meters.
 */
export function computeSingleBarFill(
  value: number,
  maxValue: number,
  totalSegments = 16
): SingleBarResult {
  const safeSegments = Math.max(4, Math.min(32, Math.round(totalSegments)));
  if (!Number.isFinite(value) || !Number.isFinite(maxValue) || maxValue <= 0 || value <= 0) {
    return { pct: 0, litSegments: 0, totalSegments: safeSegments };
  }

  const pct = Math.min(100, Math.max(0, Math.round((value / maxValue) * 100)));
  const litSegments = pct > 0 ? Math.max(1, Math.round((pct / 100) * safeSegments)) : 0;

  return {
    pct,
    litSegments: Math.min(safeSegments, litSegments),
    totalSegments: safeSegments
  };
}

export interface TriSegmentProgressResult {
  approvedPct: number;
  pendingPct: number;
  remainingPct: number;
  showApprovedLabel: boolean;
  showPendingLabel: boolean;
  isEmpty: boolean;
}

/**
 * Pure calculation for 3-segment ZZZ slanted target bars (Approved / Pending / Remaining).
 * Guarantees percentages stay within [0, 100] and sum cleanly without overflowing 100%.
 */
export function computeTriSegmentProgress(
  approved: number,
  pending: number,
  total: number
): TriSegmentProgressResult {
  const safeTotal = Number.isFinite(total) ? Math.max(0, total) : 0;
  if (safeTotal <= 0) {
    return {
      approvedPct: 0,
      pendingPct: 0,
      remainingPct: 100,
      showApprovedLabel: false,
      showPendingLabel: false,
      isEmpty: true
    };
  }

  const safeApproved = Math.min(safeTotal, Math.max(0, Number.isFinite(approved) ? approved : 0));
  const safePending = Math.min(
    Math.max(0, safeTotal - safeApproved),
    Math.max(0, Number.isFinite(pending) ? pending : 0)
  );

  const approvedPct = Math.round((safeApproved / safeTotal) * 1000) / 10;
  const pendingPct = Math.min(
    Math.max(0, Math.round((100 - approvedPct) * 10) / 10),
    Math.round((safePending / safeTotal) * 1000) / 10
  );
  const remainingPct = Math.max(0, Math.round((100 - approvedPct - pendingPct) * 10) / 10);

  return {
    approvedPct,
    pendingPct,
    remainingPct,
    showApprovedLabel: approvedPct >= 14,
    showPendingLabel: pendingPct >= 14,
    isEmpty: false
  };
}

