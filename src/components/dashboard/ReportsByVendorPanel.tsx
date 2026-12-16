import React from 'react';
import { AnimatedNumber } from '../common/PlayfulMotion.js';
import { ZzzTacticalCard, ZzzSegmentedRatioBar } from '../common/ZzzChrome.js';

interface VendorData {
  name: string;
  unit_type: string;
  total: number;
  open: number;
  close: number;
  elevatorCount?: number;
  escalatorCount?: number;
}

export interface SelectedVendorInfo {
  key: string;
  name: string;
  unit_type: string;
  total: number;
  open: number;
  close: number;
  elevatorCount?: number;
  escalatorCount?: number;
  vendorIds: number[];
}

interface ReportsByVendorPanelProps {
  vendorGroups?: {
    vertex: VendorData;
    apex: VendorData;
    kinetix: VendorData;
  };
  vendorSummary?: Array<{
    vendor_id: number;
    vendor_name: string;
    unit_type: string;
    total: number;
    open: number;
    close: number;
  }>;
  onSelectVendor?: (vendor: SelectedVendorInfo) => void;
}

export const ReportsByVendorPanel: React.FC<ReportsByVendorPanelProps> = ({
  vendorGroups,
  vendorSummary = [],
  onSelectVendor
}) => {
  const vertex: VendorData = vendorGroups?.vertex || {
    name: 'VERTEX',
    unit_type: 'Elevator',
    total: 0,
    open: 0,
    close: 0,
    elevatorCount: 0,
    escalatorCount: 0
  };

  const apex: VendorData = vendorGroups?.apex || {
    name: 'APEXLIFT',
    unit_type: 'Elevator',
    total: 0,
    open: 0,
    close: 0,
    elevatorCount: 0,
    escalatorCount: 0
  };

  const kinetix: VendorData = vendorGroups?.kinetix || {
    name: 'KINETIX',
    unit_type: 'Elevator & Escalator',
    total: 0,
    open: 0,
    close: 0,
    elevatorCount: 0,
    escalatorCount: 0
  };

  if (!vendorGroups && vendorSummary.length > 0) {
    for (const v of vendorSummary) {
      const vName = (v.vendor_name || '').toUpperCase();
      if (vName.includes('VERTEX')) {
        vertex.total += v.total;
        vertex.open += v.open;
        vertex.close += v.close;
        if (v.unit_type === 'Elevator') vertex.elevatorCount = (vertex.elevatorCount || 0) + v.total;
        else vertex.escalatorCount = (vertex.escalatorCount || 0) + v.total;
      } else if (vName.includes('APEX')) {
        apex.total += v.total;
        apex.open += v.open;
        apex.close += v.close;
        if (v.unit_type === 'Elevator') apex.elevatorCount = (apex.elevatorCount || 0) + v.total;
        else apex.escalatorCount = (apex.escalatorCount || 0) + v.total;
      } else if (vName.includes('KINETIX')) {
        kinetix.total += v.total;
        kinetix.open += v.open;
        kinetix.close += v.close;
        if (v.unit_type === 'Elevator') {
          kinetix.elevatorCount = (kinetix.elevatorCount || 0) + v.total;
        } else {
          kinetix.escalatorCount = (kinetix.escalatorCount || 0) + v.total;
        }
      }
    }
  }

  return (
    <div className="h-full flex flex-col justify-between gap-3">
      {/* Top row: Vertex & ApexLift (Asymmetric Chamfered Tactical Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <ZzzTacticalCard
          variant="default"
          interactive
          diagonalCorner
          role="button"
          tabIndex={0}
          onClick={() =>
            onSelectVendor?.({
              key: 'vertex',
              name: vertex.name,
              unit_type: vertex.unit_type,
              total: vertex.total,
              open: vertex.open,
              close: vertex.close,
              elevatorCount: vertex.elevatorCount,
              escalatorCount: vertex.escalatorCount,
              vendorIds: [2]
            })
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectVendor?.({
                key: 'vertex',
                name: vertex.name,
                unit_type: vertex.unit_type,
                total: vertex.total,
                open: vertex.open,
                close: vertex.close,
                elevatorCount: vertex.elevatorCount,
                escalatorCount: vertex.escalatorCount,
                vendorIds: [2]
              });
            }
          }}
          title="Click to view Vertex ticket details"
          innerClassName="p-3 sm:p-3.5 !bg-[#F2F2ED] dark:!bg-[#0F0F14]"
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 -skew-x-12 bg-[#38BDF8] shrink-0" />
                <span className="font-display font-black text-[14px] text-[#0E0E11] dark:text-[#F4F4F6] group-hover:text-[#EA4A12] dark:group-hover:text-[#D8FF00] transition-colors">
                  {vertex.name}
                </span>
                <span className="text-[10px] font-mono text-[#EA4A12] dark:text-[#D8FF00] opacity-0 group-hover:opacity-100 transition-opacity font-bold">
                  · Detail ↗
                </span>
              </div>
              <span className="text-[10px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8]">
                {vertex.unit_type}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] font-mono">
                OPEN: <strong className="text-[#EA4A12] dark:text-[#FF5A1F] ml-0.5"><AnimatedNumber value={vertex.open} /></strong>
              </span>
              <span className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] font-mono">
                CLOSE: <strong className="text-[#15803D] dark:text-[#4ADE80] ml-0.5"><AnimatedNumber value={vertex.close} /></strong>
              </span>
            </div>

            <ZzzSegmentedRatioBar open={vertex.open} close={vertex.close} total={vertex.total} />
          </div>

          <div className="mt-2.5 pt-2 border-t border-[#D4D4CC] dark:border-[#25252F] flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8] group-hover:text-[#0E0E11] dark:group-hover:text-[#D8FF00] transition-colors">
              TOTAL
            </span>
            <span className="text-[13px] font-black font-mono text-[#0E0E11] dark:text-[#F4F4F6] tabular-nums">
              <AnimatedNumber value={vertex.total} />
            </span>
          </div>
        </ZzzTacticalCard>

        <ZzzTacticalCard
          variant="orange"
          interactive
          diagonalCorner
          role="button"
          tabIndex={0}
          onClick={() =>
            onSelectVendor?.({
              key: 'apex',
              name: apex.name,
              unit_type: apex.unit_type,
              total: apex.total,
              open: apex.open,
              close: apex.close,
              elevatorCount: apex.elevatorCount,
              escalatorCount: apex.escalatorCount,
              vendorIds: [1]
            })
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectVendor?.({
                key: 'apex',
                name: apex.name,
                unit_type: apex.unit_type,
                total: apex.total,
                open: apex.open,
                close: apex.close,
                elevatorCount: apex.elevatorCount,
                escalatorCount: apex.escalatorCount,
                vendorIds: [1]
              });
            }
          }}
          title="Click to view ApexLift ticket details"
          innerClassName="p-3 sm:p-3.5 !bg-[#F2F2ED] dark:!bg-[#0F0F14]"
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 -skew-x-12 bg-[#FF5A1F] shrink-0" />
                <span className="font-display font-black text-[14px] text-[#0E0E11] dark:text-[#F4F4F6] group-hover:text-[#EA4A12] dark:group-hover:text-[#D8FF00] transition-colors">
                  {apex.name}
                </span>
                <span className="text-[10px] font-mono text-[#EA4A12] dark:text-[#D8FF00] opacity-0 group-hover:opacity-100 transition-opacity font-bold">
                  · Detail ↗
                </span>
              </div>
              <span className="text-[10px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8]">
                {apex.unit_type}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] font-mono">
                OPEN: <strong className="text-[#EA4A12] dark:text-[#FF5A1F] ml-0.5"><AnimatedNumber value={apex.open} /></strong>
              </span>
              <span className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] font-mono">
                CLOSE: <strong className="text-[#15803D] dark:text-[#4ADE80] ml-0.5"><AnimatedNumber value={apex.close} /></strong>
              </span>
            </div>

            <ZzzSegmentedRatioBar open={apex.open} close={apex.close} total={apex.total} />
          </div>

          <div className="mt-2.5 pt-2 border-t border-[#D4D4CC] dark:border-[#25252F] flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8] group-hover:text-[#0E0E11] dark:group-hover:text-[#D8FF00] transition-colors">
              TOTAL
            </span>
            <span className="text-[13px] font-black font-mono text-[#0E0E11] dark:text-[#F4F4F6] tabular-nums">
              <AnimatedNumber value={apex.total} />
            </span>
          </div>
        </ZzzTacticalCard>
      </div>

      {/* Bottom row: Kinetix spanning full width */}
      <ZzzTacticalCard
        variant="default"
        interactive
        halftone
        diagonalCorner
        role="button"
        tabIndex={0}
        onClick={() =>
          onSelectVendor?.({
            key: 'kinetix',
            name: kinetix.name,
            unit_type: kinetix.unit_type,
            total: kinetix.total,
            open: kinetix.open,
            close: kinetix.close,
            elevatorCount: kinetix.elevatorCount,
            escalatorCount: kinetix.escalatorCount,
            vendorIds: [3, 4]
          })
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectVendor?.({
              key: 'kinetix',
              name: kinetix.name,
              unit_type: kinetix.unit_type,
              total: kinetix.total,
              open: kinetix.open,
              close: kinetix.close,
              elevatorCount: kinetix.elevatorCount,
              escalatorCount: kinetix.escalatorCount,
              vendorIds: [3, 4]
            });
          }
        }}
        title="Click to view Kinetix ticket details"
        innerClassName="p-3 sm:p-3.5 !bg-[#F2F2ED] dark:!bg-[#0F0F14]"
      >
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 -skew-x-12 bg-[#D8FF00] shrink-0" />
              <span className="font-display font-black text-[14px] text-[#0E0E11] dark:text-[#F4F4F6] group-hover:text-[#EA4A12] dark:group-hover:text-[#D8FF00] transition-colors">
                {kinetix.name}
              </span>
              <span className="text-[10px] font-mono text-[#EA4A12] dark:text-[#D8FF00] opacity-0 group-hover:opacity-100 transition-opacity font-bold">
                · Detail ↗
              </span>
            </div>

            <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8]">
              <span>
                Elevator: <strong className="text-[#0E0E11] dark:text-[#F4F4F6]"><AnimatedNumber value={kinetix.elevatorCount ?? 0} /></strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Escalator: <strong className="text-[#0E0E11] dark:text-[#F4F4F6]"><AnimatedNumber value={kinetix.escalatorCount ?? 0} /></strong>
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] font-mono">
              OPEN: <strong className="text-[#EA4A12] dark:text-[#FF5A1F] ml-0.5"><AnimatedNumber value={kinetix.open} /></strong>
            </span>
            <span className="text-[11px] text-[#52525E] dark:text-[#9A9AA8] font-mono">
              CLOSE: <strong className="text-[#15803D] dark:text-[#4ADE80] ml-0.5"><AnimatedNumber value={kinetix.close} /></strong>
            </span>
          </div>

          <ZzzSegmentedRatioBar open={kinetix.open} close={kinetix.close} total={kinetix.total} />
        </div>

        <div className="mt-2.5 pt-2 border-t border-[#D4D4CC] dark:border-[#25252F] flex items-center justify-between">
          <span className="text-[11px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8] group-hover:text-[#0E0E11] dark:group-hover:text-[#D8FF00] transition-colors">
            TOTAL
          </span>
          <span className="text-[13px] font-black font-mono text-[#0E0E11] dark:text-[#F4F4F6] tabular-nums">
            <AnimatedNumber value={kinetix.total} />
          </span>
        </div>
      </ZzzTacticalCard>
    </div>
  );
};
