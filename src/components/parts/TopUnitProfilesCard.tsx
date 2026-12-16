import React, { useState } from 'react';
import { Layers } from 'lucide-react';
import { PartDashboardSummary } from '../../types/index.js';
import { AnimatedNumber } from '../common/PlayfulMotion.js';
import { ZzzFolderPanel } from '../common/ZzzChrome.js';

type TopUnitItem = PartDashboardSummary['topUnits'][number];

interface TopUnitProfilesCardProps {
  topUnits: TopUnitItem[];
  onSelectUnit: (unitId: number, unitName: string, vendorName: string) => void;
}

const SEGMENT_STYLES = [
  { bg: 'bg-[#0D9488]', text: 'text-white' },
  { bg: 'bg-[#28B5CD]', text: 'text-white' },
  { bg: 'bg-[#9164D9]', text: 'text-white' },
  { bg: 'bg-[#E2E8F0]', text: 'text-[#1E293B]' }
];

export const TopUnitProfilesCard: React.FC<TopUnitProfilesCardProps> = ({
  topUnits,
  onSelectUnit
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const top5 = topUnits.slice(0, 5);
  const top5TotalReports = top5.reduce(
    (sum, u) => sum + (u.profile_total_reports ?? u.report_count ?? 0),
    0
  );

  return (
    <ZzzFolderPanel
      tabLabel="UNIT PROFILES"
      tabAccent="mint"
      barcode="GI-UNT"
      brackets
      className="h-full"
      bodyClassName="p-5 flex flex-col justify-between"
    >
      <div>
        {/* Header */}
        <div className="pb-3.5 border-b border-[#E2E8F0] dark:border-[#262632] mb-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#0F172A] dark:text-[#F4F4F6]">
              Top 5 Unit Profiles
            </h3>
            <Layers className="w-4 h-4 text-[#22C55E] shrink-0" />
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#9A9AA8] mt-1">Component composition · Reports</p>
        </div>

        {/* Unit Profile Rows */}
        {top5.length > 0 ? (
          <div className="space-y-2">
            {top5.map((u) => {
              const unitTotal = u.profile_total_reports ?? u.report_count ?? 0;
              const segments =
                u.component_segments && u.component_segments.length > 0
                  ? u.component_segments
                  : unitTotal > 0
                    ? [{ name: 'All Parts', count: unitTotal, pct: 100, is_others: false }]
                    : [];

              return (
                <div
                  key={u.unit_id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectUnit(u.unit_id, u.unit_name, u.vendor_name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectUnit(u.unit_id, u.unit_name, u.vendor_name);
                    }
                  }}
                  className="vt-row-interactive group flex items-center gap-3 py-1.5 px-2 -mx-2 rounded-[12px] hover:bg-[#F0FDFA]/75 cursor-pointer"
                >
                  {/* Unit Name (aligned to bar vertical center) */}
                  <div className="w-[68px] sm:w-[74px] shrink-0 pt-[10px]">
                    <span className="block text-xs font-semibold text-[#0F172A] group-hover:text-[#0D9488] transition-colors truncate">
                      {u.unit_name}
                    </span>
                  </div>

                  {/* Horizontal 100% Stacked Bar with Labels Above & % Below */}
                  <div className="flex-1 min-w-0 flex items-stretch gap-[2px]">
                    {segments.map((seg, sIdx) => {
                      const style = seg.is_others
                        ? SEGMENT_STYLES[3]
                        : SEGMENT_STYLES[Math.min(sIdx, 2)];
                      const segKey = `${u.unit_id}-${sIdx}-${seg.name}`;
                      const isHovered = hoveredKey === segKey;
                      const isFirst = sIdx === 0;
                      const isLast = sIdx === segments.length - 1;

                      return (
                        <div
                          key={segKey}
                          style={{
                            flexGrow: Math.max(seg.count, 0.01),
                            flexBasis: 0,
                            minWidth: '46px'
                          }}
                          onMouseEnter={() => setHoveredKey(segKey)}
                          onMouseLeave={() => setHoveredKey(null)}
                          className="relative flex flex-col items-center min-w-0"
                        >
                          {/* Floating Hover Tooltip */}
                          {isHovered && (
                            <div className="vt-tooltip-pop-plain pointer-events-none absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 z-20 w-max max-w-[200px] rounded-[10px] bg-[#0F172A] text-white px-2.5 py-1.5 text-[11px] shadow-lg border border-[#243242]">
                              <div className="font-bold text-[#91BDF2] truncate">
                                {u.unit_name} · {seg.name}
                              </div>
                              <div className="text-[10px] text-[#F0FDFA] tabular-nums">
                                {seg.count} reports ({seg.pct.toFixed(1)}%)
                              </div>
                              {seg.is_others && seg.details && seg.details.length > 0 && (
                                <div className="mt-1 pt-1 border-t border-white/15 space-y-0.5 text-[10px] text-[#C4D7EA]">
                                  {seg.details.slice(0, 5).map((d, di) => (
                                    <div key={di} className="flex justify-between gap-3 tabular-nums">
                                      <span className="truncate">{d.name}</span>
                                      <span className="font-semibold text-white shrink-0">{d.count}</span>
                                    </div>
                                  ))}
                                  {seg.details.length > 5 && (
                                    <div className="text-[9px] text-[#91BDF2]">
                                      +{seg.details.length - 5} more component(s)
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Component Name Above Bar */}
                          <div className="h-[26px] w-full flex items-end justify-center pb-1 px-0.5">
                            <span className="text-[10px] leading-[1.15] font-medium text-[#334155] text-center line-clamp-2 break-words">
                              {seg.name}
                            </span>
                          </div>

                          {/* Colored Bar Segment with Report Count */}
                          <div
                            style={{ animationDelay: `${sIdx * 60}ms` }}
                            className={`vt-bar-slide vt-bar-sheen w-full h-[22px] ${style.bg} ${style.text} flex items-center justify-center text-[11px] font-bold tabular-nums transition-transform duration-150 ${
                              isFirst ? 'rounded-l-[4px]' : ''
                            } ${isLast ? 'rounded-r-[4px]' : ''} ${
                              isHovered ? 'scale-y-110 brightness-110' : ''
                            }`}
                          >
                            {seg.count}
                          </div>

                          {/* Percentage Below Bar */}
                          <div className="h-[16px] w-full flex items-center justify-center mt-0.5">
                            <span className="text-[10px] font-medium text-[#64748B] tabular-nums">
                              {seg.pct.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Total Reports for Unit (aligned to bar vertical center) */}
                  <div className="w-[32px] sm:w-[36px] shrink-0 text-right pt-[10px]">
                    <span className="text-sm font-bold font-mono text-[#0F172A] tabular-nums">
                      <AnimatedNumber value={unitTotal} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-12 text-center text-xs text-[#64748B]">
            No unit profile data available for this filter.
          </div>
        )}
      </div>

      {/* Footer: Top 5 Total Reports */}
      {top5.length > 0 && (
        <div className="pt-3.5 mt-4 border-t border-[#E2E8F0] dark:border-[#262632] flex items-center justify-between">
          <span className="text-xs font-medium text-[#64748B] dark:text-[#9A9AA8]">Top 5 total reports</span>
          <span className="text-sm font-extrabold font-mono text-[#0F172A] dark:text-[#22C55E] tabular-nums">
            <AnimatedNumber value={top5TotalReports} />
          </span>
        </div>
      )}
    </ZzzFolderPanel>
  );
};
