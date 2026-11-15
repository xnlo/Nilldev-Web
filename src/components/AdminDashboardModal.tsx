import React, { useState, useEffect } from 'react';
import {
  X,
  Upload,
  Plus,
  Trash2,
  Save,
  LogOut,
  ShieldCheck,
  UserCheck,
  FolderGit2,
  RotateCcw,
  Edit3,
  Check,
  AlertCircle,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  PortfolioProfileData,
  PortfolioProjectData,
  ProjectCategory,
  PlatformType,
  ValidationLimits,
  DEFAULT_PORTFOLIO_PROJECTS,
} from '../data/defaultPortfolioData';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';
import { ResilientImage } from './ResilientImage';

interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  isAdmin: boolean;
  profile: PortfolioProfileData;
  projects: PortfolioProjectData[];
  initialEditProject?: PortfolioProjectData | null;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (updated: PortfolioProfileData) => Promise<void>;
  onSaveProject: (project: PortfolioProjectData, isNew: boolean) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onRestoreDefaultProjects: () => Promise<void>;
}

/**
 * Compresses an uploaded image file on the client using an HTML5 canvas
 * so it fits comfortably inside Firestore's 1MB document limit and the
 * security rule's 250,000-character maxLength guard.
 */
async function compressImageFileToDataUri(file: File, maxWidth = 960, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo inicializar el compresor de imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > ValidationLimits.profile.avatarUrl.max) {
          const smallerUrl = canvas.toDataURL('image/jpeg', 0.55);
          resolve(smallerUrl);
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('Archivo de imagen inválido.'));
      img.src = String(event.target?.result || '');
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

function createBlankProject(ownerUid: string, nextOrder: number): PortfolioProjectData {
  return {
    id: `proyecto-${Date.now()}`,
    title: '',
    slug: `proyecto-${Date.now()}`,
    category: 'fullstack_web',
    platformType: 'Web + APK Móvil',
    shortSummary: '',
    description: '',
    techStack: 'React · Node.js · TypeScript · Tailwind CSS',
    featuresList: 'Arquitectura escalable en tiempo real|Interfaz responsiva de alto rendimiento',
    imageUrl: DEFAULT_PORTFOLIO_PROJECTS[0].imageUrl,
    webUrl: '',
    apkDownloadUrl: '',
    apkVersion: 'v1.0.0-release',
    apkSizeMb: '35.0 MB',
    repoUrl: '',
    releaseYear: '2026',
    clientOrRole: 'Desarrollador Full-Stack & IA',
    featured: false,
    displayOrder: nextOrder,
    isPublic: true,
    ownerUid,
  };
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  isAdmin,
  profile,
  projects,
  initialEditProject,
  onSignInGoogle,
  onSignOut,
  onSaveProfile,
  onSaveProject,
  onDeleteProject,
  onRestoreDefaultProjects,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'projects'>('profile');
  const [profileForm, setProfileForm] = useState<PortfolioProfileData>(profile);
  const [editingProject, setEditingProject] = useState<PortfolioProjectData | null>(null);
  const [isNewProject, setIsNewProject] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setProfileForm(profile);
  }, [profile]);

  useEffect(() => {
    if (initialEditProject) {
      setActiveTab('projects');
      setEditingProject(initialEditProject);
      setIsNewProject(false);
    }
  }, [initialEditProject]);

  if (!isOpen) return null;

  const showStatus = (type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const handleProfilePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUri(file, 720, 0.82);
      setProfileForm((prev) => ({ ...prev, avatarUrl: compressed }));
      showStatus('success', 'Fotografía de perfil procesada. Haz clic en "Guardar Perfil" para publicar.');
    } catch (err) {
      showStatus('error', err instanceof Error ? err.message : 'Error al procesar imagen.');
    }
  };

  const handleProjectImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProject) return;
    try {
      const compressed = await compressImageFileToDataUri(file, 1100, 0.8);
      setEditingProject({ ...editingProject, imageUrl: compressed });
      showStatus('success', 'Portada del proyecto cargada correctamente.');
    } catch (err) {
      showStatus('error', err instanceof Error ? err.message : 'Error al procesar imagen.');
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setStatusMessage(null);
    try {
      const sanitized: PortfolioProfileData = {
        ...profileForm,
        fullName: profileForm.fullName.trim().slice(0, ValidationLimits.profile.fullName.max),
        careerTitle: profileForm.careerTitle.trim().slice(0, ValidationLimits.profile.careerTitle.max),
        roleHeadline: profileForm.roleHeadline.trim().slice(0, ValidationLimits.profile.roleHeadline.max),
        bio: profileForm.bio.trim().slice(0, ValidationLimits.profile.bio.max),
        avatarUrl: profileForm.avatarUrl.trim().slice(0, ValidationLimits.profile.avatarUrl.max),
        location: profileForm.location.trim().slice(0, ValidationLimits.profile.location.max),
        availabilityLabel: profileForm.availabilityLabel
          .trim()
          .slice(0, ValidationLimits.profile.availabilityLabel.max),
        publicEmail: profileForm.publicEmail.trim().slice(0, ValidationLimits.profile.publicEmail.max),
        githubUrl: profileForm.githubUrl.trim().slice(0, ValidationLimits.profile.githubUrl.max),
        linkedinUrl: profileForm.linkedinUrl.trim().slice(0, ValidationLimits.profile.linkedinUrl.max),
        whatsappUrl: profileForm.whatsappUrl.trim().slice(0, ValidationLimits.profile.whatsappUrl.max),
        cvUrl: profileForm.cvUrl.trim().slice(0, ValidationLimits.profile.cvUrl.max),
        specialties: profileForm.specialties.trim().slice(0, ValidationLimits.profile.specialties.max),
      };
      await onSaveProfile(sanitized);
      showStatus('success', 'Perfil profesional actualizado en tiempo real.');
    } catch (err) {
      showStatus('error', err instanceof Error ? err.message : 'No se pudo guardar el perfil.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;

    const cleanSlug = editingProject.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .slice(0, ValidationLimits.project.slug.max);

    const cleanId = (isNewProject ? cleanSlug || `proj-${Date.now()}` : editingProject.id).slice(0, 120);

    if (editingProject.title.trim().length < ValidationLimits.project.title.min) {
      showStatus('error', 'El título del proyecto debe tener al menos 2 caracteres.');
      return;
    }
    if (editingProject.shortSummary.trim().length < ValidationLimits.project.shortSummary.min) {
      showStatus('error', 'El resumen corto debe tener al menos 10 caracteres.');
      return;
    }
    if (editingProject.description.trim().length < ValidationLimits.project.description.min) {
      showStatus('error', 'La descripción completa debe tener al menos 20 caracteres.');
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);
    try {
      const sanitizedProject: PortfolioProjectData = {
        ...editingProject,
        id: cleanId,
        slug: cleanSlug || cleanId,
        title: editingProject.title.trim().slice(0, ValidationLimits.project.title.max),
        shortSummary: editingProject.shortSummary.trim().slice(0, ValidationLimits.project.shortSummary.max),
        description: editingProject.description.trim().slice(0, ValidationLimits.project.description.max),
        techStack: editingProject.techStack.trim().slice(0, ValidationLimits.project.techStack.max),
        featuresList: editingProject.featuresList.trim().slice(0, ValidationLimits.project.featuresList.max),
        imageUrl: editingProject.imageUrl.trim().slice(0, ValidationLimits.project.imageUrl.max),
        webUrl: editingProject.webUrl.trim().slice(0, ValidationLimits.project.webUrl.max),
        apkDownloadUrl: editingProject.apkDownloadUrl
          .trim()
          .slice(0, ValidationLimits.project.apkDownloadUrl.max),
        apkVersion: editingProject.apkVersion.trim().slice(0, ValidationLimits.project.apkVersion.max),
        apkSizeMb: editingProject.apkSizeMb.trim().slice(0, ValidationLimits.project.apkSizeMb.max),
        repoUrl: editingProject.repoUrl.trim().slice(0, ValidationLimits.project.repoUrl.max),
        releaseYear: editingProject.releaseYear.trim().slice(0, ValidationLimits.project.releaseYear.max),
        clientOrRole: editingProject.clientOrRole.trim().slice(0, ValidationLimits.project.clientOrRole.max),
      };

      await onSaveProject(sanitizedProject, isNewProject);
      setEditingProject(null);
      setIsNewProject(false);
      showStatus('success', 'Proyecto guardado correctamente en tu portafolio.');
    } catch (err) {
      showStatus('error', err instanceof Error ? err.message : 'Error al guardar el proyecto.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
    >
      <div className="relative w-full max-w-5xl bg-white dark:bg-[#080B14] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden my-8 shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#000000]">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#06B6D4]" />
            <h2
              id="admin-modal-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white tracking-tight"
            >
              Panel de Administración — Nilo Rosales CMS
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {currentUser && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-rose-500 hover:text-rose-400 transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Cerrar Sesión</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
              aria-label="Cerrar panel de administración"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 max-h-[80vh] overflow-y-auto">
          {!currentUser ? (
            /* Unauthenticated Login View */
            <div className="max-w-md mx-auto py-12 text-center space-y-6">
              <div className="w-16 h-16 rounded-2xl bg-[#06B6D4]/10 border border-[#06B6D4]/30 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-8 h-8 text-[#06B6D4]" />
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Acceso Exclusivo de Administrador
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Inicia sesión con tu cuenta autorizada de Google (
                  <span className="font-mono text-[#06B6D4]">{BOOTSTRAPPED_ADMIN_EMAIL}</span>) para
                  cambiar tu foto de perfil, editar tu biografía, subir nuevos enlaces de APKs o
                  administrar tus proyectos web.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignInGoogle}
                className="w-full py-3 px-6 rounded-xl bg-[#06B6D4] text-slate-950 font-semibold text-sm hover:bg-[#06B6D4]/90 transition-colors flex items-center justify-center gap-2"
              >
                <UserCheck className="w-4 h-4" />
                <span>Iniciar Sesión con Google</span>
              </button>
            </div>
          ) : !isAdmin ? (
            /* Authenticated but not the owner email */
            <div className="max-w-md mx-auto py-12 text-center space-y-4">
              <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Cuenta sin permisos de escritura
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Has iniciado sesión como <span className="font-mono">{currentUser.email}</span>. Este
                portafolio pertenece exclusivamente a <strong>Nilo Rosales</strong> (
                <span className="font-mono text-[#06B6D4]">{BOOTSTRAPPED_ADMIN_EMAIL}</span>).
              </p>
            </div>
          ) : (
            /* Verified Admin Dashboard */
            <div className="space-y-6">
              {/* Sub-navigation Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#000000] rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('profile');
                      setEditingProject(null);
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                      activeTab === 'profile'
                        ? 'bg-[#06B6D4] text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Mi Perfil & Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('projects')}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                      activeTab === 'projects'
                        ? 'bg-[#06B6D4] text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <FolderGit2 className="w-4 h-4" />
                    <span>Proyectos, APKs y Webs ({projects.length})</span>
                  </button>
                </div>

                <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Admin activo: <span className="text-[#06B6D4]">{currentUser.email}</span>
                </div>
              </div>

              {statusMessage && (
                <div
                  className={`p-4 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
                    statusMessage.type === 'success'
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {statusMessage.type === 'success' ? (
                      <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                    <span>{statusMessage.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStatusMessage(null)}
                    className="text-xs underline opacity-80 hover:opacity-100"
                  >
                    Ocultar
                  </button>
                </div>
              )}

              {activeTab === 'profile' ? (
                /* PROFILE EDITOR FORM */
                <form onSubmit={handleProfileSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    {/* Avatar Upload Column */}
                    <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#000000] border border-slate-200 dark:border-slate-800 space-y-4">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Foto de Perfil Profesional
                      </label>
                      <div className="aspect-square w-40 mx-auto rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-900">
                        <ResilientImage
                          src={profileForm.avatarUrl}
                          alt={profileForm.fullName}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="w-full py-2.5 px-4 rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/40 text-[#06B6D4] hover:bg-[#06B6D4]/25 text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer">
                          <Upload className="w-4 h-4" />
                          <span>Subir Foto desde Dispositivo</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProfilePhotoUpload}
                            className="hidden"
                          />
                        </label>
                        <input
                          type="text"
                          value={profileForm.avatarUrl}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, avatarUrl: e.target.value })
                          }
                          placeholder="O pega la URL de tu foto..."
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#080B14] border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>

                    {/* Text Details Column */}
                    <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Nombre Completo
                        </label>
                        <input
                          type="text"
                          required
                          value={profileForm.fullName}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, fullName: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Carrera Profesional / Especialidad
                        </label>
                        <input
                          type="text"
                          required
                          value={profileForm.careerTitle}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, careerTitle: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Titular Principal (Hero Headline)
                        </label>
                        <input
                          type="text"
                          required
                          value={profileForm.roleHeadline}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, roleHeadline: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Biografía y Perfil Profesional
                        </label>
                        <textarea
                          rows={4}
                          required
                          value={profileForm.bio}
                          onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Especialidades Técnicas (separadas por ·)
                        </label>
                        <input
                          type="text"
                          required
                          value={profileForm.specialties}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, specialties: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Ubicación y Modalidad
                        </label>
                        <input
                          type="text"
                          required
                          value={profileForm.location}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, location: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Estado de Disponibilidad
                        </label>
                        <input
                          type="text"
                          required
                          value={profileForm.availabilityLabel}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, availabilityLabel: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Correo de Contacto Público
                        </label>
                        <input
                          type="email"
                          required
                          value={profileForm.publicEmail}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, publicEmail: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Enlace WhatsApp Directo
                        </label>
                        <input
                          type="text"
                          value={profileForm.whatsappUrl}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, whatsappUrl: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          GitHub URL
                        </label>
                        <input
                          type="text"
                          value={profileForm.githubUrl}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, githubUrl: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          LinkedIn URL
                        </label>
                        <input
                          type="text"
                          value={profileForm.linkedinUrl}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, linkedinUrl: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#06B6D4] text-slate-950 font-semibold text-xs hover:bg-[#06B6D4]/90 transition-colors disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isSaving ? 'Guardando cambios...' : 'Guardar Perfil Profesional'}</span>
                    </button>
                  </div>
                </form>
              ) : editingProject ? (
                /* PROJECT CREATE / EDIT FORM */
                <form onSubmit={handleProjectSubmit} className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {isNewProject ? 'Agregar Nuevo Proyecto / APK / Web' : `Editando: ${editingProject.title}`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingProject(null)}
                      className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      Volver a la lista
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Project Image Upload */}
                    <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#000000] border border-slate-200 dark:border-slate-800 space-y-4">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Imagen / Captura del Proyecto
                      </label>
                      <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-900">
                        <ResilientImage
                          src={editingProject.imageUrl}
                          alt={editingProject.title || 'Vista previa'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <label className="w-full py-2.5 px-4 rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/40 text-[#06B6D4] hover:bg-[#06B6D4]/25 text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer">
                        <Upload className="w-4 h-4" />
                        <span>Subir Captura desde PC/Móvil</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleProjectImageUpload}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="text"
                        value={editingProject.imageUrl}
                        onChange={(e) =>
                          setEditingProject({ ...editingProject, imageUrl: e.target.value })
                        }
                        placeholder="URL o ruta de imagen..."
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#080B14] border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
                      />

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editingProject.featured}
                            onChange={(e) =>
                              setEditingProject({ ...editingProject, featured: e.target.checked })
                            }
                            className="rounded border-slate-700 text-[#06B6D4]"
                          />
                          <span>Destacar en tamaño ancho (Bento 2 columnas)</span>
                        </label>

                        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editingProject.isPublic}
                            onChange={(e) =>
                              setEditingProject({ ...editingProject, isPublic: e.target.checked })
                            }
                            className="rounded border-slate-700 text-[#06B6D4]"
                          />
                          <span>Visible públicamente en el portafolio</span>
                        </label>
                      </div>
                    </div>

                    {/* Project Fields */}
                    <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Título del Proyecto
                        </label>
                        <input
                          type="text"
                          required
                          value={editingProject.title}
                          onChange={(e) =>
                            setEditingProject({
                              ...editingProject,
                              title: e.target.value,
                              slug: isNewProject
                                ? e.target.value
                                    .toLowerCase()
                                    .replace(/[^a-z0-9_-]/g, '-')
                                    .replace(/-+/g, '-')
                                : editingProject.slug,
                            })
                          }
                          placeholder="Ej: NilView — Plataforma de Streaming..."
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Categoría
                        </label>
                        <select
                          value={editingProject.category}
                          onChange={(e) =>
                            setEditingProject({
                              ...editingProject,
                              category: e.target.value as ProjectCategory,
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        >
                          <option value="social_media">Red Social & Watch-Party</option>
                          <option value="biometric_ai">IA Biométrica & Reconocimiento Facial</option>
                          <option value="realtime_chat">Mensajería en Tiempo Real & IA</option>
                          <option value="streaming_mobile">Streaming Mobile Flutter & Web</option>
                          <option value="fullstack_web">Sistema Full-Stack Web</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Tipo de Plataforma
                        </label>
                        <select
                          value={editingProject.platformType}
                          onChange={(e) =>
                            setEditingProject({
                              ...editingProject,
                              platformType: e.target.value as PlatformType,
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        >
                          <option value="Web + APK Móvil">Web + APK Móvil</option>
                          <option value="Sistema Web + IA">Sistema Web + IA</option>
                          <option value="App Móvil Flutter + Web">App Móvil Flutter + Web</option>
                          <option value="Full-Stack Web">Full-Stack Web</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Resumen Corto (Tarjeta Bento)
                        </label>
                        <input
                          type="text"
                          required
                          value={editingProject.shortSummary}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, shortSummary: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Descripción Completa y Arquitectura
                        </label>
                        <textarea
                          rows={4}
                          required
                          value={editingProject.description}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, description: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Tecnologías Usadas (separadas por ·)
                        </label>
                        <input
                          type="text"
                          required
                          value={editingProject.techStack}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, techStack: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white font-mono"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Funcionalidades Clave (separadas por | )
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={editingProject.featuresList}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, featuresList: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-xs text-slate-900 dark:text-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          URL de la App Web Desplegada
                        </label>
                        <input
                          type="text"
                          value={editingProject.webUrl}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, webUrl: e.target.value })
                          }
                          placeholder="https://..."
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          URL de Descarga Directa APK
                        </label>
                        <input
                          type="text"
                          value={editingProject.apkDownloadUrl}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, apkDownloadUrl: e.target.value })
                          }
                          placeholder="https://.../app-release.apk"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Versión del APK / Release
                        </label>
                        <input
                          type="text"
                          value={editingProject.apkVersion}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, apkVersion: e.target.value })
                          }
                          placeholder="v2.4.0-release"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Tamaño del APK (MB)
                        </label>
                        <input
                          type="text"
                          value={editingProject.apkSizeMb}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, apkSizeMb: e.target.value })
                          }
                          placeholder="52.8 MB"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Rol / Tipo de Cliente
                        </label>
                        <input
                          type="text"
                          required
                          value={editingProject.clientOrRole}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, clientOrRole: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Año / Periodo y Orden
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            required
                            value={editingProject.releaseYear}
                            onChange={(e) =>
                              setEditingProject({ ...editingProject, releaseYear: e.target.value })
                            }
                            className="w-2/3 px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                          />
                          <input
                            type="number"
                            value={editingProject.displayOrder}
                            onChange={(e) =>
                              setEditingProject({
                                ...editingProject,
                                displayOrder: Number(e.target.value) || 1,
                              })
                            }
                            className="w-1/3 px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#000000] border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setEditingProject(null)}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#06B6D4] text-slate-950 font-semibold text-xs hover:bg-[#06B6D4]/90 transition-colors disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isSaving ? 'Guardando...' : 'Guardar Proyecto'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                /* PROJECTS LIST IN ADMIN */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Administra tus proyectos freelance, enlaces de descarga de APKs y despliegues web.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setIsSaving(true);
                          try {
                            await onRestoreDefaultProjects();
                            showStatus('success', 'Proyectos base sincronizados correctamente.');
                          } catch (err) {
                            showStatus(
                              'error',
                              err instanceof Error ? err.message : 'Error al sincronizar.'
                            );
                          } finally {
                            setIsSaving(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#06B6D4] transition-colors whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Sincronizar 4 Proyectos Base</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsNewProject(true);
                          setEditingProject(
                            createBlankProject(currentUser.uid, projects.length + 1)
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#06B6D4] text-slate-950 text-xs font-semibold hover:bg-[#06B6D4]/90 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Nuevo Proyecto / APK</span>
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {projects.map((proj) => (
                      <div
                        key={proj.id}
                        className="p-4 bg-white dark:bg-[#000000] flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-950 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-20 h-14 rounded-lg overflow-hidden bg-slate-900 shrink-0 border border-slate-800">
                            <ResilientImage
                              src={proj.imageUrl}
                              alt={proj.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 text-xs text-[#06B6D4]">
                              <span>{proj.platformType}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-slate-400">
                                {proj.apkVersion || proj.releaseYear}
                              </span>
                              {!proj.isPublic && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#F59E0B]">Oculto (Borrador)</span>
                                </>
                              )}
                            </div>
                            <h4 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                              {proj.title}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                              {proj.shortSummary}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewProject(false);
                              setEditingProject(proj);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#06B6D4] hover:text-[#06B6D4] transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>

                          {confirmDeleteId === proj.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteProject(proj.id);
                                  setConfirmDeleteId(null);
                                  showStatus('success', 'Proyecto eliminado del portafolio.');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs text-slate-400 hover:text-white"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(proj.id)}
                              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-800 text-slate-400 hover:border-rose-500 hover:text-rose-400 transition-colors"
                              aria-label={`Eliminar ${proj.title}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
