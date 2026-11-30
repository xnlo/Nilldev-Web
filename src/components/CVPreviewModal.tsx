import React, { useState } from 'react';
import {
  X,
  Download,
  FileText,
  Printer,
  ExternalLink,
  MapPin,
  BadgeCheck,
  Sparkles,
  FolderGit2,
} from 'lucide-react';
import { PortfolioProfileData, PortfolioProjectData } from '../data/defaultPortfolioData';
import {
  GitHubBrandIcon,
  WhatsAppBrandIcon,
  LinkedInBrandIcon,
  EmailBrandIcon,
} from './BrandIcons';

interface CVPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: PortfolioProfileData;
  projects: PortfolioProjectData[];
  canEdit?: boolean;
  onOpenEditCV?: () => void;
}

const escapeHtml = (str: string): string =>
  (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const CVPreviewModal: React.FC<CVPreviewModalProps> = ({
  isOpen,
  onClose,
  profile,
  projects,
  canEdit,
  onOpenEditCV,
}) => {
  const hasCustomFile = Boolean(
    profile.cvUrl &&
      profile.cvUrl.trim().length > 0 &&
      profile.cvUrl !== '#descargar-cv'
  );

  const isPdfDataUri = hasCustomFile && profile.cvUrl.startsWith('data:application/pdf');
  const isImageDataUri = hasCustomFile && profile.cvUrl.startsWith('data:image/');
  const isExternalUrl =
    hasCustomFile &&
    (profile.cvUrl.startsWith('http://') || profile.cvUrl.startsWith('https://'));

  const [viewMode, setViewMode] = useState<'uploaded' | 'generated'>(
    hasCustomFile ? 'uploaded' : 'generated'
  );

  if (!isOpen) return null;

  const displayHandle =
    !profile.username || profile.username.toLowerCase() === 'nilxrl7'
      ? 'NillDev'
      : profile.username;

  const specialtiesArray = (profile.specialties || '')
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);

  // Generates a strictly ONE-PAGE (1 sola hoja A4) printable PDF via an isolated iframe
  // so the background website and fixed modals never repeat or overflow onto extra pages.
  const handlePrintSinglePagePDF = () => {
    const existingFrame = document.getElementById('nildev-cv-print-frame');
    if (existingFrame) {
      existingFrame.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'nildev-cv-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    const stackBadgesHtml = specialtiesArray
      .map((item) => `<span class="chip">${escapeHtml(item)}</span>`)
      .join('');

    const projectsHtml = projects
      .slice(0, 6)
      .map(
        (proj) => `
        <div class="proj-card">
          <div class="proj-head">
            <span class="proj-title">${escapeHtml(proj.title)}</span>
            <span class="proj-meta">${escapeHtml(proj.platformType)} · ${escapeHtml(proj.releaseYear)}</span>
          </div>
          <p class="proj-desc">${escapeHtml(proj.shortSummary)}</p>
          <p class="proj-stack"><strong>Stack:</strong> ${escapeHtml(proj.techStack)}${
            proj.webUrl ? ` · <strong>Web:</strong> ${escapeHtml(proj.webUrl.replace(/^https?:\/\//, ''))}` : ''
          }</p>
        </div>`
      )
      .join('');

    const htmlContent = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>CV - ${escapeHtml(profile.fullName)} (Nill.Dev)</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm 12mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      width: 100%;
      max-height: 276mm;
      overflow: hidden;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #09090b;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.38;
    }
    .sheet {
      width: 100%;
      max-height: 276mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      page-break-inside: avoid;
      page-break-after: avoid;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 10px;
      border-bottom: 2px solid #09090b;
      margin-bottom: 10px;
    }
    .name {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.5px;
      color: #000000;
    }
    .career {
      font-size: 11.5px;
      font-weight: 600;
      color: #27272a;
      margin-top: 2px;
    }
    .submeta {
      font-size: 10px;
      color: #52525b;
      margin-top: 3px;
    }
    .contact {
      text-align: right;
      font-size: 10px;
      line-height: 1.45;
      color: #27272a;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      white-space: nowrap;
    }
    .section {
      margin-bottom: 10px;
      page-break-inside: avoid;
    }
    .section-title {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #000000;
      margin-bottom: 5px;
      border-bottom: 1px solid #e4e4e7;
      padding-bottom: 2px;
    }
    .bio {
      font-size: 10.8px;
      color: #27272a;
      line-height: 1.42;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .chip {
      padding: 2.5px 7px;
      border-radius: 4px;
      background: #f4f4f5;
      border: 1px solid #d4d4d8;
      font-size: 9.5px;
      font-weight: 600;
      color: #18181b;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .projects-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .proj-card {
      padding: 7px 9px;
      border-radius: 6px;
      border: 1px solid #e4e4e7;
      background: #fafafa;
      page-break-inside: avoid;
    }
    .proj-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      margin-bottom: 2px;
    }
    .proj-title {
      font-size: 11.2px;
      font-weight: 700;
      color: #000000;
    }
    .proj-meta {
      font-size: 9.5px;
      color: #52525b;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      white-space: nowrap;
    }
    .proj-desc {
      font-size: 10px;
      color: #3f3f46;
      line-height: 1.34;
    }
    .proj-stack {
      font-size: 9.5px;
      color: #52525b;
      margin-top: 3px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .footer {
      margin-top: 6px;
      padding-top: 6px;
      border-top: 1px solid #e4e4e7;
      display: flex;
      justify-content: space-between;
      font-size: 9.5px;
      color: #71717a;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div>
      <div class="header">
        <div>
          <div class="name">${escapeHtml(profile.fullName)}</div>
          <div class="career">${escapeHtml(profile.careerTitle)}</div>
          <div class="submeta">${escapeHtml(profile.location)} · @${escapeHtml(displayHandle)} (Nill.Dev)</div>
        </div>
        <div class="contact">
          ${profile.publicEmail ? `<div>${escapeHtml(profile.publicEmail)}</div>` : ''}
          ${profile.githubUrl ? `<div>${escapeHtml(profile.githubUrl.replace(/^https?:\/\//, ''))}</div>` : ''}
          ${profile.linkedinUrl ? `<div>${escapeHtml(profile.linkedinUrl.replace(/^https?:\/\//, ''))}</div>` : ''}
          ${profile.whatsappUrl ? `<div>WhatsApp: ${escapeHtml(profile.whatsappUrl.replace(/^https?:\/\/wa\.me\//, '+'))}</div>` : ''}
        </div>
      </div>

      <div class="section">
        <div class="section-title">Perfil Profesional</div>
        <p class="bio">${escapeHtml(profile.bio)}</p>
      </div>

      ${
        specialtiesArray.length > 0
          ? `<div class="section">
              <div class="section-title">Stack Tecnológico &amp; Especialidades</div>
              <div class="chips">${stackBadgesHtml}</div>
            </div>`
          : ''
      }

      <div class="section">
        <div class="section-title">Proyectos en Producción &amp; Experiencia (${projects.length})</div>
        <div class="projects-list">
          ${projectsHtml}
        </div>
      </div>
    </div>

    <div class="footer">
      <span>Portafolio Oficial &lt;/Nill.Dev&gt; · ${escapeHtml(profile.fullName)}</span>
      <span>Documento CV Ejecutivo (1 Hoja A4)</span>
    </div>
  </div>
</body>
</html>`;

    doc.open();
    doc.write(htmlContent);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }, 180);
  };

  const handleDownloadCV = () => {
    if (isPdfDataUri || isImageDataUri) {
      const ext = isPdfDataUri ? 'pdf' : 'png';
      const cleanName = (profile.fullName || 'Nilo-Rosales')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      const link = document.createElement('a');
      link.href = profile.cvUrl;
      link.download = `CV-${cleanName}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    if (isExternalUrl) {
      window.open(profile.cvUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    // Print / Save strictly 1-page A4 Executive CV PDF
    handlePrintSinglePagePDF();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-4xl bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-3xl overflow-hidden my-auto shadow-2xl text-black dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#000000]">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-black dark:text-white" />
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-black dark:text-white leading-tight">
                Currículum Vitae — {profile.fullName}
              </h3>
              <p className="text-[11px] font-mono text-neutral-500">
                Vista Previa &amp; Descarga en 1 Sola Hoja PDF · &lt;/Nill.Dev&gt;
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasCustomFile && (
              <div className="flex items-center gap-1 p-1 rounded-full bg-neutral-200/70 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setViewMode('uploaded')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                    viewMode === 'uploaded'
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  Archivo Subido
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('generated')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                    viewMode === 'generated'
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  Hoja Ejecutiva
                </button>
              </div>
            )}

            {canEdit && onOpenEditCV && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEditCV();
                }}
                className="px-3.5 py-1.5 rounded-full border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
              >
                Subir / Cambiar CV
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadCV}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar CV (1 Hoja PDF)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full border border-neutral-300 dark:border-neutral-800 flex items-center justify-center text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body: Preview Area */}
        <div className="p-5 sm:p-8 max-h-[80vh] overflow-y-auto bg-neutral-100/70 dark:bg-[#050505]">
          {hasCustomFile && viewMode === 'uploaded' ? (
            <div className="space-y-4">
              {isPdfDataUri ? (
                <div className="w-full h-[68vh] rounded-2xl overflow-hidden border border-neutral-300 dark:border-neutral-800 bg-white dark:bg-black">
                  <iframe
                    src={profile.cvUrl}
                    title={`CV de ${profile.fullName}`}
                    className="w-full h-full border-0"
                  />
                </div>
              ) : isImageDataUri ? (
                <div className="rounded-2xl overflow-hidden border border-neutral-300 dark:border-neutral-800 bg-white dark:bg-black flex items-center justify-center p-4">
                  <img
                    src={profile.cvUrl}
                    alt={`CV de ${profile.fullName}`}
                    referrerPolicy="no-referrer"
                    className="max-h-[68vh] w-auto object-contain rounded-lg"
                  />
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 text-center space-y-4">
                  <FileText className="w-12 h-12 mx-auto text-black dark:text-white" />
                  <div className="space-y-1">
                    <h4 className="font-display text-lg font-bold text-black dark:text-white">
                      Documento CV Externo Vinculado
                    </h4>
                    <p className="text-xs text-neutral-500 font-mono break-all max-w-lg mx-auto">
                      {profile.cvUrl}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <a
                      href={profile.cvUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
                    >
                      <span>Abrir / Descargar Archivo CV</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setViewMode('generated')}
                      className="px-4 py-2.5 rounded-full border border-neutral-300 dark:border-neutral-700 text-xs font-semibold"
                    >
                      Ver Hoja Ejecutiva Nill.Dev
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Executive Resume Sheet Generated Automatically from Developer Profile */
            <div className="max-w-3xl mx-auto p-6 sm:p-10 rounded-2xl bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 shadow-lg space-y-7">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-black dark:text-white tracking-tight">
                      {profile.fullName}
                    </h2>
                    <BadgeCheck className="w-5 h-5 text-black dark:text-white shrink-0" />
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                    {profile.careerTitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{profile.location}</span>
                    </span>
                    <span>·</span>
                    <span className="font-mono">@{displayHandle}</span>
                  </div>
                </div>

                {/* Quick Contact Metadata */}
                <div className="flex flex-col gap-1.5 text-xs font-mono text-neutral-600 dark:text-neutral-400">
                  {profile.publicEmail && (
                    <a
                      href={`mailto:${profile.publicEmail}`}
                      className="inline-flex items-center gap-2 hover:text-black dark:hover:text-white"
                    >
                      <EmailBrandIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{profile.publicEmail}</span>
                    </a>
                  )}
                  {profile.githubUrl && (
                    <a
                      href={profile.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 hover:text-black dark:hover:text-white"
                    >
                      <GitHubBrandIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>GitHub · Nill.Dev</span>
                    </a>
                  )}
                  {profile.linkedinUrl && (
                    <a
                      href={profile.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 hover:text-black dark:hover:text-white"
                    >
                      <LinkedInBrandIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>LinkedIn</span>
                    </a>
                  )}
                  {profile.whatsappUrl && (
                    <a
                      href={profile.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 hover:text-black dark:hover:text-white"
                    >
                      <WhatsAppBrandIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>WhatsApp Directo</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Bio / Profile Summary */}
              <div className="space-y-2">
                <h4 className="font-mono text-xs uppercase tracking-wider text-neutral-500 font-semibold">
                  Perfil Profesional
                </h4>
                <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  {profile.bio}
                </p>
              </div>

              {/* Core Stack */}
              {specialtiesArray.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="font-mono text-xs uppercase tracking-wider text-neutral-500 font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Stack Tecnológico &amp; Especialidades</span>
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {specialtiesArray.map((item, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-mono text-black dark:text-white"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Featured Projects & Production Deliveries */}
              <div className="space-y-3.5">
                <h4 className="font-mono text-xs uppercase tracking-wider text-neutral-500 font-semibold flex items-center gap-1.5">
                  <FolderGit2 className="w-3.5 h-3.5" />
                  <span>Proyectos Destacados en Producción ({projects.length})</span>
                </h4>

                <div className="space-y-3">
                  {projects.map((proj) => (
                    <div
                      key={proj.id}
                      className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#050505] border border-neutral-200 dark:border-neutral-800 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h5 className="font-display text-sm font-bold text-black dark:text-white">
                          {proj.title}
                        </h5>
                        <span className="text-[11px] font-mono text-neutral-500">
                          {proj.platformType} · {proj.releaseYear}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        {proj.shortSummary}
                      </p>
                      <p className="text-[11px] font-mono text-neutral-500 pt-0.5">
                        Stack: {proj.techStack}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Print/Download Bar */}
              <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] font-mono text-neutral-500">
                  Portafolio Oficial &lt;/Nill.Dev&gt; · @{displayHandle}
                </span>
                <button
                  type="button"
                  onClick={handlePrintSinglePagePDF}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-neutral-200/80 dark:bg-neutral-900 hover:bg-neutral-300 dark:hover:bg-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Guardar PDF (1 Sola Hoja)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
