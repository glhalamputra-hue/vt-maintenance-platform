import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronUp, Search, Check, X, Plus, Wrench } from 'lucide-react';
import { ComponentItem } from '../../types/index.js';

export interface HandledComponentItem {
  id: string;
  name: string;
  quantity: number | string;
  unit: 'PCS' | 'SET';
}

interface MultiComponentDropdownProps {
  components: ComponentItem[];
  value: HandledComponentItem[];
  onChange: (items: HandledComponentItem[]) => void;
  isNoReplacement?: boolean;
  onToggleNoReplacement?: (noReplacement: boolean) => void;
  label?: string;
  required?: boolean;
  isManualInputOnly?: boolean;
  allowNoReplacement?: boolean;
  accentColor?: 'blue' | 'purple' | 'amber' | 'yellow';
  placeholder?: string;
}

export const MultiComponentDropdown: React.FC<MultiComponentDropdownProps> = ({
  components,
  value,
  onChange,
  isNoReplacement = false,
  onToggleNoReplacement,
  label = 'Handled Component(s)',
  required = false,
  isManualInputOnly = false,
  allowNoReplacement = true,
  accentColor = 'blue',
  placeholder = '-- Select component(s) from Master Data or add manually --'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [customInput, setCustomInput] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Unified VT's System Color References
  const accentText = 'text-[#0F766E]';
  const accentIconText = 'text-[#0F766E]';
  const accentBg = 'bg-[#0F766E]';
  const accentBtnText = 'text-white';
  const accentHoverBg = 'hover:bg-[#115E59]';
  const accentBorderSoft = 'border-[#E2E8F0] hover:border-[#0F766E]';
  const accentFocusBorder = 'focus:border-[#0D9488]';
  const accentActiveItem = 'bg-[#F0FDFA] text-[#0F172A] font-bold';
  const accentActiveCheck = 'bg-[#0F766E] border-[#0F766E] text-white';
  const borderNeutral = 'border-[#E2E8F0]';
  const surfaceNeutral = 'bg-[#F8FAFC]';
  const textPrimary = 'text-[#0F172A]';
  const textMuted = 'text-[#64748B]';

  const effectiveNoReplacement = allowNoReplacement ? isNoReplacement : false;

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const masterList = components.filter((c) => c.name && c.name.toUpperCase() !== 'N/A');

  const filteredMaster = masterList.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  const isChecked = (name: string) => {
    return value.some((item) => item.name.toLowerCase() === name.toLowerCase());
  };

  const handleToggle = (name: string) => {
    if (allowNoReplacement && isNoReplacement && onToggleNoReplacement) {
      onToggleNoReplacement(false);
    }
    const exists = value.find((item) => item.name.toLowerCase() === name.toLowerCase());
    if (exists) {
      const next = value.filter((item) => item.name.toLowerCase() !== name.toLowerCase());
      onChange(next);
      if (allowNoReplacement && next.length === 0 && onToggleNoReplacement) {
        onToggleNoReplacement(true);
      }
    } else {
      const newItem: HandledComponentItem = {
        id: Math.random().toString(36).substring(2, 9),
        name: name.trim(),
        quantity: 1,
        unit: 'PCS'
      };
      onChange([...value, newItem]);
    }
  };

  const handleAddCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (allowNoReplacement && isNoReplacement && onToggleNoReplacement) {
      onToggleNoReplacement(false);
    }
    const already = value.find((item) => item.name.toLowerCase() === trimmed.toLowerCase());
    if (!already) {
      const newItem: HandledComponentItem = {
        id: Math.random().toString(36).substring(2, 9),
        name: trimmed,
        quantity: 1,
        unit: 'PCS'
      };
      onChange([...value, newItem]);
    }
    setCustomInput('');
  };

  const handleUpdateQty = (id: string, qty: string) => {
    const num = Math.max(1, parseInt(qty, 10) || 1);
    onChange(value.map((item) => (item.id === id ? { ...item, quantity: num } : item)));
  };

  const handleUpdateUnit = (id: string, unit: 'PCS' | 'SET') => {
    onChange(value.map((item) => (item.id === id ? { ...item, unit } : item)));
  };

  const handleRemove = (id: string) => {
    const next = value.filter((item) => item.id !== id);
    onChange(next);
    if (allowNoReplacement && next.length === 0 && onToggleNoReplacement) {
      onToggleNoReplacement(true);
    }
  };

  return (
    <div className="space-y-2.5" ref={dropdownRef}>
      {/* Header with Title and optional N/A checkbox */}
      {(label || (allowNoReplacement && onToggleNoReplacement)) && (
        <div className="flex items-center justify-between">
          {label ? (
            <label className={`block text-xs font-semibold ${textPrimary}`}>
              {label} {required && <span className="text-red-500">*</span>}
            </label>
          ) : (
            <span />
          )}
          {allowNoReplacement && onToggleNoReplacement && (
            <label className={`inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold ${textMuted} hover:${textPrimary}`}>
              <input
                type="checkbox"
                checked={isNoReplacement}
                onChange={(e) => {
                  onToggleNoReplacement(e.target.checked);
                  if (e.target.checked) {
                    onChange([]);
                  }
                }}
                className={`rounded ${borderNeutral} ${accentText} cursor-pointer`}
              />
              <span>N/A (No Replacement)</span>
            </label>
          )}
        </div>
      )}

      {!effectiveNoReplacement ? (
        <div className="space-y-2">
          {isManualInputOnly ? (
            /* Manual Input Only Bar */
            <div className={`bg-white border ${borderNeutral} rounded-[12px] p-2.5 shadow-2xs space-y-2`}>
              <div className={`flex items-center gap-1.5 text-xs ${textPrimary} font-semibold`}>
                <Wrench className={`w-4 h-4 ${accentIconText} shrink-0`} />
                <span>Enter Replacement Component Manually:</span>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustom();
                    }
                  }}
                  placeholder="Type component name (e.g., Door Motor, PCB, Rope)..."
                  className={`flex-1 text-xs px-3.5 py-2 ${surfaceNeutral} border ${borderNeutral} rounded-[10px] focus:outline-none ${accentFocusBorder} ${textPrimary}`}
                />
                <button
                  type="button"
                  onClick={() => handleAddCustom()}
                  className={`px-4 py-2 ${accentBg} ${accentHoverBg} ${accentBtnText} text-xs font-bold rounded-[10px] transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          ) : (
            /* Main Dropdown Button Trigger */
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`w-full text-left text-xs px-3.5 py-2.5 bg-white border ${accentBorderSoft} rounded-[12px] shadow-2xs focus:outline-none flex items-center justify-between cursor-pointer transition-all`}
              >
                <div className="flex items-center gap-2 overflow-hidden mr-2">
                  <Wrench className={`w-4 h-4 ${accentIconText} shrink-0`} />
                  {value.length > 0 ? (
                    <span className={`font-semibold ${textPrimary} truncate`}>
                      {value.length} Component(s) Selected:{' '}
                      <span className={accentText}>
                        {value.map((v) => v.name).join(', ')}
                      </span>
                    </span>
                  ) : (
                    <span className={textMuted}>
                      {placeholder}
                    </span>
                  )}
                </div>
                <div className={`flex items-center gap-1 ${textMuted} shrink-0`}>
                  <span className={`text-[10px] font-bold ${surfaceNeutral} px-2 py-0.5 rounded-full border ${borderNeutral} tabular-nums`}>
                    {value.length} Selected
                  </span>
                  {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </button>

              {/* Dropdown Menu Overlay */}
              {isOpen && (
                <div className={`absolute z-50 left-0 right-0 mt-1.5 bg-white border ${borderNeutral} rounded-[14px] shadow-xl p-2.5 space-y-2 max-h-[320px] flex flex-col`}>
                  {/* Search Bar inside Dropdown */}
                  <div className="relative">
                    <Search className={`w-3.5 h-3.5 ${textMuted} absolute left-2.5 top-2.5`} />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search component name..."
                      className={`w-full text-xs pl-8 pr-3 py-1.5 ${surfaceNeutral} border ${borderNeutral} rounded-[8px] focus:outline-none ${accentFocusBorder} ${textPrimary}`}
                      onClick={(e) => e.stopPropagation()}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className={`absolute right-2.5 top-2 ${textMuted} hover:${textPrimary}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Checkbox Options List */}
                  <div className="overflow-y-auto space-y-1 pr-1 flex-1 max-h-[180px]">
                    {filteredMaster.length > 0 ? (
                      filteredMaster.map((c) => {
                        const active = isChecked(c.name);
                        return (
                          <div
                            key={c.id}
                            onClick={() => handleToggle(c.name)}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-[8px] text-xs cursor-pointer select-none transition-colors ${
                              active
                                ? accentActiveItem
                                : `hover:bg-[#F0FDFA] ${textPrimary}`
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <div
                                className={`w-4 h-4 rounded-[4px] border flex items-center justify-center transition-colors ${
                                  active ? accentActiveCheck : `${borderNeutral} bg-white`
                                }`}
                              >
                                {active && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                              <span>{c.name}</span>
                            </div>
                            {active && (
                              <span className={`text-[10px] font-semibold ${accentText} uppercase tracking-wide`}>
                                Selected
                              </span>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className={`text-center py-2 text-xs ${textMuted}`}>
                        Component "{searchQuery}" not found in master list. Type below to add manually.
                      </div>
                    )}
                  </div>

                  {/* Add Custom Component inside Dropdown */}
                  <div className={`pt-2 border-t ${borderNeutral} flex items-center gap-1.5`}>
                    <input
                      type="text"
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustom();
                        }
                      }}
                      placeholder="+ Add custom component (if not listed)..."
                      className={`flex-1 text-xs px-2.5 py-1.5 ${surfaceNeutral} border ${borderNeutral} rounded-[8px] focus:outline-none ${accentFocusBorder} ${textPrimary}`}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <button
                      type="button"
                      onClick={() => handleAddCustom()}
                      className={`px-3 py-1.5 ${accentBg} ${accentHoverBg} ${accentBtnText} text-xs font-bold rounded-[8px] transition-colors flex items-center gap-1 shrink-0 cursor-pointer`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* List of Chosen Components with Quantity Replaced & Unit (PCS / SET) */}
          {value.length > 0 ? (
            <div className={`${surfaceNeutral} border ${borderNeutral} rounded-[14px] p-3 space-y-2`}>
              <div className={`flex items-center justify-between text-[11px] font-bold ${textPrimary} uppercase tracking-wide border-b ${borderNeutral} pb-1.5`}>
                <span>REPLACED COMPONENTS ({value.length})</span>
              </div>

              <div className="space-y-2">
                {value.map((item) => (
                  <div
                    key={item.id}
                    className={`bg-white border ${borderNeutral} rounded-[10px] p-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 shadow-2xs`}
                  >
                    {/* Component Name */}
                    <div className="flex items-center gap-2 min-w-[140px] flex-1">
                      <div className={`w-2 h-2 rounded-full ${accentBg}`} />
                      <span className={`text-xs font-bold ${textPrimary}`}>{item.name}</span>
                    </div>

                    {/* Quantity Replaced & Unit Inputs */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1">
                        <label className={`text-[11px] font-semibold ${textMuted}`}>
                          Qty:
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="9999"
                          value={item.quantity}
                          onChange={(e) => handleUpdateQty(item.id, e.target.value)}
                          className={`w-16 text-xs px-2 py-1 ${surfaceNeutral} border ${borderNeutral} rounded-[8px] text-center font-bold font-mono tabular-nums ${textPrimary} focus:outline-none ${accentFocusBorder}`}
                        />
                      </div>

                      {/* Unit Selector: PCS or SET */}
                      <div className="flex items-center gap-1">
                        <label className={`text-[11px] font-semibold ${textMuted}`}>
                          Unit:
                        </label>
                        <select
                          value={item.unit}
                          onChange={(e) =>
                            handleUpdateUnit(item.id, e.target.value as 'PCS' | 'SET')
                          }
                          className={`text-xs px-2.5 py-1 ${surfaceNeutral} border ${borderNeutral} rounded-[8px] font-bold ${accentText} focus:outline-none ${accentFocusBorder} cursor-pointer`}
                        >
                          <option value="PCS">PCS</option>
                          <option value="SET">SET</option>
                        </select>
                      </div>

                      {/* Remove Button */}
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        className={`p-1 ${textMuted} hover:text-red-500 hover:bg-red-50 rounded-[6px] transition-colors cursor-pointer`}
                        title={`Remove ${item.name}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className={`text-[11px] ${textMuted} bg-[#F8FAFC] border border-dashed ${borderNeutral} rounded-[10px] p-2.5 text-center`}>
              Select one or more components from the dropdown above, or enter a component name manually.
            </div>
          )}
        </div>
      ) : (
        <div className={`px-3 py-2 bg-white border ${borderNeutral} rounded-[12px] text-xs ${textMuted} flex items-center justify-between`}>
          <span>
            Status: <strong className={textPrimary}>N/A (No Replacement / Only Service &amp; Adjustment)</strong>
          </span>
          {onToggleNoReplacement && (
            <button
              type="button"
              onClick={() => onToggleNoReplacement(false)}
              className={`text-[11px] font-bold ${accentText} hover:underline cursor-pointer`}
            >
              + Select Component(s)
            </button>
          )}
        </div>
      )}
    </div>
  );
};
