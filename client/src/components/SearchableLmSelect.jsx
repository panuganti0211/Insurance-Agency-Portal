import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export default function SearchableLmSelect({ lms, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedLm = useMemo(
    () => lms.find((lm) => lm._id === value) || null,
    [lms, value]
  );

  const filteredLms = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return lms;
    }

    return lms.filter((lm) =>
      [lm.iaCode, lm.name, lm.mobileNumber].some((field) =>
        String(field || '')
          .toLowerCase()
          .includes(query)
      )
    );
  }, [lms, search]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }

    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (lmId) => {
    onChange(lmId);
    setOpen(false);
    setSearch('');
  };

  return (
    <div className="searchable-select" ref={containerRef}>
      <button
        type="button"
        className={`select-trigger ${open ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {selectedLm ? (
          <span className="select-value">
            <strong>{selectedLm.name}</strong>
            <span className="select-sub">
              {[
                `IA: ${selectedLm.iaCode}`,
                selectedLm.mobileNumber || null,
              ]
                .filter(Boolean)
                .join(' • ')}
            </span>
          </span>
        ) : (
          <span className="select-placeholder">Select LM...</span>
        )}
        <ChevronDown
          size={16}
          className={`custom-select-chevron ${open ? 'rotated' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="select-dropdown" role="listbox" aria-label="LMs">
          <div className="select-search-wrap">
            <div className="select-search-inner">
              <Search size={14} className="select-search-icon" />
              <input
                ref={searchInputRef}
                type="search"
                className="select-search-input"
                placeholder="Search IA code, name, or mobile..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="select-options">
            {lms.length === 0 ? (
              <div className="select-empty">
                No LMs available. Please create an LM first.
              </div>
            ) : filteredLms.length === 0 ? (
              <div className="select-empty">
                No matching LMs for &ldquo;{search}&rdquo;
              </div>
            ) : (
              filteredLms.map((lm) => {
                const isSelected = lm._id === value;
                return (
                  <button
                    key={lm._id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`select-option ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelect(lm._id)}
                  >
                    <div className="select-option-top">
                      <span className="select-option-name">{lm.name}</span>
                      <div className="select-option-right">
                        <span className="select-option-code">
                          IA: {lm.iaCode}
                        </span>
                        {isSelected && (
                          <Check size={14} className="custom-select-check" />
                        )}
                      </div>
                    </div>
                    {lm.mobileNumber && (
                      <div className="select-option-mobile">
                        Mobile: {lm.mobileNumber}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
