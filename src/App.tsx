/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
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
  Sun,
  Moon,
  ArrowUpRight,
  Edit3,
  Plus,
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
  PortfolioProfileData,
  PortfolioProjectData,
  ProjectCategory,
} from './data/defaultPortfolioData';
import { ResilientImage } from './components/ResilientImage';
import { ProjectLightboxModal } from './components/ProjectLightboxModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { NilViewCaseStudySection } from './components/NilViewCaseStudySection';

export default function App() {
  const [isDark, setIsDark] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState<PortfolioProfileData>(DEFAULT_PORTFOLIO_PROFILE);
  const [projects, setProjects] = useState<PortfolioProjectData[]>(DEFAULT_PORTFOLIO_PROJECTS);
  const [hasLoadedCloudProjects, setHasLoadedCloudProjects] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<'all' | ProjectCategory | 'apk_only'>('all');
  const [activeLightboxProject, setActiveLightboxProject] = useState<PortfolioProjectData | null>(null);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [projectToEditInAdmin, setProjectToEditInAdmin] = useState<PortfolioProjectData | null>(null);

  const isAdmin = Boolean(
    currentUser &&
      currentUser.emailVerified &&
      isAuthorizedAdminEmail(currentUser.email)
  );

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthReady(true);

      if (
        user &&
        user.emailVerified &&
        isAuthorizedAdminEmail(user.email)
      ) {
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

          const nilviewRef = doc(db, 'projects', 'nilview-streaming-flutter');
          const nilviewSnap = await getDoc(nilviewRef);
          const defaultNilView = DEFAULT_PORTFOLIO_PROJECTS.find(
            (p) => p.id === 'nilview-streaming-flutter'
          );
          if (
            nilviewSnap.exists() &&
            defaultNilView &&
            nilviewSnap.data().webUrl === 'https://nilview.nilorosales.dev'
          ) {
            const { id: _unused, ownerUid: _o, ...fieldsToUpdate } = defaultNilView;
            await updateDoc(nilviewRef, {
              ...fieldsToUpdate,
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
            return {
              ...d,
              id: docSnap.id,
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

  const seedDefaultProjectsToFirestore = async (uid: string) => {
    for (const proj of DEFAULT_PORTFOLIO_PROJECTS) {
      const projRef = doc(db, 'projects', proj.id);
      const existingSnap = await getDoc(projRef);
      const { id: _unusedId, ownerUid: _unusedOwner, ...projectPayload } = proj;
      if (!existingSnap.exists()) {
        try {
          await setDoc(projRef, {
            ...projectPayload,
            ownerUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `projects/${proj.id}`);
        }
      } else {
        try {
          await updateDoc(projRef, {
            ...projectPayload,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `projects/${proj.id}`);
        }
      }
    }
  };

  const handleSignInGoogle = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    if (
      result.user &&
      result.user.emailVerified &&
      isAuthorizedAdminEmail(result.user.email)
    ) {
      await seedDefaultProjectsToFirestore(result.user.uid);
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
      cvUrl: updated.cvUrl,
      specialties: updated.specialties,
      isPublic: true,
    };

    try {
      if (!snap.exists()) {
        await setDoc(profileRef, {
          ...payload,
          ownerUid: currentUser.uid,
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
    };

    try {
      if (isNew || !snap.exists()) {
        await setDoc(projRef, {
          ...baseFields,
          ownerUid: currentUser.uid,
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
    await seedDefaultProjectsToFirestore(currentUser.uid);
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

  return (
    <div className="min-h-screen bg-white dark:bg-[#000000] text-slate-900 dark:text-slate-100 transition-colors">
      {/* 1. STRICT 3-ZONE MINIMALIST TOP BAR */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#000000]/90 backdrop-blur-md border-b border-slate-100 dark:border-slate-900">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#inicio"
            className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            {profile.fullName}
          </a>

          {/* Zone 2: Minimalist Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-500 dark:text-slate-400">
            <a
              href="#proyectos"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Proyectos
            </a>
            <a
              href="#caso-estudio-nilview"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              NilView
            </a>
            <a
              href="#descargas"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              APKs
            </a>
            <a
              href="#contacto"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Contacto
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setProjectToEditInAdmin(null);
                setIsAdminModalOpen(true);
              }}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-[#06B6D4] hover:text-[#06B6D4] transition-colors whitespace-nowrap shrink-0"
            >
              {isAdmin ? 'Editar Web' : 'Admin'}
            </button>
          </div>
        </div>
      </header>

      <main id="inicio" className="max-w-5xl mx-auto px-6 py-16 sm:py-24 space-y-24">
        {/* 2. ULTRA-CLEAN MINIMALIST HERO */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-8 space-y-6">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#06B6D4]">
              <span>Ingeniería de Software con IA</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-500 dark:text-slate-400">Full-Stack &amp; Flutter</span>
            </div>

            <h1
              className="font-display font-bold text-slate-900 dark:text-white tracking-tight leading-[1.12]"
              style={{
                fontSize: 'clamp(2rem, 3.6vw, 3rem)',
                textWrap: 'balance',
              }}
            >
              {profile.fullName}
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-[62ch]">
              {profile.bio}
            </p>

            <p className="text-xs font-mono text-slate-500 dark:text-slate-500 leading-relaxed">
              {profile.specialties}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href="#proyectos"
                className="px-5 py-2.5 rounded-lg bg-[#06B6D4] text-slate-950 font-semibold text-xs hover:bg-[#06B6D4]/90 transition-colors whitespace-nowrap shrink-0"
              >
                Ver Proyectos ({projects.length})
              </a>

              <a
                href="#descargas"
                className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#F59E0B] hover:text-[#F59E0B] font-medium text-xs transition-colors whitespace-nowrap shrink-0"
              >
                Descargar APKs
              </a>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setProjectToEditInAdmin(null);
                    setIsAdminModalOpen(true);
                  }}
                  className="px-3.5 py-2.5 rounded-lg text-xs font-medium text-[#06B6D4] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Cambiar Foto / Bio</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsDark(!isDark)}
                className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                aria-label="Cambiar tema visual"
                title={isDark ? 'Modo Claro' : 'Modo Oscuro OLED'}
              >
                {isDark ? <Sun className="w-4 h-4 text-[#F59E0B]" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Minimalist Portrait Frame */}
          <div className="md:col-span-4 flex md:justify-end">
            <div className="relative w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#080B14] shrink-0">
              <ResilientImage
                src={profile.avatarUrl}
                alt={profile.fullName}
                fallbackTitle={profile.fullName}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* 3. MINIMALIST PROJECTS GRID */}
        <section id="proyectos" className="space-y-10 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-900 pb-6">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Proyectos Seleccionados
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'Todos' },
                { id: 'apk_only', label: 'APKs' },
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
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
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
                  className="ml-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#06B6D4] text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuevo</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {filteredProjects.map((project, index) => (
              <article
                key={project.id}
                onClick={() => setActiveLightboxProject(project)}
                className="group cursor-pointer flex flex-col justify-between space-y-4"
              >
                <div className="space-y-4">
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-[#080B14] border border-slate-200 dark:border-slate-900">
                    <ResilientImage
                      src={project.imageUrl}
                      alt={project.title}
                      fallbackTitle={project.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-mono text-slate-400 tabular-nums">
                      <span className="text-[#06B6D4]">0{index + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span>{project.platformType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{project.releaseYear}</span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white group-hover:text-[#06B6D4] transition-colors">
                      {project.title}
                    </h3>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                      {project.shortSummary}
                    </p>
                  </div>
                </div>

                <div className="pt-2 space-y-3">
                  <p className="text-xs font-mono text-slate-500 truncate">
                    {project.techStack}
                  </p>

                  <div
                    className="flex flex-wrap items-center gap-4 text-xs font-semibold"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveLightboxProject(project)}
                      className="inline-flex items-center gap-1 text-slate-900 dark:text-white hover:text-[#06B6D4] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Detalles</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    {project.webUrl && (
                      <a
                        href={project.webUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#06B6D4] hover:underline whitespace-nowrap shrink-0"
                      >
                        <span>Web</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}

                    {project.apkDownloadUrl && (
                      <a
                        href={project.apkDownloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#F59E0B] hover:underline whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3 h-3" />
                        <span>APK ({project.apkVersion || 'Android'})</span>
                      </a>
                    )}

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setProjectToEditInAdmin(project);
                          setIsAdminModalOpen(true);
                        }}
                        className="text-slate-400 hover:text-white font-normal whitespace-nowrap shrink-0"
                      >
                        Editar
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 4. MINIMALIST COLLAPSIBLE NILVIEW CASE STUDY */}
        <NilViewCaseStudySection
          nilviewProject={projects.find(
            (p) =>
              p.id === 'nilview-streaming-flutter' ||
              p.slug === 'nilview-streaming-flutter' ||
              p.title.toLowerCase().includes('nilview')
          )}
          onOpenFullModal={(proj) => setActiveLightboxProject(proj)}
        />

        {/* 5. MINIMALIST APK & WEB RELEASES LIST */}
        <section id="descargas" className="space-y-6 scroll-mt-24">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Descargas Directas (APKs &amp; Webs)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Instaladores móviles Android y despliegues en producción.
            </p>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-900 border-t border-b border-slate-200 dark:border-slate-900">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveLightboxProject(proj)}
                    className="font-display text-sm font-semibold text-slate-900 dark:text-white hover:text-[#06B6D4] text-left transition-colors"
                  >
                    {proj.title}
                  </button>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                    <span>{proj.platformType}</span>
                    {proj.apkVersion && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{proj.apkVersion}</span>
                      </>
                    )}
                    {proj.apkSizeMb && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{proj.apkSizeMb}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {proj.apkDownloadUrl && (
                    <a
                      href={proj.apkDownloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] hover:bg-[#F59E0B] hover:text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Descargar APK</span>
                    </a>
                  )}
                  {proj.webUrl && (
                    <a
                      href={proj.webUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#06B6D4] hover:text-[#06B6D4] font-medium text-xs transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Abrir Web</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. MINIMALIST CONTACT */}
        <section id="contacto" className="pt-4 space-y-6 scroll-mt-24">
          <div className="space-y-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Contacto
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg">
              Disponible para proyectos freelance, desarrollo de aplicaciones móviles en Flutter y
              arquitectura web full-stack con IA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {profile.publicEmail && (
              <a
                href={`mailto:${profile.publicEmail}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#06B6D4] text-slate-950 font-semibold text-xs hover:bg-[#06B6D4]/90 transition-colors whitespace-nowrap shrink-0"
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
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#F59E0B] hover:text-[#F59E0B] font-medium text-xs transition-colors whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            )}

            {profile.githubUrl && (
              <a
                href={profile.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#06B6D4] font-medium text-xs transition-colors whitespace-nowrap shrink-0"
              >
                <Github className="w-3.5 h-3.5" />
                <span>GitHub (nilxrl7)</span>
              </a>
            )}

            {profile.linkedinUrl && (
              <a
                href={profile.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#06B6D4] font-medium text-xs transition-colors whitespace-nowrap shrink-0"
              >
                <Linkedin className="w-3.5 h-3.5" />
                <span>LinkedIn</span>
              </a>
            )}
          </div>
        </section>
      </main>

      {/* MINIMALIST FOOTER */}
      <footer className="border-t border-slate-100 dark:border-slate-900 py-8 px-6">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} {profile.fullName} · nilxrl7
          </p>
          <button
            type="button"
            onClick={() => {
              setProjectToEditInAdmin(null);
              setIsAdminModalOpen(true);
            }}
            className="hover:text-[#06B6D4] transition-colors"
          >
            {isAdmin ? 'Panel CMS Activo' : 'Acceso Admin'}
          </button>
        </div>
      </footer>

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

      {/* ADMIN CMS MODAL */}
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
