import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getTodayIsoInIst() {
  const shifted = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return null;
  }
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y, month: m - 1, day: d };
}

function formatDisplayDate(iso) {
  const parts = parseIsoDate(iso);
  if (!parts) {
    return '';
  }
  const d = String(parts.day).padStart(2, '0');
  const mShort = MONTHS[parts.month].slice(0, 3);
  return `${d} ${mShort} ${parts.year}`;
}

function toIsoString(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export default function CustomDatePicker({
  id,
  value,
  onChange,
  placeholder = 'Select date (defaults to today)',
  direction = 'up',
}) {
  const todayIso = useMemo(() => getTodayIsoInIst(), []);
  const initialParts = parseIsoDate(value) || parseIsoDate(todayIso);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const active = parseIsoDate(value) || parseIsoDate(todayIso);
    setViewYear(active.year);
    setViewMonth(active.month);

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
  }, [open, value, todayIso]);

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(
      Date.UTC(viewYear, viewMonth + 1, 0)
    ).getUTCDate();

    const cells = [];
    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({
        day,
        iso: toIsoString(viewYear, viewMonth, day),
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (iso) => {
    onChange(iso);
    setOpen(false);
  };

  const formatted = formatDisplayDate(value);

  return (
    <div className="custom-datepicker" ref={containerRef}>
      <div className={`datepicker-trigger-wrap ${open ? 'open' : ''}`}>
        <button
          id={id}
          type="button"
          className="datepicker-trigger"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          <span className="custom-select-left">
            <Calendar size={15} className="custom-select-icon" />
            <span
              className={`custom-select-text ${!formatted ? 'placeholder' : ''}`}
            >
              {formatted || placeholder}
            </span>
          </span>
        </button>

        {value && (
          <button
            type="button"
            className="datepicker-clear-btn"
            aria-label="Clear date"
            onClick={() => {
              onChange('');
              setOpen(false);
            }}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && (
        <div
          className={`datepicker-popover direction-${direction}`}
          role="dialog"
          aria-label="Choose business date"
        >
          <div className="datepicker-header">
            <button
              type="button"
              className="datepicker-nav-btn"
              onClick={goPrevMonth}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="datepicker-month-year">
              <span>{MONTHS[viewMonth]}</span>
              <input
                type="number"
                className="datepicker-year-input"
                value={viewYear}
                min={2000}
                max={2099}
                aria-label="Year"
                onChange={(e) => {
                  const yr = Number(e.target.value);
                  if (yr >= 2000 && yr <= 2099) {
                    setViewYear(yr);
                  }
                }}
              />
            </div>

            <button
              type="button"
              className="datepicker-nav-btn"
              onClick={goNextMonth}
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="datepicker-weekdays">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="datepicker-grid">
            {calendarDays.map((cell, idx) => {
              if (!cell) {
                return <span key={`empty-${idx}`} className="datepicker-empty" />;
              }
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={`datepicker-day ${isSelected ? 'selected' : ''} ${
                    isToday ? 'today' : ''
                  }`}
                  onClick={() => handleSelectDay(cell.iso)}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="datepicker-footer">
            <button
              type="button"
              className="datepicker-foot-btn"
              onClick={() => handleSelectDay('')}
            >
              Clear
            </button>
            <button
              type="button"
              className="datepicker-foot-btn primary"
              onClick={() => handleSelectDay(todayIso)}
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
