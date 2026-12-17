import React from 'react';

export const PageSkeleton: React.FC = () => (
  <div className="space-y-5 animate-pulse">
    <div className="flex items-center justify-between">
      <div className="space-y-2">
        <div className="h-6 w-52 rounded-lg bg-slate-200" />
        <div className="h-3.5 w-36 rounded-lg bg-slate-100" />
      </div>
      <div className="h-9 w-36 rounded-xl bg-slate-200" />
    </div>

    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="h-24 rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
        >
          <div className="h-3 w-24 rounded bg-slate-100" />
          <div className="h-7 w-14 rounded bg-slate-200" />
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7 h-64 rounded-2xl border border-slate-200 bg-white p-5" />
      <div className="lg:col-span-5 h-64 rounded-2xl border border-slate-200 bg-white p-5" />
    </div>
  </div>
);
