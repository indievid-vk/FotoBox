import React, { useMemo, useState } from 'react';
import { Aperture, Award, CheckCircle2, Gauge, Play, SunMedium } from 'lucide-react';
import { PHOTO_MISSIONS, QUICK_COMPOSITION_RULES, SHOOTING_MODE_META, TRAINING_SCENES } from '../data/presets';
import type { PhotoMission } from '../types/photo';

interface LessonsViewProps {
  completedMissionIds: string[];
  activeMissionId: string | null;
  onStartMission: (mission: PhotoMission) => void;
}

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

export const LessonsView: React.FC<LessonsViewProps> = ({
  completedMissionIds,
  activeMissionId,
  onStartMission,
}) => {
  const [apIdx, setApIdx] = useState(1);
  const [shIdx, setShIdx] = useState(1);
  const [isoIdx, setIsoIdx] = useState(0);

  const ap = APERTURE_VALUES[apIdx];
  const sh = SHUTTER_VALUES[shIdx];
  const iso = ISO_VALUES[isoIdx];

  const totalEv = useMemo(() => Number((ap.ev + sh.ev + iso.ev).toFixed(1)), [ap.ev, sh.ev, iso.ev]);
  const brightnessScale = Math.max(0.35, Math.min(2.1, 1 + totalEv * 0.24));

  const evDiagnosis =
    Math.abs(totalEv) <= 0.6
      ? { label: 'Идеальная экспозиция', color: 'text-[#10B981]' }
      : totalEv > 0.6
        ? { label: 'Пересвет (+EV): закройте диафрагму или укоротите выдержку', color: 'text-[#FB7185]' }
        : { label: 'Недосвет (−EV): откройте диафрагму, удлините выдержку или поднимите ISO', color: 'text-[#F2B705]' };

  const completedCount = PHOTO_MISSIONS.filter((m) => completedMissionIds.includes(m.id)).length;
  const progressPct = Math.round((completedCount / PHOTO_MISSIONS.length) * 100);
  const skillRank =
    completedCount >= 6
      ? 'Мастер кадра'
      : completedCount >= 3
        ? 'Уверенный практик'
        : completedCount >= 1
          ? 'Начинающий фотограф'
          : 'Первый шаг';

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-10 px-3.5 py-6 sm:space-y-12 sm:px-6 sm:py-8 lg:px-8">
      {/* Header */}
      <div className="max-w-2xl">
        <p className="text-sm font-medium text-[#F2B705]">Обучение на практике</p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#F4F4F5] [text-wrap:balance] sm:text-4xl">
          Фото-миссии, экспозиция и законы кадра
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#9A9AA6] sm:mt-3 sm:text-[15px]">
          Проходите короткие задания прямо в видоискателе, закрепляйте треугольник экспозиции и сохраняйте
          прогресс локально на устройстве — полностью офлайн.
        </p>
      </div>

      {/* SECTION 1: Practical Photo Missions & Local Skill Progress Tracker */}
      <section aria-labelledby="missions-heading" className="rounded-2xl border border-[#26262C] bg-[#141418] p-4 sm:p-8">
        <div className="mb-5 flex flex-col gap-4 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-[#F2B705]">
              <Award className="h-4 w-4 shrink-0" />
              <span>Уровень: {skillRank}</span>
            </div>
            <h2 id="missions-heading" className="mt-1 text-xl font-semibold text-[#F4F4F5] sm:text-2xl">
              Практические фото-миссии
            </h2>
            <p className="mt-1 text-sm text-[#9A9AA6]">
              Выберите задание — видоискатель сам включит нужный режим и сетку, а при нажатии «Снять» проверит результат.
            </p>
          </div>

          <div className="w-full sm:w-56">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9A9AA6]">Прогресс</span>
              <span className="font-telemetry font-semibold text-[#F4F4F5]">
                {completedCount} / {PHOTO_MISSIONS.length} ({progressPct}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#26262C]">
              <div
                className="h-full rounded-full bg-[#F2B705] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PHOTO_MISSIONS.map((mission) => {
            const done = completedMissionIds.includes(mission.id);
            const active = activeMissionId === mission.id;

            return (
              <article
                key={mission.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                  done
                    ? 'border-[#10B981]/45 bg-[#0F1513]'
                    : active
                      ? 'border-[#F2B705]/70 bg-[#171611]'
                      : 'border-[#26262C] bg-[#0D0D11]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#9A9AA6]">
                      {SHOOTING_MODE_META[mission.mode].label} · {mission.difficulty}
                    </span>
                    {done && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#10B981]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Выполнена
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 text-base font-semibold text-[#F4F4F5]">{mission.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#D4D4DC]">{mission.subtitle}</p>
                  <p className="mt-3 border-t border-[#26262C] pt-3 text-xs text-[#9A9AA6]">
                    Условие: {mission.checklistLabel}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onStartMission(mission)}
                  className={`mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition ${
                    done
                      ? 'border border-[#26262C] bg-[#141418] text-[#F4F4F5] hover:border-[#3A3A44]'
                      : 'bg-[#F2B705] text-[#0A0A0C] hover:brightness-105'
                  }`}
                >
                  <Play className="h-3.5 w-3.5" />
                  {done ? 'Повторить миссию' : active ? 'Продолжить в видоискателе' : 'Начать миссию'}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: Interactive Exposure Triangle Simulator */}
      <section className="rounded-2xl border border-[#26262C] bg-[#141418] p-4 sm:p-8">
        <div className="mb-5 max-w-2xl sm:mb-6">
          <h2 className="text-xl font-semibold text-[#F4F4F5] sm:text-2xl">Тренажёр треугольника экспозиции</h2>
          <p className="mt-1 text-sm text-[#9A9AA6]">
            Покрутите диафрагму, выдержку и ISO — картинка мгновенно покажет размытие фона, смаз движения и зерно.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12 lg:items-center">
          <div className="min-w-0 space-y-3 lg:col-span-6">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#26262C] bg-[#0A0A0C]">
              <img
                src={TRAINING_SCENES[1].imageUrl}
                alt="Симуляция треугольника экспозиции"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-[filter] duration-200"
                style={{
                  filter: `brightness(${brightnessScale}) blur(${(ap.blurPx * 0.45 + sh.motionBlur).toFixed(1)}px)`,
                }}
              />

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

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pt-8 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-telemetry text-xs text-[#F4F4F5]">
                  <span>
                    {ap.label} · {sh.label} · {iso.label}
                  </span>
                  <span className={evDiagnosis.color}>EV {totalEv > 0 ? `+${totalEv}` : totalEv}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#26262C] bg-[#0D0D11] px-3.5 py-3 sm:px-4">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                <span className="shrink-0 text-[#9A9AA6]">Экспонометр</span>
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
                  style={{ left: `${Math.max(4, Math.min(96, 50 + (totalEv / 3) * 46))}%` }}
                />
              </div>
            </div>
          </div>

          <div className="min-w-0 space-y-6 lg:col-span-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-[#F4F4F5]">
                  <Aperture className="h-4 w-4 shrink-0 text-[#F2B705]" />
                  <span className="truncate">Диафрагма (глубина резкости)</span>
                </span>
                <span className="shrink-0 font-telemetry text-base font-semibold text-[#F2B705]">{ap.label}</span>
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

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-[#F4F4F5]">
                  <Gauge className="h-4 w-4 shrink-0 text-[#F2B705]" />
                  <span className="truncate">Выдержка (контроль движения)</span>
                </span>
                <span className="shrink-0 font-telemetry text-base font-semibold text-[#F4F4F5]">{sh.label}</span>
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

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-[#F4F4F5]">
                  <SunMedium className="h-4 w-4 shrink-0 text-[#F2B705]" />
                  <span className="truncate">ISO (светочувствительность)</span>
                </span>
                <span className="shrink-0 font-telemetry text-base font-semibold text-[#F4F4F5]">{iso.label}</span>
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

      {/* SECTION 3: Composition & Framing Cheat Sheet */}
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
