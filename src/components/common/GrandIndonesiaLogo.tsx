import React, { useState } from 'react';
import { Camera, ChevronLeft, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useLogo } from '../../context/LogoContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { MagneticScatterText } from './MagneticScatterText.js';

interface GrandIndonesiaLogoProps {
  variant?: 'sidebar' | 'header' | 'login' | 'icon';
  className?: string;
  subtitle?: string;
  editable?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  accentTheme?: 'blue' | 'purple' | 'yellow' | 'crimson' | 'emerald';
}

export const GrandIndonesiaLogo: React.FC<GrandIndonesiaLogoProps> = ({
  variant = 'sidebar',
  className = '',
  subtitle,
  editable = true,
  isCollapsed = false,
  onToggleCollapse
}) => {
  const { logoUrl, openLogoModal } = useLogo();
  const { user } = useAuth();
  const canEdit = editable && (user?.role === 'Admin' || user?.role === 'Coordinator');
  const [isHovered, setIsHovered] = useState(false);

  // ZZZ Signature Dark GI Monogram — Asphalt Charcoal, Volt Lime & Safety Orange
  const defaultVector = (sizeClass = 'w-full h-full') => {
    return (
      <svg viewBox="0 0 100 100" className={sizeClass} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" rx="14" fill="#121217" />
        <path d="M 74 0 L 100 0 L 100 26 Z" fill="#D8FF00" />
        <path
          d="M 50 20 C 31 20 21 30 21 47 L 21 55 C 21 72 32 82 50 82 C 68 82 79 72 79 55 L 79 48 L 53 48 L 53 57 L 68 57 C 67 66 60 72 50 72 C 38 72 32 63 32 54 L 32 47 C 32 36 39 29 50 29 C 60 29 66 34 68 41 L 78 38 C 76 26 66 20 50 20 Z"
          fill="#F4F4F6"
        />
        <rect x="46" y="34" width="8" height="33" rx="1.5" fill="#D8FF00" />
        <path d="M 40 25 L 50 15 L 60 25 Z" fill="#FF5A1F" />
      </svg>
    );
  };

  if (variant === 'icon') {
    return (
      <div className={`relative flex items-center justify-center shrink-0 group ${className}`}>
        <div className="w-10 h-10 rounded-[10px] overflow-hidden bg-[#121217] p-1 border-2 border-[#2D2D38] flex items-center justify-center">
          {logoUrl ? (
            <img src={logoUrl} alt="Grand Indonesia Logo" className="w-full h-full object-contain" />
          ) : (
            defaultVector()
          )}
        </div>
        {canEdit && (
          <button
            onClick={openLogoModal}
            title="Change logo"
            className="absolute -top-1 -right-1 bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt p-1 rounded-md border border-[#0E0E11] shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Camera className="w-2.5 h-2.5" />
          </button>
        )}
      </div>
    );
  }

  if (variant === 'header') {
    return (
      <div className={`flex items-center gap-3 group relative ${className}`}>
        <div className="w-9 h-9 rounded-[10px] overflow-hidden shrink-0 border-2 border-[#2D2D38] bg-[#121217] p-1 flex items-center justify-center">
          {logoUrl ? (
            <img src={logoUrl} alt="Grand Indonesia Logo" className="w-full h-full object-contain" />
          ) : (
            defaultVector()
          )}
        </div>
        <div className="leading-tight">
          <div className="font-display font-extrabold text-[14px] tracking-wide text-[#0E0E11] dark:text-[#F4F4F6]">
            GRAND INDONESIA
          </div>
          <p className="text-[11px] font-medium text-[#52525E] dark:text-[#9A9AA8]">
            {subtitle || 'Vertical Transit Ops'}
          </p>
        </div>
      </div>
    );
  }

  if (variant === 'login') {
    return (
      <div className={`text-center ${className}`}>
        <div className="relative inline-flex items-center justify-center mb-4 group">
          <div className="relative w-20 h-20 rounded-[14px] bg-[#121217] p-1.5 border-2 border-[#D8FF00] zzz-shadow flex items-center justify-center overflow-hidden transition-transform duration-200 group-hover:-translate-y-1 group-hover:-rotate-2">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Grand Indonesia"
                className="w-full h-full object-contain"
              />
            ) : (
              defaultVector()
            )}
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={openLogoModal}
              className="absolute -bottom-1 -right-1 bg-[#D8FF00] text-[#0E0E11] zzz-ink-on-volt text-[11px] font-bold px-2 py-0.5 rounded-md border border-[#0E0E11] shadow-sm flex items-center gap-1 transition-all"
              title="Change logo"
            >
              <Camera className="w-3 h-3" />
              <span>Change</span>
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <MagneticScatterText
            text="GRAND INDONESIA"
            as="h1"
            className="font-display text-[30px] sm:text-[34px] font-black tracking-tight text-[#0E0E11] dark:text-[#F4F4F6] leading-none"
          />
          <p className="text-[12px] font-mono font-semibold text-[#52525E] dark:text-[#9A9AA8] tracking-wide">
            Vertical Transit Engineering &amp; Maintenance Platform
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full flex items-center ${
        isCollapsed ? 'justify-center' : 'justify-between'
      } ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        role={onToggleCollapse ? 'button' : undefined}
        tabIndex={onToggleCollapse ? 0 : undefined}
        onClick={onToggleCollapse}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && onToggleCollapse) {
            e.preventDefault();
            onToggleCollapse();
          }
        }}
        className={`flex items-center gap-2.5 select-none cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF00] rounded-[10px] p-1 transition-colors ${
          isCollapsed ? 'justify-center mx-auto' : ''
        }`}
        title={onToggleCollapse ? (isCollapsed ? 'Expand sidebar' : 'Collapse sidebar') : undefined}
        aria-label={onToggleCollapse ? (isCollapsed ? 'Expand sidebar' : 'Collapse sidebar') : 'Grand Indonesia'}
      >
        <div className="relative w-10 h-10 rounded-[10px] overflow-hidden shrink-0 border-2 border-[#D8FF00]/70 bg-[#121217] p-0.5 flex items-center justify-center transition-transform duration-150 group-hover:scale-105 group-hover:-rotate-2">
          {logoUrl ? (
            <img src={logoUrl} alt="Grand Indonesia" className="w-full h-full object-contain" />
          ) : (
            defaultVector()
          )}

          {onToggleCollapse && (
            <div
              className={`absolute inset-0 bg-[#0E0E11]/90 text-[#D8FF00] flex items-center justify-center rounded-[8px] transition-opacity duration-150 ${
                isHovered ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {isCollapsed ? (
                <ChevronsRight className="w-5 h-5" />
              ) : (
                <ChevronsLeft className="w-5 h-5" />
              )}
            </div>
          )}
        </div>

        {!isCollapsed && (
          <div className="overflow-hidden flex flex-col justify-center leading-tight text-left min-w-0 pr-1">
            <span className="font-display font-black text-[14px] tracking-tight whitespace-nowrap truncate text-[#0E0E11] dark:text-[#F4F4F6]">
              GRAND INDONESIA
            </span>
            <span className="text-[11px] font-mono font-semibold whitespace-nowrap truncate text-[#52525E] dark:text-[#D8FF00]">
              {subtitle || 'Vertical Transit Ops'}
            </span>
          </div>
        )}
      </div>

      {!isCollapsed && onToggleCollapse && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse();
          }}
          className="p-1.5 rounded-[8px] transition-colors lg:flex hidden items-center justify-center shrink-0 cursor-pointer text-[#52525E] dark:text-[#9A9AA8] hover:text-[#0E0E11] dark:hover:text-[#D8FF00] hover:bg-[#EAEAE2] dark:hover:bg-[#1E1E26] border border-transparent hover:border-[#2D2D38]"
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
