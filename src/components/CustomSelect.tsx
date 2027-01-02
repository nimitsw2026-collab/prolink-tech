import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
}

interface CustomSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  sheetTitle?: string;
  searchable?: boolean;
  onChange: (value: string) => void;
}

interface AnchoredRect {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
}

export function CustomSelect({
  id,
  ariaLabel,
  value,
  options,
  placeholder = 'เลือกตัวเลือก',
  disabled = false,
  className = '',
  sheetTitle,
  searchable,
  onChange,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [query, setQuery] = useState('');
  const [anchor, setAnchor] = useState<AnchoredRect | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showSearch = searchable ?? options.length >= 10;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel ? opt.sublabel.toLowerCase().includes(q) : false)
    );
  }, [options, query]);

  const computeAnchor = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
    const desiredWidth = Math.max(rect.width, 196);
    const maxLeft = Math.max(8, viewportW - desiredWidth - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);

    if (openUpward) {
      setAnchor({
        bottom: viewportH - rect.top + 6,
        left,
        width: desiredWidth,
        maxHeight: Math.min(280, Math.max(140, spaceAbove - 8)),
      });
    } else {
      setAnchor({
        top: rect.bottom + 6,
        left,
        width: desiredWidth,
        maxHeight: Math.min(280, Math.max(140, spaceBelow - 8)),
      });
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) {
        computeAnchor();
      }
    };
    checkMobile();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    const handleScrollOrResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) {
        computeAnchor();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    if (showSearch && !isMobile) {
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [isOpen, showSearch, isMobile]);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) computeAnchor();
    }
    setIsOpen((prev) => !prev);
  };

  const handleSelect = (opt: SelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const displayLabel = selectedOption ? selectedOption.label : placeholder;
  const displaySublabel = selectedOption?.sublabel;

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={handleToggle}
        className={`flex items-center justify-between gap-2 text-left transition-colors ${className}`}
      >
        <span className="min-w-0 flex-1 truncate">
          {displayLabel}
          {displaySublabel && (
            <span className="ml-1 text-xs font-normal text-gray-500">({displaySublabel})</span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-gray-400 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-sky-600' : ''
          }`}
        />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          isMobile ? (
            /* Mobile Compact Bottom Sheet (replaces giant native Android select dialog) */
            <div
              className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/45 backdrop-blur-[1px]"
              onClick={(e) => {
                if (e.target === e.currentTarget) setIsOpen(false);
              }}
            >
              <div
                ref={menuRef}
                role="listbox"
                aria-label={sheetTitle || ariaLabel || placeholder}
                className="flex max-h-[65vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                  <p className="truncate text-[13px] font-bold text-slate-900">
                    {sheetTitle || ariaLabel || placeholder}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="ปิดรายการเลือก"
                    className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {showSearch && (
                  <div className="border-b border-gray-100 px-3 py-2">
                    <div className="relative flex items-center">
                      <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-gray-400" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="พิมพ์เพื่อค้นหา..."
                        className="w-full rounded-lg border border-gray-200 bg-gray-50 py-1.5 pl-8 pr-7 text-[13px] text-gray-900 focus:border-sky-600 focus:bg-white focus:outline-none"
                      />
                      {query && (
                        <button
                          type="button"
                          onClick={() => setQuery('')}
                          aria-label="ล้างคำค้นหา"
                          className="absolute right-2 text-gray-400 hover:text-gray-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-gray-100 pb-6">
                  {filteredOptions.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-gray-500">
                      ไม่พบรายการที่ค้นหา
                    </p>
                  ) : (
                    filteredOptions.map((opt) => {
                      const isSelected = opt.value === value;
                      return (
                        <button
                          key={`${opt.value}-${opt.label}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={opt.disabled}
                          onClick={() => handleSelect(opt)}
                          className={`flex w-full items-center justify-between gap-2.5 px-4 py-2.5 text-left transition-colors ${
                            opt.disabled
                              ? 'cursor-not-allowed text-gray-400'
                              : isSelected
                              ? 'bg-sky-50 text-[#1E3A8A]'
                              : 'text-gray-800 active:bg-gray-100'
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
                            <span
                              className={`truncate text-[13px] leading-snug ${
                                isSelected ? 'font-semibold' : 'font-medium'
                              }`}
                            >
                              {opt.label}
                            </span>
                            {opt.sublabel && (
                              <span
                                className={`shrink-0 whitespace-nowrap text-[11px] tabular-nums ${
                                  isSelected ? 'text-sky-700' : 'text-gray-500'
                                }`}
                              >
                                {opt.sublabel}
                              </span>
                            )}
                          </div>
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                            {isSelected && <Check className="h-4 w-4 text-[#1E3A8A]" strokeWidth={2.5} />}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Desktop Anchored Floating Dropdown Popover */
            anchor && (
              <div
                ref={menuRef}
                role="listbox"
                aria-label={sheetTitle || ariaLabel || placeholder}
                style={{
                  position: 'fixed',
                  top: anchor.top,
                  bottom: anchor.bottom,
                  left: anchor.left,
                  width: anchor.width,
                  maxHeight: anchor.maxHeight,
                }}
                className="z-[70] flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg shadow-slate-900/10"
              >
                {showSearch && (
                  <div className="border-b border-gray-100 p-2">
                    <div className="relative flex items-center">
                      <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-gray-400" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="พิมพ์เพื่อค้นหา..."
                        className="w-full rounded-lg border border-gray-200 bg-gray-50 py-1.5 pl-8 pr-7 text-xs text-gray-900 focus:border-sky-600 focus:bg-white focus:outline-none"
                      />
                      {query && (
                        <button
                          type="button"
                          onClick={() => setQuery('')}
                          aria-label="ล้างคำค้นหา"
                          className="absolute right-2 text-gray-400 hover:text-gray-700"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto py-1">
                  {filteredOptions.length === 0 ? (
                    <p className="px-3 py-4 text-center text-xs text-gray-500">
                      ไม่พบรายการที่ค้นหา
                    </p>
                  ) : (
                    filteredOptions.map((opt) => {
                      const isSelected = opt.value === value;
                      return (
                        <button
                          key={`${opt.value}-${opt.label}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={opt.disabled}
                          onClick={() => handleSelect(opt)}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] transition-colors ${
                            opt.disabled
                              ? 'cursor-not-allowed text-gray-400'
                              : isSelected
                              ? 'bg-sky-50 font-semibold text-[#1E3A8A]'
                              : 'text-gray-800 hover:bg-gray-50'
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
                            <span className="truncate leading-snug">{opt.label}</span>
                            {opt.sublabel && (
                              <span
                                className={`shrink-0 whitespace-nowrap text-[11px] font-normal tabular-nums ${
                                  isSelected ? 'text-sky-700' : 'text-gray-500'
                                }`}
                              >
                                {opt.sublabel}
                              </span>
                            )}
                          </div>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#1E3A8A]" strokeWidth={2.5} />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )
          ),
          document.body
        )}
    </>
  );
}
