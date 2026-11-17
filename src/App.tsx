/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  collection,
  query,
  where,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  getDoc,
} from 'firebase/firestore';
import {
  Download,
  ExternalLink,
  Github,
  Linkedin,
  Mail,
  MessageSquare,
  ArrowUpRight,
  Edit3,
  Plus,
  Link2,
  LogOut,
  Smartphone,
  Globe,
  Cpu,
  Code2,
  Sun,
  Moon,
  Lock as LockIcon,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  isAuthorizedAdminEmail,
  OperationType,
  handleFirestoreError,
} from './firebase';
import {
  DEFAULT_PORTFOLIO_PROFILE,
  DEFAULT_PORTFOLIO_PROJECTS,
  NILVIEW_DEFAULT_PHOTOS,
  PortfolioProfileData,
  PortfolioProjectData,
  ProjectCategory,
} from './data/defaultPortfolioData';
import { ResilientImage } from './components/ResilientImage';
import { ProjectImageSlider } from './components/ProjectImageSlider';
import { ProjectLightboxModal } from './components/ProjectLightboxModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('nilo_portfolio_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage errors
    }
    return 'dark';
  });

  const [profile, setProfile] = useState<PortfolioProfileData>(DEFAULT_PORTFOLIO_PROFILE);
  const [projects, setProjects] = useState<PortfolioProjectData[]>(DEFAULT_PORTFOLIO_PROJECTS);
  const [hasLoadedCloudProjects, setHasLoadedCloudProjects] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<'all' | ProjectCategory | 'apk_only'>('all');
  const [activeLightboxProject, setActiveLightboxProject] = useState<PortfolioProjectData | null>(null);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [projectToEditInAdmin, setProjectToEditInAdmin] = useState<PortfolioProjectData | null>(null);
  const [footerClickCount, setFooterClickCount] = useState(0);

  const isAdmin = Boolean(
    currentUser &&
      currentUser.emailVerified &&
      isAuthorizedAdminEmail(currentUser.email)
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('nilo_portfolio_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Support both /#admin and /admin URLs + keyboard shortcut (Alt+A or Ctrl+Shift+A)
  useEffect(() => {
    const checkAdminUrl = () => {
      const hash = window.location.hash.toLowerCase();
      const pathname = window.location.pathname.toLowerCase();
      if (
        hash === '#admin' ||
        hash === '#panel' ||
        pathname === '/admin' ||
        pathname === '/panel'
      ) {
        setIsAdminModalOpen(true);
        window.history.replaceState(null, '', '/');
      }
    };
    checkAdminUrl();
    window.addEventListener('hashchange', checkAdminUrl);
    window.addEventListener('popstate', checkAdminUrl);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') ||
        (e.altKey && e.key.toLowerCase() === 'a')
      ) {
        e.preventDefault();
        setIsAdminModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('hashchange', checkAdminUrl);
      window.removeEventListener('popstate', checkAdminUrl);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthReady(true);

      if (user && user.emailVerified && isAuthorizedAdminEmail(user.email)) {
        try {
          const adminRef = doc(db, 'admins', user.uid);
          const adminSnap = await getDoc(adminRef);
          if (!adminSnap.exists()) {
            await setDoc(adminRef, {
              uid: user.uid,
              role: 'owner',
              createdAt: serverTimestamp(),
            });
          }

          const profileRef = doc(db, 'portfolio_profile', 'main');
          const profileSnap = await getDoc(profileRef);
          if (!profileSnap.exists()) {
            await setDoc(profileRef, {
              ...DEFAULT_PORTFOLIO_PROFILE,
              ownerUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn('Bootstrap check:', err);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const profileRef = doc(db, 'portfolio_profile', 'main');
    const unsubscribe = onSnapshot(
      profileRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data() as PortfolioProfileData;
          setProfile({
            fullName: data.fullName || DEFAULT_PORTFOLIO_PROFILE.fullName,
            careerTitle: data.careerTitle || DEFAULT_PORTFOLIO_PROFILE.careerTitle,
            roleHeadline: data.roleHeadline || DEFAULT_PORTFOLIO_PROFILE.roleHeadline,
            bio: data.bio || DEFAULT_PORTFOLIO_PROFILE.bio,
            avatarUrl: data.avatarUrl || DEFAULT_PORTFOLIO_PROFILE.avatarUrl,
            location: data.location || DEFAULT_PORTFOLIO_PROFILE.location,
            availabilityLabel:
              data.availabilityLabel || DEFAULT_PORTFOLIO_PROFILE.availabilityLabel,
            publicEmail: data.publicEmail || DEFAULT_PORTFOLIO_PROFILE.publicEmail,
            githubUrl: data.githubUrl ?? DEFAULT_PORTFOLIO_PROFILE.githubUrl,
            linkedinUrl: data.linkedinUrl ?? DEFAULT_PORTFOLIO_PROFILE.linkedinUrl,
            whatsappUrl: data.whatsappUrl ?? DEFAULT_PORTFOLIO_PROFILE.whatsappUrl,
            cvUrl: data.cvUrl ?? DEFAULT_PORTFOLIO_PROFILE.cvUrl,
            specialties: data.specialties || DEFAULT_PORTFOLIO_PROFILE.specialties,
            isPublic: data.isPublic ?? true,
            ownerUid: data.ownerUid || DEFAULT_PORTFOLIO_PROFILE.ownerUid,
          });
        }
      },
      (error) => {
        console.debug('Profile listener fallback:', error.message);
      }
    );
    return () => unsubscribe();
  }, [authReady]);

  useEffect(() => {
    if (!authReady) return;
    const projectsQuery = query(collection(db, 'projects'), where('isPublic', '==', true));
    const unsubscribe = onSnapshot(
      projectsQuery,
      (snapshot) => {
        if (!snapshot.empty) {
          const loaded: PortfolioProjectData[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data() as Omit<PortfolioProjectData, 'id'>;
            let imageUrl = d.imageUrl;
            let screenshots = d.screenshots || [];
            let webUrl = d.webUrl;
            let apkDownloadUrl = d.apkDownloadUrl;

            if (docSnap.id === 'nilview-streaming-flutter') {
              if (!webUrl || webUrl === 'https://nilview.lat') {
                webUrl = 'https://nilview.vercel.app';
              }
              if (apkDownloadUrl === 'https://nilview.lat') {
                apkDownloadUrl = 'https://nilview.vercel.app';
              }
              if (!screenshots || screenshots.length < 2) {
                imageUrl = NILVIEW_DEFAULT_PHOTOS[0];
                screenshots = NILVIEW_DEFAULT_PHOTOS.slice(1);
              }
            }

            if (docSnap.id === 'nillink-realtime-messenger') {
              if (!webUrl || webUrl === 'https://nillink.nilorosales.dev') {
                webUrl = 'https://nillink.vercel.app';
              }
            }

            return {
              ...d,
              id: docSnap.id,
              imageUrl,
              screenshots,
              webUrl,
              apkDownloadUrl,
            };
          });
          loaded.sort((a, b) => (a.displayOrder || 99) - (b.displayOrder || 99));
          setProjects(loaded);
          setHasLoadedCloudProjects(true);
        } else if (hasLoadedCloudProjects) {
          setProjects([]);
        }
      },
      (error) => {
        console.debug('Projects listener notice:', error.message);
      }
    );
    return () => unsubscribe();
  }, [authReady, hasLoadedCloudProjects]);

  const seedDefaultProjectsToFirestore = async (uid: string, forceOverwrite = false) => {
    if (!forceOverwrite) {
      // Check if any project already exists in Firestore; if so, never overwrite user changes
      const firstRef = doc(db, 'projects', DEFAULT_PORTFOLIO_PROJECTS[0].id);
      const firstSnap = await getDoc(firstRef);
      if (firstSnap.exists()) {
        return;
      }
    }

    for (const proj of DEFAULT_PORTFOLIO_PROJECTS) {
      const projRef = doc(db, 'projects', proj.id);
      const existingSnap = await getDoc(projRef);
      const { id: _unusedId, ownerUid: _unusedOwner, ...projectPayload } = proj;
      if (!existingSnap.exists()) {
        try {
          await setDoc(projRef, {
            ...projectPayload,
            screenshots: proj.screenshots || [],
            ownerUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `projects/${proj.id}`);
        }
      } else if (forceOverwrite) {
        try {
          await updateDoc(projRef, {
            ...projectPayload,
            screenshots: proj.screenshots || [],
            ownerUid: uid,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `projects/${proj.id}`);
        }
      }
    }
  };

  useEffect(() => {
    getRedirectResult(auth)
      .then(async (result) => {
        if (result?.user) {
          setIsAdminModalOpen(true);
          if (
            result.user.emailVerified &&
            isAuthorizedAdminEmail(result.user.email)
          ) {
            await seedDefaultProjectsToFirestore(result.user.uid);
          }
        }
      })
      .catch((err) => {
        console.warn('Redirect sign-in notice:', err);
      });
  }, []);

  const handleSignInGoogle = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (
        result.user &&
        result.user.emailVerified &&
        isAuthorizedAdminEmail(result.user.email)
      ) {
        await seedDefaultProjectsToFirestore(result.user.uid);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      throw err;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSaveProfile = async (updated: PortfolioProfileData) => {
    if (!currentUser) return;
    const profileRef = doc(db, 'portfolio_profile', 'main');
    const snap = await getDoc(profileRef);
    const payload = {
      fullName: updated.fullName,
      careerTitle: updated.careerTitle,
      roleHeadline: updated.roleHeadline,
      bio: updated.bio,
      avatarUrl: updated.avatarUrl,
      location: updated.location,
      availabilityLabel: updated.availabilityLabel,
      publicEmail: updated.publicEmail,
      githubUrl: updated.githubUrl,
      linkedinUrl: updated.linkedinUrl,
      whatsappUrl: updated.whatsappUrl,
      cvUrl: updated.cvUrl || '#descargar-cv',
      specialties: updated.specialties,
      isPublic: true,
      ownerUid: currentUser.uid,
    };

    try {
      if (!snap.exists()) {
        await setDoc(profileRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(profileRef, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      }
      setProfile({ ...updated, ownerUid: currentUser.uid });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'portfolio_profile/main');
    }
  };

  const handleSaveProject = async (project: PortfolioProjectData, isNew: boolean) => {
    if (!currentUser) return;
    if (!hasLoadedCloudProjects) {
      await seedDefaultProjectsToFirestore(currentUser.uid);
    }

    const projRef = doc(db, 'projects', project.id);
    const snap = await getDoc(projRef);
    const baseFields = {
      title: project.title,
      slug: project.slug,
      category: project.category,
      platformType: project.platformType,
      shortSummary: project.shortSummary,
      description: project.description,
      techStack: project.techStack,
      featuresList: project.featuresList,
      imageUrl: project.imageUrl,
      screenshots: (project.screenshots || []).slice(0, 12),
      webUrl: project.webUrl,
      apkDownloadUrl: project.apkDownloadUrl,
      apkVersion: project.apkVersion,
      apkSizeMb: project.apkSizeMb,
      repoUrl: project.repoUrl,
      releaseYear: project.releaseYear,
      clientOrRole: project.clientOrRole,
      featured: project.featured,
      displayOrder: project.displayOrder,
      isPublic: project.isPublic,
      ownerUid: currentUser.uid,
    };

    try {
      if (isNew || !snap.exists()) {
        await setDoc(projRef, {
          ...baseFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(projRef, {
          ...baseFields,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(
        error,
        isNew ? OperationType.CREATE : OperationType.UPDATE,
        `projects/${project.id}`
      );
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!currentUser) return;
    if (!hasLoadedCloudProjects) {
      await seedDefaultProjectsToFirestore(currentUser.uid);
    }
    const projRef = doc(db, 'projects', projectId);
    try {
      const snap = await getDoc(projRef);
      if (snap.exists()) {
        await deleteDoc(projRef);
      } else {
        setProjects((prev) => prev.filter((p) => p.id !== projectId));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `projects/${projectId}`);
    }
  };

  const handleRestoreDefaults = async () => {
    if (!currentUser) return;
    await seedDefaultProjectsToFirestore(currentUser.uid, true);
  };

  const filteredProjects = useMemo(() => {
    return projects.filter((proj) => {
      if (selectedCategory === 'all') return true;
      if (selectedCategory === 'apk_only') {
        return Boolean(proj.apkDownloadUrl && proj.apkDownloadUrl.trim().length > 0);
      }
      return proj.category === selectedCategory;
    });
  }, [projects, selectedCategory]);

  const handleSecretFooterClick = () => {
    const next = footerClickCount + 1;
    if (next >= 3) {
      setIsAdminModalOpen(true);
      setFooterClickCount(0);
    } else {
      setFooterClickCount(next);
      setTimeout(() => setFooterClickCount(0), 1500);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#000000] text-black dark:text-white transition-colors duration-200">
      {/* 1. STRICT 3-ZONE TOP BAR */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#000000]/85 backdrop-blur-xl border-b border-neutral-200 dark:border-neutral-900">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#inicio"
            className="font-display text-base font-bold tracking-tight text-black dark:text-white whitespace-nowrap shrink-0"
          >
            {profile.fullName}
          </a>

          {/* Zone 2: Concise Navigation Links */}
          <nav className="hidden sm:flex items-center gap-7 text-xs font-medium text-neutral-500 dark:text-neutral-400">
            <a
              href="#proyectos"
              className="hover:text-black dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Proyectos &amp; APKs
            </a>
            <a
              href="#especialidad"
              className="hover:text-black dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Stack &amp; IA
            </a>
            <a
              href="#contacto"
              className="hover:text-black dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Contacto
            </a>
          </nav>

          {/* Zone 3: Theme Toggle + Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white transition-colors"
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro OLED'}
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </button>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setProjectToEditInAdmin(null);
                  setIsAdminModalOpen(true);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
              >
                Panel Propietario
              </button>
            ) : (
              <a
                href="#contacto"
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
              >
                Contactar
              </a>
            )}
          </div>
        </div>
      </header>

      <main id="inicio" className="relative max-w-5xl mx-auto px-6 py-12 sm:py-16 space-y-20">
        {/* 2. DEVELOPER IDENTITY HEADER CARD */}
        <section className="p-6 sm:p-8 rounded-2xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              {/* Avatar */}
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-neutral-300 dark:border-neutral-700 bg-neutral-200 dark:bg-[#000000] shrink-0">
                <ResilientImage
                  src={profile.avatarUrl}
                  alt={profile.fullName}
                  fallbackTitle={profile.fullName}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Name & Headline */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-neutral-500 dark:text-neutral-400">
                  <span className="text-black dark:text-white font-semibold">@nilxrl7</span>
                  <span aria-hidden="true">·</span>
                  <span>{profile.location}</span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-black dark:text-white tracking-tight">
                  {profile.fullName}
                </h1>
                <p className="text-xs sm:text-sm font-medium text-neutral-600 dark:text-neutral-400">
                  Ingeniería de Software con Inteligencia Artificial · Full-Stack &amp; Flutter Developer
                </p>
              </div>
            </div>

            {/* Social & Direct Contact Buttons */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {profile.githubUrl && (
                <a
                  href={profile.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-200/70 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-medium text-black dark:text-neutral-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <Github className="w-3.5 h-3.5" />
                  <span>GitHub</span>
                </a>
              )}

              {profile.whatsappUrl && (
                <a
                  href={profile.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-200/70 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-medium text-black dark:text-neutral-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              )}

              {profile.publicEmail && (
                <a
                  href={`mailto:${profile.publicEmail}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Correo</span>
                </a>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setProjectToEditInAdmin(null);
                    setIsAdminModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-400 dark:border-neutral-700 text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-neutral-900 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar Perfil</span>
                </button>
              )}
            </div>
          </div>

          {/* Bio & Unboxed Tech Stack */}
          <div className="pt-5 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
            <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed max-w-[75ch]">
              {profile.bio}
            </p>
            <p className="text-xs font-mono text-neutral-500 dark:text-neutral-400 leading-relaxed">
              <span className="text-black dark:text-white font-semibold">Stack:</span>{' '}
              {profile.specialties}
            </p>
          </div>
        </section>

        {/* 3. UNIFIED PROJECTS, APKS & WEB APPS HUB */}
        <section id="proyectos" className="space-y-8 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-black dark:text-white tracking-tight">
                Mis Proyectos, Webs y Descargas APK
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Haz clic en cualquier proyecto para ver su arquitectura, abrir la web en vivo o descargar el instalador APK.
              </p>
            </div>

            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800">
              {[
                { id: 'all', label: 'Todos' },
                { id: 'apk_only', label: 'Con APK' },
                { id: 'streaming_mobile', label: 'Flutter' },
                { id: 'realtime_chat', label: 'IA & Chat' },
                { id: 'biometric_ai', label: 'Laravel 12' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setSelectedCategory(tab.id as 'all' | ProjectCategory | 'apk_only')
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === tab.id
                      ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setProjectToEditInAdmin(null);
                    setIsAdminModalOpen(true);
                  }}
                  className="ml-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neutral-200 dark:bg-neutral-800 text-black dark:text-white hover:bg-neutral-300 dark:hover:bg-neutral-700 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuevo</span>
                </button>
              )}
            </div>
          </div>

          {/* Clean 2-Column App Showcase Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredProjects.map((project) => {
              const hasApk = Boolean(
                project.apkDownloadUrl && project.apkDownloadUrl.trim().length > 0
              );
              const hasWeb = Boolean(project.webUrl && project.webUrl.trim().length > 0);
              const projectPhotos = [
                project.imageUrl,
                ...(project.screenshots || []).filter((s) => s !== project.imageUrl),
              ].filter((u) => typeof u === 'string' && u.trim().length > 0);

              return (
                <article
                  key={project.id}
                  onClick={() => setActiveLightboxProject(project)}
                  className="group cursor-pointer rounded-2xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 hover:border-black dark:hover:border-white transition-colors overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {/* Animated + Manual Full-Uncropped Screenshot Slider */}
                    <div className="w-full border-b border-neutral-200 dark:border-neutral-800">
                      <ProjectImageSlider
                        images={projectPhotos}
                        title={project.title}
                        variant="card"
                        onImageClick={() => setActiveLightboxProject(project)}
                      />
                    </div>

                    {/* Text Content */}
                    <div className="p-6 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                        <span className="text-black dark:text-white font-semibold">
                          {project.platformType}
                        </span>
                        {project.apkVersion && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{project.apkVersion}</span>
                          </>
                        )}
                        {project.apkSizeMb && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{project.apkSizeMb}</span>
                          </>
                        )}
                      </div>

                      <h3 className="font-display text-lg sm:text-xl font-bold text-black dark:text-white leading-snug">
                        {project.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed line-clamp-3">
                        {project.shortSummary}
                      </p>
                    </div>
                  </div>

                  {/* Card Footer: Stack + Direct Download APK & Web Buttons */}
                  <div className="px-6 pb-6 pt-2 space-y-4">
                    <p className="text-xs font-mono text-neutral-500 line-clamp-1">
                      {project.techStack}
                    </p>

                    <div
                      className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-neutral-200 dark:border-neutral-800"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {hasApk && (
                        <a
                          href={project.apkDownloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Descargar APK</span>
                        </a>
                      )}

                      {hasWeb && (
                        <a
                          href={project.webUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold text-xs transition-colors whitespace-nowrap shrink-0 ${
                            hasApk
                              ? 'bg-neutral-200/80 text-black hover:bg-neutral-300 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800'
                              : 'bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200'
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>Abrir Web</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => setActiveLightboxProject(project)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-neutral-200/60 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Detalles</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setProjectToEditInAdmin(project);
                            setIsAdminModalOpen(true);
                          }}
                          className="ml-auto inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-neutral-400 dark:border-neutral-700 text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-neutral-900 text-xs font-semibold whitespace-nowrap shrink-0"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>Link APK / Editar</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4. COMPACT 3-PILLAR SPECIALTIES */}
        <section id="especialidad" className="space-y-6 scroll-mt-24">
          <h2 className="font-display text-xl font-bold text-black dark:text-white tracking-tight">
            Áreas de Desarrollo
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 space-y-2.5">
              <Smartphone className="w-5 h-5 text-black dark:text-white" />
              <h3 className="font-display text-base font-bold text-black dark:text-white">
                Apps Móviles Nativas (Flutter &amp; APK)
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Desarrollo 100% nativo en Flutter 3 (Dart 3) para Android e iOS con interfaces OLED
                a 60/120 FPS, notificaciones push (FCM HTTP v1) y reproductores multimedia.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 space-y-2.5">
              <Code2 className="w-5 h-5 text-black dark:text-white" />
              <h3 className="font-display text-base font-bold text-black dark:text-white">
                Full-Stack &amp; Sistemas en Tiempo Real
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Aplicaciones web modernas con Next.js 15, React 19, Node.js, TypeScript, Supabase y
                Laravel 12. Salas sincronizadas con WebSockets y videollamadas WebRTC (LiveKit).
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 space-y-2.5">
              <Cpu className="w-5 h-5 text-black dark:text-white" />
              <h3 className="font-display text-base font-bold text-black dark:text-white">
                Inteligencia Artificial Integrada
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Integración de agentes conversacionales con Google Gemini API, motores de
                recomendación semántica (Nil-AI) y biometría de reconocimiento facial con Face API.
              </p>
            </div>
          </div>
        </section>

        {/* 5. CLEAN DIRECT CONTACT BANNER */}
        <section
          id="contacto"
          className="p-6 sm:p-8 rounded-2xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 scroll-mt-24"
        >
          <div className="space-y-1.5">
            <h2 className="font-display text-lg sm:text-xl font-bold text-black dark:text-white">
              ¿Tienes un proyecto web, app móvil o sistema con IA?
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
              Escríbeme directamente por correo o WhatsApp para conversar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {profile.publicEmail && (
              <a
                href={`mailto:${profile.publicEmail}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{profile.publicEmail}</span>
              </a>
            )}

            {profile.whatsappUrl && (
              <a
                href={profile.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-200 text-black hover:bg-neutral-300 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            )}

            {profile.linkedinUrl && (
              <a
                href={profile.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-black dark:hover:border-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Linkedin className="w-3.5 h-3.5" />
                <span>LinkedIn</span>
              </a>
            )}
          </div>
        </section>
      </main>

      {/* QUIET FOOTER */}
      <footer className="border-t border-neutral-200 dark:border-neutral-900 py-8 px-6">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <div className="flex items-center gap-2">
            <p
              onClick={handleSecretFooterClick}
              className="select-none cursor-default"
            >
              © {new Date().getFullYear()} {profile.fullName} · @nilxrl7
            </p>
            <button
              type="button"
              onClick={() => {
                setProjectToEditInAdmin(null);
                setIsAdminModalOpen(true);
              }}
              className="p-2 rounded-lg text-neutral-400 dark:text-neutral-700 hover:text-black dark:hover:text-white active:scale-95 transition-all"
              aria-label="Acceso propietario"
              title="Acceso propietario"
            >
              <LockIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-6">
            <a
              href="#proyectos"
              className="hover:text-black dark:hover:text-white transition-colors"
            >
              Proyectos
            </a>
            <a
              href="#especialidad"
              className="hover:text-black dark:hover:text-white transition-colors"
            >
              Stack
            </a>
            <a
              href="#contacto"
              className="hover:text-black dark:hover:text-white transition-colors"
            >
              Contacto
            </a>
          </div>
        </div>
      </footer>

      {/* FLOATING BAR ONLY VISIBLE WHEN LOGGED IN AS NILO */}
      {isAdmin && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/95 dark:bg-[#0A0A0A]/95 border border-neutral-300 dark:border-neutral-700 shadow-2xl backdrop-blur-md">
          <span className="text-xs font-mono text-black dark:text-white">Admin Activo</span>
          <button
            type="button"
            onClick={() => {
              setProjectToEditInAdmin(null);
              setIsAdminModalOpen(true);
            }}
            className="px-3 py-1 rounded-lg bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors"
          >
            Gestionar Links APK / Proyectos
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="p-1.5 rounded-lg text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
            title="Cerrar sesión"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* PROJECT DETAILS MODAL */}
      <ProjectLightboxModal
        project={activeLightboxProject}
        onClose={() => setActiveLightboxProject(null)}
        isAdmin={isAdmin}
        onEditProject={(proj) => {
          setProjectToEditInAdmin(proj);
          setIsAdminModalOpen(true);
        }}
      />

      {/* OWNER ADMIN MODAL */}
      <AdminDashboardModal
        isOpen={isAdminModalOpen}
        onClose={() => {
          setIsAdminModalOpen(false);
          setProjectToEditInAdmin(null);
        }}
        currentUser={currentUser}
        isAdmin={isAdmin}
        profile={profile}
        projects={projects}
        initialEditProject={projectToEditInAdmin}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onSaveProfile={handleSaveProfile}
        onSaveProject={handleSaveProject}
        onDeleteProject={handleDeleteProject}
        onRestoreDefaultProjects={handleRestoreDefaults}
      />
    </div>
  );
}
