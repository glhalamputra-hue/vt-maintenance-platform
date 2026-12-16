import React from 'react';
import { ShieldCheck, Clock, XCircle, Tag } from 'lucide-react';

interface BadgeProps {
  status: 'OPEN' | 'CLOSE' | string;
  className?: string;
}

export const StatusBadge: React.FC<BadgeProps> = ({ status, className = '' }) => {
  if (status === 'OPEN') {
    return (
      <span
        style={{
          color: '#EA4A12',
          backgroundColor: '#FFF1EC',
          borderColor: '#FF9E7A'
        }}
        className={`vt-badge-open inline-flex items-center justify-center w-[64px] py-1 zzz-chamfer-sm text-xs font-bold font-mono tracking-wider border text-center ${className}`}
      >
        OPEN
      </span>
    );
  }

  if (status === 'CLOSE') {
    return (
      <span
        style={{
          color: '#15803D',
          backgroundColor: '#ECF7F0',
          borderColor: '#86EFAC'
        }}
        className={`vt-badge-closed inline-flex items-center justify-center w-[64px] py-1 zzz-chamfer-sm text-xs font-bold font-mono tracking-wider border text-center ${className}`}
      >
        CLOSE
      </span>
    );
  }

  return (
    <span className={`vt-badge-notyet inline-flex items-center justify-center w-[64px] py-1 zzz-chamfer-sm text-xs font-medium font-mono bg-[#F2F2ED] text-[#52525E] border border-[#D4D4CC] text-center ${className}`}>
      {status}
    </span>
  );
};

interface ApprovalBadgeProps {
  status?: string | null;
  className?: string;
  showIcon?: boolean;
}

export const ApprovalBadge: React.FC<ApprovalBadgeProps> = ({
  status,
  className = '',
  showIcon = true
}) => {
  if (status === 'Approved') {
    return (
      <span
        style={{
          color: '#0E7490',
          backgroundColor: '#ECFEFF',
          borderColor: '#67E8F9'
        }}
        className={`vt-badge-approved inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 zzz-chamfer-sm border ${className}`}
      >
        {showIcon && <ShieldCheck className="w-3 h-3 shrink-0" />}
        <span>Approved</span>
      </span>
    );
  }

  if (status === 'Rejected') {
    return (
      <span
        style={{
          color: '#BE123C',
          backgroundColor: '#FFF1F2',
          borderColor: '#FDA4AF'
        }}
        className={`vt-badge-rejected inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 zzz-chamfer-sm border ${className}`}
      >
        {showIcon && <XCircle className="w-3 h-3 shrink-0" />}
        <span>Rejected</span>
      </span>
    );
  }

  return (
    <span
      style={{
        color: '#B45309',
        backgroundColor: '#FFFBEB',
        borderColor: '#FCD34D'
      }}
      className={`vt-badge-pending inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2 py-0.5 zzz-chamfer-sm border ${className}`}
    >
      {showIcon && <Clock className="w-3 h-3 shrink-0" />}
      <span>Pending</span>
    </span>
  );
};

interface CoordinatorCategoryBadgeProps {
  category?: string | null;
  className?: string;
  showPending?: boolean;
}

export const CoordinatorCategoryBadge: React.FC<CoordinatorCategoryBadgeProps> = ({
  category,
  className = '',
  showPending = false
}) => {
  if (category === 'Inconvenience') {
    return (
      <span
        style={{
          color: '#EA4A12',
          backgroundColor: '#FFF1EC',
          borderColor: '#FF9E7A'
        }}
        className={`vt-badge-inconvenience inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 zzz-chamfer-sm border whitespace-nowrap ${className}`}
      >
        <Tag className="w-3 h-3 shrink-0" />
        <span>Inconvenience</span>
      </span>
    );
  }

  if (category === 'Breakdown') {
    return (
      <span
        style={{
          color: '#BE123C',
          backgroundColor: '#FFF1F2',
          borderColor: '#FDA4AF'
        }}
        className={`vt-badge-breakdown inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 zzz-chamfer-sm border whitespace-nowrap ${className}`}
      >
        <Tag className="w-3 h-3 shrink-0" />
        <span>Breakdown</span>
      </span>
    );
  }

  if (category === 'Eksternal') {
    return (
      <span
        style={{
          color: '#0284C7',
          backgroundColor: '#F0F9FF',
          borderColor: '#7DD3FC'
        }}
        className={`vt-badge-external inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 zzz-chamfer-sm border whitespace-nowrap ${className}`}
      >
        <Tag className="w-3 h-3 shrink-0" />
        <span>External</span>
      </span>
    );
  }

  if (showPending) {
    return (
      <span
        style={{
          color: '#0E0E11',
          backgroundColor: '#F7FCD0',
          borderColor: '#A3BF00'
        }}
        className={`vt-badge-needcat inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 zzz-chamfer-sm border border-dashed whitespace-nowrap ${className}`}
      >
        <span>Need Category</span>
      </span>
    );
  }

  return <span className="text-[#8E8E9E] font-mono">-</span>;
};
