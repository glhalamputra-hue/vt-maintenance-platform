import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronUp, Search, Check, X, Plus, AlertCircle } from 'lucide-react';
import { ErrorCode } from '../../types/index.js';

interface MultiErrorCodeDropdownProps {
  errorCodes: ErrorCode[];
  value: string[];
  onChange: (codes: string[]) => void;
  label?: string;
  required?: boolean;
  placeholder?: string;
}

export const MultiErrorCodeDropdown: React.FC<MultiErrorCodeDropdownProps> = ({
  errorCodes,
  value,
  onChange,
  label = 'Error Codes (Multi-select)',
  required = false,
  placeholder = '-- Select Error Code(s) --'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [customInput, setCustomInput] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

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

  const filteredMaster = errorCodes.filter((ec) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const matchCode = ec.code?.toLowerCase().includes(q);
    const matchDesc = ec.description?.toLowerCase().includes(q);
    return matchCode || matchDesc;
  });

  const isChecked = (code: string) => {
    return value.some((c) => c.toLowerCase() === code.toLowerCase());
  };

  const handleToggle = (code: string) => {
    const formatted = code.trim().toUpperCase();
    const exists = isChecked(formatted);
    if (exists) {
      onChange(value.filter((c) => c.toLowerCase() !== formatted.toLowerCase()));
    } else {
      onChange([...value, formatted]);
    }
  };

  const handleAddCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customInput.trim().toUpperCase();
    if (!trimmed) return;
    if (!isChecked(trimmed)) {
      onChange([...value, trimmed]);
    }
    setCustomInput('');
  };

  const handleRemove = (code: string) => {
    onChange(value.filter((c) => c.toLowerCase() !== code.toLowerCase()));
  };

  const handleClearAll = () => {
    onChange([]);
  };

  return (
    <div className="space-y-1.5" ref={dropdownRef}>
      {/* Header Label and Actions */}
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-[#0F172A]">
          {label} {required && <span className="text-[#C53B49]">*</span>}
        </label>
        {value.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="text-[11px] text-[#64748B] hover:text-[#C53B49] font-medium transition-colors cursor-pointer"
          >
            Clear All ({value.length})
          </button>
        )}
      </div>

      {/* Main Dropdown Button Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`w-full text-left text-xs px-3.5 py-2.5 bg-white border rounded-[12px] shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 flex items-center justify-between cursor-pointer transition-all ${
            isOpen
              ? 'border-[#0F766E] ring-2 ring-[#0D9488]/20'
              : 'border-[#E2E8F0] hover:border-[#0F766E]'
          }`}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
        >
          <div className="flex items-center gap-2 overflow-hidden mr-2">
            <AlertCircle className="w-4 h-4 text-[#0F766E] shrink-0" />
            {value.length > 0 ? (
              <span className="font-semibold text-[#0F172A] truncate">
                {value.length} Error Code(s) Selected:{' '}
                <span className="font-mono text-[#0F766E] font-bold">
                  {value.join(', ')}
                </span>
              </span>
            ) : (
              <span className="text-[#64748B]">{placeholder}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[#64748B] shrink-0">
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                value.length > 0
                  ? 'bg-[#F0FDFA] text-[#0F172A] border-[#0F766E]/30'
                  : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]'
              }`}
            >
              {value.length} Selected
            </span>
            {isOpen ? <ChevronUp className="w-4 h-4 text-[#0F172A]" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {/* Dropdown Menu Overlay */}
        {isOpen && (
          <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-[#E2E8F0] rounded-[14px] shadow-xl p-2.5 space-y-2 max-h-[320px] flex flex-col">
            {/* Search Input inside Dropdown */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code (e.g., E01, E52, E101)..."
                className="w-full text-xs pl-8 pr-7 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] focus:outline-none focus:border-[#0D9488] text-[#0F172A] font-medium"
                onClick={(e) => e.stopPropagation()}
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1.5 p-1 text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Checkbox Options List */}
            <div className="overflow-y-auto space-y-1 pr-1 flex-1 max-h-[180px]">
              {filteredMaster.length > 0 ? (
                filteredMaster.map((ec) => {
                  const active = isChecked(ec.code);
                  return (
                    <div
                      key={ec.id || ec.code}
                      onClick={() => handleToggle(ec.code)}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-[8px] text-xs cursor-pointer select-none transition-colors ${
                        active
                          ? 'bg-[#F0FDFA] text-[#0F172A] font-bold'
                          : 'hover:bg-[#F8FAFC] text-[#1E293B]'
                      }`}
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        <div
                          className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                            active
                              ? 'bg-[#0F766E] border-[#0F766E] text-white'
                              : 'border-[#E2E8F0] bg-white'
                          }`}
                        >
                          {active && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <span className="font-mono font-bold">{ec.code}</span>
                        {ec.description && (
                          <span className="text-[11px] text-[#64748B] truncate font-normal">
                            - {ec.description}
                          </span>
                        )}
                      </div>
                      {active && (
                        <span className="text-[10px] font-semibold text-[#0F766E] shrink-0 ml-2">
                          ✓
                        </span>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-3 text-xs text-[#64748B]">
                  Error code "{searchQuery}" not found in master list.
                </div>
              )}
            </div>

            {/* Add Custom Error Code Input at Bottom of Dropdown */}
            <div className="pt-2 border-t border-[#E2E8F0] flex items-center gap-1.5">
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
                placeholder="+ Type manual error code (e.g., E99)..."
                className="flex-1 text-xs px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] focus:outline-none focus:border-[#0D9488] font-mono uppercase text-[#0F172A]"
                onClick={(e) => e.stopPropagation()}
              />
              <button
                type="button"
                onClick={() => handleAddCustom()}
                className="px-3 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold rounded-[8px] transition-colors flex items-center gap-1 shrink-0 cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Selected Error Code Badges / Chips */}
      {value.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {value.map((code) => (
            <span
              key={code}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[8px] bg-[#F0FDFA] text-[#0F172A] border border-[#E2E8F0] text-xs font-mono font-bold shadow-2xs"
            >
              <span>{code}</span>
              <button
                type="button"
                onClick={() => handleRemove(code)}
                className="text-[#64748B] hover:text-[#C53B49] rounded p-0.5 transition-colors cursor-pointer"
                title={`Remove ${code}`}
              >
                <X className="w-3 h-3 stroke-[2.5]" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
