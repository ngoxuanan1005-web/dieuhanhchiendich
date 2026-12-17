import React, { useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isSafeDataUrl } from '../../utils/format';

export const LightboxModal: React.FC = () => {
  const { lightboxImage, closeLightbox } = useApp();

  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage, closeLightbox]);

  if (!lightboxImage || !isSafeDataUrl(lightboxImage.src)) return null;

  const triggerDownload = () => {
    const a = document.createElement('a');
    a.href = lightboxImage.src;
    a.download = lightboxImage.name || 'hinh-anh-dinh-kem';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeLightbox();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="mb-3 flex w-full max-w-4xl items-center justify-between gap-4 text-white">
        <span className="truncate text-sm font-semibold">{lightboxImage.name}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={triggerDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Tải ảnh
          </button>
          <button
            type="button"
            onClick={closeLightbox}
            className="rounded-lg bg-white/15 p-1.5 text-white hover:bg-white/25 transition-colors"
            aria-label="Đóng xem ảnh"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <img
        src={lightboxImage.src}
        alt={lightboxImage.name}
        className="max-h-[82vh] max-w-full rounded-xl border border-white/15 object-contain shadow-2xl"
      />
    </div>
  );
};
