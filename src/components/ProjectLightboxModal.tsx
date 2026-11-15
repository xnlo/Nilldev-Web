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

  useEffect(() => {
    setApkNotice(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (project) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  const isNilView =
    project.id === 'nilview-streaming-flutter' ||
    project.slug === 'nilview-streaming-flutter' ||
    project.title.toLowerCase().includes('nilview');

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-project-title"
    >
      <div
        className="relative w-full max-w-5xl bg-white dark:bg-[#080B14] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden my-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Media Header */}
        <div className="relative aspect-video w-full bg-[#000000] overflow-hidden">
          <ResilientImage
            src={project.imageUrl}
            alt={project.title}
            fallbackTitle={project.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080B14] via-black/45 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-10 h-10 rounded-lg bg-black/75 text-white hover:bg-[#06B6D4] hover:text-slate-950 transition-colors flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#06B6D4]"
            aria-label="Cerrar vista detallada"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-6 left-6 right-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#06B6D4] font-medium mb-2">
              <span>{project.platformType}</span>
              <span aria-hidden="true">·</span>
              <span>{project.releaseYear}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-300">{project.clientOrRole}</span>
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
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center gap-3">
              {project.webUrl && (
                <a
                  href={project.webUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#06B6D4] text-slate-950 font-semibold text-xs hover:bg-[#06B6D4]/90 transition-colors whitespace-nowrap shrink-0"
                >
                  <Globe className="w-4 h-4" />
                  <span>
                    {isNilView ? 'Abrir Plataforma en Vivo (nilview.lat)' : 'Abrir App Web'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {project.apkDownloadUrl && (
                <a
                  href={project.apkDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleApkAction}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F59E0B] text-slate-950 font-semibold text-xs hover:bg-[#F59E0B]/90 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    Descargar APK {project.apkVersion ? `(${project.apkVersion})` : ''}
                  </span>
                </a>
              )}

              {project.repoUrl && (
                <a
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-[#06B6D4] dark:hover:border-[#06B6D4] font-medium text-xs transition-colors whitespace-nowrap shrink-0"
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
                className="px-4 py-2 rounded-lg border border-[#06B6D4]/50 text-[#06B6D4] hover:bg-[#06B6D4]/10 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Editar este Proyecto
              </button>
            )}
          </div>

          {apkNotice && (
            <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-start justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                <p>{apkNotice}</p>
              </div>
              <button
                type="button"
                onClick={() => setApkNotice(null)}
                className="text-slate-400 hover:text-slate-200 text-xs font-medium shrink-0"
              >
                Cerrar
              </button>
            </div>
          )}

          {/* Description */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Resumen Ejecutivo & Arquitectura General
            </h3>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-[75ch]">
              {project.description}
            </p>
          </div>

          {/* Deliverables / Features */}
          {features.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Entregables de Ingeniería y Funcionalidades Clave
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {features.map((feat, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#06B6D4] shrink-0 mt-1" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Extended Deep-Dive Case Study for NilView */}
          {isNilView && (
            <div className="space-y-8 pt-6 border-t border-slate-200 dark:border-slate-800/80">
              {/* 6 Architectural Layers */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-mono text-[#06B6D4]">
                  <Layers className="w-4 h-4" />
                  <span>Desglose de Arquitectura Multiplataforma (Web + Flutter 3 + Supabase)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {NILVIEW_CASE_STUDY.architectureLayers.map((layer) => (
                    <div
                      key={layer.code}
                      className="p-5 rounded-xl bg-slate-50 dark:bg-[#000000] border border-slate-200 dark:border-slate-800/90 space-y-2.5"
                    >
                      <p className="text-xs font-mono text-[#F59E0B]">
                        Capa {layer.code} · {layer.subtitle}
                      </p>
                      <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        {layer.title}
                      </h4>
                      <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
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
                <div className="flex items-center gap-2 text-xs font-mono text-[#F59E0B]">
                  <Cpu className="w-4 h-4" />
                  <span>Retos Técnicos y Soluciones de Ingeniería en Producción</span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#000000] font-mono text-slate-600 dark:text-slate-400">
                        <th className="py-3 px-4 w-1/3">Reto de Ingeniería</th>
                        <th className="py-3 px-4">Solución Implementada</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                      {NILVIEW_CASE_STUDY.challenges.map((row, idx) => (
                        <tr key={idx} className="bg-white dark:bg-[#080B14]">
                          <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white align-top">
                            {row.challenge}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 leading-relaxed">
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
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                Stack Tecnológico
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-slate-800 dark:text-slate-200">
                {techItems.map((tech, idx) => (
                  <React.Fragment key={idx}>
                    <span>{tech}</span>
                    {idx < techItems.length - 1 && (
                      <span className="text-[#06B6D4]" aria-hidden="true">
                        ·
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                Especificaciones de Distribución
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200">
                <span>Plataforma: {project.platformType}</span>
                {project.apkVersion && (
                  <>
                    <span className="text-[#F59E0B]" aria-hidden="true">
                      ·
                    </span>
                    <span>Versión: {project.apkVersion}</span>
                  </>
                )}
                {project.apkSizeMb && (
                  <>
                    <span className="text-[#F59E0B]" aria-hidden="true">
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
    </div>
  );
};
