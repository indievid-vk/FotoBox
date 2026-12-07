import React, { useState } from 'react';
import { Camera, Download, Trash2, X } from 'lucide-react';
import { SHOOTING_MODE_META } from '../data/presets';
import type { CapturedShot } from '../types/photo';

interface GalleryViewProps {
  shots: CapturedShot[];
  onDeleteShot: (id: string) => void;
  onGoToViewfinder: () => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  shots,
  onDeleteShot,
  onGoToViewfinder,
}) => {
  const [selectedShot, setSelectedShot] = useState<CapturedShot | null>(null);

  const handleDownload = (shot: CapturedShot) => {
    const link = document.createElement('a');
    link.href = shot.dataUrl;
    link.download = `kadrmaster-${shot.id}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#F2B705]">Локальный фотодневник</p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#F4F4F5] sm:text-4xl">
            Сохранённые снимки
          </h1>
          <p className="mt-2 text-sm text-[#9A9AA6]">
            Все тренировочные кадры и рекомендации хранятся локально на вашем устройстве и доступны без
            интернета.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToViewfinder}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F2B705] px-4 text-sm font-semibold text-[#0A0A0C] transition hover:brightness-105"
        >
          <Camera className="h-4 w-4" />
          Сделать новый кадр
        </button>
      </div>

      {shots.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#26262C] bg-[#141418] px-6 py-20 text-center">
          <Camera className="mb-4 h-10 w-10 text-[#9A9AA6]" />
          <h2 className="text-lg font-semibold text-[#F4F4F5]">Пока нет сохранённых кадров</h2>
          <p className="mt-2 max-w-md text-sm text-[#9A9AA6]">
            Нажмите кнопку «Снять» в видоискателе — кадр сохранится вместе с оптимальными настройками
            выдержки, диафрагмы и подсказками по композиции.
          </p>
          <button
            type="button"
            onClick={onGoToViewfinder}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#F2B705]/50 bg-[#F2B705]/15 px-5 text-sm font-semibold text-[#F2B705] transition hover:bg-[#F2B705]/25"
          >
            Перейти в видоискатель
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shots.map((shot) => (
            <article
              key={shot.id}
              className="group overflow-hidden rounded-2xl border border-[#26262C] bg-[#141418] transition hover:border-[#3A3A44]"
            >
              <button
                type="button"
                onClick={() => setSelectedShot(shot)}
                className="block aspect-[4/3] w-full overflow-hidden bg-[#0A0A0C] text-left"
              >
                <img
                  src={shot.dataUrl}
                  alt={`Учебный кадр — ${SHOOTING_MODE_META[shot.mode].label}`}
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                />
              </button>

              <div className="p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#9A9AA6]">
                  <span>
                    {SHOOTING_MODE_META[shot.mode].label}
                    {shot.poseName ? ` · ${shot.poseName}` : ''}
                  </span>
                  <span className="font-telemetry">{shot.createdAt}</span>
                </div>

                <div className="mt-2 font-telemetry text-xs text-[#F2B705]">
                  {shot.aperture} · {shot.shutter} · {shot.iso}
                </div>

                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#D4D4DC]">{shot.note}</p>

                <div className="mt-4 flex items-center justify-between border-t border-[#26262C] pt-3">
                  <button
                    type="button"
                    onClick={() => handleDownload(shot)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[#D4D4DC] hover:text-[#F4F4F5]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Скачать JPG
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteShot(shot.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[#9A9AA6] hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Удалить
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {selectedShot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedShot(null)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[#26262C] bg-[#141418]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#26262C] px-5 py-3.5">
              <div className="text-sm font-semibold text-[#F4F4F5]">
                {SHOOTING_MODE_META[selectedShot.mode].label}
                {selectedShot.poseName ? ` · ${selectedShot.poseName}` : ''}
              </div>
              <button
                type="button"
                onClick={() => setSelectedShot(null)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#9A9AA6] hover:bg-[#222229] hover:text-[#F4F4F5]"
                aria-label="Закрыть просмотр"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="bg-[#050507]">
              <img
                src={selectedShot.dataUrl}
                alt="Увеличенный снимок"
                className="mx-auto max-h-[65vh] w-full object-contain"
              />
            </div>

            <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="font-telemetry text-sm text-[#F2B705]">
                  {selectedShot.aperture} · {selectedShot.shutter} · {selectedShot.iso}
                </div>
                <p className="text-sm text-[#D4D4DC]">{selectedShot.aiSummary || selectedShot.note}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDownload(selectedShot)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F2B705] px-4 text-sm font-semibold text-[#0A0A0C] whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" />
                Сохранить JPG
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
