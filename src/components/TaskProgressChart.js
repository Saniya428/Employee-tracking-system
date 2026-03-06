import React from 'react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Legend, ReferenceLine,
} from 'recharts';

/**
 * getColor — color based on completion %
 *   0-50%  → red
 *  51-80%  → amber
 *  81-100% → green
 */
const getColor = (pct) => {
    if (pct <= 50) return '#ef4444';
    if (pct <= 80) return '#f59e0b';
    return '#22c55e';
};

const LINE_PALETTE = [
    '#6366f1', '#22c55e', '#f59e0b', '#ef4444',
    '#a78bfa', '#34d399', '#fb923c', '#38bdf8',
];

/**
 * Custom tooltip
 */
const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
        return (
            <div style={{
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '10px',
                padding: '0.75rem 1rem',
                fontSize: '0.82rem',
                color: '#f1f5f9',
                minWidth: '160px',
            }}>
                <p style={{ fontWeight: '700', marginBottom: '0.4rem', color: '#94a3b8' }}>{label}</p>
                {payload.map((entry, i) => (
                    <p key={i} style={{ color: entry.color, marginBottom: '0.15rem' }}>
                        <strong>{entry.name}</strong>: {entry.value}%
                    </p>
                ))}
            </div>
        );
    }
    return null;
};

/**
 * TaskProgressChart — Line graph version
 *
 * Props:
 *   data    — For multi-employee (HR): array of { date, [empName]: rate, ... }
 *             For single employee:    array of { date, rate }
 *   names   — array of employee name strings (for multi-line mode)
 *   single  — true if showing only one employee (Employee Dashboard)
 *   title   — heading string
 *   height  — chart height (default 300)
 */
const TaskProgressChart = ({ data, names = [], single = false, title = 'Task Completion Over Time', height = 300 }) => {
    const isEmpty = !data || data.length === 0;

    return (
        <div style={{
            /* 3-D border effect */
            background: 'linear-gradient(145deg, #1a1f35, #141827)',
            border: '1px solid rgba(99,102,241,0.35)',
            borderRadius: '16px',
            padding: '1.5rem',
            boxShadow:
                '0 8px 32px rgba(0,0,0,0.45), ' +
                '0 2px 0 rgba(255,255,255,0.06) inset, ' +
                '4px 4px 16px rgba(0,0,0,0.6), ' +
                '-2px -2px 8px rgba(99,102,241,0.12)',
            transform: 'perspective(900px) rotateX(1deg)',
            transformOrigin: 'center top',
            marginTop: '0.5rem',
        }}>
            <h3 style={{ marginBottom: '0.2rem', fontSize: '1.05rem', color: '#e2e8f0' }}>{title}</h3>
            <p style={{ color: '#64748b', fontSize: '0.78rem', marginBottom: '1.25rem' }}>
                Completion % = HR-approved tasks ÷ total tasks assigned · Updates in real-time
            </p>

            {/* Color-range legend */}
            <div style={{ display: 'flex', gap: '1.25rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                {[['#22c55e', '81–100% On Track'], ['#f59e0b', '51–80% Moderate'], ['#ef4444', '0–50% Needs Attention']].map(([color, label]) => (
                    <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: color, display: 'inline-block', flexShrink: 0 }} />
                        {label}
                    </div>
                ))}
            </div>

            {isEmpty ? (
                <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569', fontSize: '0.9rem' }}>
                    No task data available yet. Assign tasks to see progress.
                </div>
            ) : (
                <ResponsiveContainer width="100%" height={height}>
                    <LineChart data={data} margin={{ top: 10, right: 24, left: -8, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                        <XAxis
                            dataKey="date"
                            tick={{ fill: '#64748b', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                        />
                        <YAxis
                            domain={[0, 100]}
                            tick={{ fill: '#64748b', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        {!single && names.length > 1 && (
                            <Legend
                                wrapperStyle={{ fontSize: '0.78rem', color: '#94a3b8', paddingTop: '0.5rem' }}
                            />
                        )}
                        {/* Reference lines at 50% and 80% */}
                        <ReferenceLine y={80} stroke="#22c55e" strokeDasharray="4 4" strokeOpacity={0.4} />
                        <ReferenceLine y={50} stroke="#ef4444" strokeDasharray="4 4" strokeOpacity={0.4} />

                        {single ? (
                            // Single employee — one colored line
                            <Line
                                type="monotone"
                                dataKey="rate"
                                name="Completion %"
                                stroke="#6366f1"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#6366f1', strokeWidth: 0 }}
                                activeDot={{ r: 6 }}
                            />
                        ) : (
                            // Multi-employee — one line per name
                            names.map((name, i) => (
                                <Line
                                    key={name}
                                    type="monotone"
                                    dataKey={name}
                                    name={name}
                                    stroke={LINE_PALETTE[i % LINE_PALETTE.length]}
                                    strokeWidth={2}
                                    dot={{ r: 3, strokeWidth: 0 }}
                                    activeDot={{ r: 5 }}
                                />
                            ))
                        )}
                    </LineChart>
                </ResponsiveContainer>
            )}
        </div>
    );
};

export default TaskProgressChart;
