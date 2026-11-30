import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X, WifiOff } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';
import nilDevLogoImg from '../assets/images/nill_dev_app_icon_1796070246536.jpg';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'profile';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'navbar' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      {variant === 'navbar' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-sm"
          title="Instalar aplicación </Nill.Dev> en tu celular o PC"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Instalar App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          title="Instalar </Nill.Dev> en tu pantalla de inicio"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Instalar App PWA</span>
        </button>
      )}

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => setShowGuideModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative w-full max-w-sm rounded-3xl bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl text-black dark:text-white space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full border border-neutral-200 dark:border-neutral-800 flex items-center justify-center text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3.5">
              <img
                src={nilDevLogoImg}
                alt="</Nill.Dev> Logo"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-2xl border border-cyan-500/40 shadow-[0_0_18px_rgba(6,182,212,0.28)] object-cover shrink-0 bg-black"
              />
              <div>
                <span className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400 font-semibold">
                  PWA INSTALABLE
                </span>
                <h3 className="font-display text-lg font-bold text-black dark:text-white">
                  Instalar &lt;/Nill.Dev&gt;
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Acceso directo en la pantalla de tu celular
                </p>
              </div>
            </div>

            {isIOS ? (
              <div className="p-4 rounded-2xl bg-neutral-100 dark:bg-[#000000] border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs text-neutral-700 dark:text-neutral-300">
                <p className="font-semibold text-black dark:text-white">
                  Pasos en iPhone / iPad (Safari):
                </p>
                <div className="flex items-center gap-2.5">
                  <Share className="w-4 h-4 text-black dark:text-white shrink-0" />
                  <span>
                    1. Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <PlusSquare className="w-4 h-4 text-black dark:text-white shrink-0" />
                  <span>
                    2. Elige <strong>&ldquo;Agregar a inicio&rdquo;</strong> (Add to Home Screen).
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-neutral-100 dark:bg-[#000000] border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs text-neutral-700 dark:text-neutral-300">
                <p className="font-semibold text-black dark:text-white">
                  Cómo instalar en Android o PC:
                </p>
                <p className="leading-relaxed">
                  1. Abre el menú de tu navegador Chrome/Edge (los 3 puntos <strong>⋮</strong> arriba a la derecha).
                </p>
                <p className="leading-relaxed">
                  2. Toca <strong>&ldquo;Instalar aplicación&rdquo;</strong> o <strong>&ldquo;Agregar a la pantalla principal&rdquo;</strong>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full bg-black text-white dark:bg-white dark:text-black border border-neutral-700 dark:border-neutral-300 px-3.5 py-2 text-xs font-semibold shadow-xl">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Modo sin conexión — Mostrando versión guardada</span>
    </div>
  );
};
