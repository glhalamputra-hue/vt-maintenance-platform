import React, { ReactNode } from 'react';
import {
  computeSegmentedRatio,
  computeSingleBarFill,
  computeTriSegmentProgress
} from '../../utils/zzzProgressMath';

/**
 * Precision L-shaped corner registration brackets reminiscent of ZZZ HUD viewports.
 */
export const ZzzCornerBrackets: React.FC<{
  colorClass?: string;
  size?: 'sm' | 'md';
  className?: string;
}> = ({ colorClass = 'border-[#D8FF00]/60', size = 'sm', className = '' }) => {
  const dim = size === 'md' ? 'w-3 h-3' : 'w-2 h-2';
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-1.5 z-20 ${className}`}>
      <span className={`absolute top-0 left-0 ${dim} border-t-2 border-l-2 ${colorClass}`} />
      <span className={`absolute top-0 right-0 ${dim} border-t-2 border-r-2 ${colorClass}`} />
      <span className={`absolute bottom-0 left-0 ${dim} border-b-2 border-l-2 ${colorClass}`} />
      <span className={`absolute bottom-0 right-0 ${dim} border-b-2 border-r-2 ${colorClass}`} />
    </div>
  );
};

/**
 * Crisp inline SVG technical barcode strip for ZZZ panel shoulders & modals.
 */
export const ZzzBarcode: React.FC<{
  code?: string;
  compact?: boolean;
  tone?: 'muted' | 'volt' | 'ink';
  className?: string;
}> = ({ code, compact = false, tone = 'muted', className = '' }) => {
  const bars = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1, 2];
  const color =
    tone === 'volt'
      ? 'text-[#D8FF00]'
      : tone === 'ink'
      ? 'text-[#0E0E11]'
      : 'text-[#52525E] dark:text-[#6E6E80]';

  let cursor = 0;
  return (
    <div
      aria-hidden="true"
      className={`inline-flex items-center gap-1.5 select-none pointer-events-none ${color} ${className}`}
    >
      <svg
        width={compact ? 42 : 56}
        height={compact ? 11 : 14}
        viewBox="0 0 42 14"
        fill="currentColor"
        className="shrink-0 opacity-85"
      >
        {bars.map((w, i) => {
          const x = cursor;
          cursor += w + 1;
          return <rect key={i} x={x} y={0} width={w} height={14} rx={0.4} />;
        })}
      </svg>
      {code && (
        <span className="font-mono text-[9px] font-bold tracking-widest uppercase opacity-80">
          {code}
        </span>
      )}
    </div>
  );
};

/**
 * Tilted ZZZ street-tech vinyl sticker tag with stark 2px dark border & hard offset shadow.
 */
export const ZzzSticker: React.FC<{
  label: string;
  tone?: 'volt' | 'orange' | 'dark' | 'mint' | 'crimson';
  tilt?: 'left' | 'right' | 'flat';
  className?: string;
}> = ({ label, tone = 'volt', tilt = 'right', className = '' }) => {
  const toneClasses = {
    volt: 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt border-[#0E0E11]',
    orange: 'bg-[#FF5A1F] text-[#0E0E11] border-[#0E0E11]',
    dark: 'bg-[#1C1C24] text-[#D8FF00] zzz-volt-on-ink border-[#D8FF00]',
    mint: 'bg-[#22C55E] text-[#0E0E11] border-[#0E0E11]',
    crimson: 'bg-[#F43F5E] text-white border-[#0E0E11]'
  }[tone];

  const tiltClass =
    tilt === 'left' ? '-rotate-2' : tilt === 'right' ? 'rotate-2' : 'rotate-0';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 font-display text-[10px] font-black tracking-wider uppercase border-2 shadow-[2px_2px_0px_#000000] leading-none whitespace-nowrap select-none ${toneClasses} ${tiltClass} ${className}`}
    >
      {label}
    </span>
  );
};

/**
 * Compact angled hazard chevron strip accent for panel shoulders and modals.
 */
export const ZzzHazardBar: React.FC<{
  tone?: 'volt' | 'orange';
  className?: string;
}> = ({ tone = 'volt', className = '' }) => (
  <span
    aria-hidden="true"
    className={`inline-block shrink-0 ${
      tone === 'orange' ? 'zzz-hazard-stripe-orange' : 'zzz-hazard-stripe'
    } border border-[#0E0E11] ${className}`}
  />
);

export interface ZzzFolderPanelProps {
  tabLabel: string;
  tabAccent?: 'volt' | 'orange' | 'dark' | 'mint';
  barcode?: string;
  sticker?: { label: string; tone?: 'volt' | 'orange' | 'dark' | 'mint' | 'crimson' };
  rightSlot?: ReactNode;
  scanlines?: boolean;
  halftone?: boolean;
  brackets?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

/**
 * Signature ZZZ Notched Folder-Tab Container:
 * - Protruding chamfered folder tab welded onto the top-left lip
 * - Technical barcode + hazard chevron strip along the top-right shoulder
 * - Double-layered chamfered outer body with crisp border + hard comic drop-shadow
 * - Clean matte interior canvas so charts, metrics, and tables stay crisp & legible
 */
export const ZzzFolderPanel: React.FC<ZzzFolderPanelProps> = ({
  tabLabel,
  tabAccent = 'volt',
  barcode,
  sticker,
  rightSlot,
  scanlines = false,
  halftone = false,
  brackets = true,
  className = '',
  bodyClassName = 'p-4 sm:p-5',
  children
}) => {
  const tabTone = {
    volt: 'bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt',
    orange: 'bg-[#FF5A1F] text-[#0E0E11]',
    dark: 'bg-[#262632] text-[#F4F4F6]',
    mint: 'bg-[#22C55E] text-[#0E0E11]'
  }[tabAccent];

  const borderTone = {
    volt: 'bg-[#1C1C22] dark:bg-[#2F2F3D]',
    orange: 'bg-[#1C1C22] dark:bg-[#FF5A1F]/45',
    dark: 'bg-[#1C1C22] dark:bg-[#2F2F3D]',
    mint: 'bg-[#1C1C22] dark:bg-[#22C55E]/40'
  }[tabAccent];

  const bracketTone = {
    volt: 'border-[#D8FF00]/45',
    orange: 'border-[#FF5A1F]/45',
    dark: 'border-[#9A9AA8]/35',
    mint: 'border-[#22C55E]/45'
  }[tabAccent];

  return (
    <div className={`relative flex flex-col ${className}`}>
      {/* Protruding Top Folder Tab Row */}
      <div className="flex items-end justify-between gap-2 px-0.5 relative z-10">
        <div className="flex items-end gap-2 min-w-0">
          <div
            className={`zzz-folder-tab inline-flex items-center gap-2 pl-3.5 pr-6 py-1.5 font-display text-[11px] font-black tracking-wider uppercase border-t-2 border-l-2 border-[#0E0E11] ${tabTone} -mb-[2px] shrink-0`}
          >
            <span className="w-1.5 h-3 bg-[#0E0E11]/80 -skew-x-12 inline-block shrink-0" aria-hidden="true" />
            <span className="truncate">{tabLabel}</span>
          </div>
          <ZzzHazardBar
            tone={tabAccent === 'orange' ? 'orange' : 'volt'}
            className="hidden sm:inline-block w-14 h-2.5 mb-1.5 opacity-90"
          />
        </div>

        <div className="flex items-center gap-2.5 pb-1.5 pr-1 shrink-0">
          {barcode && <ZzzBarcode code={barcode} compact className="hidden md:inline-flex" />}
          {sticker && <ZzzSticker label={sticker.label} tone={sticker.tone} tilt="right" />}
          {rightSlot}
        </div>
      </div>

      {/* Double-Layered Chamfered Body with Real Angled Border + Offset Polygon Hard Shadow */}
      <div className="relative flex-1 flex flex-col">
        <div
          aria-hidden="true"
          className="zzz-chamfer-panel pointer-events-none absolute inset-0 translate-x-[5px] translate-y-[5px] bg-black/90"
        />
        <div className={`relative z-10 zzz-chamfer-panel p-[2px] flex-1 flex flex-col ${borderTone}`}>
          <div
            className={`zzz-chamfer-panel-inner relative flex-1 flex flex-col bg-white dark:bg-[#16161B] overflow-hidden ${bodyClassName}`}
          >
            {halftone && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 w-36 h-24 zzz-halftone-corner opacity-70"
              />
            )}
            {scanlines && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 zzz-crt-scanlines opacity-50"
              />
            )}
            {brackets && <ZzzCornerBrackets colorClass={bracketTone} size="sm" />}
            <div className="relative z-10 flex-1 flex flex-col">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface ZzzTacticalCardProps {
  variant?: 'default' | 'volt' | 'orange' | 'mint';
  layered?: boolean;
  halftone?: boolean;
  diagonalCorner?: boolean;
  brackets?: boolean;
  interactive?: boolean;
  onClick?: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  role?: string;
  tabIndex?: number;
  title?: string;
  className?: string;
  innerClassName?: string;
  children: ReactNode;
}

/**
 * Asymmetric Chamfered Tactical Card (with optional Layered Backing Plate):
 * Gives cards genuine ZZZ clipped corners, visible angled borders, comic offset backing,
 * halftone/diagonal corner accents, and crisp tactile hover/press physics.
 */
export const ZzzTacticalCard: React.FC<ZzzTacticalCardProps> = ({
  variant = 'default',
  layered = false,
  halftone = false,
  diagonalCorner = true,
  brackets = false,
  interactive = false,
  onClick,
  onKeyDown,
  role,
  tabIndex,
  title,
  className = '',
  innerClassName = 'p-4',
  children
}) => {
  const borderBg = {
    default: 'bg-[#1C1C22] dark:bg-[#2F2F3D] group-hover:bg-[#D8FF00]',
    volt: 'bg-[#0E0E11]',
    orange: 'bg-[#1C1C22] dark:bg-[#FF5A1F]/70 group-hover:bg-[#FF5A1F]',
    mint: 'bg-[#1C1C22] dark:bg-[#22C55E]/60 group-hover:bg-[#22C55E]'
  }[variant];

  const surfaceBg = {
    default: 'bg-white dark:bg-[#16161B]',
    volt: 'bg-[#D8FF00] group-hover:bg-[#E5FF4D] zzz-ink-on-volt',
    orange: 'bg-white dark:bg-[#16161B]',
    mint: 'bg-white dark:bg-[#16161B]'
  }[variant];

  const backingBg = {
    default: 'bg-[#D8FF00]/80 dark:bg-[#2A2A36] group-hover:bg-[#D8FF00]',
    volt: 'bg-[#FF5A1F] group-hover:bg-[#FF5A1F]',
    orange: 'bg-[#FF5A1F]/75',
    mint: 'bg-[#22C55E]/70'
  }[variant];

  const bracketColor = {
    default: 'border-[#D8FF00]/45',
    volt: 'border-[#0E0E11]/40',
    orange: 'border-[#FF5A1F]/55',
    mint: 'border-[#22C55E]/55'
  }[variant];

  return (
    <div
      role={role}
      tabIndex={tabIndex}
      title={title}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={`group relative ${interactive ? 'cursor-pointer select-none zzz-tactical-press' : ''} ${className}`}
    >
      {/* Offset Comic / Cartridge Backing Plate */}
      <div
        aria-hidden="true"
        className={`zzz-chamfer-card pointer-events-none absolute inset-0 transition-transform duration-150 ${
          layered
            ? `translate-x-[5px] translate-y-[5px] ${
                interactive
                  ? 'group-hover:translate-x-[6px] group-hover:translate-y-[6px] group-active:translate-x-[2px] group-active:translate-y-[2px]'
                  : ''
              } ${backingBg}`
            : 'translate-x-[3px] translate-y-[3px] bg-black/85'
        }`}
      />

      {/* Main Clipped Chamfer Frame */}
      <div className="relative h-full">
        <div className={`zzz-chamfer-card p-[2px] h-full transition-colors duration-150 ${borderBg}`}>
          <div
            className={`zzz-chamfer-card-inner relative h-full overflow-hidden flex flex-col justify-between transition-colors duration-150 ${surfaceBg} ${innerClassName}`}
          >
            {/* Optional Halftone Ben-Day Corner Texture */}
            {halftone && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 right-0 w-28 h-24 ${
                  variant === 'volt' ? 'zzz-halftone-corner-dark opacity-30' : 'zzz-halftone-corner opacity-65'
                }`}
              />
            )}

            {/* Optional Crisp Diagonal Corner Slash */}
            {diagonalCorner && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-0 right-0 w-10 h-10 ${
                  variant === 'volt'
                    ? 'zzz-diagonal-accent-ink opacity-25'
                    : variant === 'orange'
                    ? 'zzz-diagonal-accent-orange opacity-45'
                    : variant === 'mint'
                    ? 'zzz-diagonal-accent-mint opacity-40'
                    : 'zzz-diagonal-accent-volt opacity-35'
                }`}
              />
            )}

            {brackets && <ZzzCornerBrackets colorClass={bracketColor} size="sm" />}
            <div className="relative z-10 h-full flex flex-col justify-between">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface ZzzSegmentedRatioBarProps {
  open: number;
  close: number;
  total: number;
  heightClass?: string;
}

/**
 * ZZZ Slanted Segmented Dual-Ratio Energy Bar (Safety Orange OPEN vs Mint CLOSE)
 * Uses -skew-x-[16deg] container + segmented divider mask + counter-skewed upright labels.
 */
export const ZzzSegmentedRatioBar: React.FC<ZzzSegmentedRatioBarProps> = ({
  open,
  close,
  total,
  heightClass = 'h-5'
}) => {
  const { openPct, closePct, showOpenLabel, showCloseLabel, isEmpty } = computeSegmentedRatio(
    open,
    close,
    total
  );

  return (
    <div className="px-1">
      <div
        className={`w-full ${heightClass} -skew-x-[16deg] bg-[#14141A] border-2 border-[#2D2D38] overflow-hidden flex relative shadow-[2px_2px_0px_#000000]`}
      >
        {isEmpty ? (
          <div className="w-full h-full flex items-center justify-center">
            <span className="skew-x-[16deg] text-[10px] font-mono font-bold text-[#9A9AA8]">
              0 Reports
            </span>
          </div>
        ) : (
          <>
            {openPct > 0 && (
              <div
                style={{ width: `${openPct}%` }}
                className="vt-bar-slide h-full bg-[#FF5A1F] flex items-center justify-center relative overflow-hidden transition-all duration-500 select-none"
                title={`OPEN: ${open} (${openPct}%)`}
              >
                <div aria-hidden="true" className="absolute inset-0 zzz-bar-segments pointer-events-none" />
                {showOpenLabel && (
                  <span className="skew-x-[16deg] relative z-10 text-[#0E0E11] text-[10px] font-mono font-black leading-none">
                    {openPct}%
                  </span>
                )}
              </div>
            )}
            {closePct > 0 && (
              <div
                style={{ width: `${closePct}%`, animationDelay: '70ms' }}
                className="vt-bar-slide h-full bg-[#22C55E] flex items-center justify-center relative overflow-hidden transition-all duration-500 select-none"
                title={`CLOSE: ${close} (${closePct}%)`}
              >
                <div aria-hidden="true" className="absolute inset-0 zzz-bar-segments pointer-events-none" />
                {showCloseLabel && (
                  <span className="skew-x-[16deg] relative z-10 text-[#0E0E11] text-[10px] font-mono font-black leading-none">
                    {closePct}%
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export interface ZzzEnergyBarProps {
  value: number;
  maxValue: number;
  tone?: 'volt' | 'orange' | 'cyan' | 'amber' | 'mint' | 'crimson';
  segments?: number;
  heightClass?: string;
}

/**
 * ZZZ Slanted Segmented Energy Meter for Aging, Area Distribution, and Resolution Ratio.
 */
export const ZzzEnergyBar: React.FC<ZzzEnergyBarProps> = ({
  value,
  maxValue,
  tone = 'volt',
  segments = 16,
  heightClass = 'h-2.5'
}) => {
  const { litSegments, totalSegments } = computeSingleBarFill(value, maxValue, segments);

  const litClass = {
    volt: 'bg-[#D8FF00]',
    orange: 'bg-[#FF5A1F]',
    cyan: 'bg-[#38BDF8]',
    amber: 'bg-[#F59E0B]',
    mint: 'bg-[#22C55E]',
    crimson: 'bg-[#F43F5E]'
  }[tone];

  return (
    <div className="px-0.5">
      <div className={`w-full ${heightClass} flex items-stretch gap-[3px] -skew-x-[18deg]`}>
        {Array.from({ length: totalSegments }).map((_, idx) => {
          const isLit = idx < litSegments;
          return (
            <span
              key={idx}
              className={`flex-1 transition-all duration-300 ${
                isLit
                  ? `${litClass} shadow-[0_0_6px_rgba(0,0,0,0.35)]`
                  : 'bg-[#D4D4CC]/60 dark:bg-[#252530]'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};

export interface ZzzSlantedTargetBarProps {
  approved: number;
  pending: number;
  total: number;
  heightClass?: string;
  showLabels?: boolean;
}

/**
 * ZZZ 3-Segment Slanted Target Progress Bar (Approved Mint / Pending Safety Orange / Remaining Track).
 * Used across Maintenance Monthly Target and Area Coverage panels.
 */
export const ZzzSlantedTargetBar: React.FC<ZzzSlantedTargetBarProps> = ({
  approved,
  pending,
  total,
  heightClass = 'h-5',
  showLabels = true
}) => {
  const { approvedPct, pendingPct, showApprovedLabel, showPendingLabel, isEmpty } =
    computeTriSegmentProgress(approved, pending, total);

  return (
    <div className="px-1">
      <div
        className={`w-full ${heightClass} -skew-x-[16deg] bg-[#E5E5DC] dark:bg-[#14141A] border-2 border-[#1C1C22] dark:border-[#2D2D38] overflow-hidden flex relative shadow-[2px_2px_0px_#000000]`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 zzz-bar-segments pointer-events-none opacity-45"
        />
        {isEmpty ? (
          <div className="w-full h-full flex items-center justify-center relative z-10">
            <span className="skew-x-[16deg] text-[10px] font-mono font-bold text-[#52525E] dark:text-[#9A9AA8]">
              0 Units
            </span>
          </div>
        ) : (
          <>
            {approvedPct > 0 && (
              <div
                style={{ width: `${approvedPct}%` }}
                className="vt-bar-slide h-full bg-[#22C55E] flex items-center justify-center relative overflow-hidden transition-all duration-500 select-none"
                title={`Approved: ${approved} (${Math.round(approvedPct)}%)`}
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-0 zzz-bar-segments pointer-events-none"
                />
                {showLabels && showApprovedLabel && (
                  <span className="skew-x-[16deg] relative z-10 text-[#0E0E11] text-[10px] font-mono font-black leading-none">
                    {Math.round(approvedPct)}%
                  </span>
                )}
              </div>
            )}
            {pendingPct > 0 && (
              <div
                style={{ width: `${pendingPct}%`, animationDelay: '75ms' }}
                className="vt-bar-slide h-full bg-[#FF5A1F] flex items-center justify-center relative overflow-hidden transition-all duration-500 select-none"
                title={`Pending Approval: ${pending} (${Math.round(pendingPct)}%)`}
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-0 zzz-bar-segments pointer-events-none"
                />
                {showLabels && showPendingLabel && (
                  <span className="skew-x-[16deg] relative z-10 text-[#0E0E11] text-[10px] font-mono font-black leading-none">
                    {Math.round(pendingPct)}%
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
