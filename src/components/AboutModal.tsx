import React from 'react';
import { Heart, Mail, ShieldCheck, Smartphone, WifiOff, X } from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#26262C] bg-[#141418] p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#26262C] pb-4">
          <div>
            <h2 id="about-modal-title" className="text-xl font-bold text-[#F4F4F5]">
              О приложении «КадрМастер»
            </h2>
            <p className="mt-1 text-xs text-[#9A9AA6]">Интерактивный фото-тренер · Offline-First PWA</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#9A9AA6] hover:bg-[#222229] hover:text-[#F4F4F5]"
            aria-label="Закрыть окно о приложении"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm leading-relaxed text-[#D4D4DC]">
          {/* 1. О приложении */}
          <section>
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Практическая ценность</h3>
            <p className="mt-1.5 text-[13px]">
              «КадрМастер» помогает начинающим фотографам учиться прямо во время съёмки. Полупрозрачные
              направляющие композиции, живой экспонометр, рекомендации по выдержке и диафрагме, а также
              AR-силуэты портретных поз позволяют получать профессиональный результат с первого дубля.
            </p>
          </section>

          {/* 2. Технические особенности */}
          <section className="border-t border-[#26262C] pt-4">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Технические особенности</h3>
            <p className="mt-1.5 text-[13px]">
              Приложение построено по технологии Progressive Web App (PWA). Локальный оптический анализатор
              кадра, сетки композиции, тренажёр экспозиции, AR-позы и галерея снимков работают прямо в
              браузере и сохраняются локально на вашем устройстве без принудительной отправки на сторонние
              серверы.
            </p>
          </section>

          {/* 3. Преимущества */}
          <section className="border-t border-[#26262C] pt-4">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Преимущества PWA</h3>
            <ul className="mt-2 space-y-2 text-[13px]">
              <li className="flex items-start gap-2.5">
                <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B705]" />
                <span>Полный оффлайн-доступ к видоискателю, направляющим, AR-позам и справочнику.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B705]" />
                <span>Экономия памяти смартфона — не требует установки тяжёлых пакетов из магазинов.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B705]" />
                <span>Мгновенные обновления и защищённое HTTPS-соединение.</span>
              </li>
            </ul>
          </section>

          {/* 4. Ограничения */}
          <section className="border-t border-[#26262C] pt-4">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Ограничения</h3>
            <p className="mt-1.5 text-[13px] text-[#9A9AA6]">
              Сохранённые снимки и оффлайн-кэш хранятся в локальном хранилище браузера: при полной очистке
              данных сайта они будут удалены (рекомендуем скачивать удачные кадры в JPG). Для расширенного
              ИИ-анализа сцены требуется интернет-соединение.
            </p>
          </section>

          {/* 5. Обратная связь */}
          <section className="rounded-2xl border border-[#E11D48]/30 bg-[#1B1115] p-4">
            <h3 className="text-sm font-semibold text-[#FB7185]">Обратная связь</h3>
            <p className="mt-1 text-xs text-[#D4D4DC]">
              Есть идеи по новым AR-позам, схемам света или функциям для обучения? Напишите нам напрямую.
            </p>
            <a
              href="mailto:indievid.krd@gmail.com?subject=КадрМастер%20—%20Обратная%20связь"
              className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#E11D48] px-4 text-xs font-semibold text-white transition hover:brightness-110"
            >
              <Mail className="h-4 w-4" />
              Написать разработчику
            </a>
            <div className="mt-4 flex items-center gap-1.5 text-xs text-[#9A9AA6]">
              <Heart className="h-3.5 w-3.5 fill-[#E11D48] text-[#E11D48]" />
              <span>Создано нейрокомандой Индивид СтудИИя</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
