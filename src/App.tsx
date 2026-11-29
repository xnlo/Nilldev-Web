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
  LogOut,
  Smartphone,
  Globe,
  Cpu,
  Code2,
  Sun,
  Moon,
  Lock as LockIcon,
  MapPin,
  BadgeCheck,
  Camera,
  FolderGit2,
  Sparkles,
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
import { PWAInstallButton, OfflineIndicator } from './components/PWAInstallButton';
import nilDevLogoImg from './assets/images/nil_dev_pwa_logo_1795987928690.jpg';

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
  const [adminInitialTab, setAdminInitialTab] = useState<'projects' | 'profile'>('projects');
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
      const search = window.location.search.toLowerCase();
      if (
        hash === '#admin' ||
        hash === '#panel' ||
        pathname === '/admin' ||
        pathname === '/admin/' ||
        pathname === '/panel' ||
        search.includes('admin=1')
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
            coverUrl:
              data.coverUrl !== undefined
                ? data.coverUrl
                : DEFAULT_PORTFOLIO_PROFILE.coverUrl,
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
      coverUrl: updated.coverUrl || '',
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
      setProjectToEditInAdmin(null);
      setAdminInitialTab('projects');
      setIsAdminModalOpen(true);
      setFooterClickCount(0);
    } else {
      setFooterClickCount(next);
      setTimeout(() => setFooterClickCount(0), 1500);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#000000] text-black dark:text-white transition-colors duration-200">
      {/* 1. COMPACT SOCIAL NETWORK TOP BAR WITH </Nil.Dev> LOGO & PWA INSTALL */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#000000]/85 backdrop-blur-xl border-b border-neutral-200 dark:border-neutral-900">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4 px-4 sm:px-6 py-3">
          {/* Left: </Nil.Dev> Brand Logo + Profile Mini Identity */}
          <a
            href="#inicio"
            className="flex items-center gap-3 group min-w-0"
          >
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-neutral-300 dark:border-neutral-800 bg-black shrink-0 shadow-sm">
              <img
                src={nilDevLogoImg}
                alt="</Nil.Dev> Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs font-bold tracking-tight text-black dark:text-white">
                  &lt;/Nil.Dev&gt;
                </span>
                <span className="text-neutral-400 dark:text-neutral-600">·</span>
                <span className="font-display text-sm font-bold tracking-tight text-black dark:text-white truncate">
                  {profile.fullName}
                </span>
                <BadgeCheck className="w-3.5 h-3.5 text-black dark:text-white shrink-0" />
              </div>
              <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 truncate">
                @nilxrl7 · {projects.length} proyectos
              </p>
            </div>
          </a>

          {/* Center: Quick Anchor Feed Tabs */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            <a
              href="#inicio"
              className="hover:text-black dark:hover:text-white transition-colors"
            >
              Perfil
            </a>
            <a
              href="#proyectos"
              className="hover:text-black dark:hover:text-white transition-colors"
            >
              Proyectos ({projects.length})
            </a>
            <a
              href="#especialidad"
              className="hover:text-black dark:hover:text-white transition-colors"
            >
              Stack &amp; IA
            </a>
          </nav>

          {/* Right: PWA Install Button + Theme Toggle + Admin or Contact */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="navbar" />

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-full border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white transition-colors"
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
                  setAdminInitialTab('projects');
                  setIsAdminModalOpen(true);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 transition-colors whitespace-nowrap"
              >
                Panel Admin
              </button>
            ) : (
              <a
                href={profile.whatsappUrl || `mailto:${profile.publicEmail}`}
                target={profile.whatsappUrl ? '_blank' : undefined}
                rel={profile.whatsappUrl ? 'noopener noreferrer' : undefined}
                className="hidden sm:inline-flex px-4 py-1.5 text-xs font-semibold rounded-full bg-neutral-200/80 text-black hover:bg-neutral-300 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 transition-colors whitespace-nowrap"
              >
                Mensaje
              </a>
            )}
          </div>
        </div>
      </header>

      <main id="inicio" className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-12">
        {/* 2. SOCIAL NETWORK PROFILE HEADER (COVER BANNER AT BACKGROUND + PHOTO ON CORNER + SOCIAL LINKS ON THE SIDE) */}
        <section className="rounded-3xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-sm">
          {/* Background Cover Photo ("Foto de portada al fondo") */}
          <div className="relative h-44 sm:h-60 md:h-68 w-full bg-neutral-200 dark:bg-neutral-900 overflow-hidden">
            {profile.coverUrl ? (
              <ResilientImage
                src={profile.coverUrl}
                alt="Portada de perfil"
                fallbackTitle={profile.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-neutral-200 via-neutral-100 to-neutral-300 dark:from-neutral-900 dark:via-[#050505] dark:to-neutral-950" />
            )}

            {/* Subtle bottom vignette so avatar & controls stand out cleanly */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent pointer-events-none" />

            {/* Top-Right Cover Badge / Edit Cover Button */}
            <div className="absolute top-3.5 right-3.5 flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-black/75 text-white backdrop-blur-md border border-white/15 text-[11px] font-mono">
                {profile.availabilityLabel || 'Full-Stack & AI Engineer'}
              </span>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setProjectToEditInAdmin(null);
                    setAdminInitialTab('profile');
                    setIsAdminModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 text-black hover:bg-white text-xs font-semibold shadow-lg transition-transform active:scale-95"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Cambiar Portada</span>
                </button>
              )}
            </div>
          </div>

          {/* Profile Body Container */}
          <div className="px-5 sm:px-8 pb-7">
            {/* Overlapping Avatar on the Left ("Mi foto al canto") + Contact Networks on the Right ("Mis redes de contacto al costado") */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-14 sm:-mt-16 mb-5 relative z-10">
              {/* Avatar Al Canto */}
              <div className="relative inline-block self-start">
                <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden border-4 border-white dark:border-[#0A0A0A] bg-neutral-200 dark:bg-[#000000] shadow-xl">
                  <ResilientImage
                    src={profile.avatarUrl}
                    alt={profile.fullName}
                    fallbackTitle={profile.fullName}
                    className="w-full h-full object-cover"
                  />
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setProjectToEditInAdmin(null);
                      setAdminInitialTab('profile');
                      setIsAdminModalOpen(true);
                    }}
                    className="absolute bottom-1 right-1 w-8 h-8 rounded-full bg-black text-white dark:bg-white dark:text-black border-2 border-white dark:border-[#0A0A0A] flex items-center justify-center shadow-md hover:scale-105 transition-transform"
                    title="Cambiar foto de perfil"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Redes de Contacto Al Costado */}
              <div className="flex flex-wrap items-center gap-2 sm:pb-1">
                {profile.githubUrl && (
                  <a
                    href={profile.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                  >
                    <Linkedin className="w-3.5 h-3.5" />
                    <span>LinkedIn</span>
                  </a>
                )}

                {profile.publicEmail && (
                  <a
                    href={`mailto:${profile.publicEmail}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold transition-colors"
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
                      setAdminInitialTab('profile');
                      setIsAdminModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-neutral-400 dark:border-neutral-700 text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-neutral-900 text-xs font-semibold transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar Perfil</span>
                  </button>
                )}
              </div>
            </div>

            {/* Identity Details: Name, Verified Icon, @handle, Career Title, Bio */}
            <div className="space-y-3">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-black dark:text-white tracking-tight">
                    {profile.fullName}
                  </h1>
                  <BadgeCheck
                    className="w-5 h-5 text-black dark:text-white shrink-0"
                    aria-label="Perfil Verificado"
                  />
                </div>
                <p className="text-xs sm:text-sm font-mono text-neutral-500 dark:text-neutral-400">
                  @nilxrl7 · {profile.careerTitle}
                </p>
              </div>

              <p className="text-sm sm:text-[15px] text-neutral-700 dark:text-neutral-300 leading-relaxed max-w-3xl">
                {profile.bio}
              </p>

              {/* Location, Stack & Social Metrics Row */}
              <div className="flex flex-wrap items-center gap-y-2 gap-x-5 pt-1 text-xs text-neutral-500 dark:text-neutral-400">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-black dark:text-white" />
                  <span>{profile.location}</span>
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <FolderGit2 className="w-3.5 h-3.5 text-black dark:text-white" />
                  <span>
                    <strong className="text-black dark:text-white font-semibold">
                      {projects.length}
                    </strong>{' '}
                    Proyectos en Producción
                  </span>
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-black dark:text-white" />
                  <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-300">
                    {profile.specialties}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. BELOW PROFILE: PROJECTS FEED WITH EDITABLE NAMES & ANIMATED SCREENSHOT SLIDERS */}
        <section id="proyectos" className="space-y-6 scroll-mt-20">
          {/* Social Profile Feed Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              {[
                { id: 'all', label: `Mis Proyectos (${projects.length})` },
                { id: 'apk_only', label: 'Apps con APK' },
                { id: 'streaming_mobile', label: 'Flutter Mobile' },
                { id: 'realtime_chat', label: 'IA & Chat' },
                { id: 'biometric_ai', label: 'Laravel 12' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setSelectedCategory(tab.id as 'all' | ProjectCategory | 'apk_only')
                  }
                  className={`px-4 py-2 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === tab.id
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'bg-neutral-100 dark:bg-[#0A0A0A] text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white border border-neutral-200 dark:border-neutral-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setProjectToEditInAdmin(null);
                  setAdminInitialTab('projects');
                  setIsAdminModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black text-white dark:bg-white dark:text-black hover:opacity-90 text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar / Editar Proyectos</span>
              </button>
            )}
          </div>

          {/* 2-Column Projects Feed Cards */}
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
                  className="group cursor-pointer rounded-3xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 hover:border-black dark:hover:border-white transition-colors overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {/* PROMINENT PROJECT NAME HEADER AT TOP OF CARD (LIKE A SOCIAL POST HEADER) */}
                    <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full overflow-hidden border border-neutral-300 dark:border-neutral-700 bg-neutral-200 dark:bg-neutral-900 shrink-0">
                          <ResilientImage
                            src={profile.avatarUrl}
                            alt={profile.fullName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-base sm:text-lg font-bold text-black dark:text-white truncate">
                            {project.title}
                          </h3>
                          <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 truncate">
                            {project.platformType}
                            {project.apkVersion ? ` · ${project.apkVersion}` : ''}
                            {project.apkSizeMb ? ` · ${project.apkSizeMb}` : ''}
                          </p>
                        </div>
                      </div>

                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setProjectToEditInAdmin(project);
                            setAdminInitialTab('projects');
                            setIsAdminModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-neutral-200 dark:bg-neutral-900 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black text-xs font-semibold transition-colors shrink-0"
                          title="Editar nombre, fotos o links de este proyecto"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Editar</span>
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-neutral-200/70 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 text-[11px] font-mono text-neutral-600 dark:text-neutral-400 shrink-0">
                          {project.releaseYear}
                        </span>
                      )}
                    </div>

                    {/* Animated + Manual Full-Uncropped Screenshot Slider */}
                    <div className="w-full border-b border-neutral-200 dark:border-neutral-800">
                      <ProjectImageSlider
                        images={projectPhotos}
                        title={project.title}
                        variant="card"
                        onImageClick={() => setActiveLightboxProject(project)}
                      />
                    </div>

                    {/* Description & Tech Stack */}
                    <div className="p-5 sm:p-6 space-y-3">
                      <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed line-clamp-3">
                        {project.shortSummary}
                      </p>
                      <p className="text-xs font-mono text-neutral-500 dark:text-neutral-400 line-clamp-1">
                        {project.techStack}
                      </p>
                    </div>
                  </div>

                  {/* Card Footer: Direct Download APK & Web Buttons */}
                  <div
                    className="px-5 sm:px-6 pb-5 pt-3 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {hasApk && (
                      <a
                        href={project.apkDownloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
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
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-semibold text-xs transition-colors whitespace-nowrap shrink-0 ${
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
                      className="ml-auto inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-neutral-200/60 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Ver más</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4. COMPACT 3-PILLAR SPECIALTIES */}
        <section id="especialidad" className="space-y-5 scroll-mt-20">
          <h2 className="font-display text-lg sm:text-xl font-bold text-black dark:text-white tracking-tight">
            Especialidades &amp; Stack Tecnológico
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
                setAdminInitialTab('projects');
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
              href="#inicio"
              className="hover:text-black dark:hover:text-white transition-colors"
            >
              Perfil
            </a>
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
          </div>
        </div>
      </footer>

      {/* FLOATING BAR ONLY VISIBLE WHEN LOGGED IN AS NILO */}
      {isAdmin && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/95 dark:bg-[#0A0A0A]/95 border border-neutral-300 dark:border-neutral-700 shadow-2xl backdrop-blur-md">
          <span className="text-xs font-mono text-black dark:text-white">Modo Propietario</span>
          <button
            type="button"
            onClick={() => {
              setProjectToEditInAdmin(null);
              setAdminInitialTab('projects');
              setIsAdminModalOpen(true);
            }}
            className="px-3.5 py-1 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors"
          >
            Editar Proyectos / Portada
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="p-1.5 rounded-full text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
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
          setAdminInitialTab('projects');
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
        initialActiveTab={adminInitialTab}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onSaveProfile={handleSaveProfile}
        onSaveProject={handleSaveProject}
        onDeleteProject={handleDeleteProject}
        onRestoreDefaultProjects={handleRestoreDefaults}
      />

      {/* PWA OFFLINE STATUS BANNER */}
      <OfflineIndicator />
    </div>
  );
}

