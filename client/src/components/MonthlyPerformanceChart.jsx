import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrencyInr } from '../utils/financialYear.js';

function formatCompactAxis(value) {
  const num = Number(value) || 0;
  if (num >= 100000) {
    return `${(num / 100000).toFixed(num % 100000 === 0 ? 0 : 1)}L`;
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(0)}K`;
  }
  return String(num);
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const row = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{label}</div>
      <div className="chart-tooltip-row">
        <span>Premium (Provisional):</span>
        <strong>{formatCurrencyInr(row.premium)}</strong>
      </div>
      <div className="chart-tooltip-row">
        <span>Policies (NOP):</span>
        <strong>{row.nop}</strong>
      </div>
    </div>
  );
}

export default function MonthlyPerformanceChart({ data, title }) {
  const hasAnyData = data.some((item) => item.premium > 0 || item.nop > 0);

  return (
    <section className="chart-card">
      <div className="chart-header">
        <h3>{title || 'Month-wise Business Performance'}</h3>
        <span className="chart-subtitle">Recorded premium (Apr – Mar)</span>
      </div>

      {!hasAnyData ? (
        <div className="chart-empty">
          No recorded business in this financial year.
        </div>
      ) : (
        <div className="chart-box">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={data}
              margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="shortLabel"
                tick={{ fill: '#475569', fontSize: 12 }}
                axisLine={{ stroke: '#cbd5e1' }}
              />
              <YAxis
                tickFormatter={formatCompactAxis}
                tick={{ fill: '#475569', fontSize: 12 }}
                axisLine={{ stroke: '#cbd5e1' }}
                width={46}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar
                dataKey="premium"
                fill="#0f2942"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
