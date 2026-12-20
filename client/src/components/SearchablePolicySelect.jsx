import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export default function SearchablePolicySelect({
  id,
  policies = [],
  value,
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedPolicy = useMemo(
    () => policies.find((p) => p._id === value) || null,
    [policies, value]
  );

  const filteredPolicies = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return policies;
    }
    return policies.filter((policy) =>
      String(policy.policyName || '')
        .toLowerCase()
        .includes(query)
    );
  }, [policies, search]);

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

  const handleSelect = (policyId) => {
    onChange(policyId);
    setOpen(false);
    setSearch('');
  };

  return (
    <div className="searchable-select" ref={containerRef}>
      <button
        id={id}
        type="button"
        className={`select-trigger ${open ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {selectedPolicy ? (
          <span className="select-value">
            <strong>{selectedPolicy.policyName}</strong>
            <span className="select-sub">
              {selectedPolicy.policyType} &bull;{' '}
              {selectedPolicy.commissionPercentage}% Commission
            </span>
          </span>
        ) : (
          <span className="select-placeholder">Select Policy Name...</span>
        )}
        <ChevronDown
          size={16}
          className={`custom-select-chevron ${open ? 'rotated' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className="select-dropdown"
          role="listbox"
          aria-label="Policy Name"
        >
          <div className="select-search-wrap">
            <div className="select-search-inner">
              <Search size={14} className="select-search-icon" />
              <input
                ref={searchInputRef}
                type="search"
                className="select-search-input"
                placeholder="Search policy name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="select-options">
            {policies.length === 0 ? (
              <div className="select-empty">
                No active policies found in Policy Master.
              </div>
            ) : filteredPolicies.length === 0 ? (
              <div className="select-empty">
                No matching policies for &ldquo;{search}&rdquo;
              </div>
            ) : (
              filteredPolicies.map((policy) => {
                const isSelected = policy._id === value;
                return (
                  <button
                    key={policy._id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`select-option ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelect(policy._id)}
                  >
                    <div className="select-option-top">
                      <span className="select-option-name">
                        {policy.policyName}
                      </span>
                      <div className="select-option-right">
                        <span className="select-option-code">
                          {policy.policyType}
                        </span>
                        {isSelected && (
                          <Check size={14} className="custom-select-check" />
                        )}
                      </div>
                    </div>
                    <div className="select-option-mobile">
                      LM Commission: {policy.commissionPercentage}%
                    </div>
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
