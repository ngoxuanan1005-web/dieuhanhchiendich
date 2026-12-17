import React, { useState } from 'react';

export interface DailyChartPoint {
  dateKey: string;
  label: string;
  count: number;
  avgProgress: number;
}

export const DailyReportBarChart: React.FC<{
  data: DailyChartPoint[];
  height?: number;
}> = ({ data, height = 195 }) => {
  const [hovered, setHovered] = useState<DailyChartPoint | null>(null);

  if (!data.length) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-400">
        Chưa có dữ liệu báo cáo trong khoảng thời gian này
      </div>
    );
  }

  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const chartW = Math.max(360, data.length * 46);
  const padL = 28;
  const padR = 14;
  const padT = 20;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = height - padT - padB;
  const barStep = plotW / data.length;
  const barW = Math.min(28, Math.max(12, barStep * 0.54));

  return (
    <div className="relative">
      <div className="mb-2 flex h-7 items-center justify-between rounded-lg bg-slate-50 px-3 text-xs border border-slate-100">
        {hovered ? (
          <>
            <span className="text-slate-700">
              Ngày <b className="text-slate-900">{hovered.label}</b>
            </span>
            <span className="tabular-nums text-slate-700">
              <b className="text-[#0F3D2E]">{hovered.count}</b> lượt · Tiến độ TB{' '}
              <b className="text-emerald-700">{hovered.avgProgress}%</b>
            </span>
          </>
        ) : (
          <span className="text-[11px] text-slate-400">
            Rê chuột vào từng cột để xem chi tiết lượt báo cáo & tiến độ TB
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartW} ${height}`}
          className="w-full min-w-[340px]"
          style={{ height }}
        >
          <defs>
            <linearGradient id="barGradDefault" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1D7A4B" />
              <stop offset="100%" stopColor="#0F3D2E" />
            </linearGradient>
            <linearGradient id="barGradActive" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E5C158" />
              <stop offset="100%" stopColor="#C89B3C" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((ratio) => {
            const y = padT + plotH * (1 - ratio);
            const val = Math.round(maxCount * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padL}
                  y1={y}
                  x2={chartW - padR}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray={ratio === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 6}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] tabular-nums"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {data.map((d, i) => {
            const h = (d.count / maxCount) * plotH;
            const x = padL + i * barStep + (barStep - barW) / 2;
            const y = padT + plotH - h;
            const isActive = hovered?.dateKey === d.dateKey;
            return (
              <g
                key={d.dateKey}
                onMouseEnter={() => setHovered(d)}
                onMouseLeave={() => setHovered(null)}
                className="cursor-pointer"
              >
                {/* Track guide */}
                <rect
                  x={x}
                  y={padT}
                  width={barW}
                  height={plotH}
                  rx={6}
                  fill="#f8fafc"
                />
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(3, h)}
                  rx={6}
                  fill={isActive ? 'url(#barGradActive)' : 'url(#barGradDefault)'}
                  opacity={hovered && !isActive ? 0.55 : 1}
                />
                {d.count > 0 && (
                  <text
                    x={x + barW / 2}
                    y={Math.max(12, y - 5)}
                    textAnchor="middle"
                    className={`text-[10px] font-bold tabular-nums ${
                      isActive ? 'fill-amber-700' : 'fill-slate-700'
                    }`}
                  >
                    {d.count}
                  </text>
                )}
                <text
                  x={x + barW / 2}
                  y={height - 12}
                  textAnchor="middle"
                  className={`text-[10px] ${
                    isActive ? 'fill-slate-900 font-bold' : 'fill-slate-500'
                  }`}
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export const TaskStatusDonutChart: React.FC<{
  slices: DonutSlice[];
}> = ({ slices }) => {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const total = slices.reduce((acc, s) => acc + s.value, 0);
  const size = 158;
  const strokeW = 21;
  const radius = (size - strokeW) / 2;
  const circumference = 2 * Math.PI * radius;

  const activeSlice = slices.find((s) => s.label === hoveredLabel) || null;
  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth={strokeW}
          />
          {total > 0 &&
            slices.map((s) => {
              if (s.value <= 0) return null;
              const segLen = (s.value / total) * circumference;
              const dashOffset = -cumulative;
              cumulative += segLen;
              const isHighlighted = hoveredLabel === s.label;
              return (
                <circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={isHighlighted ? strokeW + 3 : strokeW}
                  strokeDasharray={`${segLen} ${circumference - segLen}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                  opacity={hoveredLabel && !isHighlighted ? 0.35 : 1}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setHoveredLabel(s.label)}
                  onMouseLeave={() => setHoveredLabel(null)}
                />
              );
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {activeSlice ? activeSlice.value : total}
          </span>
          <span className="text-[11px] font-semibold text-slate-500 truncate max-w-[90px]">
            {activeSlice ? activeSlice.label : 'Nhiệm vụ'}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-1.5">
        {slices.map((s) => {
          const pct = total ? Math.round((s.value / total) * 100) : 0;
          const isHighlighted = hoveredLabel === s.label;
          return (
            <div
              key={s.label}
              onMouseEnter={() => setHoveredLabel(s.label)}
              onMouseLeave={() => setHoveredLabel(null)}
              className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                isHighlighted ? 'bg-slate-100' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2 text-slate-700">
                <span
                  className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span className="font-medium">{s.label}</span>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="font-bold text-slate-900">{s.value}</span>
                <span className="w-9 text-right text-slate-400">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
