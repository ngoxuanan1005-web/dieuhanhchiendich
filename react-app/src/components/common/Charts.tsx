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
}> = ({ data, height = 190 }) => {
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
  const padT = 18;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = height - padT - padB;
  const barStep = plotW / data.length;
  const barW = Math.min(28, Math.max(12, barStep * 0.56));

  return (
    <div className="relative">
      {hovered && (
        <div className="mb-2 flex items-center justify-between rounded-lg bg-slate-900 px-3 py-1.5 text-xs text-white">
          <span>
            Ngày <b>{hovered.label}</b>
          </span>
          <span className="tabular-nums">
            <b>{hovered.count}</b> lượt báo cáo · TB <b>{hovered.avgProgress}%</b>
          </span>
        </div>
      )}
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartW} ${height}`}
          className="w-full min-w-[340px]"
          style={{ height }}
        >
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
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(2, h)}
                  rx={5}
                  fill={isActive ? '#0F3D2E' : '#1D7A4B'}
                  opacity={isActive ? 1 : 0.88}
                />
                {d.count > 0 && (
                  <text
                    x={x + barW / 2}
                    y={Math.max(11, y - 5)}
                    textAnchor="middle"
                    className="fill-slate-700 text-[10px] font-semibold tabular-nums"
                  >
                    {d.count}
                  </text>
                )}
                <text
                  x={x + barW / 2}
                  y={height - 12}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px]"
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
  const total = slices.reduce((acc, s) => acc + s.value, 0);
  const size = 152;
  const strokeW = 20;
  const radius = (size - strokeW) / 2;
  const circumference = 2 * Math.PI * radius;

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
              return (
                <circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={strokeW}
                  strokeDasharray={`${segLen} ${circumference - segLen}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold text-slate-900 tabular-nums">{total}</span>
          <span className="text-[11px] font-medium text-slate-500">Nhiệm vụ</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {slices.map((s) => {
          const pct = total ? Math.round((s.value / total) * 100) : 0;
          return (
            <div key={s.label} className="flex items-center justify-between text-xs">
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
