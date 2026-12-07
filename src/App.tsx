import React, { useEffect, useState } from 'react';
import { BookOpen, Camera, Images, Info, UserRound } from 'lucide-react';
import { AboutModal } from './components/AboutModal';
import { BackToTopFab } from './components/BackToTopFab';
import { GalleryView } from './components/GalleryView';
import { LessonsView } from './components/LessonsView';
import { PortraitLibraryView } from './components/PortraitLibraryView';
import { PWAInstallButton, PwaManager } from './components/PwaManager';
import { ViewfinderWorkspace } from './components/ViewfinderWorkspace';
import { useOnlineStatus } from './hooks/usePWAInstall';
import type { AppTab, CapturedShot, ShootingMode } from './types/photo';

const SHOTS_STORAGE_KEY = 'kadrmaster_shots_v1';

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

  const [shots, setShots] = useState<CapturedShot[]>(() => {
    try {
      const raw = localStorage.getItem(SHOTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SHOTS_STORAGE_KEY, JSON.stringify(shots.slice(0, 24)));
    } catch {
      // Storage quota full: trim oldest
      try {
        localStorage.setItem(SHOTS_STORAGE_KEY, JSON.stringify(shots.slice(0, 10)));
      } catch {
        // ignore
      }
    }
  }, [shots]);

  const handleSaveShot = (shot: CapturedShot) => {
    setShots((prev) => [shot, ...prev]);
  };

  const handleDeleteShot = (id: string) => {
    setShots((prev) => prev.filter((s) => s.id !== id));
  };

  const handleLaunchPoseInAr = (poseId: string) => {
    setMode('portrait');
    setActivePoseId(poseId);
    setShowArPose(true);
    setActiveTab('viewfinder');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#0A0A0C] text-[#F4F4F5]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#26262C] bg-[#0A0A0C]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-8 px-4 sm:px-6 lg:h-16 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('viewfinder')}
            className="text-lg font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0 transition-colors hover:text-[#F2B705]"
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
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              aria-label="О приложении"
              title="О приложении"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#26262C] bg-[#141418] text-[#D4D4DC] transition hover:border-[#3A3A44] hover:text-[#F4F4F5] active:scale-95"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="app-top" className="flex-1 pb-20 md:pb-8">
        {activeTab === 'viewfinder' && (
          <ViewfinderWorkspace
            mode={mode}
            onModeChange={setMode}
            activePoseId={activePoseId}
            onSelectPose={setActivePoseId}
            showArPose={showArPose}
            onToggleArPose={setShowArPose}
            onSaveShot={handleSaveShot}
            isOnline={isOnline}
            onJumpToPortraitLibrary={() => setActiveTab('portrait')}
          />
        )}

        {activeTab === 'portrait' && (
          <PortraitLibraryView activePoseId={activePoseId} onLaunchPoseInAr={handleLaunchPoseInAr} />
        )}

        {activeTab === 'lessons' && <LessonsView />}

        {activeTab === 'gallery' && (
          <GalleryView
            shots={shots}
            onDeleteShot={handleDeleteShot}
            onGoToViewfinder={() => setActiveTab('viewfinder')}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb-zone navigation, compact height) */}
      <nav
        aria-label="Мобильная навигация"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#26262C] bg-[#0A0A0C]/95 backdrop-blur-md md:hidden pb-safe"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#F2B705]' : 'text-[#9A9AA6]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals, PWA Coordinator, Back-to-Top FAB */}
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <PwaManager />
      <BackToTopFab targetId="app-top" />
    </div>
  );
}
