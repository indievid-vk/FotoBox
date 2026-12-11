import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Camera, Images, Info, UserRound } from 'lucide-react';
import { AboutModal } from './components/AboutModal';
import { BackToTopFab } from './components/BackToTopFab';
import { GalleryView } from './components/GalleryView';
import { LessonsView } from './components/LessonsView';
import { PortraitLibraryView } from './components/PortraitLibraryView';
import { PWAInstallButton, PwaManager } from './components/PwaManager';
import { ViewfinderWorkspace } from './components/ViewfinderWorkspace';
import { PHOTO_MISSIONS } from './data/presets';
import { useOnlineStatus } from './hooks/usePWAInstall';
import type { AppTab, CapturedShot, PhotoMission, ShootingMode, ShotCritique } from './types/photo';
import { loadStoredShots, saveStoredShots } from './utils/shotStorage';

const MISSIONS_STORAGE_KEY = 'kadrmaster_missions_v1';

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'viewfinder', label: 'Видоискатель', icon: Camera },
  { id: 'portrait', label: 'Портрет и AR', icon: UserRound },
  { id: 'lessons', label: 'Справочник', icon: BookOpen },
  { id: 'gallery', label: 'Снимки', icon: Images },
];

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<AppTab>('viewfinder');
  const [mode, setMode] = useState<ShootingMode>('portrait');
  const [activePoseId, setActivePoseId] = useState<string>('window-profile');
  const [showArPose, setShowArPose] = useState<boolean>(true);
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);

  const [shots, setShots] = useState<CapturedShot[]>([]);
  const shotsHydratedRef = useRef(false);

  const [completedMissionIds, setCompletedMissionIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(MISSIONS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Load saved shots from IndexedDB (with legacy localStorage migration)
  useEffect(() => {
    let cancelled = false;
    loadStoredShots().then((loaded) => {
      if (cancelled) return;
      shotsHydratedRef.current = true;
      setShots((prev) => {
        if (prev.length === 0) return loaded;
        const existingIds = new Set(prev.map((s) => s.id));
        return [...prev, ...loaded.filter((s) => !existingIds.has(s.id))];
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist shots reliably in IndexedDB whenever changed after hydration
  useEffect(() => {
    if (!shotsHydratedRef.current) return;
    void saveStoredShots(shots);
  }, [shots]);

  useEffect(() => {
    try {
      localStorage.setItem(MISSIONS_STORAGE_KEY, JSON.stringify(completedMissionIds));
    } catch {
      // ignore storage error
    }
  }, [completedMissionIds]);

  const activeMission = useMemo(
    () => PHOTO_MISSIONS.find((m) => m.id === activeMissionId) ?? null,
    [activeMissionId]
  );

  const handleSaveShot = (shot: CapturedShot) => {
    setShots((prev) => [shot, ...prev]);
  };

  const handleDeleteShot = (id: string) => {
    setShots((prev) => prev.filter((s) => s.id !== id));
  };

  const handleUpdateShotCritique = (id: string, critique: ShotCritique) => {
    setShots((prev) => prev.map((s) => (s.id === id ? { ...s, critique } : s)));
  };

  const handleCompleteMission = (missionId: string) => {
    setCompletedMissionIds((prev) => (prev.includes(missionId) ? prev : [...prev, missionId]));
  };

  const handleStartMission = (mission: PhotoMission) => {
    setActiveMissionId(mission.id);
    setMode(mission.mode);
    if (mission.recommendedPoseId) {
      setActivePoseId(mission.recommendedPoseId);
      setShowArPose(true);
    } else {
      setShowArPose(false);
    }
    setActiveTab('viewfinder');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLaunchPoseInAr = (poseId: string) => {
    setMode('portrait');
    setActivePoseId(poseId);
    setShowArPose(true);
    setActiveTab('viewfinder');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isMobileCameraLocked = activeTab === 'viewfinder';

  return (
    <div
      className={`flex w-full max-w-full flex-col bg-[#0A0A0C] text-[#F4F4F5] ${
        isMobileCameraLocked
          ? 'h-dvh overflow-hidden lg:h-auto lg:min-h-dvh lg:overflow-visible lg:overflow-x-clip'
          : 'min-h-dvh overflow-x-clip'
      }`}
    >
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 w-full shrink-0 border-b border-[#26262C] bg-[#0A0A0C]/90 backdrop-blur-md">
        <div className="mx-auto flex h-12 w-full max-w-[1400px] items-center justify-between gap-2 px-3 sm:h-14 sm:px-6 md:gap-8 lg:h-16 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('viewfinder')}
            className="text-base font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0 transition-colors hover:text-[#F2B705] sm:text-lg"
          >
            КадрМастер
          </button>

          {/* Zone 2: Clean single-line text nav links (Desktop) */}
          <nav
            aria-label="Основная навигация"
            className="hidden items-center gap-7 text-sm font-medium md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-[#F2B705]' : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
                  }`}
                >
                  {item.label}
                  {item.id === 'gallery' && shots.length > 0 ? ` (${shots.length})` : ''}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#F2B705] lg:-bottom-[21px]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Install CTA (when applicable) + About (i) button */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              aria-label="О приложении"
              title="О приложении"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#26262C] bg-[#141418] text-[#D4D4DC] transition hover:border-[#3A3A44] hover:text-[#F4F4F5] active:scale-95 sm:h-10 sm:w-10"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="app-top"
        className={`w-full max-w-full min-w-0 flex-1 ${
          isMobileCameraLocked
            ? 'flex min-h-0 flex-col overflow-hidden lg:block lg:overflow-visible lg:pb-8'
            : 'pb-24 md:pb-8'
        }`}
      >
        {activeTab === 'viewfinder' && (
          <ViewfinderWorkspace
            mode={mode}
            onModeChange={setMode}
            activePoseId={activePoseId}
            onSelectPose={setActivePoseId}
            showArPose={showArPose}
            onToggleArPose={setShowArPose}
            onSaveShot={handleSaveShot}
            onOpenGallery={() => setActiveTab('gallery')}
            isOnline={isOnline}
            onJumpToPortraitLibrary={() => setActiveTab('portrait')}
            activeMission={activeMission}
            onClearMission={() => setActiveMissionId(null)}
            onCompleteMission={handleCompleteMission}
            completedMissionIds={completedMissionIds}
          />
        )}

        {activeTab === 'portrait' && (
          <PortraitLibraryView activePoseId={activePoseId} onLaunchPoseInAr={handleLaunchPoseInAr} />
        )}

        {activeTab === 'lessons' && (
          <LessonsView
            completedMissionIds={completedMissionIds}
            activeMissionId={activeMissionId}
            onStartMission={handleStartMission}
          />
        )}

        {activeTab === 'gallery' && (
          <GalleryView
            shots={shots}
            isOnline={isOnline}
            onDeleteShot={handleDeleteShot}
            onUpdateShotCritique={handleUpdateShotCritique}
            onSaveUploadedShot={handleSaveShot}
            onGoToViewfinder={() => setActiveTab('viewfinder')}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Мобильная навигация"
        className={`z-30 w-full shrink-0 border-t border-[#26262C] bg-[#0A0A0C]/95 backdrop-blur-md md:hidden pb-safe ${
          isMobileCameraLocked ? 'relative' : 'fixed inset-x-0 bottom-0'
        }`}
      >
        <div className="grid h-13 w-full grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  active ? 'text-[#F2B705]' : 'text-[#9A9AA6]'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon className="h-[19px] w-[19px] shrink-0" />
                  {item.id === 'gallery' && shots.length > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F2B705] px-1 font-telemetry text-[9px] font-bold text-[#0A0A0C]">
                      {shots.length > 99 ? '99+' : shots.length}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate text-[10px] font-medium whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <PwaManager />
      {!isMobileCameraLocked && <BackToTopFab targetId="app-top" />}
    </div>
  );
}
