import React from 'react';

const PALETTES = [
  'bg-emerald-700 text-white',
  'bg-sky-700 text-white',
  'bg-amber-600 text-white',
  'bg-indigo-700 text-white',
  'bg-teal-700 text-white',
  'bg-rose-700 text-white',
  'bg-slate-700 text-white',
];

function getInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hashPalette(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return PALETTES[h % PALETTES.length];
}

export const AvatarBadge: React.FC<{
  name: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}> = ({ name, size = 'sm', className = '' }) => {
  const sizeCls =
    size === 'xs'
      ? 'h-5 w-5 text-[9px]'
      : size === 'md'
      ? 'h-8 w-8 text-xs'
      : 'h-6 w-6 text-[10px]';

  return (
    <span
      title={name}
      className={`inline-flex flex-shrink-0 items-center justify-center rounded-full font-bold ring-2 ring-white ${sizeCls} ${hashPalette(
        name
      )} ${className}`}
    >
      {getInitials(name)}
    </span>
  );
};

export const AvatarGroup: React.FC<{
  names: string[];
  max?: number;
}> = ({ names, max = 3 }) => {
  if (!names.length) return <span className="text-[11px] text-slate-400">Chưa gán</span>;
  const visible = names.slice(0, max);
  const extra = names.length - visible.length;

  return (
    <div className="flex items-center">
      <div className="flex -space-x-1.5">
        {visible.map((n, idx) => (
          <AvatarBadge key={`${n}_${idx}`} name={n} size="sm" />
        ))}
        {extra > 0 && (
          <span
            title={names.slice(max).join(', ')}
            className="inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 ring-2 ring-white"
          >
            +{extra}
          </span>
        )}
      </div>
      {names.length === 1 && (
        <span className="ml-2 truncate text-xs font-medium text-slate-700 max-w-[130px]">
          {names[0]}
        </span>
      )}
    </div>
  );
};
