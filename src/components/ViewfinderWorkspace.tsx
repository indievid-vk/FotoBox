import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Aperture,
  Camera,
  Check,
  CheckCircle2,
  Contrast,
  FlipHorizontal2,
  Focus,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  Move,
  RefreshCw,
  RotateCcw,
  ScanEye,
  SlidersHorizontal,
  Sparkles,
  Sun,
  SwitchCamera,
  Target,
  Upload,
  UserRound,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { PORTRAIT_POSES, SHOOTING_MODE_META, TRAINING_SCENES } from '../data/presets';
import type {
  AiFrameAnalysis,
  CapturedShot,
  GuideType,
  OpticalMetrics,
  PhotoMission,
  ShootingMode,
  SourceType,
  SubjectTargetBox,
} from '../types/photo';
import { analyzeSourcePixels } from '../utils/opticalAnalyzer';
import { isSpeechSupported, speakCoachCue, stopVoiceCoach } from '../utils/voiceCoach';
import { ARPoseOverlay } from './ARPoseOverlay';
import { CompositionOverlay } from './CompositionOverlay';
import { ZebraOverlay } from './ZebraOverlay';

interface ViewfinderWorkspaceProps {
  mode: ShootingMode;
  onModeChange: (mode: ShootingMode) => void;
  activePoseId: string;
  onSelectPose: (poseId: string) => void;
  showArPose: boolean;
  onToggleArPose: (show: boolean) => void;
  onSaveShot: (shot: CapturedShot) => void;
  isOnline: boolean;
  onJumpToPortraitLibrary: () => void;
  activeMission: PhotoMission | null;
  onClearMission: () => void;
  onCompleteMission: (missionId: string) => void;
  completedMissionIds: string[];
}

const GUIDE_OPTIONS: { id: GuideType; label: string }[] = [
  { id: 'thirds', label: 'Трети' },
  { id: 'golden', label: 'Спираль' },
  { id: 'diagonals', label: 'Диагонали' },
  { id: 'center', label: 'Центр' },
  { id: 'none', label: 'Без сетки' },
];

const DEFAULT_TARGETS: Record<ShootingMode, SubjectTargetBox> = {
  portrait: { x: 60, y: 36, width: 34, height: 50, label: 'Глаза на верхней трети' },
  object: { x: 58, y: 58, width: 36, height: 36, label: 'Точка акцента предмета' },
  landscape: { x: 50, y: 38, width: 52, height: 34, label: 'Точка схода / Горизонт' },
  street: { x: 36, y: 48, width: 32, height: 54, label: 'Воздух по ходу движения' },
};

const APERTURE_STOPS = ['f/1.4', 'f/1.8', 'f/2.0', 'f/2.8', 'f/4.0', 'f/5.6', 'f/8.0', 'f/11'];
const SHUTTER_STOPS = ['1/1000 с', '1/500 с', '1/250 с', '1/125 с', '1/60 с', '1/30 с'];
const ISO_STOPS = ['ISO 100', 'ISO 200', 'ISO 400', 'ISO 800', 'ISO 1600', 'ISO 3200'];

export const ViewfinderWorkspace: React.FC<ViewfinderWorkspaceProps> = ({
  mode,
  onModeChange,
  activePoseId,
  onSelectPose,
  showArPose,
  onToggleArPose,
  onSaveShot,
  isOnline,
  onJumpToPortraitLibrary,
  activeMission,
  onClearMission,
  onCompleteMission,
  completedMissionIds,
}) => {
  // Media source state
  const [sourceType, setSourceType] = useState<SourceType>('scene');
  const [selectedSceneId, setSelectedSceneId] = useState<string>(TRAINING_SCENES[0].id);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  // Composition, Zebra, Voice & AR overlay controls
  const [guide, setGuide] = useState<GuideType>('thirds');
  const [flipGolden, setFlipGolden] = useState(false);
  const [showTargetZone, setShowTargetZone] = useState(true);
  const [showHorizon, setShowHorizon] = useState(true);
  const [showZebra, setShowZebra] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [horizonDeg, setHorizonDeg] = useState(0);
  const [arOpacity, setArOpacity] = useState(0.62);
  const [arMirrored, setArMirrored] = useState(false);
  const [arScale, setArScale] = useState(1);
  const [showArCues, setShowArCues] = useState(true);

  // Interactive framing (pan & zoom for practice scenes / uploaded photos)
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1.12);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Practice manual dials simulation
  const [practiceManual, setPracticeManual] = useState(false);
  const [apertureIdx, setApertureIdx] = useState(2); // f/2.0
  const [shutterIdx, setShutterIdx] = useState(2); // 1/250
  const [isoIdx, setIsoIdx] = useState(1); // ISO 200

  // Real-time optical telemetry & Gemini AI vision analysis
  const [metrics, setMetrics] = useState<OpticalMetrics | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AiFrameAnalysis | null>(null);
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [autoAiEnabled, setAutoAiEnabled] = useState(false);

  // Shutter flash & feedback toast
  const [shutterFlash, setShutterFlash] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechAvailable = useMemo(() => isSpeechSupported(), []);

  const activeScene = useMemo(
    () => TRAINING_SCENES.find((s) => s.id === selectedSceneId) ?? TRAINING_SCENES[0],
    [selectedSceneId]
  );

  const activePose = useMemo(
    () => PORTRAIT_POSES.find((p) => p.id === activePoseId) ?? PORTRAIT_POSES[0],
    [activePoseId]
  );

  // Pre-configure viewfinder when user launches a Photo Mission
  useEffect(() => {
    if (!activeMission) return;
    setGuide(activeMission.recommendedGuide);
    if (activeMission.recommendedSceneId && sourceType !== 'camera') {
      setSelectedSceneId(activeMission.recommendedSceneId);
      setSourceType('scene');
      setPan({ x: 0, y: 0 });
      setZoom(1.1);
    }
    if (activeMission.recommendedPoseId) {
      onSelectPose(activeMission.recommendedPoseId);
      onToggleArPose(true);
    } else {
      onToggleArPose(false);
    }
  }, [activeMission?.id]);

  // Effective target placement box: AI target > AR pose target (in portrait) > mode default
  const effectiveTargetBox: SubjectTargetBox = useMemo(() => {
    if (aiAnalysis?.subjectTarget) {
      return aiAnalysis.subjectTarget;
    }
    if (mode === 'portrait' && showArPose) {
      return activePose.targetBox;
    }
    return DEFAULT_TARGETS[mode];
  }, [aiAnalysis, mode, showArPose, activePose]);

  // Switch scene helper
  const handleSelectScene = (sceneId: string) => {
    const found = TRAINING_SCENES.find((s) => s.id === sceneId);
    if (!found) return;
    setSelectedSceneId(sceneId);
    setSourceType('scene');
    setImageLoadFailed(false);
    setPan({ x: 0, y: 0 });
    setZoom(1.1);
    onModeChange(found.mode);
    setGuide(found.recommendedGuide);
    if (found.recommendedPoseId) {
      onSelectPose(found.recommendedPoseId);
      onToggleArPose(true);
    } else {
      onToggleArPose(false);
    }
    setAiAnalysis(null);
    setAiError(null);
  };

  // Start / Stop live camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (preferredFacing: 'environment' | 'user' = facingMode) => {
      stopCamera();
      setCameraError(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Браузер не поддерживает доступ к камере. Вы можете тренироваться на учебных сценах или загрузить фото.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: preferredFacing },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied')) {
          setCameraError(
            'Доступ к камере запрещён. Разрешите камеру в настройках браузера или выберите учебную сцену для практики.'
          );
        } else {
          setCameraError(
            'Камера не найдена на этом устройстве. Используйте интерактивные учебные сцены или загрузите снимок.'
          );
        }
      }
    },
    [facingMode, stopCamera]
  );

  useEffect(() => {
    if (sourceType === 'camera') {
      startCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [sourceType, facingMode, startCamera, stopCamera]);

  // Stop voice speech on unmount
  useEffect(() => {
    return () => stopVoiceCoach();
  }, []);

  // Device orientation horizon level on mobile devices
  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma === 'number' && !Number.isNaN(e.gamma)) {
        const clamped = Math.max(-25, Math.min(25, Math.round(e.gamma * 10) / 10));
        setHorizonDeg(clamped);
      }
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, []);

  // Real-time local pixel optical analyzer loop (works 100% offline!)
  const runOpticalPass = useCallback(() => {
    if (sourceType === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
      const result = analyzeSourcePixels(videoRef.current, mode, guide, effectiveTargetBox);
      if (result) setMetrics(result);
    } else if ((sourceType === 'scene' || sourceType === 'upload') && imageRef.current && imageRef.current.complete) {
      const result = analyzeSourcePixels(imageRef.current, mode, guide, effectiveTargetBox, {
        panX: pan.x,
        panY: pan.y,
        zoom,
      });
      if (result) setMetrics(result);
    }
  }, [sourceType, mode, guide, effectiveTargetBox, pan.x, pan.y, zoom]);

  useEffect(() => {
    runOpticalPass();
    const interval = window.setInterval(runOpticalPass, 450);
    return () => window.clearInterval(interval);
  }, [runOpticalPass]);

  // Capture current viewfinder frame as clean JPEG base64
  const captureFrameBase64 = useCallback(
    (maxWidth = 640, quality = 0.82): string | null => {
      const canvas = document.createElement('canvas');
      let srcEl: HTMLVideoElement | HTMLImageElement | null = null;
      let srcW = 0;
      let srcH = 0;

      if (sourceType === 'camera' && videoRef.current && videoRef.current.videoWidth > 0) {
        srcEl = videoRef.current;
        srcW = videoRef.current.videoWidth;
        srcH = videoRef.current.videoHeight;
      } else if (imageRef.current && imageRef.current.naturalWidth > 0) {
        srcEl = imageRef.current;
        srcW = imageRef.current.naturalWidth;
        srcH = imageRef.current.naturalHeight;
      }

      if (!srcEl || !srcW || !srcH) return null;

      const aspect = 4 / 3;
      const outW = Math.min(maxWidth, srcW);
      const outH = Math.round(outW / aspect);
      canvas.width = outW;
      canvas.height = outH;

      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      if (sourceType === 'camera') {
        const srcAspect = srcW / srcH;
        let sx = 0;
        let sy = 0;
        let sw = srcW;
        let sh = srcH;
        if (srcAspect > aspect) {
          sw = srcH * aspect;
          sx = (srcW - sw) / 2;
        } else {
          sh = srcW / aspect;
          sy = (srcH - sh) / 2;
        }
        if (facingMode === 'user') {
          ctx.translate(outW, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(srcEl, sx, sy, sw, sh, 0, 0, outW, outH);
      } else {
        const visibleW = srcW / zoom;
        const visibleH = srcH / zoom;
        const maxShiftX = (srcW - visibleW) / 2;
        const maxShiftY = (srcH - visibleH) / 2;
        const sx = Math.max(0, Math.min(srcW - visibleW, (srcW - visibleW) / 2 - (pan.x / 100) * maxShiftX));
        const sy = Math.max(0, Math.min(srcH - visibleH, (srcH - visibleH) / 2 - (pan.y / 100) * maxShiftY));
        ctx.drawImage(srcEl, sx, sy, visibleW, visibleH, 0, 0, outW, outH);
      }

      try {
        return canvas.toDataURL('image/jpeg', quality);
      } catch {
        return null;
      }
    },
    [sourceType, facingMode, zoom, pan.x, pan.y]
  );

  // Trigger Gemini Vision AI frame analysis (strictly online-guarded)
  const runAiAnalysis = useCallback(async () => {
    if (!isOnline) {
      setAiError('Нет подключения к интернету. Работает встроенный офлайн-анализ экспозиции и композиции.');
      return;
    }
    if (isAnalyzingAi) return;

    const dataUrl = captureFrameBase64(640, 0.78);
    if (!dataUrl) {
      setAiError('Сначала включите камеру или выберите учебную сцену.');
      return;
    }

    const base64 = dataUrl.split(',')[1];
    if (!base64) return;

    setIsAnalyzingAi(true);
    setAiError(null);

    try {
      const res = await fetch('/api/analyze-frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: 'image/jpeg',
          mode,
          metrics: metrics
            ? {
                avgLuminance: metrics.avgLuminance,
                contrast: metrics.contrast,
                balanceX: metrics.balanceX,
                balanceY: metrics.balanceY,
              }
            : undefined,
        }),
      });

      if (res.status === 404) {
        setAiError(
          'ИИ-разбор кадра доступен в полной версии с сервером. Сейчас работают офлайн-подсказки: свет, композиция и AR-позы.'
        );
        return;
      }

      const payload = await res.json();
      if (!res.ok) {
        setAiError(payload?.error || 'Не удалось выполнить ИИ-анализ кадра.');
        return;
      }

      if (payload?.analysis) {
        const result: AiFrameAnalysis = {
          ...payload.analysis,
          timestamp: Date.now(),
        };
        setAiAnalysis(result);

        if (voiceEnabled && result.quickAction) {
          speakCoachCue(result.quickAction, { force: true });
        }

        if (['thirds', 'golden', 'diagonals', 'center'].includes(result.recommendedGuide)) {
          setGuide(result.recommendedGuide as GuideType);
        }

        if (result.isHumanDetected) {
          if (mode !== 'portrait') {
            onModeChange('portrait');
          }
          if (result.recommendedPoseId && PORTRAIT_POSES.some((p) => p.id === result.recommendedPoseId)) {
            onSelectPose(result.recommendedPoseId);
            onToggleArPose(true);
          }
        }
      }
    } catch {
      setAiError('Ошибка соединения с сервером анализа. Продолжается офлайн-замер света.');
    } finally {
      setIsAnalyzingAi(false);
    }
  }, [
    isOnline,
    isAnalyzingAi,
    captureFrameBase64,
    mode,
    metrics,
    voiceEnabled,
    onModeChange,
    onSelectPose,
    onToggleArPose,
  ]);

  // Optional auto AI refresh loop when enabled and online
  useEffect(() => {
    if (!autoAiEnabled || !isOnline) return;
    const timer = window.setInterval(() => {
      runAiAnalysis();
    }, 6500);
    return () => window.clearInterval(timer);
  }, [autoAiEnabled, isOnline, runAiAnalysis]);

  // Handle photo upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedImageUrl(reader.result);
        setSourceType('upload');
        setImageLoadFailed(false);
        setPan({ x: 0, y: 0 });
        setZoom(1);
        setAiAnalysis(null);
        setAiError(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Drag-to-reframe handlers for scene & uploaded photo practice
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (sourceType === 'camera') return;
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: Math.max(-100, Math.min(100, dragStartRef.current.panX + dx * 0.45)),
      y: Math.max(-100, Math.min(100, dragStartRef.current.panY + dy * 0.45)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  // Simulated exposure brightness multiplier when user turns on Manual Practice Dials
  const manualBrightnessMultiplier = useMemo(() => {
    if (!practiceManual) return 1;
    const evOffset = (2 - apertureIdx) * 0.45 + (shutterIdx - 2) * 0.55 + (isoIdx - 1) * 0.5;
    return Math.max(0.42, Math.min(1.85, 1 + evOffset * 0.28));
  }, [practiceManual, apertureIdx, shutterIdx, isoIdx]);

  const manualVisualFilter = practiceManual ? `brightness(${manualBrightnessMultiplier.toFixed(2)})` : undefined;

  // Evaluate live Active Mission conditions
  const missionChecks = useMemo(() => {
    if (!activeMission) return null;
    const items: { label: string; ok: boolean }[] = [
      {
        label: `Режим «${SHOOTING_MODE_META[activeMission.mode].label}»`,
        ok: mode === activeMission.mode,
      },
    ];
    if (activeMission.requireLevelHorizon) {
      items.push({ label: 'Ровный горизонт (±1.5°)', ok: Math.abs(horizonDeg) <= 1.5 });
    }
    if (activeMission.requireAlignedSubject) {
      items.push({ label: 'Объект в целевой зоне', ok: Boolean(metrics?.isAlignedToTarget) });
    }
    if (activeMission.requireOptimalLight) {
      items.push({
        label: 'Сбалансированный свет',
        ok: metrics?.lightingStatus === 'optimal',
      });
    }
    if (activeMission.requireAiCheck) {
      items.push({ label: 'Выполнен «ИИ-анализ»', ok: Boolean(aiAnalysis) });
    }
    const allReady = items.every((i) => i.ok);
    return { items, allReady };
  }, [activeMission, mode, horizonDeg, metrics, aiAnalysis]);

  // Display values (AI overrides local recommendations when freshly analyzed)
  const displayAperture = practiceManual
    ? APERTURE_STOPS[apertureIdx]
    : aiAnalysis?.cameraSettings.aperture ?? metrics?.recommendedAperture ?? 'f/2.0';
  const displayShutter = practiceManual
    ? SHUTTER_STOPS[shutterIdx]
    : aiAnalysis?.cameraSettings.shutter ?? metrics?.recommendedShutter ?? '1/250 с';
  const displayIso = practiceManual
    ? ISO_STOPS[isoIdx]
    : aiAnalysis?.cameraSettings.iso ?? metrics?.recommendedIso ?? 'ISO 200';
  const displayFocal =
    aiAnalysis?.cameraSettings.focalLength ??
    (mode === 'portrait' ? activePose.recommendedSettings.focalLength : metrics?.recommendedFocal ?? '50 мм');

  const isPortraitContext = mode === 'portrait' || Boolean(aiAnalysis?.isHumanDetected);
  const currentSceneSrc = sourceType === 'upload' && uploadedImageUrl ? uploadedImageUrl : activeScene.imageUrl;

  const liveQuickPrompt =
    aiAnalysis?.quickAction ??
    (metrics?.isAlignedToTarget
      ? metrics.liveCompositionTip
      : metrics?.liveCompositionTip || 'Наведите объект в обозначенную зону композиции');

  // Hands-free Russian Voice Coach live guidance
  useEffect(() => {
    if (!voiceEnabled) {
      stopVoiceCoach();
      return;
    }
    if (liveQuickPrompt) {
      speakCoachCue(liveQuickPrompt, { cooldownMs: 6500 });
    }
  }, [voiceEnabled, liveQuickPrompt]);

  const handleToggleVoice = () => {
    if (!speechAvailable) return;
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (next) {
        speakCoachCue('Голосовой помощник включён. ' + liveQuickPrompt, { force: true });
      } else {
        stopVoiceCoach();
      }
      return next;
    });
  };

  const handleSpeakModelDirection = () => {
    if (!speechAvailable) return;
    const poseLine = aiAnalysis?.isHumanDetected
      ? `${aiAnalysis.portraitAdvice.pose} ${aiAnalysis.portraitAdvice.expression}`
      : `${activePose.poseTip} ${activePose.expressionTip}`;
    speakCoachCue(poseLine, { force: true });
  };

  // Shutter capture
  const handleCaptureShot = () => {
    const dataUrl = captureFrameBase64(960, 0.85);
    if (!dataUrl) return;

    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 180);

    const missionCompletedNow = Boolean(activeMission && missionChecks?.allReady);

    const shot: CapturedShot = {
      id: `shot-${Date.now()}`,
      dataUrl,
      createdAt: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      mode,
      guide,
      poseName: mode === 'portrait' && showArPose ? activePose.name : null,
      aperture: displayAperture,
      shutter: displayShutter,
      iso: displayIso,
      note: aiAnalysis?.quickAction || metrics?.liveCompositionTip || 'Тренировочный снимок',
      aiSummary: aiAnalysis?.compositionAdvice,
      missionId: missionCompletedNow && activeMission ? activeMission.id : undefined,
    };

    onSaveShot(shot);

    if (missionCompletedNow && activeMission) {
      onCompleteMission(activeMission.id);
      setSavedToast(`Миссия выполнена: «${activeMission.title}»!`);
      if (voiceEnabled) {
        speakCoachCue(`Отличный кадр! Миссия ${activeMission.title} выполнена.`, { force: true });
      }
      try {
        confetti({ particleCount: 65, spread: 60, origin: { y: 0.65 } });
      } catch {
        // ignore
      }
    } else {
      setSavedToast('Снимок сохранён в галерею (доступен разбор «До / После»)');
      if (voiceEnabled) {
        speakCoachCue('Снимок сохранён.', { force: true });
      }
    }

    window.setTimeout(() => setSavedToast(null), 3200);
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-5 sm:px-6 lg:px-8">
      {/* Active Photo Mission Banner (only shown when user started a mission) */}
      {activeMission && missionChecks && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#F2B705]/45 bg-[#161510] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Target className="h-4 w-4 text-[#F2B705]" />
              <span className="font-semibold text-[#F2B705]">Активная миссия</span>
              <span aria-hidden="true" className="text-[#9A9AA6]">
                ·
              </span>
              <span className="font-semibold text-[#F4F4F5]">{activeMission.title}</span>
              {completedMissionIds.includes(activeMission.id) && (
                <span className="text-[#10B981]">· Выполнена</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {missionChecks.items.map((item) => (
                <span
                  key={item.label}
                  className={`inline-flex items-center gap-1.5 ${
                    item.ok ? 'text-[#10B981]' : 'text-[#9A9AA6]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-medium text-[#D4D4DC]">
              {missionChecks.allReady ? 'Условия выполнены — жмите «Снять»!' : 'Выполните условия и нажмите «Снять»'}
            </span>
            <button
              type="button"
              onClick={onClearMission}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9A9AA6] hover:bg-[#26262C] hover:text-[#F4F4F5]"
              aria-label="Скрыть активную миссию"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top workspace toolbar: Source selector & Shooting Mode */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Input source segmented control */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[#26262C] bg-[#141418] p-1">
            <button
              type="button"
              onClick={() => setSourceType('scene')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                sourceType === 'scene'
                  ? 'bg-[#26262C] text-[#F4F4F5]'
                  : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
              }`}
            >
              <ImageIcon className="h-4 w-4" />
              Учебные сцены
            </button>
            <button
              type="button"
              onClick={() => setSourceType('camera')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                sourceType === 'camera'
                  ? 'bg-[#F2B705] text-[#0A0A0C]'
                  : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
              }`}
            >
              <Camera className="h-4 w-4" />
              Живая камера
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                sourceType === 'upload'
                  ? 'bg-[#26262C] text-[#F4F4F5]'
                  : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
              }`}
            >
              <Upload className="h-4 w-4" />
              Своё фото
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Shooting mode selector */}
        <div className="inline-flex items-center overflow-x-auto rounded-xl border border-[#26262C] bg-[#141418] p-1">
          {(Object.keys(SHOOTING_MODE_META) as ShootingMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                onModeChange(m);
                setGuide(SHOOTING_MODE_META[m].defaultGuide);
                if (m === 'portrait') {
                  onToggleArPose(true);
                } else {
                  onToggleArPose(false);
                }
              }}
              className={`min-h-[40px] rounded-lg px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                mode === m
                  ? 'bg-[#F4F4F5] text-[#0A0A0C]'
                  : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
              }`}
            >
              {SHOOTING_MODE_META[m].label}
            </button>
          ))}
        </div>
      </div>

      {/* Main 2-column Studio Layout (Viewfinder 8 cols + Live Coach Panel 4 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: Interactive Optical Viewfinder */}
        <div className="space-y-4 lg:col-span-8">
          {/* Viewfinder Stage (4:3 aspect ratio matching optical sensors) */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#26262C] bg-[#050507] ${
              sourceType !== 'camera' ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          >
            {/* Camera Video Feed */}
            {sourceType === 'camera' && (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`h-full w-full object-cover transition-[filter] duration-150 ${
                    facingMode === 'user' ? 'scale-x-[-1]' : ''
                  }`}
                  style={{ filter: manualVisualFilter }}
                />
                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0D0D10] p-6 text-center">
                    <Camera className="mb-3 h-10 w-10 text-[#F2B705]" />
                    <p className="max-w-md text-base font-medium text-[#F4F4F5]">
                      {cameraError || 'Подключаем камеру устройства...'}
                    </p>
                    <p className="mt-2 max-w-md text-sm text-[#9A9AA6]">
                      На смартфоне откроется основная камера с живыми направляющими и AR-силуэтами.
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => startCamera(facingMode)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F2B705] px-4 py-2 text-sm font-semibold text-[#0A0A0C] transition hover:brightness-105"
                      >
                        <RefreshCw className="h-4 w-4" />
                        Повторить
                      </button>
                      <button
                        type="button"
                        onClick={() => setSourceType('scene')}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2E2E36] bg-[#18181D] px-4 py-2 text-sm font-medium text-[#F4F4F5] transition hover:bg-[#222229]"
                      >
                        Открыть учебные сцены
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Interactive Training Scene or Uploaded Photo */}
            {(sourceType === 'scene' || sourceType === 'upload') && (
              <>
                {!imageLoadFailed ? (
                  <img
                    ref={imageRef}
                    src={currentSceneSrc}
                    alt={sourceType === 'scene' ? activeScene.title : 'Загруженный кадр для анализа'}
                    referrerPolicy="no-referrer"
                    onLoad={runOpticalPass}
                    onError={() => setImageLoadFailed(true)}
                    draggable={false}
                    className="h-full w-full object-cover select-none transition-[filter] duration-150"
                    style={{
                      transform: `scale(${zoom}) translate(${(pan.x * (zoom - 1)) / (2 * zoom)}%, ${
                        (pan.y * (zoom - 1)) / (2 * zoom)
                      }%)`,
                      filter: manualVisualFilter,
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#141418] to-[#0A0A0C] p-6 text-center">
                    <ImageIcon className="mb-3 h-10 w-10 text-[#9A9AA6]" />
                    <p className="text-sm font-medium text-[#F4F4F5]">Не удалось загрузить изображение сцены</p>
                  </div>
                )}
              </>
            )}

            {/* Real-time Highlight / Shadow Zebra Hatching Overlay */}
            <ZebraOverlay
              enabled={showZebra}
              sourceType={sourceType}
              videoRef={videoRef}
              imageRef={imageRef}
              pan={pan}
              zoom={zoom}
              facingMode={facingMode}
              brightnessMultiplier={manualBrightnessMultiplier}
            />

            {/* Composition & Subject Placement Overlay */}
            <CompositionOverlay
              guide={guide}
              targetBox={effectiveTargetBox}
              showTargetZone={showTargetZone}
              showHorizon={showHorizon}
              horizonDeg={horizonDeg}
              isAligned={Boolean(metrics?.isAlignedToTarget)}
              balancePoint={metrics ? { x: metrics.balanceX, y: metrics.balanceY } : undefined}
              flipGolden={flipGolden}
            />

            {/* Semi-Transparent AR Portrait Pose Overlay */}
            {showArPose && (
              <ARPoseOverlay
                poseId={activePose.id}
                opacity={arOpacity}
                mirrored={arMirrored}
                scale={arScale}
                showCues={showArCues}
              />
            )}

            {/* Top Viewfinder Optical Telemetry Scrim */}
            <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/80 via-black/45 to-transparent px-4 pt-3 pb-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Tabular Camera Exposure Telemetry */}
                <div className="flex items-center gap-3 font-telemetry text-xs text-[#F4F4F5] sm:gap-4 sm:text-sm">
                  <span className="font-semibold text-[#F2B705]">{displayAperture}</span>
                  <span aria-hidden="true" className="text-white/30">
                    /
                  </span>
                  <span>{displayShutter}</span>
                  <span aria-hidden="true" className="text-white/30">
                    /
                  </span>
                  <span>{displayIso}</span>
                  <span aria-hidden="true" className="hidden text-white/30 sm:inline">
                    ·
                  </span>
                  <span className="hidden text-[#D4D4DC] sm:inline">
                    {metrics ? `${metrics.colorTempK}K` : '5200K'}
                  </span>
                  {metrics && (
                    <span className="hidden text-[#D4D4DC] md:inline">
                      EV {metrics.evDelta > 0 ? `+${metrics.evDelta}` : metrics.evDelta}
                    </span>
                  )}
                </div>

                {/* Live Mini Luminance Histogram & Zebra Readout */}
                <div className="flex items-center gap-3">
                  {showZebra && metrics && (
                    <span className="font-telemetry text-[11px] text-[#F4F4F5]">
                      <span className="text-[#FB7185]">▲{metrics.highlightClipPct}%</span>{' '}
                      <span className="text-[#38BDF8]">▼{metrics.shadowClipPct}%</span>
                    </span>
                  )}
                  {metrics && (
                    <div className="flex h-6 w-20 items-end gap-[2px] opacity-90" title="Живая гистограмма яркости">
                      {metrics.histogram.map((val, idx) => (
                        <div
                          key={idx}
                          className="flex-1 rounded-t-[1px] bg-[#F4F4F5]/75 transition-all duration-200"
                          style={{
                            height: `${Math.max(10, val)}%`,
                            backgroundColor:
                              idx >= 14 && metrics.highlightClipPct > 15
                                ? '#E11D48'
                                : idx <= 1 && metrics.shadowClipPct > 20
                                  ? '#38BDF8'
                                  : 'rgba(244,244,245,0.75)',
                          }}
                        />
                      ))}
                    </div>
                  )}
                  <span className="font-telemetry text-[11px] text-[#D4D4DC]">
                    {horizonDeg === 0 ? '0.0°' : `${horizonDeg > 0 ? '+' : ''}${horizonDeg.toFixed(1)}°`}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Live Prompt Scrim & Target Label */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-4 pt-10 pb-3.5">
              <div className="flex items-end justify-between gap-3">
                <div className="max-w-xl">
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-[#D4D4DC]">
                    <span className="font-medium text-[#F2B705]">
                      {aiAnalysis ? 'ИИ-режиссёр' : 'Подсказка в реальном времени'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {metrics?.isAlignedToTarget ? 'Кадр выровнен' : effectiveTargetBox.label}
                    </span>
                    {voiceEnabled && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#10B981]">Голос вкл.</span>
                      </>
                    )}
                    {showZebra && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#FB7185]">Зебра пересветов</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-medium leading-snug text-[#F4F4F5] sm:text-[15px]">
                    {liveQuickPrompt}
                  </p>
                </div>

                {sourceType !== 'camera' && (
                  <div className="hidden items-center gap-1.5 text-xs text-[#D4D4DC]/80 sm:flex">
                    <Move className="h-3.5 w-3.5" />
                    <span>Перетащите кадр</span>
                  </div>
                )}
              </div>
            </div>

            {/* Shutter Flash Feedback */}
            {shutterFlash && <div className="pointer-events-none absolute inset-0 bg-white/80" />}

            {/* Saved Shot Confirmation Toast */}
            {savedToast && (
              <div className="absolute top-14 left-1/2 z-20 flex max-w-[90%] -translate-x-1/2 items-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#0A0A0C]/92 px-4 py-2 text-xs font-medium text-[#F4F4F5] backdrop-blur-md">
                <Check className="h-4 w-4 shrink-0 text-[#10B981]" />
                <span className="truncate">{savedToast}</span>
              </div>
            )}
          </div>

          {/* Primary Viewfinder Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#26262C] bg-[#141418] p-3.5">
            {/* Guide, Zebra, Voice & Overlay toggles */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl bg-[#0A0A0C] p-1">
                {GUIDE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGuide(opt.id)}
                    className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      guide === opt.id
                        ? 'bg-[#26262C] text-[#F2B705]'
                        : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {guide === 'golden' && (
                <button
                  type="button"
                  onClick={() => setFlipGolden((v) => !v)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#26262C] bg-[#0A0A0C] px-3 text-xs font-medium text-[#D4D4DC] hover:border-[#3A3A44]"
                  title="Отразить спираль"
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  Отразить
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowTargetZone((v) => !v)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  showTargetZone
                    ? 'border-[#F2B705]/40 bg-[#F2B705]/10 text-[#F2B705]'
                    : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6]'
                }`}
              >
                <Focus className="h-3.5 w-3.5" />
                Зона
              </button>

              <button
                type="button"
                onClick={() => setShowHorizon((v) => !v)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  showHorizon
                    ? 'border-[#F2B705]/40 bg-[#F2B705]/10 text-[#F2B705]'
                    : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6]'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                Горизонт
              </button>

              <button
                type="button"
                onClick={() => setShowZebra((v) => !v)}
                title="Подсветка пересветов (красный) и провалов теней (синий)"
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  showZebra
                    ? 'border-[#FB7185]/60 bg-[#FB7185]/15 text-[#FB7185]'
                    : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6] hover:text-[#F4F4F5]'
                }`}
              >
                <Contrast className="h-3.5 w-3.5" />
                Зебра
              </button>

              {speechAvailable && (
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  title="Озвучивать подсказки голосом, не отрываясь от модели"
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    voiceEnabled
                      ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#10B981]'
                      : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6] hover:text-[#F4F4F5]'
                  }`}
                >
                  {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  Голос
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleArPose(!showArPose)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  showArPose
                    ? 'border-[#F2B705]/60 bg-[#F2B705]/15 text-[#F2B705]'
                    : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6] hover:text-[#F4F4F5]'
                }`}
              >
                <UserRound className="h-3.5 w-3.5" />
                AR-поза
              </button>
            </div>

            {/* Right Controls: Flip Camera, AI Analyze, Shutter */}
            <div className="flex items-center gap-2.5">
              {sourceType === 'camera' && (
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#26262C] bg-[#0A0A0C] text-[#F4F4F5] transition hover:border-[#3F3F4A]"
                  title="Переключить камеру"
                  aria-label="Переключить камеру"
                >
                  <SwitchCamera className="h-5 w-5" />
                </button>
              )}

              <button
                type="button"
                onClick={runAiAnalysis}
                disabled={isAnalyzingAi || !isOnline}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#F2B705]/50 bg-[#F2B705]/15 px-3.5 text-sm font-semibold text-[#F2B705] whitespace-nowrap shrink-0 transition hover:bg-[#F2B705]/25 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Sparkles className={`h-4 w-4 ${isAnalyzingAi ? 'animate-spin' : ''}`} />
                {isAnalyzingAi ? 'Анализирую...' : 'ИИ-анализ'}
              </button>

              <button
                type="button"
                onClick={handleCaptureShot}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F2B705] px-4 text-sm font-semibold text-[#0A0A0C] whitespace-nowrap shrink-0 transition active:scale-95 hover:brightness-105"
                title="Сохранить учебный кадр"
              >
                <Aperture className="h-4 w-4" />
                Снять
              </button>
            </div>
          </div>

          {/* Interactive Scene Picker & Reframing Controls */}
          {sourceType !== 'camera' && (
            <div className="rounded-2xl border border-[#26262C] bg-[#141418] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#F4F4F5]">
                    {sourceType === 'scene' ? 'Интерактивные учебные сцены' : 'Практика кадрирования'}
                  </h3>
                  <p className="text-xs text-[#9A9AA6]">
                    Сдвигайте кадр и меняйте зум — подсказки, гистограмма и зебра пересчитываются в реальном времени
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-xs text-[#9A9AA6]">
                    <span>Зум</span>
                    <input
                      type="range"
                      min="1"
                      max="1.7"
                      step="0.02"
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="camera-dial w-24"
                    />
                    <span className="font-telemetry w-9 text-right text-[#F4F4F5]">{zoom.toFixed(1)}×</span>
                  </label>

                  <label className="hidden items-center gap-2 text-xs text-[#9A9AA6] sm:flex">
                    <span>Наклон</span>
                    <input
                      type="range"
                      min="-12"
                      max="12"
                      step="0.5"
                      value={horizonDeg}
                      onChange={(e) => setHorizonDeg(Number(e.target.value))}
                      className="camera-dial w-20"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setPan({ x: 0, y: 0 });
                      setZoom(1.1);
                      setHorizonDeg(0);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#26262C] px-2.5 text-xs text-[#D4D4DC] hover:bg-[#1E1E24]"
                    title="Сбросить кадрирование"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Сброс
                  </button>
                </div>
              </div>

              {sourceType === 'scene' && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {TRAINING_SCENES.map((scene) => {
                    const selected = scene.id === selectedSceneId;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => handleSelectScene(scene.id)}
                        className={`group overflow-hidden rounded-xl border text-left transition ${
                          selected
                            ? 'border-[#F2B705] bg-[#1C1C22]'
                            : 'border-[#26262C] bg-[#0F0F13] hover:border-[#3A3A44]'
                        }`}
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-[#0A0A0C]">
                          <img
                            src={scene.imageUrl}
                            alt={scene.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        </div>
                        <div className="p-2.5">
                          <div className="truncate text-xs font-semibold text-[#F4F4F5]">{scene.title}</div>
                          <div className="mt-0.5 truncate text-[11px] text-[#9A9AA6]">
                            {SHOOTING_MODE_META[scene.mode].label}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live Photography Coach & Camera Recommendations */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Card 1: Recommended Exposure Settings */}
          <section className="rounded-2xl border border-[#26262C] bg-[#141418] p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F4F4F5]">Оптимальные настройки</h2>
              <button
                type="button"
                onClick={() => setPracticeManual((v) => !v)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition ${
                  practiceManual
                    ? 'border-[#F2B705]/50 bg-[#F2B705]/15 text-[#F2B705]'
                    : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6] hover:text-[#F4F4F5]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {practiceManual ? 'Свои крутилки' : 'Покрутить'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 border-b border-[#26262C] pb-4">
              <div className="rounded-xl bg-[#0D0D11] p-3">
                <div className="text-[11px] text-[#9A9AA6]">Диафрагма</div>
                <div className="mt-1 font-telemetry text-lg font-semibold text-[#F2B705]">{displayAperture}</div>
              </div>
              <div className="rounded-xl bg-[#0D0D11] p-3">
                <div className="text-[11px] text-[#9A9AA6]">Выдержка</div>
                <div className="mt-1 font-telemetry text-lg font-semibold text-[#F4F4F5]">{displayShutter}</div>
              </div>
              <div className="rounded-xl bg-[#0D0D11] p-3">
                <div className="text-[11px] text-[#9A9AA6]">Чувствит.</div>
                <div className="mt-1 font-telemetry text-base font-semibold text-[#F4F4F5]">{displayIso}</div>
              </div>
            </div>

            {practiceManual && (
              <div className="space-y-3 border-b border-[#26262C] py-4">
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-[#9A9AA6]">Диафрагма (размытие фона)</span>
                    <span className="font-telemetry text-[#F2B705]">{APERTURE_STOPS[apertureIdx]}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={APERTURE_STOPS.length - 1}
                    value={apertureIdx}
                    onChange={(e) => setApertureIdx(Number(e.target.value))}
                    className="camera-dial w-full"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-[#9A9AA6]">Выдержка (заморозка движения)</span>
                    <span className="font-telemetry text-[#F4F4F5]">{SHUTTER_STOPS[shutterIdx]}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={SHUTTER_STOPS.length - 1}
                    value={shutterIdx}
                    onChange={(e) => setShutterIdx(Number(e.target.value))}
                    className="camera-dial w-full"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-[#9A9AA6]">ISO (яркость в темноте)</span>
                    <span className="font-telemetry text-[#F4F4F5]">{ISO_STOPS[isoIdx]}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={ISO_STOPS.length - 1}
                    value={isoIdx}
                    onChange={(e) => setIsoIdx(Number(e.target.value))}
                    className="camera-dial w-full"
                  />
                </div>
              </div>
            )}

            <div className="mt-3.5 space-y-2 text-sm">
              <div className="flex items-center justify-between text-xs text-[#9A9AA6]">
                <span>Оптика · {displayFocal}</span>
                <span>
                  {aiAnalysis?.cameraSettings.whiteBalance ??
                    (metrics ? `${metrics.colorTempK}K · ${metrics.warmthLabel}` : '5200K · Дневной')}
                </span>
              </div>
              <p className="text-[13px] leading-relaxed text-[#D4D4DC]">
                {aiAnalysis?.cameraSettings.reason ??
                  metrics?.settingsReason ??
                  'Подбираем экспозицию под освещённость сцены...'}
              </p>
            </div>
          </section>

          {/* Card 2: Composition & Lighting Live Feedback + Auto AI toggle */}
          <section className="rounded-2xl border border-[#26262C] bg-[#141418] p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F4F4F5]">Свет и композиция</h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#9A9AA6]">
                <input
                  type="checkbox"
                  checked={autoAiEnabled}
                  disabled={!isOnline}
                  onChange={(e) => setAutoAiEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#F2B705]"
                />
                <span>Авто ИИ (6 с)</span>
              </label>
            </div>

            {!isOnline && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#2E2E36] bg-[#0D0D11] px-3 py-2 text-xs text-[#D4D4DC]">
                <WifiOff className="h-4 w-4 shrink-0 text-[#F2B705]" />
                <span>Офлайн-режим: работает локальный анализ света, зебра, голос и сетка.</span>
              </div>
            )}

            {aiError && (
              <div className="mb-3 rounded-xl border border-[#E11D48]/35 bg-[#E11D48]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                {aiError}
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#F4F4F5]">
                    <Sun className="h-3.5 w-3.5 text-[#F2B705]" />
                    Освещение
                  </span>
                  <span
                    className={`font-medium ${
                      metrics?.lightingStatus === 'optimal'
                        ? 'text-[#10B981]'
                        : metrics?.lightingStatus === 'overexposed'
                          ? 'text-[#FB7185]'
                          : 'text-[#F2B705]'
                    }`}
                  >
                    {metrics?.lightingStatusLabel ?? 'Замер...'}
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed text-[#D4D4DC]">
                  {aiAnalysis?.lightingAdvice ?? metrics?.liveLightingTip ?? activeScene.lightingSummary}
                </p>
              </div>

              <div className="h-px bg-[#26262C]" />

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#F4F4F5]">
                    <ScanEye className="h-3.5 w-3.5 text-[#F2B705]" />
                    Композиция
                  </span>
                  <span className="text-[#9A9AA6]">
                    {aiAnalysis?.subjectSummary ??
                      (metrics?.isAlignedToTarget ? 'Точное попадание' : 'Скорректируйте кадр')}
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed text-[#D4D4DC]">
                  {aiAnalysis?.compositionAdvice ?? metrics?.liveCompositionTip}
                </p>
              </div>
            </div>
          </section>

          {/* Card 3: Portrait & AR Pose Coaching */}
          {isPortraitContext && (
            <section className="rounded-2xl border border-[#F2B705]/35 bg-[#141418] p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#F2B705]" />
                  <h2 className="text-base font-semibold text-[#F4F4F5]">Портрет и AR-поза</h2>
                </div>
                <div className="flex items-center gap-2">
                  {speechAvailable && (
                    <button
                      type="button"
                      onClick={handleSpeakModelDirection}
                      title="Озвучить подсказку позы и эмоции вслух для модели"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#26262C] bg-[#0D0D11] px-2 text-xs text-[#D4D4DC] hover:border-[#F2B705]/50 hover:text-[#F2B705]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Модели
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onJumpToPortraitLibrary}
                    className="text-xs font-medium text-[#F2B705] hover:underline"
                  >
                    Все 9 поз →
                  </button>
                </div>
              </div>

              {/* Scrollable / Compact AR Pose selector (all 9 poses) */}
              <div className="mb-4 grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                {PORTRAIT_POSES.map((pose) => {
                  const active = pose.id === activePose.id && showArPose;
                  return (
                    <button
                      key={pose.id}
                      type="button"
                      onClick={() => {
                        onSelectPose(pose.id);
                        onToggleArPose(true);
                      }}
                      className={`min-h-[38px] rounded-xl border px-2.5 py-1.5 text-left text-xs font-medium transition ${
                        active
                          ? 'border-[#F2B705] bg-[#F2B705]/15 text-[#F4F4F5]'
                          : 'border-[#26262C] bg-[#0D0D11] text-[#9A9AA6] hover:border-[#3A3A44] hover:text-[#F4F4F5]'
                      }`}
                    >
                      <div className="truncate">{pose.name}</div>
                    </button>
                  );
                })}
              </div>

              {/* AR Overlay fine-tuning controls */}
              {showArPose && (
                <div className="mb-4 space-y-2.5 rounded-xl bg-[#0D0D11] p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-[#9A9AA6]">Прозрачность AR</span>
                    <input
                      type="range"
                      min="0.15"
                      max="0.9"
                      step="0.05"
                      value={arOpacity}
                      onChange={(e) => setArOpacity(Number(e.target.value))}
                      className="camera-dial w-28"
                    />
                    <span className="font-telemetry w-9 text-right text-xs text-[#F4F4F5]">
                      {Math.round(arOpacity * 100)}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-[#9A9AA6]">Масштаб позы</span>
                    <input
                      type="range"
                      min="0.8"
                      max="1.25"
                      step="0.05"
                      value={arScale}
                      onChange={(e) => setArScale(Number(e.target.value))}
                      className="camera-dial w-28"
                    />
                    <span className="font-telemetry w-9 text-right text-xs text-[#F4F4F5]">
                      {Math.round(arScale * 100)}%
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setArMirrored((m) => !m)}
                      className={`inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition ${
                        arMirrored
                          ? 'border-[#F2B705]/50 bg-[#F2B705]/15 text-[#F2B705]'
                          : 'border-[#26262C] bg-[#141418] text-[#D4D4DC]'
                      }`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" />
                      Отзеркалить
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowArCues((c) => !c)}
                      className={`inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition ${
                        showArCues
                          ? 'border-[#F2B705]/50 bg-[#F2B705]/15 text-[#F2B705]'
                          : 'border-[#26262C] bg-[#141418] text-[#D4D4DC]'
                      }`}
                    >
                      Подписи линий
                    </button>
                  </div>
                </div>
              )}

              {/* Structured Portrait Recommendations */}
              <dl className="space-y-3 text-[13px]">
                <div>
                  <dt className="text-xs font-semibold text-[#F2B705]">Ракурс лица</dt>
                  <dd className="mt-0.5 leading-relaxed text-[#D4D4DC]">
                    {aiAnalysis?.isHumanDetected && aiAnalysis.portraitAdvice.angle
                      ? aiAnalysis.portraitAdvice.angle
                      : activePose.angleTip}
                  </dd>
                </div>
                <div className="h-px bg-[#26262C]" />
                <div>
                  <dt className="text-xs font-semibold text-[#F2B705]">Освещение лица</dt>
                  <dd className="mt-0.5 leading-relaxed text-[#D4D4DC]">
                    {aiAnalysis?.isHumanDetected && aiAnalysis.portraitAdvice.faceLighting
                      ? aiAnalysis.portraitAdvice.faceLighting
                      : activePose.lightingTip}
                  </dd>
                </div>
                <div className="h-px bg-[#26262C]" />
                <div>
                  <dt className="text-xs font-semibold text-[#F2B705]">Поза и осанка</dt>
                  <dd className="mt-0.5 leading-relaxed text-[#D4D4DC]">
                    {aiAnalysis?.isHumanDetected && aiAnalysis.portraitAdvice.pose
                      ? aiAnalysis.portraitAdvice.pose
                      : activePose.poseTip}
                  </dd>
                </div>
                <div className="h-px bg-[#26262C]" />
                <div>
                  <dt className="text-xs font-semibold text-[#F2B705]">Выражение лица</dt>
                  <dd className="mt-0.5 leading-relaxed text-[#D4D4DC]">
                    {aiAnalysis?.isHumanDetected && aiAnalysis.portraitAdvice.expression
                      ? aiAnalysis.portraitAdvice.expression
                      : activePose.expressionTip}
                  </dd>
                </div>
              </dl>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
};
