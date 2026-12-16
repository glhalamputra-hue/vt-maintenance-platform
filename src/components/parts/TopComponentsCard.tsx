import React from 'react';
import { ChartBarDecreasing } from 'lucide-react';
import { PartTopComponentRow } from '../../types/index.js';
import { AnimatedNumber } from '../common/PlayfulMotion.js';
import { ZzzFolderPanel, ZzzEnergyBar } from '../common/ZzzChrome.js';

interface TopComponentsCardProps {
  components: PartTopComponentRow[];
  totalQuantity: number;
  onSelectComponent: (componentName: string) => void;
}

export const TopComponentsCard: React.FC<TopComponentsCardProps> = ({
  components,
  totalQuantity,
  onSelectComponent
}) => {
  const top5 = components.slice(0, 5);
  const maxQty = Math.max(1, ...top5.map((c) => c.total_qty));
  const denominator =
    totalQuantity > 0
      ? totalQuantity
      : top5.reduce((sum, c) => sum + c.total_qty, 0);

  const top5QtySum = top5.reduce((sum, c) => sum + c.total_qty, 0);
  const top5ContributionPct =
    denominator > 0 ? (top5QtySum / denominator) * 100 : 0;

  return (
    <ZzzFolderPanel
      tabLabel="TOP 5 PARTS"
      tabAccent="volt"
      barcode="GI-CMP"
      halftone
      brackets
      className="h-full"
      bodyClassName="p-5 flex flex-col justify-between"
    >
      <div>
        {/* Header */}
        <div className="pb-3.5 border-b border-[#E2E8F0] dark:border-[#262632] mb-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-black uppercase tracking-wide text-[#0F172A] dark:text-[#F4F4F6]">
              Top 5 Components
            </h3>
            <ChartBarDecreasing className="w-4 h-4 text-[#FF5A1F] dark:text-[#D8FF00] shrink-0" />
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#9A9AA8] mt-1">Replacement quantity · PCS</p>
        </div>

        {/* Top 5 Horizontal Bar List */}
        {top5.length > 0 ? (
          <div className="space-y-3">
            {top5.map((comp, idx) => {
              const sharePct =
                denominator > 0 ? (comp.total_qty / denominator) * 100 : 0;

              const tooltipParts = [`${comp.report_count} reports`];
              if (comp.pcs_qty > 0) tooltipParts.push(`${comp.pcs_qty} PCS`);
              if (comp.set_qty > 0) tooltipParts.push(`${comp.set_qty} SET`);

              return (
                <button
                  key={`${comp.component_name}-${idx}`}
                  type="button"
                  onClick={() => onSelectComponent(comp.component_name)}
                  title={`${comp.component_name} — ${tooltipParts.join(' · ')}`}
                  className="vt-row-interactive w-full text-left group rounded-[10px] px-2 py-1 -mx-2 hover:bg-[#F0FDFA]/75 cursor-pointer"
                >
                  {/* Component Name & Quantity */}
                  <div className="flex items-baseline justify-between gap-3 mb-1.5">
                    <span className="text-xs font-semibold text-[#0F172A] group-hover:text-[#0D9488] transition-colors truncate">
                      {comp.component_name}
                    </span>
                    <span className="text-sm font-bold font-mono text-[#0F172A] tabular-nums shrink-0">
                      <AnimatedNumber value={comp.total_qty} />
                    </span>
                  </div>

                  {/* ZZZ Slanted Segmented Energy Meter */}
                  <ZzzEnergyBar
                    value={comp.total_qty}
                    maxValue={maxQty}
                    tone={idx === 0 ? 'volt' : idx === 1 ? 'orange' : 'cyan'}
                    segments={18}
                    heightClass="h-2.5"
                  />

                  {/* Right-aligned Percentage Share */}
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-[#0D9488] opacity-0 group-hover:opacity-100 transition-opacity">
                      Click for history ↗
                    </span>
                    <span className="text-[11px] font-medium font-mono text-[#64748B] tabular-nums">
                      {sharePct.toFixed(1)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="py-12 text-center text-xs text-[#64748B]">
            No component replacement data available for this filter.
          </div>
        )}
      </div>

      {/* Footer: Top 5 Contribution */}
      {top5.length > 0 && (
        <div className="pt-3.5 mt-4 border-t border-[#E2E8F0] dark:border-[#262632] flex items-center justify-between">
          <span className="text-xs font-medium text-[#64748B] dark:text-[#9A9AA8]">Top 5 contribution</span>
          <span className="text-sm font-extrabold font-mono text-[#0F172A] dark:text-[#D8FF00] tabular-nums">
            <AnimatedNumber value={top5ContributionPct} format={(v) => `${v.toFixed(1)}%`} />
          </span>
        </div>
      )}
    </ZzzFolderPanel>
  );
};

