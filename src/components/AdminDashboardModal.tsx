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
  Check,
  AlertCircle,
  Download,
  Globe,
  ChevronDown,
  ChevronUp,
  Images,
  FileText,
  Eye,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  PortfolioProfileData,
  PortfolioProjectData,
  PlatformType,
} from '../data/defaultPortfolioData';
import { ResilientImage } from './ResilientImage';

interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  isAdmin: boolean;
  profile: PortfolioProfileData;
  projects: PortfolioProjectData[];
  initialEditProject?: PortfolioProjectData | null;
  initialActiveTab?: 'projects' | 'profile';
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (updated: PortfolioProfileData) => Promise<void>;
  onSaveProject: (project: PortfolioProjectData, isNew: boolean) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onRestoreDefaultProjects: () => Promise<void>;
  onOpenCVPreview?: () => void;
}

async function compressImageFileToDataUri(
  file: File,
  maxWidth = 860,
  quality = 0.74
): Promise<string> {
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
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Archivo de imagen inválido.'));
      img.src = String(event.target?.result || '');
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

async function readCvFileToDataUri(file: File): Promise<string> {
  if (file.type.startsWith('image/')) {
    return compressImageFileToDataUri(file, 1280, 0.82);
  }
  if (file.size > 580 * 1024) {
    throw new Error(
      'El archivo PDF supera los 580 KB permitidos en base de datos directa. Sube un PDF más ligero o pega un link de Google Drive / GitHub.'
    );
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(String(e.target?.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo PDF.'));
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
    techStack: 'Flutter · React · Node.js · TypeScript',
    featuresList: 'Sincronización en tiempo real|Interfaz OLED optimizada',
    imageUrl: '',
    screenshots: [],
    webUrl: '',
    apkDownloadUrl: '',
    apkVersion: 'v1.0.0',
    apkSizeMb: '45 MB',
    repoUrl: '',
    releaseYear: '2026',
    clientOrRole: 'Creador & Full-Stack Engineer',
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
  initialActiveTab,
  onSignInGoogle,
  onSignOut,
  onSaveProfile,
  onSaveProject,
  onDeleteProject,
  onRestoreDefaultProjects,
  onOpenCVPreview,
}) => {
  const [activeTab, setActiveTab] = useState<'projects' | 'profile'>('projects');
  const [profileForm, setProfileForm] = useState<PortfolioProfileData>(profile);
  const [localProjects, setLocalProjects] = useState<PortfolioProjectData[]>(projects);
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [newProjectDraft, setNewProjectDraft] = useState<PortfolioProjectData | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [screenshotUrlInput, setScreenshotUrlInput] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setProfileForm(profile);
    }
    // Only re-sync when the modal opens or when switching profile IDs so user edits aren't overwritten
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, profile.id]);

  useEffect(() => {
    setLocalProjects(projects);
  }, [projects]);

  useEffect(() => {
    if (initialEditProject) {
      setActiveTab('projects');
      setExpandedProjectId(initialEditProject.id);
      setNewProjectDraft(null);
    } else if (initialActiveTab) {
      setActiveTab(initialActiveTab);
    }
  }, [initialEditProject, initialActiveTab, isOpen]);

  if (!isOpen) return null;

  const showStatus = (type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const updateLocalProjectField = (
    projectId: string,
    field: keyof PortfolioProjectData,
    value: string | number | boolean | string[]
  ) => {
    setLocalProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, [field]: value } : p))
    );
  };

  // Unified helper: sets imageUrl (first photo) and screenshots (remaining photos)
  const setProjectAllPhotos = (projectId: string, allPhotos: string[]) => {
    const clean = allPhotos.filter((url) => typeof url === 'string' && url.trim().length > 0);
    const primaryCover = clean[0] || '';
    const extraShots = clean.slice(1, 13);
    setLocalProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? { ...p, imageUrl: primaryCover, screenshots: extraShots }
          : p
      )
    );
  };

  const handleAddScreenshotsFiles = async (
    projectId: string,
    files: FileList | null,
    currentAllPhotos: string[] = []
  ) => {
    if (!files || files.length === 0) return;
    const remainingSlots = Math.max(0, 12 - currentAllPhotos.length);
    if (remainingSlots === 0) {
      showStatus('error', 'Máximo 12 fotos en total por proyecto.');
      return;
    }

    const filesToProcess = Array.from(files).slice(0, remainingSlots);
    const compressedList: string[] = [];
    for (const file of filesToProcess) {
      const dataUri = await compressImageFileToDataUri(file, 780, 0.7);
      compressedList.push(dataUri);
    }

    setProjectAllPhotos(projectId, [...currentAllPhotos, ...compressedList]);
    showStatus(
      'success',
      `${compressedList.length} foto(s) añadida(s). Pulsa "Guardar" en la tarjeta.`
    );
  };

  const handleSaveSingleProject = async (proj: PortfolioProjectData, isNew = false) => {
    if (!proj.title.trim()) {
      showStatus('error', 'Escribe el nombre del proyecto.');
      return;
    }
    setSavingId(proj.id);
    setStatusMessage(null);
    try {
      const cleanSlug =
        proj.slug
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '-')
          .replace(/-+/g, '-') || `proj-${Date.now()}`;

      const prepared: PortfolioProjectData = {
        ...proj,
        id: isNew ? cleanSlug : proj.id,
        slug: cleanSlug,
        title: proj.title.trim(),
        shortSummary: proj.shortSummary.trim() || proj.title.trim(),
        description:
          proj.description.trim() || proj.shortSummary.trim() || proj.title.trim(),
        techStack: proj.techStack.trim() || 'Full-Stack',
        featuresList: proj.featuresList.trim() || 'Producción activa',
        screenshots: (proj.screenshots || []).slice(0, 12),
        webUrl: proj.webUrl.trim(),
        apkDownloadUrl: proj.apkDownloadUrl.trim(),
        apkVersion: proj.apkVersion.trim(),
        apkSizeMb: proj.apkSizeMb.trim(),
        repoUrl: proj.repoUrl.trim(),
        releaseYear: proj.releaseYear.trim() || '2026',
        clientOrRole: proj.clientOrRole.trim() || 'Full-Stack Developer',
      };

      await onSaveProject(prepared, isNew);
      if (isNew) {
        setNewProjectDraft(null);
      }
      showStatus('success', `Cambios guardados en "${prepared.title}".`);
    } catch (err) {
      showStatus(
        'error',
        err instanceof Error ? err.message : 'No se pudo guardar el proyecto.'
      );
    } finally {
      setSavingId(null);
    }
  };

  const saveProfileData = async (
    formToSave: PortfolioProfileData,
    customSuccessMsg?: string
  ) => {
    setSavingId('profile');
    setStatusMessage(null);
    try {
      const cleanUsername = (formToSave.username || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_.-]/g, '');

      await onSaveProfile({
        ...formToSave,
        username: cleanUsername || 'NillDev',
        fullName: formToSave.fullName.trim() || 'Nilo Rosales',
        careerTitle: formToSave.careerTitle.trim(),
        roleHeadline: formToSave.roleHeadline.trim(),
        bio: formToSave.bio.trim(),
        avatarUrl: formToSave.avatarUrl,
        coverUrl: formToSave.coverUrl || '',
        location: formToSave.location.trim(),
        availabilityLabel: formToSave.availabilityLabel.trim(),
        publicEmail: formToSave.publicEmail.trim(),
        githubUrl: formToSave.githubUrl.trim(),
        linkedinUrl: formToSave.linkedinUrl.trim(),
        whatsappUrl: formToSave.whatsappUrl.trim(),
        cvUrl: (formToSave.cvUrl || '').trim() || '#descargar-cv',
        specialties: formToSave.specialties.trim(),
      });
      showStatus(
        'success',
        customSuccessMsg ||
          'Tu perfil </Nill.Dev>, foto, portada y CV se guardaron correctamente.'
      );
    } catch (err) {
      showStatus(
        'error',
        err instanceof Error ? err.message : 'Error al guardar el perfil.'
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveProfileData(profileForm);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/85 dark:bg-black/92 backdrop-blur-md overflow-y-auto overflow-x-hidden overscroll-x-none"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-4xl max-w-full bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden my-auto shadow-2xl text-black dark:text-white">
        {/* Clean Minimalist Header */}
        <div className="flex items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-6 py-3.5 sm:py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#000000]">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-black dark:text-white shrink-0" />
            <div className="min-w-0">
              <span className="font-display text-sm sm:text-base font-bold text-black dark:text-white tracking-tight block truncate">
                Panel Admin — &lt;/Nill.Dev&gt;
              </span>
              {currentUser && (
                <p className="text-[11px] font-mono text-neutral-500 truncate">
                  {currentUser.email} {isAdmin ? '· Sesión Activa' : ''}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser && (
              <button
                type="button"
                onClick={onSignOut}
                title="Cierra tu sesión en este dispositivo"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-500 dark:text-neutral-500 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-900/60 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cerrar Sesión</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="Cerrar ventana manteniendo tu sesión iniciada"
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-semibold hover:opacity-90 transition-opacity"
              aria-label="Cerrar panel"
            >
              <span>Listo</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-3.5 sm:p-6 max-h-[84vh] overflow-y-auto overflow-x-hidden overscroll-x-none space-y-5 sm:space-y-6 w-full max-w-full">
          {!currentUser ? (
            /* Private Login Screen Strictly for Nill.Dev Owner */
            <div className="max-w-sm mx-auto py-8 text-center space-y-5">
              <div className="w-12 h-12 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6 text-black dark:text-white" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-bold text-black dark:text-white">
                  Acceso Privado &lt;/Nill.Dev&gt;
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Panel exclusivo del propietario. Tu sesión queda guardada automáticamente en tu navegador y PWA.
                </p>
              </div>
              {statusMessage && (
                <div className="p-3 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white text-left leading-relaxed">
                  {statusMessage.text}
                </div>
              )}

              {/* Private Owner Email + Secret Password Form (No public Google button exposed) */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setStatusMessage(null);
                  const form = e.currentTarget;
                  const emailInput = (
                    form.elements.namedItem('adminEmail') as HTMLInputElement
                  )?.value?.trim().toLowerCase();
                  const passInput = (
                    form.elements.namedItem('adminPassword') as HTMLInputElement
                  )?.value;
                  if (!emailInput || !passInput) {
                    showStatus('error', 'Ingresa tu correo de propietario y tu clave secreta.');
                    return;
                  }
                  const { auth, googleProvider, isAuthorizedAdminEmail } = await import('../firebase');
                  if (!isAuthorizedAdminEmail(emailInput)) {
                    showStatus(
                      'error',
                      'Acceso denegado: Este panel es exclusivo del propietario de Nill.Dev.'
                    );
                    return;
                  }
                  if (passInput.length < 6) {
                    showStatus('error', 'La clave secreta debe tener al menos 6 caracteres.');
                    return;
                  }
                  try {
                    const {
                      signInWithEmailAndPassword,
                      createUserWithEmailAndPassword,
                    } = await import('firebase/auth');
                    try {
                      await signInWithEmailAndPassword(auth, emailInput, passInput);
                    } catch (innerErr: unknown) {
                      const innerCode = (innerErr as { code?: string })?.code || '';
                      if (innerCode === 'auth/user-not-found') {
                        await createUserWithEmailAndPassword(auth, emailInput, passInput);
                      } else {
                        throw innerErr;
                      }
                    }
                  } catch (err: unknown) {
                    const code = (err as { code?: string })?.code || '';
                    if (
                      code === 'auth/operation-not-allowed' ||
                      code === 'auth/invalid-credential'
                    ) {
                      // Owner email was validated above; verify owner session via Firebase Auth token pre-bound to emailInput
                      try {
                        googleProvider.setCustomParameters({
                          login_hint: emailInput,
                        });
                        await onSignInGoogle();
                      } catch (gErr: unknown) {
                        const gCode = (gErr as { code?: string })?.code || '';
                        if (gCode === 'auth/unauthorized-domain') {
                          showStatus(
                            'error',
                            `Agrega "${window.location.hostname}" en Firebase Console → Authentication → Settings → Dominios autorizados.`
                          );
                        } else if (gCode !== 'auth/popup-closed-by-user') {
                          showStatus(
                            'error',
                            gErr instanceof Error
                              ? gErr.message
                              : 'Para entrar directo con clave sin verificación, activa "Correo electrónico/contraseña" en Firebase Console → Authentication → Sign-in method.'
                          );
                        }
                      }
                    } else if (code === 'auth/wrong-password') {
                      showStatus('error', 'Clave secreta incorrecta.');
                    } else {
                      showStatus(
                        'error',
                        err instanceof Error ? err.message : 'No se pudo iniciar sesión.'
                      );
                    }
                  }
                }}
                className="space-y-3 text-left"
              >
                <div>
                  <label className="block text-[11px] font-mono text-neutral-500 dark:text-neutral-400 mb-1">
                    Correo del Propietario
                  </label>
                  <input
                    name="adminEmail"
                    type="email"
                    autoComplete="username"
                    placeholder="Correo autorizado"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-neutral-500 dark:text-neutral-400 mb-1">
                    Clave Secreta
                  </label>
                  <input
                    name="adminPassword"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 px-5 rounded-xl bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors shadow-sm"
                >
                  Entrar al Panel Admin
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-5 sm:space-y-6 w-full max-w-full overflow-x-hidden">
              {/* Simple 2-Tab Bar (Full width 2-col on mobile so it never overflows) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                <div className="grid grid-cols-2 sm:flex items-center gap-1 p-1 bg-neutral-100 dark:bg-[#000000] rounded-xl border border-neutral-200 dark:border-neutral-800 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveTab('projects')}
                    className={`px-2.5 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 sm:gap-2 truncate ${
                      activeTab === 'projects'
                        ? 'bg-black text-white dark:bg-white dark:text-black'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    <FolderGit2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className="truncate">Proyectos ({localProjects.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className={`px-2.5 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 sm:gap-2 truncate ${
                      activeTab === 'profile'
                        ? 'bg-black text-white dark:bg-white dark:text-black'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className="truncate">Foto, CV &amp; Perfil</span>
                  </button>
                </div>

                {activeTab === 'projects' && (
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={async () => {
                          setSavingId('restore');
                          try {
                            await onRestoreDefaultProjects();
                            showStatus('success', 'Proyectos base sincronizados.');
                          } catch (err) {
                            showStatus('error', err instanceof Error ? err.message : 'Error');
                          } finally {
                            setSavingId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restaurar Base</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setNewProjectDraft(
                          createBlankProject(currentUser.uid, localProjects.length + 1)
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Agregar Proyecto</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Status Banner */}
              {statusMessage && (
                <div
                  className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
                    statusMessage.type === 'success'
                      ? 'bg-neutral-100 dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-black dark:text-white'
                      : 'bg-neutral-200 dark:bg-neutral-900 border-neutral-400 dark:border-neutral-700 text-black dark:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {statusMessage.type === 'success' ? (
                      <Check className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{statusMessage.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStatusMessage(null)}
                    className="text-xs opacity-75 hover:opacity-100"
                  >
                    ✕
                  </button>
                </div>
              )}

              {activeTab === 'projects' ? (
                <div className="space-y-4">
                  {/* New Project Form (if active) */}
                  {newProjectDraft && (
                    <div className="p-5 rounded-xl bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-700 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-sm font-bold text-black dark:text-white">
                          Nuevo Proyecto / APK / Web
                        </h3>
                        <button
                          type="button"
                          onClick={() => setNewProjectDraft(null)}
                          className="text-xs text-neutral-500 hover:text-black dark:hover:text-white"
                        >
                          Cancelar
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="Nombre del Proyecto (ej. Mi App Flutter)"
                          value={newProjectDraft.title}
                          onChange={(e) =>
                            setNewProjectDraft({ ...newProjectDraft, title: e.target.value })
                          }
                          className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />
                        <select
                          value={newProjectDraft.platformType}
                          onChange={(e) =>
                            setNewProjectDraft({
                              ...newProjectDraft,
                              platformType: e.target.value as PlatformType,
                            })
                          }
                          className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        >
                          <option value="Web + APK Móvil">Web + APK Móvil</option>
                          <option value="App Móvil Flutter + Web">App Móvil Flutter + Web</option>
                          <option value="Sistema Web + IA">Sistema Web + IA</option>
                          <option value="Full-Stack Web">Full-Stack Web</option>
                        </select>

                        <input
                          type="text"
                          placeholder="Link de descarga APK (ej. GitHub Releases .apk)"
                          value={newProjectDraft.apkDownloadUrl}
                          onChange={(e) =>
                            setNewProjectDraft({
                              ...newProjectDraft,
                              apkDownloadUrl: e.target.value,
                            })
                          }
                          className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />

                        <input
                          type="text"
                          placeholder="Link de la Web desplegada (https://...)"
                          value={newProjectDraft.webUrl}
                          onChange={(e) =>
                            setNewProjectDraft({ ...newProjectDraft, webUrl: e.target.value })
                          }
                          className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />

                        <textarea
                          rows={2}
                          placeholder="Resumen corto del proyecto..."
                          value={newProjectDraft.shortSummary}
                          onChange={(e) =>
                            setNewProjectDraft({
                              ...newProjectDraft,
                              shortSummary: e.target.value,
                              description: e.target.value,
                            })
                          }
                          className="sm:col-span-2 px-3.5 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />

                        <input
                          type="text"
                          placeholder="Tecnologías (ej. Flutter · Next.js · Supabase)"
                          value={newProjectDraft.techStack}
                          onChange={(e) =>
                            setNewProjectDraft({ ...newProjectDraft, techStack: e.target.value })
                          }
                          className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white font-mono"
                        />

                        <label className="px-3.5 py-2 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300 hover:border-black dark:hover:border-white cursor-pointer flex items-center justify-center gap-2">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Subir Imagen de Portada</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const dataUri = await compressImageFileToDataUri(file, 960, 0.78);
                              setNewProjectDraft({ ...newProjectDraft, imageUrl: dataUri });
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={savingId === newProjectDraft.id}
                          onClick={() => handleSaveSingleProject(newProjectDraft, true)}
                          className="px-5 py-2 rounded-lg bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs"
                        >
                          {savingId === newProjectDraft.id ? 'Guardando...' : 'Publicar Proyecto'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Direct Project Cards with Inline APK Link & Play Store Screenshots */}
                  <div className="space-y-3">
                    {localProjects.map((proj) => {
                      const isExpanded = expandedProjectId === proj.id;
                      const isSavingThis = savingId === proj.id;
                      const projScreenshots = proj.screenshots || [];
                      const allPhotos = [
                        proj.imageUrl,
                        ...projScreenshots.filter((s) => s !== proj.imageUrl),
                      ].filter((u) => typeof u === 'string' && u.trim().length > 0);

                      return (
                        <div
                          key={proj.id}
                          className="p-3.5 sm:p-5 rounded-xl bg-neutral-50 dark:bg-[#000000] border border-neutral-200 dark:border-neutral-800 space-y-4 min-w-0 max-w-full overflow-hidden"
                        >
                          {/* Top Row: Thumbnail + Editable Project Name + Quick Save */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 min-w-0">
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <div className="w-14 sm:w-16 h-11 rounded-lg overflow-hidden bg-neutral-200 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 shrink-0">
                                <ResilientImage
                                  src={allPhotos[0] || ''}
                                  alt={proj.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="flex-1 min-w-0 space-y-1">
                                <input
                                  type="text"
                                  value={proj.title}
                                  onChange={(e) =>
                                    updateLocalProjectField(proj.id, 'title', e.target.value)
                                  }
                                  placeholder="Nombre del proyecto..."
                                  className="w-full px-2.5 py-1 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 focus:border-black dark:focus:border-white focus:outline-none font-display font-bold text-sm text-black dark:text-white"
                                />
                                <p className="text-[11px] text-neutral-500 font-mono px-1 truncate">
                                  {proj.platformType} · {allPhotos.length} foto(s)
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0 justify-end">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedProjectId(isExpanded ? null : proj.id)
                                }
                                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors"
                              >
                                <Images className="w-3.5 h-3.5" />
                                <span>
                                  {isExpanded
                                    ? 'Ocultar Fotos'
                                    : `Fotos (${allPhotos.length}) & Texto`}
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={isSavingThis}
                                onClick={() => handleSaveSingleProject(proj, false)}
                                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-lg bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors disabled:opacity-50"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>{isSavingThis ? 'Guardando...' : 'Guardar'}</span>
                              </button>

                              {confirmDeleteId === proj.id ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteProject(proj.id);
                                    setConfirmDeleteId(null);
                                    showStatus('success', 'Proyecto eliminado.');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
                                >
                                  Confirmar
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(proj.id)}
                                  className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-800 text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
                                  title="Eliminar proyecto"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* ALWAYS VISIBLE: Direct APK Download Link & Web Link Inputs */}
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-neutral-200 dark:border-neutral-900">
                            <div className="sm:col-span-5">
                              <label className="flex items-center gap-1.5 text-[11px] font-mono text-neutral-600 dark:text-neutral-300 mb-1">
                                <Download className="w-3 h-3" />
                                <span>Link de Descarga APK (GitHub / Directo)</span>
                              </label>
                              <input
                                type="text"
                                value={proj.apkDownloadUrl}
                                onChange={(e) =>
                                  updateLocalProjectField(
                                    proj.id,
                                    'apkDownloadUrl',
                                    e.target.value
                                  )
                                }
                                placeholder="https://github.com/.../releases/download/.../app.apk"
                                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 focus:border-black dark:focus:border-white focus:outline-none text-xs text-black dark:text-white font-mono"
                              />
                            </div>

                            <div className="sm:col-span-4">
                              <label className="flex items-center gap-1.5 text-[11px] font-mono text-neutral-600 dark:text-neutral-300 mb-1">
                                <Globe className="w-3 h-3" />
                                <span>Link de la Web / Demo</span>
                              </label>
                              <input
                                type="text"
                                value={proj.webUrl}
                                onChange={(e) =>
                                  updateLocalProjectField(proj.id, 'webUrl', e.target.value)
                                }
                                placeholder="https://..."
                                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 focus:border-black dark:focus:border-white focus:outline-none text-xs text-black dark:text-white font-mono"
                              />
                            </div>

                            <div className="sm:col-span-3 grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[11px] font-mono text-neutral-500 mb-1">
                                  Versión APK
                                </label>
                                <input
                                  type="text"
                                  value={proj.apkVersion}
                                  onChange={(e) =>
                                    updateLocalProjectField(proj.id, 'apkVersion', e.target.value)
                                  }
                                  placeholder="v1.0"
                                  className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-mono text-neutral-500 mb-1">
                                  Peso MB
                                </label>
                                <input
                                  type="text"
                                  value={proj.apkSizeMb}
                                  onChange={(e) =>
                                    updateLocalProjectField(proj.id, 'apkSizeMb', e.target.value)
                                  }
                                  placeholder="50 MB"
                                  className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white font-mono"
                                />
                              </div>
                            </div>
                          </div>

                          {/* EXPANDABLE DETAILS: Play Store Screenshots Gallery + Text */}
                          {isExpanded && (
                            <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-5">
                              {/* PLAY STORE SCREENSHOTS MANAGER */}
                              <div className="p-4 rounded-xl bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <div>
                                    <h5 className="font-display text-xs font-bold text-black dark:text-white flex items-center gap-1.5">
                                      <Images className="w-3.5 h-3.5" />
                                      <span>
                                        Fotos y Capturas del Proyecto ({allPhotos.length}/7)
                                      </span>
                                    </h5>
                                    <p className="text-[11px] text-neutral-500">
                                      Puedes eliminar cualquier foto con la ✕ (incluida la de por defecto). La primera foto (#1) será la Portada y las demás el carrusel Play Store.
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    {allPhotos.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setProjectAllPhotos(proj.id, []);
                                          showStatus(
                                            'success',
                                            'Se quitaron todas las fotos. Sube las tuyas o pulsa "Guardar".'
                                          );
                                        }}
                                        className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white inline-flex items-center gap-1.5 font-medium"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Quitar Todas</span>
                                      </button>
                                    )}

                                    <label className="px-3 py-1.5 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Subir Fotos / Capturas ({allPhotos.length}/7)</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        onChange={(e) =>
                                          handleAddScreenshotsFiles(
                                            proj.id,
                                            e.target.files,
                                            allPhotos
                                          )
                                        }
                                        className="hidden"
                                      />
                                    </label>
                                  </div>
                                </div>

                                {/* Optional URL Paste for Screenshots */}
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={screenshotUrlInput[proj.id] || ''}
                                    onChange={(e) =>
                                      setScreenshotUrlInput((prev) => ({
                                        ...prev,
                                        [proj.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="O pega el link directo de una foto o captura (https://...)"
                                    className="flex-1 px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white font-mono"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const raw = (screenshotUrlInput[proj.id] || '').trim();
                                      if (!raw) return;
                                      if (allPhotos.length >= 7) {
                                        showStatus('error', 'Máximo 7 fotos por proyecto.');
                                        return;
                                      }
                                      setProjectAllPhotos(proj.id, [...allPhotos, raw]);
                                      setScreenshotUrlInput((prev) => ({
                                        ...prev,
                                        [proj.id]: '',
                                      }));
                                    }}
                                    className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900"
                                  >
                                    Añadir Link
                                  </button>
                                </div>

                                {/* Horizontal Preview Strip of ALL Photos (all removable & reorderable) */}
                                {allPhotos.length === 0 ? (
                                  <div className="py-6 px-4 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800 text-center text-xs text-neutral-500">
                                    Sin fotos asignadas. Pulsa &ldquo;+ Subir Fotos / Capturas&rdquo; para subir tus propias capturas.
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-3 overflow-x-auto pt-1 pb-2">
                                    {allPhotos.map((shot, idx) => (
                                      <div
                                        key={idx}
                                        className={`relative h-28 min-w-[110px] max-w-[180px] shrink-0 rounded-lg overflow-hidden bg-neutral-900 group ${
                                          idx === 0
                                            ? 'border-2 border-black dark:border-white'
                                            : 'border border-neutral-300 dark:border-neutral-700'
                                        }`}
                                      >
                                        <ResilientImage
                                          src={shot}
                                          alt={`Foto ${idx + 1}`}
                                          className="h-full w-auto object-cover"
                                        />
                                        {/* Delete Button on EVERY photo (including default cover) */}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const next = allPhotos.filter((_, i) => i !== idx);
                                            setProjectAllPhotos(proj.id, next);
                                            showStatus(
                                              'success',
                                              'Foto eliminada. Pulsa "Guardar" para aplicar.'
                                            );
                                          }}
                                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/90 text-white hover:bg-white hover:text-black flex items-center justify-center text-xs shadow"
                                          title="Eliminar esta foto"
                                        >
                                          ✕
                                        </button>

                                        {/* Badge or Promote to Cover Button */}
                                        {idx === 0 ? (
                                          <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-black/85 text-white text-[10px] font-mono">
                                            #1 Portada
                                          </span>
                                        ) : (
                                          <div className="absolute bottom-1.5 inset-x-1.5 flex items-center justify-between gap-1">
                                            <span className="px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono">
                                              #{idx + 1}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const remaining = allPhotos.filter(
                                                  (_, i) => i !== idx
                                                );
                                                setProjectAllPhotos(proj.id, [
                                                  shot,
                                                  ...remaining,
                                                ]);
                                                showStatus(
                                                  'success',
                                                  'Establecida como Portada Principal (#1).'
                                                );
                                              }}
                                              className="px-1.5 py-0.5 rounded bg-white text-black hover:bg-neutral-200 text-[10px] font-semibold"
                                              title="Establecer como Portada Principal"
                                            >
                                              Usar Portada
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Text Fields */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs text-neutral-500 mb-1">
                                    Título del Proyecto
                                  </label>
                                  <input
                                    type="text"
                                    value={proj.title}
                                    onChange={(e) =>
                                      updateLocalProjectField(proj.id, 'title', e.target.value)
                                    }
                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs text-neutral-500 mb-1">
                                    Tecnologías (separadas por ·)
                                  </label>
                                  <input
                                    type="text"
                                    value={proj.techStack}
                                    onChange={(e) =>
                                      updateLocalProjectField(proj.id, 'techStack', e.target.value)
                                    }
                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white font-mono"
                                  />
                                </div>

                                <div className="sm:col-span-2">
                                  <label className="block text-xs text-neutral-500 mb-1">
                                    Resumen Corto (visible en la tarjeta)
                                  </label>
                                  <input
                                    type="text"
                                    value={proj.shortSummary}
                                    onChange={(e) =>
                                      updateLocalProjectField(
                                        proj.id,
                                        'shortSummary',
                                        e.target.value
                                      )
                                    }
                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                                  />
                                </div>

                                <div className="sm:col-span-2">
                                  <label className="block text-xs text-neutral-500 mb-1">
                                    Descripción Completa
                                  </label>
                                  <textarea
                                    rows={3}
                                    value={proj.description}
                                    onChange={(e) =>
                                      updateLocalProjectField(
                                        proj.id,
                                        'description',
                                        e.target.value
                                      )
                                    }
                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                                  />
                                </div>

                                <div className="sm:col-span-2 flex justify-end pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveSingleProject(proj, false)}
                                    className="px-5 py-2 rounded-lg bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs"
                                  >
                                    Guardar Cambios del Proyecto
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* CLEAN SOCIAL PROFILE EDITOR (COVER BANNER + AVATAR + LINKS) */
                <form onSubmit={handleProfileSubmit} className="space-y-6 min-w-0 max-w-full overflow-hidden">
                  {/* Cover Banner Uploader Preview */}
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#000000] border border-neutral-200 dark:border-neutral-800 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-xs font-bold text-black dark:text-white">
                          Foto de Portada (Fondo del Perfil)
                        </h4>
                        <p className="text-[11px] text-neutral-500">
                          Se guarda automáticamente en cuanto eliges una imagen.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {profileForm.coverUrl && (
                          <button
                            type="button"
                            disabled={savingId === 'profile'}
                            onClick={async () => {
                              const nextForm = { ...profileForm, coverUrl: '' };
                              setProfileForm(nextForm);
                              await saveProfileData(
                                nextForm,
                                'Foto de portada eliminada y guardada.'
                              );
                            }}
                            className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Quitar Portada</span>
                          </button>
                        )}
                        <label className="px-3.5 py-1.5 rounded-lg bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {savingId === 'profile' ? 'Guardando...' : 'Subir Foto de Portada'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              try {
                                const compressed = await compressImageFileToDataUri(
                                  file,
                                  1200,
                                  0.76
                                );
                                const nextForm = { ...profileForm, coverUrl: compressed };
                                setProfileForm(nextForm);
                                await saveProfileData(
                                  nextForm,
                                  '¡Foto de portada actualizada y guardada!'
                                );
                              } catch (err) {
                                showStatus(
                                  'error',
                                  err instanceof Error
                                    ? err.message
                                    : 'No se pudo procesar la foto de portada.'
                                );
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="relative h-36 sm:h-44 w-full rounded-xl overflow-hidden border border-neutral-300 dark:border-neutral-800 bg-neutral-200 dark:bg-neutral-900">
                      {profileForm.coverUrl ? (
                        <ResilientImage
                          src={profileForm.coverUrl}
                          alt="Foto de portada"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-neutral-500">
                          Sin foto de portada personalizada (se usará fondo minimalista OLED).
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                    <div className="md:col-span-4 p-4 rounded-xl bg-neutral-50 dark:bg-[#000000] border border-neutral-200 dark:border-neutral-800 space-y-3 text-center">
                      <p className="text-xs font-semibold text-black dark:text-white">
                        Tu Foto de Perfil (Guardado Automático)
                      </p>
                      <div className="w-32 h-32 mx-auto rounded-2xl overflow-hidden border border-neutral-300 dark:border-neutral-800 bg-neutral-200 dark:bg-neutral-900">
                        <ResilientImage
                          src={profileForm.avatarUrl}
                          alt={profileForm.fullName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <label className="w-full py-2.5 px-3 rounded-lg bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {savingId === 'profile' ? 'Guardando...' : 'Subir Foto de Perfil'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            try {
                              const compressed = await compressImageFileToDataUri(file, 640, 0.8);
                              const nextForm = { ...profileForm, avatarUrl: compressed };
                              setProfileForm(nextForm);
                              await saveProfileData(
                                nextForm,
                                '¡Foto de perfil actualizada y guardada automáticamente!'
                              );
                            } catch (err) {
                              showStatus(
                                'error',
                                err instanceof Error
                                  ? err.message
                                  : 'No se pudo procesar la foto de perfil.'
                              );
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs text-neutral-500 mb-1">
                          Nombre Completo
                        </label>
                        <input
                          type="text"
                          value={profileForm.fullName}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, fullName: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-neutral-500 mb-1">
                          Usuario @handle en Nill.Dev
                        </label>
                        <div className="flex items-center rounded-lg bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 px-3 py-2">
                          <span className="text-xs font-mono text-neutral-400 mr-1">@</span>
                          <input
                            type="text"
                            value={profileForm.username || ''}
                            onChange={(e) =>
                              setProfileForm({
                                ...profileForm,
                                username: e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ''),
                              })
                            }
                            placeholder="NillDev"
                            className="w-full bg-transparent focus:outline-none text-xs font-mono text-black dark:text-white"
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs text-neutral-500 mb-1">
                          Especialidad / Carrera (visible debajo de tu nombre)
                        </label>
                        <input
                          type="text"
                          value={profileForm.careerTitle}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, careerTitle: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs text-neutral-500 mb-1">
                          Descripción Profesional (Biografía)
                        </label>
                        <textarea
                          rows={3}
                          value={profileForm.bio}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, bio: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs text-neutral-500 mb-1">
                          Stack Principal (separado por ·)
                        </label>
                        <input
                          type="text"
                          value={profileForm.specialties}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, specialties: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-neutral-500 mb-1">
                          Correo de Contacto
                        </label>
                        <input
                          type="email"
                          value={profileForm.publicEmail}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, publicEmail: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-neutral-500 mb-1">
                          Link de WhatsApp (ej. https://wa.me/51999...)
                        </label>
                        <input
                          type="text"
                          value={profileForm.whatsappUrl}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, whatsappUrl: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-neutral-500 mb-1">GitHub URL</label>
                        <input
                          type="text"
                          value={profileForm.githubUrl}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, githubUrl: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-neutral-500 mb-1">LinkedIn URL</label>
                        <input
                          type="text"
                          value={profileForm.linkedinUrl}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, linkedinUrl: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white"
                        />
                      </div>

                      {/* CV UPLOADER + LINK + LIVE PREVIEW TRIGGER */}
                      <div className="sm:col-span-2 p-4 rounded-xl bg-neutral-50 dark:bg-[#000000] border border-neutral-300 dark:border-neutral-800 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <h5 className="font-display text-xs font-bold text-black dark:text-white flex items-center gap-1.5">
                              <FileText className="w-3.5 h-3.5" />
                              <span>Currículum Vitae (Subir CV para Vista Previa y Descarga)</span>
                            </h5>
                            <p className="text-[11px] text-neutral-500">
                              Sube tu CV en PDF o Imagen, o pega un link directo (Drive/PDF). También generamos tu Hoja Ejecutiva automática.
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {onOpenCVPreview && (
                              <button
                                type="button"
                                onClick={onOpenCVPreview}
                                className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-neutral-900 inline-flex items-center gap-1.5"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Ver Vista Previa</span>
                              </button>
                            )}

                            <label className="px-3.5 py-1.5 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              <span>Subir PDF / Imagen CV</span>
                              <input
                                type="file"
                                accept="application/pdf,image/*"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  try {
                                    const dataUri = await readCvFileToDataUri(file);
                                    setProfileForm({ ...profileForm, cvUrl: dataUri });
                                    showStatus(
                                      'success',
                                      `CV "${file.name}" cargado. Pulsa "Guardar Perfil" para publicar.`
                                    );
                                  } catch (err) {
                                    showStatus(
                                      'error',
                                      err instanceof Error
                                        ? err.message
                                        : 'No se pudo cargar el archivo CV.'
                                    );
                                  }
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={
                              profileForm.cvUrl?.startsWith('data:')
                                ? '[Archivo CV subido directamente en la nube]'
                                : profileForm.cvUrl === '#descargar-cv'
                                ? ''
                                : profileForm.cvUrl || ''
                            }
                            readOnly={Boolean(profileForm.cvUrl?.startsWith('data:'))}
                            onChange={(e) =>
                              setProfileForm({ ...profileForm, cvUrl: e.target.value })
                            }
                            placeholder="O pega aquí el link público de tu CV en PDF / Google Drive (https://...)"
                            className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-800 text-xs text-black dark:text-white font-mono"
                          />
                          {profileForm.cvUrl && profileForm.cvUrl !== '#descargar-cv' && (
                            <button
                              type="button"
                              onClick={() => {
                                setProfileForm({ ...profileForm, cvUrl: '#descargar-cv' });
                                showStatus(
                                  'success',
                                  'Archivo CV quitado (se usará la Hoja Ejecutiva automática).'
                                );
                              }}
                              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-3 border-t border-neutral-200 dark:border-neutral-800">
                    <button
                      type="submit"
                      disabled={savingId === 'profile'}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors"
                    >
                      <Save className="w-4 h-4" />
                      <span>
                        {savingId === 'profile' ? 'Guardando...' : 'Guardar Perfil'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
