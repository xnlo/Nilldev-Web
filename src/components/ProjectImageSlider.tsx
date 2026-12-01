import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Pause, Play } from 'lucide-react';
import { ResilientImage } from './ResilientImage';

interface ProjectImageSliderProps {
  images: string[];
  title: string;
  variant?: 'card' | 'modal';
  autoPlayIntervalMs?: number;
  onImageClick?: (index: number) => void;
}

export const ProjectImageSlider: React.FC<ProjectImageSliderProps> = ({
  images,
  title,
  variant = 'card',
  autoPlayIntervalMs = 5800,
  onImageClick,
}) => {
  const validImages = images.filter(
    (img) => typeof img === 'string' && img.trim().length > 0
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const total = validImages.length;

  useEffect(() => {
    if (currentIndex >= total && total > 0) {
      setCurrentIndex(0);
    }
  }, [total, currentIndex]);

  useEffect(() => {
    if (total <= 1 || isPaused) return;
    // Keep the first banner slide (index 0) visible longer so visitors can read the logo & description
    const delayMs =
      currentIndex === 0 ? Math.max(7500, autoPlayIntervalMs) : autoPlayIntervalMs;
    const timer = window.setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % total);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [total, isPaused, autoPlayIntervalMs, currentIndex]);

  if (total === 0) {
    return (
      <div
        className={`w-full ${
          variant === 'card' ? 'h-72 sm:h-80' : 'h-80 sm:h-96'
        } bg-neutral-100 dark:bg-[#050505] flex items-center justify-center`}
      >
        <ResilientImage src="" alt={title} fallbackTitle={title} className="w-full h-full" />
      </div>
    );
  }

  const goPrev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  };

  const goNext = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % total);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(deltaX) > 40) {
      if (deltaX < 0) {
        setCurrentIndex((prev) => (prev + 1) % total);
      } else {
        setCurrentIndex((prev) => (prev - 1 + total) % total);
      }
    }
    touchStartX.current = null;
    setTimeout(() => setIsPaused(false), 2000);
  };

  const activeImage = validImages[currentIndex] || validImages[0];
  const prevImage = total > 1 ? validImages[(currentIndex - 1 + total) % total] : null;
  const nextImage = total > 1 ? validImages[(currentIndex + 1) % total] : null;

  return (
    <div
      className="relative w-full select-none overflow-hidden bg-neutral-950 dark:bg-[#040404]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Main Stage */}
      <div
        className={`relative w-full ${
          variant === 'card' ? 'h-[210px] sm:h-96' : 'h-[360px] sm:h-[460px]'
        } flex items-center justify-center overflow-hidden px-1 py-1.5 sm:p-4`}
        onClick={() => onImageClick?.(currentIndex)}
      >
        {/* Subtle Ambient Blurred Background so vertical 9:16 screenshots never have harsh empty bars */}
        <img
          src={activeImage}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-25 blur-2xl scale-110 transition-all duration-500"
        />
        <div className="pointer-events-none absolute inset-0 bg-black/45" />

        {/* Multi-screenshot Peek Preview (Left & Right adjacent screenshots) when total >= 3 */}
        {total >= 3 && prevImage && (
          <div
            onClick={goPrev}
            className="hidden sm:flex items-center justify-center h-[82%] max-w-[26%] opacity-35 hover:opacity-65 scale-90 -mr-4 z-10 cursor-pointer transition-all duration-300"
          >
            <img
              src={prevImage}
              alt=""
              className="h-full w-auto max-w-full object-contain rounded-xl border border-white/15 shadow-lg"
            />
          </div>
        )}

        {/* Active Full Uncropped Screenshot (100% visible via object-contain) */}
        <div className="relative z-20 h-full max-w-full flex items-center justify-center transition-all duration-300">
          <img
            key={activeImage}
            src={activeImage}
            alt={`${title} — Captura ${currentIndex + 1}`}
            referrerPolicy="no-referrer"
            className="h-full w-auto max-w-full object-contain rounded-lg sm:rounded-xl border border-white/15 shadow-2xl transition-transform duration-300"
          />
        </div>

        {total >= 3 && nextImage && (
          <div
            onClick={goNext}
            className="hidden sm:flex items-center justify-center h-[82%] max-w-[26%] opacity-35 hover:opacity-65 scale-90 -ml-4 z-10 cursor-pointer transition-all duration-300"
          >
            <img
              src={nextImage}
              alt=""
              className="h-full w-auto max-w-full object-contain rounded-xl border border-white/15 shadow-lg"
            />
          </div>
        )}

        {/* Top-Left Counter & Auto-play Toggle */}
        {total > 1 && (
          <div
            className="absolute top-2 left-2 sm:top-3 sm:left-3 z-30 flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md sm:rounded-lg bg-black/80 border border-white/15 text-[10px] sm:text-[11px] font-mono text-white backdrop-blur-md">
              {currentIndex + 1} / {total}
            </span>
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="p-1 sm:p-1.5 rounded-md sm:rounded-lg bg-black/80 border border-white/15 text-white/80 hover:text-white backdrop-blur-md transition-colors"
              title={isPaused ? 'Reanudar slider automático' : 'Pausar slider automático'}
            >
              {isPaused ? <Play className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> : <Pause className="w-2.5 h-2.5 sm:w-3 sm:h-3" />}
            </button>
          </div>
        )}

        {/* Fullscreen Expand Button in Modal Mode */}
        {variant === 'modal' && onImageClick && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onImageClick(currentIndex);
            }}
            className="absolute bottom-3 right-3 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/80 border border-white/20 text-white hover:bg-white hover:text-black text-xs font-medium transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Pantalla Completa</span>
          </button>
        )}

        {/* Manual Prev / Next Arrows */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              className="absolute left-1.5 sm:left-2.5 top-1/2 -translate-y-1/2 z-30 w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-black/80 hover:bg-white text-white hover:text-black border border-white/20 flex items-center justify-center transition-colors shadow-lg"
              aria-label="Captura anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="absolute right-1.5 sm:right-2.5 top-1/2 -translate-y-1/2 z-30 w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-black/80 hover:bg-white text-white hover:text-black border border-white/20 flex items-center justify-center transition-colors shadow-lg"
              aria-label="Siguiente captura"
            >
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </>
        )}

        {/* Bottom Interactive Dots */}
        {total > 1 && (
          <div
            className="absolute bottom-1.5 sm:bottom-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-black/75 border border-white/10 backdrop-blur-md max-w-[92%] overflow-x-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {validImages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`h-1.5 shrink-0 rounded-full transition-all ${
                  idx === currentIndex
                    ? total > 14
                      ? 'w-3.5 bg-white'
                      : 'w-5 bg-white'
                    : total > 14
                      ? 'w-1 bg-white/40 hover:bg-white/70'
                      : 'w-1.5 bg-white/40 hover:bg-white/70'
                }`}
                aria-label={`Ir a captura ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Horizontal Thumbnail Strip in Modal Mode */}
      {variant === 'modal' && total > 1 && (
        <div
          className="flex items-center gap-2.5 px-4 py-3 bg-neutral-900/90 dark:bg-[#000000] border-t border-white/10 overflow-x-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {validImages.map((imgSrc, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`relative h-20 min-w-[54px] max-w-[110px] shrink-0 rounded-lg overflow-hidden transition-all ${
                idx === currentIndex
                  ? 'ring-2 ring-white opacity-100 scale-[1.03]'
                  : 'opacity-50 hover:opacity-85'
              }`}
            >
              <img
                src={imgSrc}
                alt={`Miniatura ${idx + 1}`}
                className="h-full w-auto object-contain bg-black"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
