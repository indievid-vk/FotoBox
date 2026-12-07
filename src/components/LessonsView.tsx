import React, { useMemo, useState } from 'react';
import { Aperture, Gauge, SunMedium } from 'lucide-react';
import { QUICK_COMPOSITION_RULES, TRAINING_SCENES } from '../data/presets';

const APERTURE_VALUES = [
  { label: 'f/1.4', blurPx: 9, ev: 2.0, note: 'Максимальное размытие фона (боке), очень тонкая зона резкости' },
  { label: 'f/2.0', blurPx: 6.5, ev: 1.0, note: 'Идеально для портретов: лицо резкое, фон мягко растворяется' },
  { label: 'f/2.8', blurPx: 4.5, ev: 0.0, note: 'Универсальное значение для портретов и предметной съёмки' },
  { label: 'f/5.6', blurPx: 2.0, ev: -1.0, note: 'Вся группа людей или улица в уверенной резкости' },
  { label: 'f/11', blurPx: 0.2, ev: -2.0, note: 'Пейзажная глубина: резкость от переднего плана до горизонта' },
];

const SHUTTER_VALUES = [
  { label: '1/1000 с', motionBlur: 0, ev: -2.0, note: 'Мгновенно замораживает бег, прыжки и брызги воды' },
  { label: '1/250 с', motionBlur: 0, ev: -1.0, note: 'Оптимально для живых портретов и уверенной съёмки с рук' },
  { label: '1/125 с', motionBlur: 0.4, ev: 0.0, note: 'Подходит для спокойных сцен, держите камеру крепко' },
  { label: '1/30 с', motionBlur: 2.2, ev: 1.0, note: 'Риск смаза при движении объекта или дрожании рук' },
  { label: '1/8 с', motionBlur: 4.5, ev: 2.0, note: 'Творческое размытие движения — требуется штатив или опора' },
];

const ISO_VALUES = [
  { label: 'ISO 100', grainOpacity: 0, ev: 0.0, note: 'Максимально чистая картинка без цифрового шума (для дня)' },
  { label: 'ISO 400', grainOpacity: 0.06, ev: 1.0, note: 'Отлично для тени, пасмурного дня или съёмки у окна' },
  { label: 'ISO 1600', grainOpacity: 0.14, ev: 2.0, note: 'Для помещений и вечерних улиц — лёгкое благородное зерно' },
  { label: 'ISO 6400', grainOpacity: 0.28, ev: 3.0, note: 'Экстремально тёмные сцены: заметен цветовой шум' },
];

export const LessonsView: React.FC = () => {
  const [apIdx, setApIdx] = useState(1); // f/2.0
  const [shIdx, setShIdx] = useState(1); // 1/250
  const [isoIdx, setIsoIdx] = useState(0); // ISO 100

  const ap = APERTURE_VALUES[apIdx];
  const sh = SHUTTER_VALUES[shIdx];
  const iso = ISO_VALUES[isoIdx];

  const totalEv = useMemo(() => {
    // Baseline balanced scene around 0.0 EV
    return Number((ap.ev + sh.ev + iso.ev).toFixed(1));
  }, [ap.ev, sh.ev, iso.ev]);

  const brightnessScale = Math.max(0.35, Math.min(2.1, 1 + totalEv * 0.24));

  const evDiagnosis =
    Math.abs(totalEv) <= 0.6
      ? { label: 'Идеальная экспозиция', color: 'text-[#10B981]' }
      : totalEv > 0.6
        ? { label: 'Пересвет (+EV): закройте диафрагму или укоротите выдержку', color: 'text-[#FB7185]' }
        : { label: 'Недосвет (−EV): откройте диафрагму, удлините выдержку или поднимите ISO', color: 'text-[#F2B705]' };

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="max-w-2xl">
        <p className="text-sm font-medium text-[#F2B705]">Интерактивная база знаний</p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#F4F4F5] [text-wrap:balance] sm:text-4xl">
          Треугольник экспозиции и законы кадра
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#9A9AA6]">
          Покрутите три главных параметра камеры ниже и мгновенно посмотрите, как они влияют на яркость,
          размытие фона, резкость движения и шум. Работает полностью офлайн.
        </p>
      </div>

      {/* Interactive Exposure Triangle Simulator */}
      <section className="rounded-2xl border border-[#26262C] bg-[#141418] p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          {/* Live Visual Preview */}
          <div className="space-y-3 lg:col-span-6">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#26262C] bg-[#0A0A0C]">
              {/* Simulated blurred background layer */}
              <img
                src={TRAINING_SCENES[1].imageUrl}
                alt="Симуляция треугольника экспозиции"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-[filter] duration-200"
                style={{
                  filter: `brightness(${brightnessScale}) blur(${(ap.blurPx * 0.45 + sh.motionBlur).toFixed(1)}px)`,
                }}
              />

              {/* Sharp foreground portrait focus zone (stays sharp unless shutter causes motion blur) */}
              <img
                src={TRAINING_SCENES[1].imageUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-[filter] duration-200"
                style={{
                  filter: `brightness(${brightnessScale}) blur(${sh.motionBlur.toFixed(1)}px)`,
                  maskImage: 'radial-gradient(ellipse 30% 48% at 62% 48%, black 55%, transparent 100%)',
                  WebkitMaskImage: 'radial-gradient(ellipse 30% 48% at 62% 48%, black 55%, transparent 100%)',
                }}
              />

              {/* ISO Noise Grain Overlay */}
              {iso.grainOpacity > 0 && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    opacity: iso.grainOpacity,
                    backgroundImage:
                      'radial-gradient(rgba(255,255,255,0.65) 1px, transparent 0), radial-gradient(rgba(0,0,0,0.8) 1px, transparent 0)',
                    backgroundSize: '4px 4px',
                    backgroundPosition: '0 0, 2px 2px',
                  }}
                />
              )}

              {/* Bottom Telemetry Bar */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pt-8 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-telemetry text-xs text-[#F4F4F5]">
                  <span>
                    {ap.label} · {sh.label} · {iso.label}
                  </span>
                  <span className={evDiagnosis.color}>
                    EV {totalEv > 0 ? `+${totalEv}` : totalEv}
                  </span>
                </div>
              </div>
            </div>

            {/* Exposure Meter Scale */}
            <div className="rounded-xl border border-[#26262C] bg-[#0D0D11] px-4 py-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9A9AA6]">Экспонометр</span>
                <span className={`font-medium ${evDiagnosis.color}`}>{evDiagnosis.label}</span>
              </div>
              <div className="mt-2.5 flex items-center justify-between font-telemetry text-[11px] text-[#9A9AA6]">
                <span>-3</span>
                <span>-2</span>
                <span>-1</span>
                <span className="font-semibold text-[#F4F4F5]">0</span>
                <span>+1</span>
                <span>+2</span>
                <span>+3</span>
              </div>
              <div className="relative mt-1.5 h-1.5 w-full rounded-full bg-[#26262C]">
                <div className="absolute top-0 left-1/2 h-full w-0.5 -translate-x-1/2 bg-[#F4F4F5]/60" />
                <div
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0A0A0C] bg-[#F2B705] transition-all duration-150"
                  style={{
                    left: `${Math.max(4, Math.min(96, 50 + (totalEv / 3) * 46))}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Interactive Sliders */}
          <div className="space-y-6 lg:col-span-6">
            {/* Aperture */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F4F5]">
                  <Aperture className="h-4 w-4 text-[#F2B705]" />
                  Диафрагма (глубина резкости)
                </span>
                <span className="font-telemetry text-base font-semibold text-[#F2B705]">{ap.label}</span>
              </div>
              <input
                type="range"
                min={0}
                max={APERTURE_VALUES.length - 1}
                value={apIdx}
                onChange={(e) => setApIdx(Number(e.target.value))}
                className="camera-dial w-full"
              />
              <p className="text-xs leading-relaxed text-[#9A9AA6]">{ap.note}</p>
            </div>

            <div className="h-px bg-[#26262C]" />

            {/* Shutter */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F4F5]">
                  <Gauge className="h-4 w-4 text-[#F2B705]" />
                  Выдержка (контроль движения)
                </span>
                <span className="font-telemetry text-base font-semibold text-[#F4F4F5]">{sh.label}</span>
              </div>
              <input
                type="range"
                min={0}
                max={SHUTTER_VALUES.length - 1}
                value={shIdx}
                onChange={(e) => setShIdx(Number(e.target.value))}
                className="camera-dial w-full"
              />
              <p className="text-xs leading-relaxed text-[#9A9AA6]">{sh.note}</p>
            </div>

            <div className="h-px bg-[#26262C]" />

            {/* ISO */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F4F5]">
                  <SunMedium className="h-4 w-4 text-[#F2B705]" />
                  ISO (светочувствительность)
                </span>
                <span className="font-telemetry text-base font-semibold text-[#F4F4F5]">{iso.label}</span>
              </div>
              <input
                type="range"
                min={0}
                max={ISO_VALUES.length - 1}
                value={isoIdx}
                onChange={(e) => setIsoIdx(Number(e.target.value))}
                className="camera-dial w-full"
              />
              <p className="text-xs leading-relaxed text-[#9A9AA6]">{iso.note}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Composition & Framing Cheat Sheet */}
      <section aria-labelledby="composition-guide-heading">
        <h2 id="composition-guide-heading" className="mb-5 text-2xl font-semibold text-[#F4F4F5]">
          4 правила сильного кадра
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {QUICK_COMPOSITION_RULES.map((rule, index) => (
            <article key={rule.title} className="rounded-2xl border border-[#26262C] bg-[#141418] p-6">
              <div className="font-telemetry text-xs text-[#F2B705]">0{index + 1}.</div>
              <h3 className="mt-1.5 text-lg font-semibold text-[#F4F4F5]">{rule.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#D4D4DC]">{rule.summary}</p>
              <p className="mt-3 border-t border-[#26262C] pt-3 text-xs leading-relaxed text-[#9A9AA6]">
                <span className="font-semibold text-[#F4F4F5]">Практика: </span>
                {rule.tip}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
