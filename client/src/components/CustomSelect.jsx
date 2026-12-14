import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

function normalizeOption(opt) {
  if (typeof opt === 'string') {
    return { value: opt, label: opt };
  }
  return opt;
}

export default function CustomSelect({
  id,
  value,
  options = [],
  onChange,
  placeholder = 'Select...',
  triggerLabel,
  ariaLabel,
  size = 'md',
  align = 'left',
  icon: Icon,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const normalized = useMemo(
    () => options.map(normalizeOption),
    [options]
  );

  const selected = useMemo(
    () => normalized.find((opt) => opt.value === value) || null,
    [normalized, value]
  );

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleSelect = (nextVal) => {
    onChange(nextVal);
    setOpen(false);
  };

  return (
    <div
      className={`custom-select custom-select-${size} ${className}`}
      ref={containerRef}
    >
      <button
        id={id}
        type="button"
        className={`custom-select-trigger ${open ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
      >
          <span className="custom-select-left">
            {Icon && (
              <Icon
                size={size === 'sm' ? 14 : 15}
                className="custom-select-icon"
              />
            )}
            <span
              className={`custom-select-text ${!selected ? 'placeholder' : ''}`}
            >
              {selected ? triggerLabel || selected.label : placeholder}
            </span>
          </span>
        <ChevronDown
          size={size === 'sm' ? 15 : 16}
          className={`custom-select-chevron ${open ? 'rotated' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className={`custom-select-menu align-${align}`}
          role="listbox"
          aria-label={ariaLabel || placeholder}
        >
          {normalized.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                onClick={() => handleSelect(opt.value)}
              >
                <span className="custom-select-option-label">{opt.label}</span>
                {isSelected && (
                  <Check size={15} className="custom-select-check" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
