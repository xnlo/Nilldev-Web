import React, { useState } from 'react';
import { ExternalLink, Download, ChevronDown, ChevronUp } from 'lucide-react';
import { NILVIEW_CASE_STUDY, PortfolioProjectData } from '../data/defaultPortfolioData';

interface NilViewCaseStudySectionProps {
  nilviewProject?: PortfolioProjectData;
  onOpenFullModal: (project: PortfolioProjectData) => void;
}

export const NilViewCaseStudySection: React.FC<NilViewCaseStudySectionProps> = ({
  nilviewProject,
  onOpenFullModal,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'arquitectura' | 'modulos' | 'retos'>('arquitectura');

  const webLink = nilviewProject?.webUrl || NILVIEW_CASE_STUDY.liveDomain;
  const apkLink = nilviewProject?.apkDownloadUrl || NILVIEW_CASE_STUDY.liveDomain;

  return (
    <section
      id="caso-estudio-nilview"
      className="py-10 border-y border-slate-200 dark:border-slate-900 space-y-6 scroll-mt-24"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-mono text-[#06B6D4]">
            <span>Caso de Estudio Destacado</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#F59E0B]">nilview.lat</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            NilView — Streaming Sincronizado (&lt;200ms) en Next.js 15 &amp; Flutter 3
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {NILVIEW_CASE_STUDY.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href={webLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#06B6D4] text-slate-950 font-semibold text-xs hover:bg-[#06B6D4]/90 transition-colors whitespace-nowrap shrink-0"
          >
            <span>nilview.lat</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <a
            href={apkLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-[#F59E0B] hover:text-[#F59E0B] font-medium text-xs transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>APK Flutter 3</span>
          </a>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <span>{isExpanded ? 'Ocultar Arquitectura' : 'Ver Arquitectura Técnica'}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Minimalist Key Metrics Strip */}
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
        <span>
          Sincronía Video: <strong className="text-slate-900 dark:text-white">&lt;200ms</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          WebRTC LiveKit: <strong className="text-slate-900 dark:text-white">&lt;150ms</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Móvil Nativo: <strong className="text-[#06B6D4]">Flutter 3 (60/120 FPS)</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Realtime: <strong className="text-[#F59E0B]">Supabase Broadcast 0ms + FCM v1</strong>
        </span>
      </div>

      {/* On-Demand Expandable Engineering Details */}
      {isExpanded && (
        <div className="pt-6 border-t border-slate-200 dark:border-slate-900 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#080B14] rounded-lg border border-slate-200 dark:border-slate-800">
              {[
                { id: 'arquitectura', label: '6 Capas de Arquitectura' },
                { id: 'modulos', label: '4 Módulos Clave' },
                { id: 'retos', label: 'Retos de Ingeniería' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as 'arquitectura' | 'modulos' | 'retos')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === t.id
                      ? 'bg-white dark:bg-[#000000] text-slate-900 dark:text-[#06B6D4] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {nilviewProject && (
              <button
                type="button"
                onClick={() => onOpenFullModal(nilviewProject)}
                className="text-xs font-mono text-[#06B6D4] hover:underline"
              >
                Abrir ficha completa →
              </button>
            )}
          </div>

          {activeTab === 'arquitectura' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {NILVIEW_CASE_STUDY.architectureLayers.map((layer) => (
                <div
                  key={layer.code}
                  className="p-5 rounded-xl bg-white dark:bg-[#080B14] border border-slate-200 dark:border-slate-800/80 space-y-2"
                >
                  <p className="text-xs font-mono text-[#06B6D4]">
                    {layer.code} · {layer.subtitle}
                  </p>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {layer.title}
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
                    {layer.highlights.map((h, i) => (
                      <li key={i}>— {h}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'modulos' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {NILVIEW_CASE_STUDY.modules.map((mod, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-xl bg-white dark:bg-[#080B14] border border-slate-200 dark:border-slate-800/80 space-y-2"
                >
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {mod.title}
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {mod.items.map((item, i) => (
                      <li key={i}>— {item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'retos' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {NILVIEW_CASE_STUDY.challenges.map((row, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-xl bg-white dark:bg-[#080B14] border border-slate-200 dark:border-slate-800/80 space-y-1.5"
                >
                  <p className="text-xs font-mono text-[#F59E0B]">Reto 0{idx + 1}</p>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {row.challenge}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {row.solution}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
