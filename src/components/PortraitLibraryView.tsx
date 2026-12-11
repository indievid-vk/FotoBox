import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FlipHorizontal2,
  Footprints,
  Hand,
  Image as ImageIcon,
  Layers,
  ScanEye,
  Smile,
  Sparkles,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { PORTRAIT_LIGHTING_SCHEMES, PORTRAIT_POSES } from '../data/presets';
import type { LightingScheme } from '../data/presets';
import type { PoseAnatomyPart, PoseCategory, PoseTemplate } from '../types/photo';
import { ARPoseOverlay } from './ARPoseOverlay';

interface PortraitLibraryViewProps {
  activePoseId: string;
  onLaunchPoseInAr: (poseId: string) => void;
}

const PART_META: Record<
  PoseAnatomyPart,
  { short: string; full: string; icon: React.ComponentType<{ className?: string }> }
> = {
  face: { short: 'Лицо', full: 'Лицо, голова и взгляд', icon: Smile },
  hands: { short: 'Руки', full: 'Руки, кисти и пальцы', icon: Hand },
  posture: { short: 'Корпус', full: 'Корпус, плечи и осанка', icon: UserRound },
  legs: { short: 'Ноги', full: 'Ноги, колени и опора', icon: Footprints },
};

const FacePhotoPreview: React.FC<{ scheme: LightingScheme; lightSide: 'left' | 'right' }> = ({
  scheme,
  lightSide,
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [scheme.resultImageUrl]);

  const shouldMirror = scheme.photoOriginSide !== 'center' && scheme.photoOriginSide !== lightSide;

  return (
    <div className="relative aspect-[3/4] w-full max-w-[230px] overflow-hidden rounded-xl border border-[#26262C] bg-[#141418]">
      {!imgError ? (
        <img
          src={scheme.resultImageUrl}
          alt={`Пример портрета: ${scheme.name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`h-full w-full object-cover transition-transform duration-200 ${
            shouldMirror ? '-scale-x-100' : ''
          }`}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#1A1A22] to-[#0D0D11] p-4 text-center">
          <UserRound className="mb-2 h-8 w-8 text-[#F2B705]" />
          <span className="text-xs font-medium text-[#D4D4DC]">{scheme.name}</span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-3 pt-6 pb-2.5">
        <div className="text-[11px] font-medium text-[#F4F4F5]">
          {scheme.lightAngleDeg === 0
            ? 'Свет сверху по центру'
            : scheme.lightAngleDeg > 110
              ? `Контровой ${lightSide === 'left' ? 'слева' : 'справа'}`
              : `Свет ${lightSide === 'left' ? 'слева' : 'справа'} (${scheme.lightAngleDeg}°)`}
        </div>
      </div>
    </div>
  );
};

interface PoseStudyModalProps {
  pose: PoseTemplate;
  onClose: () => void;
  onLaunchPoseInAr: (poseId: string) => void;
  onSelectAdjacent: (direction: -1 | 1) => void;
  poseIndex: number;
  totalPoses: number;
}

const PoseStudyModal: React.FC<PoseStudyModalProps> = ({
  pose,
  onClose,
  onLaunchPoseInAr,
  onSelectAdjacent,
  poseIndex,
  totalPoses,
}) => {
  const [activeHotspotIdx, setActiveHotspotIdx] = useState(0);
  const [photoLayer, setPhotoLayer] = useState<'pins' | 'clean' | 'ar'>('pins');

  useEffect(() => {
    setActiveHotspotIdx(0);
  }, [pose.id]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowLeft') {
        onSelectAdjacent(-1);
      } else if (event.key === 'ArrowRight') {
        onSelectAdjacent(1);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, onSelectAdjacent]);

  const hotspots = pose.anatomy.hotspots;
  const activeHotspot = hotspots[activeHotspotIdx] ?? hotspots[0];
  const ActivePartIcon = PART_META[activeHotspot.part].icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pose-study-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-[1060px] flex-col overflow-hidden rounded-t-2xl border border-[#26262C] bg-[#101014] shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#26262C] bg-[#141418] px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#F2B705]">
              <span>
                Поза {poseIndex + 1} из {totalPoses}
              </span>
              <span className="text-[#52525E]">·</span>
              <span className="text-[#9A9AA6]">{pose.framing}</span>
              <span className="hidden text-[#52525E] sm:inline">·</span>
              <span className="hidden text-[#9A9AA6] sm:inline">{pose.lightLabel}</span>
            </div>
            <h2
              id="pose-study-title"
              className="mt-0.5 truncate text-base font-bold text-[#F4F4F5] sm:text-xl"
            >
              {pose.name}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectAdjacent(-1)}
              aria-label="Предыдущая поза"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#26262C] bg-[#0D0D11] text-[#D4D4DC] transition hover:border-[#3A3A44] hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectAdjacent(1)}
              aria-label="Следующая поза"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#26262C] bg-[#0D0D11] text-[#D4D4DC] transition hover:border-[#3A3A44] hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть разбор позы"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#26262C] bg-[#0D0D11] text-[#D4D4DC] transition hover:border-[#F2B705]/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            {/* LEFT: Interactive Real Photo with Numbered Anatomical Pins */}
            <div className="flex flex-col items-center lg:col-span-5">
              {/* Layer Switcher */}
              <div className="mb-3 flex w-full max-w-[420px] rounded-xl border border-[#26262C] bg-[#141418] p-1">
                <button
                  type="button"
                  onClick={() => setPhotoLayer('pins')}
                  className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition ${
                    photoLayer === 'pins'
                      ? 'bg-[#26262C] text-[#F2B705]'
                      : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
                  }`}
                >
                  <ScanEye className="h-3.5 w-3.5 shrink-0" />
                  Точки разбора
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoLayer('clean')}
                  className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition ${
                    photoLayer === 'clean'
                      ? 'bg-[#26262C] text-[#F2B705]'
                      : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5 shrink-0" />
                  Чистое фото
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoLayer('ar')}
                  className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition ${
                    photoLayer === 'ar'
                      ? 'bg-[#26262C] text-[#F2B705]'
                      : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  AR-силуэт
                </button>
              </div>

              {/* Exact Natural Aspect Photo Container for 100% Accurate Pin Placement */}
              <div className="relative w-full max-w-[420px] overflow-hidden rounded-2xl border border-[#26262C] bg-[#0A0A0D]">
                <img
                  src={pose.referenceImageUrl}
                  alt={`Реальное фото позы: ${pose.name}`}
                  referrerPolicy="no-referrer"
                  className={`block h-auto w-full select-none transition duration-200 ${
                    photoLayer === 'ar' ? 'opacity-35' : 'opacity-100'
                  }`}
                />

                {photoLayer === 'ar' && (
                  <ARPoseOverlay poseId={pose.id} opacity={0.95} showCues={true} />
                )}

                {photoLayer === 'pins' &&
                  hotspots.map((hotspot, idx) => {
                    const isSelected = idx === activeHotspotIdx;
                    return (
                      <button
                        key={`${pose.id}-${hotspot.part}-${idx}`}
                        type="button"
                        onClick={() => setActiveHotspotIdx(idx)}
                        style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
                        aria-label={`Точка ${idx + 1}: ${hotspot.label}`}
                        className={`group absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-bold shadow-lg transition ${
                          isSelected
                            ? 'z-20 scale-110 border-white bg-[#F2B705] text-[#0A0A0C] ring-4 ring-[#F2B705]/35'
                            : 'z-10 border-[#F2B705] bg-[#0A0A0C]/85 text-[#F4F4F5] hover:scale-105 hover:bg-[#F2B705] hover:text-[#0A0A0C]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
              </div>

              <p className="mt-2.5 text-center text-xs text-[#9A9AA6]">
                Нажимайте на номера прямо на фото, чтобы увидеть разбор положения тела
              </p>

              {/* Recommended Camera Settings */}
              <div className="mt-3 grid w-full max-w-[420px] grid-cols-4 gap-1.5 rounded-xl border border-[#26262C] bg-[#141418] p-2.5 text-center">
                <div>
                  <div className="text-[10px] text-[#71717E]">Диафрагма</div>
                  <div className="font-telemetry mt-0.5 text-xs font-semibold text-[#F4F4F5]">
                    {pose.recommendedSettings.aperture}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#71717E]">Выдержка</div>
                  <div className="font-telemetry mt-0.5 text-xs font-semibold text-[#F4F4F5]">
                    {pose.recommendedSettings.shutter}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#71717E]">ISO</div>
                  <div className="font-telemetry mt-0.5 text-xs font-semibold text-[#F4F4F5]">
                    {pose.recommendedSettings.iso.replace('ISO ', '')}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#71717E]">Фокусное</div>
                  <div className="font-telemetry mt-0.5 text-xs font-semibold text-[#F4F4F5]">
                    {pose.recommendedSettings.focalLength}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: Anatomical Breakdown (How + Why) */}
            <div className="min-w-0 space-y-4 lg:col-span-7">
              {/* Body-part Selector Buttons */}
              <div>
                <div className="mb-2 text-xs font-medium text-[#9A9AA6]">
                  Выберите зону для детального разбора:
                </div>
                <div className="flex flex-wrap gap-2">
                  {hotspots.map((hotspot, idx) => {
                    const meta = PART_META[hotspot.part];
                    const Icon = meta.icon;
                    const isSelected = idx === activeHotspotIdx;
                    return (
                      <button
                        key={`${pose.id}-tab-${idx}`}
                        type="button"
                        onClick={() => {
                          setActiveHotspotIdx(idx);
                          if (photoLayer === 'clean') setPhotoLayer('pins');
                        }}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                          isSelected
                            ? 'border-[#F2B705] bg-[#F2B705] text-[#0A0A0C]'
                            : 'border-[#26262C] bg-[#141418] text-[#D4D4DC] hover:border-[#3A3A44] hover:text-white'
                        }`}
                      >
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                            isSelected ? 'bg-[#0A0A0C]/15 text-[#0A0A0C]' : 'bg-[#26262C] text-[#F2B705]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{meta.short}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Hotspot Detail Card */}
              <div className="rounded-2xl border border-[#F2B705]/45 bg-[#16161C] p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F2B705] text-sm font-bold text-[#0A0A0C]">
                    {activeHotspotIdx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#F2B705]">
                      <ActivePartIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{PART_META[activeHotspot.part].full}</span>
                    </div>
                    <h3 className="mt-0.5 text-base font-bold text-[#F4F4F5] sm:text-lg">
                      {activeHotspot.label}
                    </h3>
                  </div>
                </div>

                <div className="mt-4 space-y-3 text-sm leading-relaxed">
                  <div className="rounded-xl border border-[#26262C] bg-[#0D0D11] p-3.5">
                    <div className="text-xs font-semibold tracking-wide text-[#F4F4F5] uppercase">
                      Как расположить
                    </div>
                    <p className="mt-1.5 text-[#E4E4EC]">{activeHotspot.how}</p>
                  </div>

                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-400 uppercase">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Почему так правильно</span>
                    </div>
                    <p className="mt-1.5 text-[#E4E4EC]">{activeHotspot.why}</p>
                  </div>
                </div>
              </div>

              {/* Quick List of All Body Parts for Scanning */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#9A9AA6]">Все точки этой позы</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {hotspots.map((hotspot, idx) => {
                    const isSelected = idx === activeHotspotIdx;
                    return (
                      <button
                        key={`${pose.id}-summary-${idx}`}
                        type="button"
                        onClick={() => setActiveHotspotIdx(idx)}
                        className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                          isSelected
                            ? 'border-[#F2B705]/60 bg-[#F2B705]/10'
                            : 'border-[#26262C] bg-[#141418] hover:border-[#3A3A44]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                            isSelected ? 'bg-[#F2B705] text-[#0A0A0C]' : 'bg-[#26262C] text-[#D4D4DC]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F4F4F5]">{hotspot.label}</div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#9A9AA6]">
                            {hotspot.why}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Overall Why It Works + Common Mistake */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#26262C] bg-[#141418] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F2B705]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>Главный секрет позы</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#D4D4DC]">
                    {pose.anatomy.whyItWorks}
                  </p>
                </div>

                <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>Частая ошибка (как не надо)</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#E4D4D8]">
                    {pose.anatomy.avoidMistake}
                  </p>
                </div>
              </div>

              {/* Camera Angle & Lighting Note */}
              <div className="rounded-xl border border-[#26262C] bg-[#141418] p-3.5 text-xs leading-relaxed text-[#D4D4DC]">
                <p>
                  <span className="font-semibold text-[#F4F4F5]">Ракурс фотографа: </span>
                  {pose.angleTip}
                </p>
                <p className="mt-2">
                  <span className="font-semibold text-[#F4F4F5]">Свет: </span>
                  {pose.lightingTip}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Bottom CTA Bar */}
        <div className="flex flex-col gap-2 border-t border-[#26262C] bg-[#141418] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="text-xs text-[#9A9AA6]">
            Откройте эту позу как полупрозрачный AR-контур прямо поверх вашей камеры
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onLaunchPoseInAr(pose.id);
            }}
            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F2B705] px-5 py-2.5 text-sm font-semibold text-[#0A0A0C] transition hover:brightness-105 active:scale-[0.98] sm:w-auto"
          >
            <Camera className="h-4 w-4" />
            Открыть в AR-видоискателе
          </button>
        </div>
      </div>
    </div>
  );
};

export const PortraitLibraryView: React.FC<PortraitLibraryViewProps> = ({
  activePoseId,
  onLaunchPoseInAr,
}) => {
  const [poseCategory, setPoseCategory] = useState<PoseCategory>('all');
  const [cardPreviewMode, setCardPreviewMode] = useState<Record<string, 'photo' | 'ar'>>({});
  const [globalPreviewMode, setGlobalPreviewMode] = useState<'photo' | 'ar'>('photo');
  const [studyingPoseId, setStudyingPoseId] = useState<string | null>(null);
  const [selectedSchemeId, setSelectedSchemeId] = useState(PORTRAIT_LIGHTING_SCHEMES[0].id);
  const [lightSide, setLightSide] = useState<'left' | 'right'>('left');

  const poseCategories = useMemo<{ id: PoseCategory; label: string }[]>(() => {
    const countOf = (cat: Exclude<PoseCategory, 'all'>) =>
      PORTRAIT_POSES.filter((p) => p.category === cat).length;
    return [
      { id: 'all', label: `Все (${PORTRAIT_POSES.length})` },
      { id: 'beach', label: `Пляжные (${countOf('beach')})` },
      { id: 'kids', label: `Дети (${countOf('kids')})` },
      { id: 'cinematic', label: `Киношные (${countOf('cinematic')})` },
      { id: 'solo', label: `Портреты (${countOf('solo')})` },
      { id: 'fullbody', label: `Полный рост (${countOf('fullbody')})` },
      { id: 'seated', label: `Сидячие (${countOf('seated')})` },
      { id: 'couple', label: `Парные (${countOf('couple')})` },
    ];
  }, []);

  const filteredPoses = useMemo(() => {
    if (poseCategory === 'all') return PORTRAIT_POSES;
    return PORTRAIT_POSES.filter((p) => p.category === poseCategory);
  }, [poseCategory]);

  const studyingPose = useMemo(
    () => (studyingPoseId ? PORTRAIT_POSES.find((p) => p.id === studyingPoseId) ?? null : null),
    [studyingPoseId],
  );

  const studyingPoseIdx = useMemo(() => {
    if (!studyingPose) return 0;
    const idx = filteredPoses.findIndex((p) => p.id === studyingPose.id);
    return idx >= 0 ? idx : PORTRAIT_POSES.findIndex((p) => p.id === studyingPose.id);
  }, [filteredPoses, studyingPose]);

  const handleSelectAdjacentPose = (direction: -1 | 1) => {
    const pool = filteredPoses.length > 0 ? filteredPoses : PORTRAIT_POSES;
    const currentIdx = pool.findIndex((p) => p.id === studyingPoseId);
    const safeIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextIdx = (safeIdx + direction + pool.length) % pool.length;
    setStudyingPoseId(pool[nextIdx].id);
  };

  const selectedScheme =
    PORTRAIT_LIGHTING_SCHEMES.find((s) => s.id === selectedSchemeId) ?? PORTRAIT_LIGHTING_SCHEMES[0];

  // Top-down studio coordinate math
  const cx = 160;
  const cy = 146;
  const cameraY = 274;
  const sideSign = lightSide === 'left' ? 1 : -1;
  const absDeg = selectedScheme.lightAngleDeg;
  const svgAngleDeg = 90 + sideSign * absDeg;
  const rad = (svgAngleDeg * Math.PI) / 180;

  const lightRadius = absDeg === 0 ? 64 : 94;
  const lightX = cx + Math.cos(rad) * lightRadius;
  const lightY = cy + Math.sin(rad) * lightRadius;

  const beamSpread = 0.24;
  const beamX1 = cx + Math.cos(rad + Math.PI - beamSpread) * 24;
  const beamY1 = cy + Math.sin(rad + Math.PI - beamSpread) * 24;
  const beamX2 = cx + Math.cos(rad + Math.PI + beamSpread) * 24;
  const beamY2 = cy + Math.sin(rad + Math.PI + beamSpread) * 24;

  const arcR = 46;
  const arcStartX = cx;
  const arcStartY = cy + arcR;
  const arcEndX = cx + Math.cos(rad) * arcR;
  const arcEndY = cy + Math.sin(rad) * arcR;
  const sweepFlag = sideSign > 0 ? 1 : 0;
  const largeArcFlag = absDeg > 180 ? 1 : 0;
  const midRad = ((90 + (sideSign * absDeg) / 2) * Math.PI) / 180;
  const angleLabelX = cx + Math.cos(midRad) * (arcR + 15);
  const angleLabelY = cy + Math.sin(midRad) * (arcR + 15);

  const headRotateDeg = sideSign * selectedScheme.modelTurnDeg;

  const gradRad = ((svgAngleDeg - headRotateDeg) * Math.PI) / 180;
  const gradX1 = 50 + Math.cos(gradRad) * 50;
  const gradY1 = 50 + Math.sin(gradRad) * 50;
  const gradX2 = 50 - Math.cos(gradRad) * 50;
  const gradY2 = 50 - Math.sin(gradRad) * 50;

  const isBacklight = absDeg > 110;

  const handleGlobalPreviewSwitch = (nextMode: 'photo' | 'ar') => {
    setGlobalPreviewMode(nextMode);
    setCardPreviewMode({});
  };

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-10 px-3.5 py-6 sm:space-y-12 sm:px-6 sm:py-8 lg:px-8">
      {/* Header */}
      <div className="max-w-3xl">
        <p className="text-sm font-medium text-[#F2B705]">Банк реальных поз и режиссура портрета</p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#F4F4F5] [text-wrap:balance] sm:text-4xl">
          Правильные позы на реальных фото: руки, ноги, лицо и осанка
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#9A9AA6] sm:mt-3 sm:text-[15px]">
          Откройте <strong className="text-[#F4F4F5]">«Разбор позы»</strong> на любой фотографии, чтобы нажимать
          на точки на теле модели и видеть, как правильно поставить кисти, стопы, корпус и подбородок — и{' '}
          <strong className="text-[#F4F4F5]">почему это работает визуально</strong>.
        </p>
      </div>

      {/* Real Photo Pose Bank Grid */}
      <section aria-labelledby="ar-poses-heading">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="ar-poses-heading" className="text-lg font-semibold text-[#F4F4F5] sm:text-xl">
              Банк поз с анатомическим разбором ({PORTRAIT_POSES.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#9A9AA6]">
              Нажмите на фото для интерактивного разбора по точкам или переключитесь на AR-контур
            </p>
          </div>

          <div className="w-full sm:w-auto">
            {/* Global Photo vs AR toggle */}
            <div className="flex w-full rounded-xl border border-[#26262C] bg-[#141418] p-1 sm:inline-flex sm:w-auto">
              <button
                type="button"
                onClick={() => handleGlobalPreviewSwitch('photo')}
                className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition sm:flex-initial ${
                  globalPreviewMode === 'photo'
                    ? 'bg-[#26262C] text-[#F2B705]'
                    : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                Реальное фото
              </button>
              <button
                type="button"
                onClick={() => handleGlobalPreviewSwitch('ar')}
                className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition sm:flex-initial ${
                  globalPreviewMode === 'ar'
                    ? 'bg-[#26262C] text-[#F2B705]'
                    : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
                }`}
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                AR-контур
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mb-5 flex flex-wrap gap-2">
          {poseCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setPoseCategory(cat.id)}
              className={`min-h-[38px] rounded-xl border px-3.5 text-xs font-medium whitespace-nowrap transition ${
                poseCategory === cat.id
                  ? 'border-[#F2B705] bg-[#F2B705] text-[#0A0A0C]'
                  : 'border-[#26262C] bg-[#141418] text-[#D4D4DC] hover:border-[#3A3A44]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredPoses.map((pose) => {
            const isCurrent = pose.id === activePoseId;
            const viewMode = cardPreviewMode[pose.id] ?? globalPreviewMode;

            return (
              <article
                key={pose.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-[#141418] transition ${
                  isCurrent ? 'border-[#F2B705]/70' : 'border-[#26262C] hover:border-[#3A3A44]'
                }`}
              >
                {/* Interactive Real Photo / AR Blueprint Preview */}
                <div className="group relative aspect-[4/5] w-full overflow-hidden border-b border-[#26262C] bg-[#0A0A0D]">
                  <button
                    type="button"
                    onClick={() => setStudyingPoseId(pose.id)}
                    aria-label={`Открыть анатомический разбор позы: ${pose.name}`}
                    className="block h-full w-full text-left focus:outline-none"
                  >
                    {viewMode === 'photo' ? (
                      <img
                        src={pose.referenceImageUrl}
                        alt={`Реальное фото позы: ${pose.name}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <>
                        <img
                          src={pose.referenceImageUrl}
                          alt={`AR-схема позы: ${pose.name}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top opacity-20"
                        />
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
                        <ARPoseOverlay poseId={pose.id} opacity={0.94} showCues={true} />
                      </>
                    )}

                    {/* Bottom Overlay Caption inviting Study */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-3.5 pt-10 pb-3">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#F4F4F5]">
                        <span className="inline-flex items-center gap-1 text-[#F2B705]">
                          <ScanEye className="h-3.5 w-3.5" />
                          Разбор ({pose.anatomy.hotspots.length} точки):
                        </span>
                        <span className="text-[#D4D4DC]">
                          {pose.anatomy.hotspots.map((h) => PART_META[h.part].short).join(' · ')}
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Per-card quick Photo / AR toggle */}
                  <div className="absolute top-2.5 right-2.5 inline-flex rounded-lg border border-white/15 bg-[#0A0A0C]/80 p-0.5 backdrop-blur-md">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCardPreviewMode((prev) => ({ ...prev, [pose.id]: 'photo' }));
                      }}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                        viewMode === 'photo' ? 'bg-[#F2B705] text-[#0A0A0C]' : 'text-[#D4D4DC] hover:text-white'
                      }`}
                    >
                      Фото
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCardPreviewMode((prev) => ({ ...prev, [pose.id]: 'ar' }));
                      }}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                        viewMode === 'ar' ? 'bg-[#F2B705] text-[#0A0A0C]' : 'text-[#D4D4DC] hover:text-white'
                      }`}
                    >
                      AR
                    </button>
                  </div>
                </div>

                {/* Details */}
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="text-xs text-[#9A9AA6]">
                    {pose.framing} · {pose.lightLabel}
                  </div>
                  <h3 className="mt-1 text-lg font-semibold text-[#F4F4F5]">{pose.name}</h3>
                  <p className="mt-0.5 text-sm text-[#9A9AA6]">{pose.subtitle}</p>

                  {/* Why It Works Summary */}
                  <div className="mt-3.5 rounded-xl border border-[#26262C] bg-[#0D0D11] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F2B705]">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Почему это работает</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#D4D4DC]">{pose.anatomy.whyItWorks}</p>
                  </div>

                  {/* Quick Body-Part Hints */}
                  <div className="mt-3 space-y-1.5 text-xs text-[#B8B8C4]">
                    {pose.anatomy.hotspots.slice(0, 2).map((h, idx) => (
                      <div key={`${pose.id}-hint-${idx}`} className="flex items-start gap-2">
                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#26262C] text-[10px] font-bold text-[#F2B705]">
                          {idx + 1}
                        </span>
                        <span className="line-clamp-2 leading-relaxed">
                          <strong className="text-[#F4F4F5]">{PART_META[h.part].short}: </strong>
                          {h.how}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Camera Telemetry */}
                  <div className="mt-auto pt-4">
                    <div className="font-telemetry border-t border-[#26262C] pt-3 text-xs text-[#9A9AA6]">
                      {pose.recommendedSettings.aperture} · {pose.recommendedSettings.shutter} ·{' '}
                      {pose.recommendedSettings.focalLength}
                    </div>

                    {/* Dual Action Row */}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setStudyingPoseId(pose.id)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#F2B705]/45 bg-[#F2B705]/10 px-3 py-2 text-xs font-semibold text-[#F2B705] transition hover:bg-[#F2B705]/20 active:scale-[0.98]"
                      >
                        <ScanEye className="h-4 w-4 shrink-0" />
                        <span>Разбор позы</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onLaunchPoseInAr(pose.id)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#F2B705] px-3 py-2 text-xs font-semibold text-[#0A0A0C] transition hover:brightness-105 active:scale-[0.98]"
                      >
                        <Camera className="h-4 w-4 shrink-0" />
                        <span>В AR-камеру</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Interactive Top-Down + Real Portrait Lighting Schemes Studio */}
      <section
        aria-labelledby="lighting-schemes-heading"
        className="rounded-2xl border border-[#26262C] bg-[#141418] p-4 sm:p-8"
      >
        <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 max-w-2xl">
            <h2 id="lighting-schemes-heading" className="text-xl font-semibold text-[#F4F4F5] sm:text-2xl">
              Интерактивные схемы освещения лица
            </h2>
            <p className="mt-1.5 text-sm text-[#9A9AA6]">
              Слева показана расстановка <strong className="text-[#F4F4F5]">вид сверху</strong> (где стоите вы с
              камерой, куда смотрит модель и откуда падает свет), а рядом — реальный пример результата на лице.
            </p>
          </div>

          {absDeg !== 0 && (
            <button
              type="button"
              onClick={() => setLightSide((s) => (s === 'left' ? 'right' : 'left'))}
              className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-xl border border-[#26262C] bg-[#0D0D11] px-3.5 text-xs font-medium text-[#D4D4DC] whitespace-nowrap shrink-0 transition hover:border-[#3A3A44] hover:text-[#F4F4F5]"
            >
              <FlipHorizontal2 className="h-3.5 w-3.5 text-[#F2B705]" />
              Свет {lightSide === 'left' ? 'слева' : 'справа'}
            </button>
          )}
        </div>

        {/* Scheme Selector Tabs */}
        <div className="mb-5 flex flex-wrap gap-2 sm:mb-6">
          {PORTRAIT_LIGHTING_SCHEMES.map((scheme) => (
            <button
              key={scheme.id}
              type="button"
              onClick={() => setSelectedSchemeId(scheme.id)}
              className={`min-h-[40px] rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition sm:px-3.5 sm:text-sm ${
                scheme.id === selectedScheme.id
                  ? 'border-[#F2B705] bg-[#F2B705] text-[#0A0A0C]'
                  : 'border-[#26262C] bg-[#0D0D11] text-[#D4D4DC] hover:border-[#3A3A44]'
              }`}
            >
              {scheme.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 items-start gap-6 sm:gap-8 lg:grid-cols-12">
          {/* LEFT: Accurate Top-Down Floorplan + Real Portrait Photo Preview */}
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-12 lg:col-span-7">
            <div className="flex min-w-0 flex-col rounded-2xl border border-[#26262C] bg-[#0A0A0C] p-3.5 sm:col-span-7 sm:p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F4F4F5]">План расстановки (вид сверху)</span>
                <span className="font-telemetry text-[#F2B705]">
                  {absDeg === 0 ? '0° по оси' : `${absDeg}° от камеры`}
                </span>
              </div>

              <svg
                viewBox="0 0 320 315"
                className="mx-auto h-auto w-full max-w-[310px]"
                role="img"
                aria-label={`Схема вида сверху: ${selectedScheme.name}`}
              >
                <defs>
                  <linearGradient id="headLightGrad" x1={`${gradX1}%`} y1={`${gradY1}%`} x2={`${gradX2}%`} y2={`${gradY2}%`}>
                    <stop offset="0%" stopColor="#FDE68A" />
                    <stop offset="52%" stopColor="#8A7664" />
                    <stop offset="100%" stopColor="#1D1D24" />
                  </linearGradient>
                  <linearGradient id="lightBeamGrad" x1={lightX} y1={lightY} x2={cx} y2={cy} gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#F2B705" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#F2B705" stopOpacity="0.03" />
                  </linearGradient>
                  <linearGradient id="camFovGrad" x1={cx} y1={cameraY - 12} x2={cx} y2={cy} gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#F4F4F5" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#F4F4F5" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                <circle cx={cx} cy={cy} r="94" stroke="#22222A" strokeDasharray="4 4" fill="none" />
                <circle cx={cx} cy={cy} r="46" stroke="#1A1A21" fill="none" />

                <line x1="70" y1="22" x2="250" y2="22" stroke="#2A2A34" strokeWidth="2" strokeLinecap="round" />
                <text x={cx} y="15" textAnchor="middle" fill="#71717E" fontSize="10" fontFamily="Manrope, sans-serif">
                  Фон (позади модели)
                </text>

                <polygon
                  points={`${cx},${cameraY - 14} ${cx - 54},${cy + 6} ${cx + 54},${cy + 6}`}
                  fill="url(#camFovGrad)"
                />
                <line
                  x1={cx}
                  y1={cameraY - 18}
                  x2={cx}
                  y2={cy + 26}
                  stroke="#9A9AA6"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />

                {absDeg > 0 && (
                  <>
                    <path
                      d={`M ${arcStartX} ${arcStartY} A ${arcR} ${arcR} 0 ${largeArcFlag} ${sweepFlag} ${arcEndX} ${arcEndY}`}
                      fill="none"
                      stroke="#F2B705"
                      strokeOpacity="0.65"
                      strokeWidth="1.4"
                    />
                    <text
                      x={angleLabelX}
                      y={angleLabelY}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#F2B705"
                      fontSize="10.5"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {absDeg}°
                    </text>
                  </>
                )}

                <polygon
                  points={`${lightX},${lightY} ${beamX1},${beamY1} ${beamX2},${beamY2}`}
                  fill="url(#lightBeamGrad)"
                />
                <line
                  x1={lightX}
                  y1={lightY}
                  x2={cx}
                  y2={cy}
                  stroke="#F2B705"
                  strokeWidth="1.8"
                  strokeDasharray="5 4"
                />

                {isBacklight && (
                  <g>
                    <path
                      d="M118 228 Q160 218 202 228"
                      fill="none"
                      stroke="#9A9AA6"
                      strokeOpacity="0.55"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <text
                      x={cx}
                      y="240"
                      textAnchor="middle"
                      fill="#9A9AA6"
                      fontSize="9.5"
                      fontFamily="Manrope, sans-serif"
                    >
                      Мягкий свет неба / отражатель
                    </text>
                  </g>
                )}

                <g transform={`translate(${lightX}, ${lightY})`}>
                  {selectedScheme.sourceKind === 'window' ? (
                    <g transform={`rotate(${svgAngleDeg - 90})`}>
                      <rect
                        x="-26"
                        y="-7"
                        width="52"
                        height="14"
                        rx="4"
                        fill="#F2B705"
                        fillOpacity="0.22"
                        stroke="#F2B705"
                        strokeWidth="2"
                      />
                      <line x1="-8" y1="-7" x2="-8" y2="7" stroke="#F2B705" strokeWidth="1.4" />
                      <line x1="8" y1="-7" x2="8" y2="7" stroke="#F2B705" strokeWidth="1.4" />
                    </g>
                  ) : (
                    <>
                      <circle r="16" fill="#F2B705" fillOpacity="0.18" stroke="#F2B705" strokeWidth="2" />
                      <circle r="5.5" fill="#F2B705" />
                    </>
                  )}
                </g>

                <text
                  x={Math.max(54, Math.min(266, lightX))}
                  y={lightY < cy ? lightY - 22 : lightY + 28}
                  textAnchor="middle"
                  fill="#F2B705"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="Manrope, sans-serif"
                >
                  {selectedScheme.sourceLabel}
                </text>

                <g transform={`translate(${cx}, ${cy}) rotate(${headRotateDeg})`}>
                  <ellipse cx="0" cy="-3" rx="34" ry="13" fill="#1B1B22" stroke="#52525E" strokeWidth="1.6" />
                  <circle cx="-17" cy="1" r="3.5" fill="#7A6858" />
                  <circle cx="17" cy="1" r="3.5" fill="#7A6858" />
                  <polygon points="-4.5,15 4.5,15 0,24" fill="#F4F4F5" />
                  <circle
                    cx="0"
                    cy="0"
                    r="17"
                    fill="url(#headLightGrad)"
                    stroke="#F4F4F5"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M-15 -5 A 16 16 0 0 1 15 -5 C8 -10 -8 -10 -15 -5 Z"
                    fill="#141418"
                    fillOpacity="0.72"
                  />
                  <line x1="0" y1="26" x2="0" y2="35" stroke="#F4F4F5" strokeOpacity="0.65" strokeWidth="1.4" />
                  <path d="M-3 32 L0 36 L3 32" fill="none" stroke="#F4F4F5" strokeOpacity="0.65" strokeWidth="1.4" />
                </g>
                <text
                  x={cx}
                  y={cy - 24}
                  textAnchor="middle"
                  fill="#F4F4F5"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="Manrope, sans-serif"
                >
                  Модель (лицом к камере)
                </text>

                <g transform={`translate(${cx}, ${cameraY})`}>
                  <rect x="-8" y="-19" width="16" height="8" rx="2" fill="#26262F" stroke="#F2B705" strokeWidth="1.4" />
                  <rect x="-22" y="-12" width="44" height="22" rx="5" fill="#18181F" stroke="#F4F4F5" strokeWidth="1.8" />
                  <rect x="-7" y="-2" width="14" height="7" rx="2" fill="#2E2E38" />
                  <text
                    x="0"
                    y="26"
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

              <div className="mt-2 border-t border-[#26262C] pt-2.5 text-center text-xs text-[#9A9AA6]">
                Высота источника: <span className="font-medium text-[#F4F4F5]">{selectedScheme.lightHeightLabel}</span>
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-center justify-between rounded-2xl border border-[#26262C] bg-[#0A0A0C] p-4 sm:col-span-5">
              <div className="w-full text-center">
                <div className="text-xs font-semibold text-[#F4F4F5]">Результат на лице</div>
                <div className="mt-0.5 text-[11px] text-[#9A9AA6]">Как увидит камера</div>
              </div>

              <div className="my-3 flex w-full items-center justify-center">
                <FacePhotoPreview scheme={selectedScheme} lightSide={lightSide} />
              </div>

              <p className="w-full border-t border-[#26262C] pt-2.5 text-center text-xs leading-relaxed text-[#D4D4DC]">
                {selectedScheme.shadowSummary}
              </p>
            </div>
          </div>

          {/* RIGHT: Lighting Scheme Playbook */}
          <div className="min-w-0 space-y-4 lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#F2B705]">
              <Sun className="h-4 w-4 shrink-0" />
              <span>
                {absDeg === 0
                  ? 'Свет строго по оси камеры (0°)'
                  : isBacklight
                    ? `Контровой свет позади модели (${absDeg}°)`
                    : `Угол ${absDeg}° ${lightSide === 'left' ? 'слева' : 'справа'} от камеры`}
              </span>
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
              className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#F2B705]/50 bg-[#F2B705]/10 px-4 py-2 text-sm font-semibold text-[#F2B705] transition hover:bg-[#F2B705]/20 sm:w-auto"
            >
              Отработать в видоискателе
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Anatomical Pose Study Modal */}
      {studyingPose && (
        <PoseStudyModal
          pose={studyingPose}
          onClose={() => setStudyingPoseId(null)}
          onLaunchPoseInAr={onLaunchPoseInAr}
          onSelectAdjacent={handleSelectAdjacentPose}
          poseIndex={studyingPoseIdx}
          totalPoses={filteredPoses.length > 0 ? filteredPoses.length : PORTRAIT_POSES.length}
        />
      )}
    </div>
  );
};
