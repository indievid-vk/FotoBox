import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

interface BackToTopFabProps {
  threshold?: number;
  targetId?: string;
}

export const BackToTopFab: React.FC<BackToTopFabProps> = ({ threshold = 280, targetId }) => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const mainElement = document.querySelector('main');

    const handleScroll = () => {
      const mainTop = mainElement ? mainElement.scrollTop : 0;
      const winTop = window.scrollY;
      setShow(Math.max(mainTop, winTop) > threshold);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    if (mainElement) {
      mainElement.addEventListener('scroll', handleScroll, { passive: true });
    }

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (mainElement) {
        mainElement.removeEventListener('scroll', handleScroll);
      }
    };
  }, [threshold]);

  const scrollToTop = () => {
    if (targetId) {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }

    const mainElement = document.querySelector('main');
    if (mainElement && mainElement.scrollTop > 0) {
      mainElement.scrollTo({ top: 0, behavior: 'smooth' });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!show) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Наверх"
      title="Вернуться наверх"
      className="fixed right-4 bottom-24 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#F2B705]/45 bg-[#141418]/95 text-[#F2B705] shadow-lg backdrop-blur-md transition duration-150 hover:brightness-110 active:scale-95 lg:right-8 lg:bottom-8"
    >
      <ArrowUp className="h-5 w-5" />
    </button>
  );
};
