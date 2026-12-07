import React, { useState } from 'react';
import { ArrowRight, Camera, Sun } from 'lucide-react';
import { PORTRAIT_LIGHTING_SCHEMES, PORTRAIT_POSES } from '../data/presets';
import { ARPoseOverlay } from './ARPoseOverlay';

interface PortraitLibraryViewProps {
  activePoseId: string;
  onLaunchPoseInAr: (poseId: string) => void;
}

export const PortraitLibraryView: React.FC<PortraitLibraryViewProps> = ({
  activePoseId,
  onLaunchPoseInAr,
}) => {
  const [selectedSchemeId, setSelectedSchemeId] = useState(PORTRAIT_LIGHTING_SCHEMES[0].id);
  const selectedScheme =
    PORTRAIT_LIGHTING_SCHEMES.find((s) => s.id === selectedSchemeId) ?? PORTRAIT_LIGHTING_SCHEMES[0];

  // Compute SVG coordinates for key light on top-down lighting diagram
  const rad = ((selectedScheme.lightAngleDeg - 90) * Math.PI) / 180;
  const lightX = 140 + Math.cos(rad) * 86;
  const lightY = 128 + Math.sin(rad) * 86;

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="max-w-2xl">
        <p className="text-sm font-medium text-[#F2B705]">Режиссура портрета</p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#F4F4F5] [text-wrap:balance] sm:text-4xl">
          AR-позы и схемы освещения лица
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#9A9AA6]">
          Выберите позу — она сразу наложится полупрозрачным силуэтом поверх вашей камеры, чтобы подсказать
          модели идеальное положение плеч, головы, взгляда и направление света.
        </p>
      </div>

      {/* 6 AR Portrait Poses Grid */}
      <section aria-labelledby="ar-poses-heading">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 id="ar-poses-heading" className="text-xl font-semibold text-[#F4F4F5]">
            Библиотека AR-силуэтов
          </h2>
          <span className="text-xs text-[#9A9AA6]">6 базовых поз для профессиональной съёмки</span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {PORTRAIT_POSES.map((pose) => {
            const isCurrent = pose.id === activePoseId;
            return (
              <article
                key={pose.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-[#141418] transition ${
                  isCurrent ? 'border-[#F2B705]/70' : 'border-[#26262C] hover:border-[#3A3A44]'
                }`}
              >
                {/* Blueprint AR Preview */}
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#26262C] bg-[#0A0A0D]">
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="absolute inset-0 h-full w-full opacity-25"
                    aria-hidden="true"
                  >
                    <line x1="33.33" y1="0" x2="33.33" y2="100" stroke="#F4F4F5" strokeWidth="0.3" />
                    <line x1="66.66" y1="0" x2="66.66" y2="100" stroke="#F4F4F5" strokeWidth="0.3" />
                    <line x1="0" y1="33.33" x2="100" y2="33.33" stroke="#F4F4F5" strokeWidth="0.3" />
                    <line x1="0" y1="66.66" x2="100" y2="66.66" stroke="#F4F4F5" strokeWidth="0.3" />
                  </svg>
                  <ARPoseOverlay poseId={pose.id} opacity={0.92} showCues={true} />
                </div>

                {/* Details */}
                <div className="flex flex-1 flex-col p-5">
                  <div className="text-xs text-[#9A9AA6]">
                    {pose.framing} · {pose.lightLabel}
                  </div>
                  <h3 className="mt-1 text-lg font-semibold text-[#F4F4F5]">{pose.name}</h3>
                  <p className="mt-1 text-sm text-[#9A9AA6]">{pose.subtitle}</p>

                  <div className="mt-4 space-y-2.5 border-t border-[#26262C] pt-4 text-[13px] text-[#D4D4DC]">
                    <p>
                      <span className="font-semibold text-[#F4F4F5]">Ракурс: </span>
                      {pose.angleTip}
                    </p>
                    <p>
                      <span className="font-semibold text-[#F4F4F5]">Эмоция: </span>
                      {pose.expressionTip}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#26262C] pt-4">
                    <div className="font-telemetry text-xs text-[#9A9AA6]">
                      {pose.recommendedSettings.aperture} · {pose.recommendedSettings.shutter} ·{' '}
                      {pose.recommendedSettings.focalLength}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onLaunchPoseInAr(pose.id)}
                    className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#F2B705] px-4 py-2 text-sm font-semibold text-[#0A0A0C] transition hover:brightness-105 active:scale-[0.98]"
                  >
                    <Camera className="h-4 w-4" />
                    Открыть в AR-видоискателе
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Interactive Top-Down Portrait Lighting Schemes Studio */}
      <section
        aria-labelledby="lighting-schemes-heading"
        className="rounded-2xl border border-[#26262C] bg-[#141418] p-6 sm:p-8"
      >
        <div className="mb-6 max-w-2xl">
          <h2 id="lighting-schemes-heading" className="text-2xl font-semibold text-[#F4F4F5]">
            Интерактивные схемы освещения лица
          </h2>
          <p className="mt-1.5 text-sm text-[#9A9AA6]">
            Выберите классическую схему света, чтобы увидеть правильное расположение источника света (окна или
            солнца) относительно модели и камеры.
          </p>
        </div>

        {/* Scheme Selector Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {PORTRAIT_LIGHTING_SCHEMES.map((scheme) => (
            <button
              key={scheme.id}
              type="button"
              onClick={() => setSelectedSchemeId(scheme.id)}
              className={`min-h-[40px] rounded-xl border px-3.5 text-sm font-medium whitespace-nowrap transition ${
                scheme.id === selectedScheme.id
                  ? 'border-[#F2B705] bg-[#F2B705] text-[#0A0A0C]'
                  : 'border-[#26262C] bg-[#0D0D11] text-[#D4D4DC] hover:border-[#3A3A44]'
              }`}
            >
              {scheme.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Top-down Lighting Diagram SVG */}
          <div className="flex items-center justify-center rounded-2xl border border-[#26262C] bg-[#0A0A0C] p-6 lg:col-span-5">
            <svg viewBox="0 0 280 280" className="h-64 w-64 max-w-full" role="img" aria-label={selectedScheme.name}>
              {/* Background studio radial rings */}
              <circle cx="140" cy="128" r="86" stroke="#26262C" strokeDasharray="4 4" fill="none" />
              <circle cx="140" cy="128" r="48" stroke="#1E1E24" fill="none" />

              {/* Light ray cone toward model */}
              <line
                x1={lightX}
                y1={lightY}
                x2="140"
                y2="128"
                stroke="#F2B705"
                strokeWidth="2"
                strokeDasharray="5 4"
              />

              {/* Key light source icon */}
              <g transform={`translate(${lightX}, ${lightY})`}>
                <circle r="15" fill="#F2B705" fillOpacity="0.18" stroke="#F2B705" strokeWidth="2" />
                <circle r="5" fill="#F2B705" />
              </g>

              {/* Model head top-down (facing down toward camera) */}
              <g transform="translate(140, 128)">
                {/* Shoulders */}
                <ellipse cx="0" cy="-2" rx="30" ry="13" fill="#1C1C22" stroke="#52525E" strokeWidth="1.5" />
                {/* Nose pointing toward camera */}
                <polygon points="-4,16 4,16 0,24" fill="#D4D4DC" />
                {/* Head */}
                <circle cx="0" cy="0" r="16" fill="#272730" stroke="#F4F4F5" strokeWidth="2" />
                <text
                  x="0"
                  y="-24"
                  textAnchor="middle"
                  fill="#9A9AA6"
                  fontSize="11"
                  fontFamily="Manrope, sans-serif"
                >
                  Модель
                </text>
              </g>

              {/* Camera at bottom */}
              <g transform="translate(140, 240)">
                <line x1="0" y1="-14" x2="0" y2="-82" stroke="#9A9AA6" strokeOpacity="0.4" strokeDasharray="3 3" />
                <rect x="-18" y="-12" width="36" height="22" rx="5" fill="#18181D" stroke="#F4F4F5" strokeWidth="1.8" />
                <circle cx="0" cy="-1" r="6" fill="#0A0A0C" stroke="#F2B705" strokeWidth="1.5" />
                <text
                  x="0"
                  y="24"
                  textAnchor="middle"
                  fill="#F4F4F5"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="Manrope, sans-serif"
                >
                  Камера (Вы)
                </text>
              </g>
            </svg>
          </div>

          {/* Lighting Scheme Playbook */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center gap-2 text-xs font-medium text-[#F2B705]">
              <Sun className="h-4 w-4" />
              <span>Угол источника: {selectedScheme.lightAngleDeg}° от оси камеры</span>
            </div>
            <h3 className="font-editorial text-2xl font-medium text-[#F4F4F5]">{selectedScheme.name}</h3>
            <p className="text-sm text-[#9A9AA6]">{selectedScheme.subtitle}</p>

            <div className="space-y-3 border-t border-[#26262C] pt-4 text-sm leading-relaxed text-[#D4D4DC]">
              <div>
                <div className="text-xs font-semibold text-[#F4F4F5]">Для каких кадров идеально</div>
                <p className="mt-1">{selectedScheme.bestFor}</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F4F4F5]">Как поставить модель и свет</div>
                <p className="mt-1">{selectedScheme.howToSet}</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F2B705]">На что обратить внимание</div>
                <p className="mt-1">{selectedScheme.watchOut}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onLaunchPoseInAr(activePoseId)}
              className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#F2B705]/50 bg-[#F2B705]/10 px-4 py-2 text-sm font-semibold text-[#F2B705] transition hover:bg-[#F2B705]/20"
            >
              Отработать в видоискателе
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
