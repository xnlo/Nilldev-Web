import React, { useEffect, useState } from 'react';
import {
  X,
  ExternalLink,
  Download,
  Github,
  CheckCircle2,
  Smartphone,
  Globe,
  Cpu,
  Layers,
  ChevronLeft,
  ChevronRight,
  Images,
} from 'lucide-react';
import { PortfolioProjectData, NILVIEW_CASE_STUDY } from '../data/defaultPortfolioData';
import { ResilientImage } from './ResilientImage';

interface ProjectLightboxModalProps {
  project: PortfolioProjectData | null;
  onClose: () => void;
  isAdmin: boolean;
  onEditProject?: (project: PortfolioProjectData) => void;
}

export const ProjectLightboxModal: React.FC<ProjectLightboxModalProps> = ({
  project,
  onClose,
  isAdmin,
  onEditProject,
}) => {
  const [apkNotice, setApkNotice] = useState<string | null>(null);
  const [activeScreenshotIndex, setActiveScreenshotIndex] = useState<number | null>(null);

  useEffect(() => {
    setApkNotice(null);
    setActiveScreenshotIndex(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeScreenshotIndex !== null) {
          setActiveScreenshotIndex(null);
        } else {
          onClose();
        }
      }
    };
    if (project) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [project, onClose, activeScreenshotIndex]);

  if (!project) return null;

  const isNilView =
    project.id === 'nilview-streaming-flutter' ||
    project.slug === 'nilview-streaming-flutter' ||
    project.title.toLowerCase().includes('nilview');

  const extraScreenshots = Array.isArray(project.screenshots)
    ? project.screenshots.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];

  // Combine cover + extra screenshots for the Google Play Store style gallery
  const galleryImages = [
    project.imageUrl,
    ...extraScreenshots.filter((s) => s !== project.imageUrl),
  ].filter(Boolean);

  const features = project.featuresList
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);

  const techItems = project.techStack
    .split('·')
    .map((item) => item.trim())
    .filter(Boolean);

  const handleApkAction = () => {
    if (!project.apkDownloadUrl) return;
    if (
      project.apkDownloadUrl.startsWith('http://') ||
      project.apkDownloadUrl.startsWith('https://') ||
      project.apkDownloadUrl.startsWith('data:')
    ) {
      setApkNotice(
        `Paquete ${project.apkVersion || 'APK'} (${project.apkSizeMb || 'Android'}) listo. Puedes actualizar el enlace directo al binario APK en cualquier momento desde tu Panel Admin.`
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 dark:bg-black/90 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-project-title"
    >
      <div
        className="relative w-full max-w-5xl bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden my-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Media Header */}
        <div
          className="relative aspect-video w-full bg-neutral-900 dark:bg-[#000000] overflow-hidden cursor-pointer"
          onClick={() => setActiveScreenshotIndex(0)}
        >
          <ResilientImage
            src={project.imageUrl}
            alt={project.title}
            fallbackTitle={project.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="absolute top-4 right-4 w-10 h-10 rounded-lg bg-white text-black hover:bg-neutral-200 transition-colors flex items-center justify-center"
            aria-label="Cerrar vista detallada"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-6 left-6 right-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-300 font-mono mb-2">
              <span className="text-white font-semibold">{project.platformType}</span>
              <span aria-hidden="true">·</span>
              <span>{project.releaseYear}</span>
              <span aria-hidden="true">·</span>
              <span className="text-neutral-300">{project.clientOrRole}</span>
            </div>
            <h2
              id="modal-project-title"
              className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              {project.title}
            </h2>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-8 space-y-8 max-h-[68vh] overflow-y-auto">
          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
            <div className="flex flex-wrap items-center gap-3">
              {project.apkDownloadUrl && (
                <a
                  href={project.apkDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleApkAction}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    Descargar APK {project.apkVersion ? `(${project.apkVersion})` : ''}
                  </span>
                </a>
              )}

              {project.webUrl && (
                <a
                  href={project.webUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-100 text-black hover:bg-neutral-200 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Globe className="w-4 h-4" />
                  <span>
                    {isNilView ? 'Abrir Plataforma en Vivo (nilview.lat)' : 'Abrir App Web'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {project.repoUrl && (
                <a
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 font-medium text-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Github className="w-4 h-4" />
                  <span>Perfil GitHub (nilxrl7)</span>
                </a>
              )}
            </div>

            {isAdmin && onEditProject && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditProject(project);
                }}
                className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Subir Capturas / Editar Proyecto
              </button>
            )}
          </div>

          {apkNotice && (
            <div className="p-4 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300 flex items-start justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-black dark:text-white shrink-0 mt-0.5" />
                <p>{apkNotice}</p>
              </div>
              <button
                type="button"
                onClick={() => setApkNotice(null)}
                className="text-neutral-500 hover:text-black dark:hover:text-white text-xs font-medium shrink-0"
              >
                Cerrar
              </button>
            </div>
          )}

          {/* GOOGLE PLAY STORE STYLE SCREENSHOT GALLERY */}
          {galleryImages.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Images className="w-4 h-4 text-black dark:text-white" />
                  <h3 className="font-display text-base font-semibold text-black dark:text-white">
                    Capturas de Pantalla &amp; Vista Previa ({galleryImages.length})
                  </h3>
                </div>
                <span className="text-xs text-neutral-500 font-mono">
                  Toca una captura para ampliar
                </span>
              </div>

              <div className="flex items-center gap-3 overflow-x-auto pb-2 snap-x snap-mandatory">
                {galleryImages.map((imgSrc, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveScreenshotIndex(idx)}
                    className="group relative h-44 sm:h-52 min-w-[140px] sm:min-w-[180px] max-w-[300px] shrink-0 snap-start rounded-xl overflow-hidden bg-neutral-100 dark:bg-[#000000] border border-neutral-200 dark:border-neutral-800 hover:border-black dark:hover:border-white transition-all"
                  >
                    <ResilientImage
                      src={imgSrc}
                      alt={`${project.title} - Captura ${idx + 1}`}
                      className="h-full w-auto object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-mono">
                      {idx + 1}/{galleryImages.length}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-semibold text-black dark:text-white">
              Resumen Ejecutivo &amp; Arquitectura General
            </h3>
            <p className="text-sm sm:text-base leading-relaxed text-neutral-600 dark:text-neutral-400 max-w-[75ch]">
              {project.description}
            </p>
          </div>

          {/* Deliverables / Features */}
          {features.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-black dark:text-white">
                Entregables de Ingeniería y Funcionalidades Clave
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {features.map((feat, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm text-neutral-600 dark:text-neutral-400"
                  >
                    <CheckCircle2 className="w-4 h-4 text-black dark:text-white shrink-0 mt-1" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Extended Deep-Dive Case Study for NilView */}
          {isNilView && (
            <div className="space-y-8 pt-6 border-t border-neutral-200 dark:border-neutral-800">
              {/* 6 Architectural Layers */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-mono text-black dark:text-white">
                  <Layers className="w-4 h-4" />
                  <span>Desglose de Arquitectura Multiplataforma (Web + Flutter 3 + Supabase)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {NILVIEW_CASE_STUDY.architectureLayers.map((layer) => (
                    <div
                      key={layer.code}
                      className="p-5 rounded-xl bg-neutral-50 dark:bg-[#000000] border border-neutral-200 dark:border-neutral-800 space-y-2.5"
                    >
                      <p className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                        Capa {layer.code} · {layer.subtitle}
                      </p>
                      <h4 className="font-display font-bold text-sm text-black dark:text-white">
                        {layer.title}
                      </h4>
                      <ul className="space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        {layer.highlights.map((item, i) => (
                          <li key={i}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {/* Engineering Challenges & Solutions Table */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono text-black dark:text-white">
                  <Cpu className="w-4 h-4" />
                  <span>Retos Técnicos y Soluciones de Ingeniería en Producción</span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-[#000000] font-mono text-neutral-600 dark:text-neutral-400">
                        <th className="py-3 px-4 w-1/3">Reto de Ingeniería</th>
                        <th className="py-3 px-4">Solución Implementada</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                      {NILVIEW_CASE_STUDY.challenges.map((row, idx) => (
                        <tr key={idx} className="bg-white dark:bg-[#0A0A0A]">
                          <td className="py-3.5 px-4 font-semibold text-black dark:text-white align-top">
                            {row.challenge}
                          </td>
                          <td className="py-3.5 px-4 text-neutral-600 dark:text-neutral-400 leading-relaxed">
                            {row.solution}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Unboxed Metadata: Tech Stack & Package Telemetry */}
          <div className="pt-6 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <p className="text-xs text-neutral-500 dark:text-neutral-500 mb-1.5">
                Stack Tecnológico
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-neutral-800 dark:text-neutral-200">
                {techItems.map((tech, idx) => (
                  <React.Fragment key={idx}>
                    <span>{tech}</span>
                    {idx < techItems.length - 1 && (
                      <span className="text-neutral-400 dark:text-neutral-600" aria-hidden="true">
                        ·
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs text-neutral-500 dark:text-neutral-500 mb-1.5">
                Especificaciones de Distribución
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                <span>Plataforma: {project.platformType}</span>
                {project.apkVersion && (
                  <>
                    <span className="text-neutral-400 dark:text-neutral-600" aria-hidden="true">
                      ·
                    </span>
                    <span>Versión: {project.apkVersion}</span>
                  </>
                )}
                {project.apkSizeMb && (
                  <>
                    <span className="text-neutral-400 dark:text-neutral-600" aria-hidden="true">
                      ·
                    </span>
                    <span>Tamaño: {project.apkSizeMb}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FULLSCREEN PLAY STORE SCREENSHOT VIEWER */}
      {activeScreenshotIndex !== null && galleryImages[activeScreenshotIndex] && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setActiveScreenshotIndex(null);
          }}
        >
          <div className="absolute top-4 right-4 flex items-center gap-3">
            <span className="px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-xs font-mono text-white">
              Captura {activeScreenshotIndex + 1} de {galleryImages.length}
            </span>
            <button
              type="button"
              onClick={() => setActiveScreenshotIndex(null)}
              className="w-10 h-10 rounded-lg bg-white text-black hover:bg-neutral-200 flex items-center justify-center"
              aria-label="Cerrar captura"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative max-w-4xl max-h-[82vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {galleryImages.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setActiveScreenshotIndex(
                    (activeScreenshotIndex - 1 + galleryImages.length) %
                      galleryImages.length
                  )
                }
                className="mr-3 w-10 h-10 rounded-full bg-white text-black hover:bg-neutral-200 flex items-center justify-center shrink-0"
                aria-label="Captura anterior"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={galleryImages[activeScreenshotIndex]}
              alt={`${project.title} captura ${activeScreenshotIndex + 1}`}
              className="max-h-[80vh] max-w-full w-auto h-auto rounded-xl border border-neutral-800 object-contain shadow-2xl"
            />

            {galleryImages.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setActiveScreenshotIndex(
                    (activeScreenshotIndex + 1) % galleryImages.length
                  )
                }
                className="ml-3 w-10 h-10 rounded-full bg-white text-black hover:bg-neutral-200 flex items-center justify-center shrink-0"
                aria-label="Siguiente captura"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
