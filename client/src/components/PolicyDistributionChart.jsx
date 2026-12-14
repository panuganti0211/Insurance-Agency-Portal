import React from 'react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { formatCurrencyInr } from '../utils/financialYear.js';

const TYPE_COLORS = {
  ULIP: '#0f2942',
  'Non Par': '#0d9488',
  Par: '#2563eb',
  Protection: '#d97706',
};

function CustomTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const row = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{row.policyType}</div>
      <div className="chart-tooltip-row">
        <span>Premium:</span>
        <strong>{formatCurrencyInr(row.premium)}</strong>
      </div>
      <div className="chart-tooltip-row">
        <span>Policies:</span>
        <strong>
          {row.count} ({row.percentage}%)
        </strong>
      </div>
    </div>
  );
}

export default function PolicyDistributionChart({ data }) {
  const nonZero = data.filter((item) => item.premium > 0 || item.count > 0);

  return (
    <section className="chart-card">
      <div className="chart-header">
        <h3>Policy Type Distribution</h3>
        <span className="chart-subtitle">Share of recorded premium</span>
      </div>

      {nonZero.length === 0 ? (
        <div className="chart-empty">
          No policies recorded in this financial year.
        </div>
      ) : (
        <div className="pie-layout">
          <div className="pie-box">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={nonZero}
                  dataKey="premium"
                  nameKey="policyType"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={2}
                >
                  {nonZero.map((entry) => (
                    <Cell
                      key={entry.policyType}
                      fill={TYPE_COLORS[entry.policyType] || '#64748b'}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="legend-list">
            {data.map((entry) => (
              <li key={entry.policyType} className="legend-item">
                <span className="legend-left">
                  <span
                    className="legend-dot"
                    style={{
                      backgroundColor:
                        TYPE_COLORS[entry.policyType] || '#64748b',
                    }}
                  />
                  <span>{entry.policyType}</span>
                </span>
                <span className="legend-right">
                  <strong>{formatCurrencyInr(entry.premium)}</strong>
                  <small>
                    {entry.count} {entry.count === 1 ? 'policy' : 'policies'} (
                    {entry.percentage}%)
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
