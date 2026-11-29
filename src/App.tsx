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
  FileText,
  Eye,
  Users,
  Share2,
  Check,
  UserPlus,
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
import { CVPreviewModal } from './components/CVPreviewModal';
import { PWAInstallButton, OfflineIndicator } from './components/PWAInstallButton';
import {
  GitHubBrandIcon,
  WhatsAppBrandIcon,
  LinkedInBrandIcon,
  EmailBrandIcon,
} from './components/BrandIcons';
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

  // Multi-developer profiles map: 'main' is Nilo Rosales (Founder), plus any registered developer {uid}
  const [allProfiles, setAllProfiles] = useState<PortfolioProfileData[]>([
    DEFAULT_PORTFOLIO_PROFILE,
  ]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('main');
  const [allProjects, setAllProjects] = useState<PortfolioProjectData[]>(
    DEFAULT_PORTFOLIO_PROJECTS
  );
  const [hasLoadedCloudProjects, setHasLoadedCloudProjects] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<
    'all' | ProjectCategory | 'apk_only'
  >('all');
  const [activeLightboxProject, setActiveLightboxProject] =
    useState<PortfolioProjectData | null>(null);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<'projects' | 'profile'>(
    'projects'
  );
  const [projectToEditInAdmin, setProjectToEditInAdmin] =
    useState<PortfolioProjectData | null>(null);
  const [isCVPreviewOpen, setIsCVPreviewOpen] = useState(false);
  const [copiedProfileLink, setCopiedProfileLink] = useState(false);
  const [footerClickCount, setFooterClickCount] = useState(0);

  // Super Admin check (Nilo Rosales)
  const isSuperAdmin = Boolean(
    currentUser &&
      currentUser.emailVerified &&
      isAuthorizedAdminEmail(currentUser.email)
  );

  // Active profile currently being viewed
  const activeProfile = useMemo(() => {
    const found = allProfiles.find((p) => (p.id || 'main') === selectedProfileId);
    return found || allProfiles.find((p) => (p.id || 'main') === 'main') || DEFAULT_PORTFOLIO_PROFILE;
  }, [allProfiles, selectedProfileId]);

  // Does the logged-in user own the currently viewed profile?
  const canEditActiveProfile = useMemo(() => {
    if (!currentUser) return false;
    if ((activeProfile.id || 'main') === 'main') {
      return isSuperAdmin;
    }
    return activeProfile.ownerUid === currentUser.uid || activeProfile.id === currentUser.uid;
  }, [currentUser, activeProfile, isSuperAdmin]);

  // Filter projects that belong to the currently viewed developer profile
  const activeProfileProjects = useMemo(() => {
    const isFounderProfile = (activeProfile.id || 'main') === 'main';
    if (isFounderProfile) {
      return allProjects.filter(
        (p) =>
          p.ownerUid === 'seed-owner' ||
          p.ownerUid === activeProfile.ownerUid ||
          DEFAULT_PORTFOLIO_PROJECTS.some((dp) => dp.id === p.id)
      );
    }
    return allProjects.filter((p) => p.ownerUid === activeProfile.ownerUid);
  }, [allProjects, activeProfile]);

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

  // Support /#admin, /admin, ?dev=username, ?uid=... and Alt+A
  useEffect(() => {
    const checkUrlParams = () => {
      const hash = window.location.hash.toLowerCase();
      const pathname = window.location.pathname.toLowerCase();
      const params = new URLSearchParams(window.location.search);

      if (
        hash === '#admin' ||
        hash === '#panel' ||
        pathname === '/admin' ||
        pathname === '/admin/' ||
        pathname === '/panel' ||
        params.get('admin') === '1'
      ) {
        setIsAdminModalOpen(true);
        window.history.replaceState(null, '', '/');
        return;
      }

      const devParam = (params.get('dev') || '').trim().toLowerCase();
      const uidParam = (params.get('uid') || '').trim();
      if (uidParam) {
        setSelectedProfileId(uidParam);
      } else if (devParam) {
        const matched = allProfiles.find(
          (p) => (p.username || '').toLowerCase() === devParam
        );
        if (matched && matched.id) {
          setSelectedProfileId(matched.id);
        }
      }
    };

    checkUrlParams();
    window.addEventListener('hashchange', checkUrlParams);
    window.addEventListener('popstate', checkUrlParams);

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
      window.removeEventListener('hashchange', checkUrlParams);
      window.removeEventListener('popstate', checkUrlParams);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [allProfiles]);

  // Bootstrap logged-in user (Super Admin OR New Developer joining I'm.Dev)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthReady(true);

      if (!user) return;

      const isFounder =
        Boolean(user.emailVerified) && isAuthorizedAdminEmail(user.email);

      if (isFounder) {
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
            const { id: _unusedId, ...profileData } = DEFAULT_PORTFOLIO_PROFILE;
            await setDoc(profileRef, {
              ...profileData,
              username: 'nilxrl7',
              ownerUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn('Founder bootstrap notice:', err);
        }
      } else {
        // Any other developer joining I'm.Dev gets their own profile at portfolio_profile/{user.uid}
        try {
          const devProfileRef = doc(db, 'portfolio_profile', user.uid);
          const devSnap = await getDoc(devProfileRef);
          if (!devSnap.exists()) {
            const emailPrefix = (user.email || 'developer')
              .split('@')[0]
              .toLowerCase()
              .replace(/[^a-z0-9_.-]/g, '');
            await setDoc(devProfileRef, {
              username: emailPrefix || `dev_${user.uid.slice(0, 5)}`,
              fullName: user.displayName || 'Nuevo Developer',
              careerTitle: 'Software Engineer · Full-Stack Developer',
              roleHeadline: 'Desarrollador de Software & Creador de Productos Digitales',
              bio: 'Hola, bienvenido a mi portafolio oficial en I\'m.Dev. Aquí comparto mis proyectos en producción, aplicaciones desplegadas, stack tecnológico y mi CV actualizado.',
              avatarUrl: user.photoURL || DEFAULT_PORTFOLIO_PROFILE.avatarUrl,
              coverUrl: '',
              location: 'Remoto · Disponible para Proyectos',
              availabilityLabel: 'Disponible para Proyectos & Oportunidades',
              publicEmail: user.email || '',
              githubUrl: 'https://github.com/',
              linkedinUrl: 'https://linkedin.com/',
              whatsappUrl: '',
              cvUrl: '#descargar-cv',
              specialties: 'React · TypeScript · Node.js · Flutter · Python · AI',
              isPublic: true,
              ownerUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setSelectedProfileId(user.uid);
        } catch (err) {
          console.warn('Developer profile bootstrap notice:', err);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // Listen to all public developer profiles on I'm.Dev
  useEffect(() => {
    if (!authReady) return;
    const profilesQuery = query(
      collection(db, 'portfolio_profile'),
      where('isPublic', '==', true)
    );
    const unsubscribe = onSnapshot(
      profilesQuery,
      (snapshot) => {
        const loadedProfiles: PortfolioProfileData[] = [];
        let hasMain = false;

        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as PortfolioProfileData;
          const docId = docSnap.id;
          if (docId === 'main') {
            hasMain = true;
            loadedProfiles.unshift({
              id: 'main',
              username: data.username || 'nilxrl7',
              fullName: data.fullName || DEFAULT_PORTFOLIO_PROFILE.fullName,
              careerTitle: data.careerTitle || DEFAULT_PORTFOLIO_PROFILE.careerTitle,
              roleHeadline:
                data.roleHeadline || DEFAULT_PORTFOLIO_PROFILE.roleHeadline,
              bio: data.bio || DEFAULT_PORTFOLIO_PROFILE.bio,
              avatarUrl: data.avatarUrl || DEFAULT_PORTFOLIO_PROFILE.avatarUrl,
              coverUrl:
                data.coverUrl !== undefined
                  ? data.coverUrl
                  : DEFAULT_PORTFOLIO_PROFILE.coverUrl,
              location: data.location || DEFAULT_PORTFOLIO_PROFILE.location,
              availabilityLabel:
                data.availabilityLabel ||
                DEFAULT_PORTFOLIO_PROFILE.availabilityLabel,
              publicEmail:
                data.publicEmail || DEFAULT_PORTFOLIO_PROFILE.publicEmail,
              githubUrl: data.githubUrl ?? DEFAULT_PORTFOLIO_PROFILE.githubUrl,
              linkedinUrl:
                data.linkedinUrl ?? DEFAULT_PORTFOLIO_PROFILE.linkedinUrl,
              whatsappUrl:
                data.whatsappUrl ?? DEFAULT_PORTFOLIO_PROFILE.whatsappUrl,
              cvUrl: data.cvUrl ?? DEFAULT_PORTFOLIO_PROFILE.cvUrl,
              specialties:
                data.specialties || DEFAULT_PORTFOLIO_PROFILE.specialties,
              isPublic: data.isPublic ?? true,
              ownerUid: data.ownerUid || DEFAULT_PORTFOLIO_PROFILE.ownerUid,
            });
          } else {
            loadedProfiles.push({
              ...data,
              id: docId,
              username:
                data.username ||
                (data.fullName || 'dev')
                  .toLowerCase()
                  .replace(/[^a-z0-9]/g, ''),
            });
          }
        });

        if (!hasMain) {
          loadedProfiles.unshift(DEFAULT_PORTFOLIO_PROFILE);
        }

        setAllProfiles(loadedProfiles);
      },
      (error) => {
        console.debug('Profiles listener fallback:', error.message);
      }
    );
    return () => unsubscribe();
  }, [authReady]);

  // Listen to all public projects across I'm.Dev
  useEffect(() => {
    if (!authReady) return;
    const projectsQuery = query(
      collection(db, 'projects'),
      where('isPublic', '==', true)
    );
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
          loaded.sort(
            (a, b) => (a.displayOrder || 99) - (b.displayOrder || 99)
          );
          setAllProjects(loaded);
          setHasLoadedCloudProjects(true);
        } else if (hasLoadedCloudProjects) {
          setAllProjects([]);
        }
      },
      (error) => {
        console.debug('Projects listener notice:', error.message);
      }
    );
    return () => unsubscribe();
  }, [authReady, hasLoadedCloudProjects]);

  const seedDefaultProjectsToFirestore = async (
    uid: string,
    forceOverwrite = false
  ) => {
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
          handleFirestoreError(
            error,
            OperationType.CREATE,
            `projects/${proj.id}`
          );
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
          handleFirestoreError(
            error,
            OperationType.UPDATE,
            `projects/${proj.id}`
          );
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
      if (result.user) {
        if (
          result.user.emailVerified &&
          isAuthorizedAdminEmail(result.user.email)
        ) {
          setSelectedProfileId('main');
          await seedDefaultProjectsToFirestore(result.user.uid);
        } else {
          setSelectedProfileId(result.user.uid);
        }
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

  // Determine which profile document the logged-in user owns for editing in the Panel
  const myEditableProfile = useMemo(() => {
    if (!currentUser) return activeProfile;
    if (isSuperAdmin && (selectedProfileId === 'main' || !selectedProfileId)) {
      return (
        allProfiles.find((p) => (p.id || 'main') === 'main') ||
        DEFAULT_PORTFOLIO_PROFILE
      );
    }
    const own = allProfiles.find(
      (p) => p.id === currentUser.uid || p.ownerUid === currentUser.uid
    );
    return own || activeProfile;
  }, [currentUser, isSuperAdmin, selectedProfileId, allProfiles, activeProfile]);

  const myEditableProjects = useMemo(() => {
    if (!currentUser) return activeProfileProjects;
    const isEditingFounder = (myEditableProfile.id || 'main') === 'main';
    if (isEditingFounder) {
      return allProjects.filter(
        (p) =>
          p.ownerUid === 'seed-owner' ||
          p.ownerUid === currentUser.uid ||
          DEFAULT_PORTFOLIO_PROJECTS.some((dp) => dp.id === p.id)
      );
    }
    return allProjects.filter((p) => p.ownerUid === currentUser.uid);
  }, [currentUser, myEditableProfile, allProjects, activeProfileProjects]);

  const handleSaveProfile = async (updated: PortfolioProfileData) => {
    if (!currentUser) return;
    const targetDocId = isSuperAdmin ? 'main' : currentUser.uid;
    const profileRef = doc(db, 'portfolio_profile', targetDocId);
    const snap = await getDoc(profileRef);
    const payload = {
      username:
        (updated.username || '').trim() ||
        (isSuperAdmin ? 'nilxrl7' : `dev_${currentUser.uid.slice(0, 5)}`),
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
      setSelectedProfileId(targetDocId);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `portfolio_profile/${targetDocId}`
      );
    }
  };

  const handleSaveProject = async (
    project: PortfolioProjectData,
    isNew: boolean
  ) => {
    if (!currentUser) return;
    if (isSuperAdmin && !hasLoadedCloudProjects) {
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
    if (isSuperAdmin && !hasLoadedCloudProjects) {
      await seedDefaultProjectsToFirestore(currentUser.uid);
    }
    const projRef = doc(db, 'projects', projectId);
    try {
      const snap = await getDoc(projRef);
      if (snap.exists()) {
        await deleteDoc(projRef);
      } else {
        setAllProjects((prev) => prev.filter((p) => p.id !== projectId));
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `projects/${projectId}`
      );
    }
  };

  const handleRestoreDefaults = async () => {
    if (!currentUser || !isSuperAdmin) return;
    await seedDefaultProjectsToFirestore(currentUser.uid, true);
  };

  const filteredProjects = useMemo(() => {
    return activeProfileProjects.filter((proj) => {
      if (selectedCategory === 'all') return true;
      if (selectedCategory === 'apk_only') {
        return Boolean(
          proj.apkDownloadUrl && proj.apkDownloadUrl.trim().length > 0
        );
      }
      return proj.category === selectedCategory;
    });
  }, [activeProfileProjects, selectedCategory]);

  const handleShareProfile = () => {
    const handle = activeProfile.username || 'nilxrl7';
    const shareUrl =
      (activeProfile.id || 'main') === 'main'
        ? window.location.origin
        : `${window.location.origin}/?dev=${encodeURIComponent(handle)}`;
    navigator.clipboard?.writeText(shareUrl);
    setCopiedProfileLink(true);
    setTimeout(() => setCopiedProfileLink(false), 2500);
  };

  const handleDirectDownloadCV = () => {
    const cv = activeProfile.cvUrl || '';
    if (
      cv &&
      cv !== '#descargar-cv' &&
      (cv.startsWith('data:application/pdf') || cv.startsWith('data:image/'))
    ) {
      const ext = cv.startsWith('data:application/pdf') ? 'pdf' : 'png';
      const cleanName = (activeProfile.fullName || 'Developer')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      const link = document.createElement('a');
      link.href = cv;
      link.download = `CV-${cleanName}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
    if (cv && (cv.startsWith('http://') || cv.startsWith('https://'))) {
      window.open(cv, '_blank', 'noopener,noreferrer');
      return;
    }
    // Otherwise open interactive CV preview modal so user can view & print/download PDF
    setIsCVPreviewOpen(true);
  };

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
      {/* 1. TOP PLATFORM BAR: </I'm.Dev> MULTI-DEVELOPER PORTFOLIO PLATFORM */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#000000]/85 backdrop-blur-xl border-b border-neutral-200 dark:border-neutral-900">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 py-3">
          {/* Left: </I'm.Dev> Brand Identity */}
          <a
            href="#inicio"
            onClick={() => setSelectedProfileId('main')}
            className="flex items-center gap-3 group min-w-0"
          >
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-neutral-300 dark:border-neutral-800 bg-black shrink-0 shadow-sm flex items-center justify-center">
              <img
                src={nilDevLogoImg}
                alt="</I'm.Dev> Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-sm font-extrabold tracking-tight text-black dark:text-white">
                  &lt;/I&apos;m.Dev&gt;
                </span>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[10px] font-mono text-neutral-500">
                  Developer Network
                </span>
              </div>
              <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 truncate">
                @{activeProfile.username || 'nilxrl7'} · {activeProfileProjects.length} proyectos
              </p>
            </div>
          </a>

          {/* Center: Community Developer Switcher (if multiple devs exist) or Quick Nav */}
          <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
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
              Proyectos ({activeProfileProjects.length})
            </a>
            <button
              type="button"
              onClick={() => setIsCVPreviewOpen(true)}
              className="hover:text-black dark:hover:text-white transition-colors cursor-pointer"
            >
              Currículum (CV)
            </button>
          </nav>

          {/* Right: PWA Install + Theme Toggle + Create My Profile / Panel */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="navbar" />

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-full border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white transition-colors"
              aria-label={
                theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
              }
              title={theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro OLED'}
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={() => {
                  setProjectToEditInAdmin(null);
                  setAdminInitialTab('profile');
                  setIsAdminModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 transition-colors whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Mi Panel I&apos;m.Dev</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setProjectToEditInAdmin(null);
                  setAdminInitialTab('profile');
                  setIsAdminModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-black dark:text-white transition-colors whitespace-nowrap"
                title="Crea tu propio perfil de portafolio en I'm.Dev"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Crear mi Perfil</span>
              </button>
            )}
          </div>
        </div>

        {/* Multi-Developer Switcher Strip (shows when more than 1 developer profile exists or user is signed in) */}
        {(allProfiles.length > 1 || (currentUser && !isSuperAdmin)) && (
          <div className="border-t border-neutral-200 dark:border-neutral-900 bg-neutral-50/80 dark:bg-[#050505]/80 px-4 sm:px-6 py-2">
            <div className="max-w-5xl mx-auto flex items-center gap-2 overflow-x-auto text-xs">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-neutral-500 shrink-0 mr-1">
                <Users className="w-3.5 h-3.5" />
                <span>Comunidad I&apos;m.Dev:</span>
              </span>
              {allProfiles.map((devProf) => {
                const profId = devProf.id || 'main';
                const isSelected = profId === (activeProfile.id || 'main');
                return (
                  <button
                    key={profId}
                    type="button"
                    onClick={() => setSelectedProfileId(profId)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors shrink-0 ${
                      isSelected
                        ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                        : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-800 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    <span>{devProf.fullName}</span>
                    <span className="opacity-70 font-mono text-[10px]">
                      @{devProf.username || (profId === 'main' ? 'nilxrl7' : 'dev')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      <main
        id="inicio"
        className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-12"
      >
        {/* 2. SOCIAL NETWORK PROFILE HEADER:
            - Foto de portada al fondo
            - Foto de perfil al canto + Nombre AL COSTADO de la foto
            - Biografía + Redes de contacto reales y botones de CV ABAJO */}
        <section className="rounded-3xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-sm">
          {/* Background Cover Photo ("Foto de portada al fondo") */}
          <div className="relative h-44 sm:h-60 md:h-68 w-full bg-neutral-200 dark:bg-neutral-900 overflow-hidden">
            {activeProfile.coverUrl ? (
              <ResilientImage
                src={activeProfile.coverUrl}
                alt="Portada de perfil"
                fallbackTitle={activeProfile.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-neutral-200 via-neutral-100 to-neutral-300 dark:from-neutral-900 dark:via-[#050505] dark:to-neutral-950" />
            )}

            {/* Bottom gradient so avatar & side name contrast cleanly */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent pointer-events-none" />

            {/* Top-Right Cover Badge / Edit Cover Button */}
            <div className="absolute top-3.5 right-3.5 flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-black/75 text-white backdrop-blur-md border border-white/15 text-[11px] font-mono">
                {(activeProfile.id || 'main') === 'main'
                  ? 'Fundador de </I\'m.Dev>'
                  : activeProfile.availabilityLabel || 'Developer Profile'}
              </span>

              {canEditActiveProfile && (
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
            {/* AVATAR AL CANTO + NOMBRE Y ESPECIALIDAD AL COSTADO DE LA FOTO */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 mb-5 relative z-10">
              <div className="flex flex-row items-end sm:items-center gap-4 sm:gap-6">
                {/* Foto de Perfil Al Canto */}
                <div className="relative shrink-0">
                  <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full overflow-hidden border-4 border-white dark:border-[#0A0A0A] bg-neutral-200 dark:bg-[#000000] shadow-xl">
                    <ResilientImage
                      src={activeProfile.avatarUrl}
                      alt={activeProfile.fullName}
                      fallbackTitle={activeProfile.fullName}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {canEditActiveProfile && (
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

                {/* Nombre AL COSTADO de la Foto de Perfil */}
                <div className="pt-10 sm:pt-12 space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-black dark:text-white tracking-tight">
                      {activeProfile.fullName}
                    </h1>
                    <BadgeCheck
                      className="w-5 h-5 sm:w-6 sm:h-6 text-black dark:text-white shrink-0"
                      aria-label="Perfil Verificado en I'm.Dev"
                    />
                  </div>

                  <p className="text-xs sm:text-sm font-mono text-neutral-500 dark:text-neutral-400">
                    @{activeProfile.username || 'nilxrl7'} · {activeProfile.careerTitle}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400 pt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-black dark:text-white" />
                      <span>{activeProfile.location}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FolderGit2 className="w-3.5 h-3.5 text-black dark:text-white" />
                      <span>
                        <strong className="text-black dark:text-white font-semibold">
                          {activeProfileProjects.length}
                        </strong>{' '}
                        Proyectos
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Edit / Share button on top right of profile body */}
              <div className="flex items-center gap-2 self-start sm:self-end">
                <button
                  type="button"
                  onClick={handleShareProfile}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-neutral-200/70 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                  title="Copiar link de este perfil"
                >
                  {copiedProfileLink ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Link Copiado</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Compartir</span>
                    </>
                  )}
                </button>

                {canEditActiveProfile && (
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
                    <span>Editar Perfil / CV</span>
                  </button>
                )}
              </div>
            </div>

            {/* Bio & Stack */}
            <div className="space-y-3 pt-1">
              <p className="text-sm sm:text-[15px] text-neutral-700 dark:text-neutral-300 leading-relaxed max-w-3xl">
                {activeProfile.bio}
              </p>

              {activeProfile.specialties && (
                <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <Sparkles className="w-3.5 h-3.5 text-black dark:text-white shrink-0" />
                  <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-300">
                    {activeProfile.specialties}
                  </span>
                </div>
              )}
            </div>

            {/* ABAJO: REDES DE CONTACTO CON ICONOS REALES + VISTA PREVIA CV & DESCARGAR CV */}
            <div className="mt-6 pt-5 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
              {/* Left Group: Official Brand Social & Contact Icons */}
              <div className="flex flex-wrap items-center gap-2.5">
                {activeProfile.githubUrl && (
                  <a
                    href={activeProfile.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                  >
                    <GitHubBrandIcon className="w-4 h-4 shrink-0" />
                    <span>GitHub</span>
                  </a>
                )}

                {activeProfile.whatsappUrl && (
                  <a
                    href={activeProfile.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                  >
                    <WhatsAppBrandIcon className="w-4 h-4 shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                )}

                {activeProfile.linkedinUrl && (
                  <a
                    href={activeProfile.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                  >
                    <LinkedInBrandIcon className="w-4 h-4 shrink-0" />
                    <span>LinkedIn</span>
                  </a>
                )}

                {activeProfile.publicEmail && (
                  <a
                    href={`mailto:${activeProfile.publicEmail}`}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                  >
                    <EmailBrandIcon className="w-4 h-4 shrink-0" />
                    <span>Email</span>
                  </a>
                )}
              </div>

              {/* Right Group: Interactive CV Preview & Direct CV Download */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCVPreviewOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                >
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>Vista Previa CV</span>
                </button>

                <button
                  type="button"
                  onClick={handleDirectDownloadCV}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold transition-colors shadow-sm"
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>Descargar CV</span>
                </button>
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
                {
                  id: 'all',
                  label: `Proyectos de ${activeProfile.fullName.split(' ')[0]} (${activeProfileProjects.length})`,
                },
                { id: 'apk_only', label: 'Apps con APK' },
                { id: 'streaming_mobile', label: 'Flutter Mobile' },
                { id: 'realtime_chat', label: 'IA & Chat' },
                { id: 'biometric_ai', label: 'Full-Stack' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setSelectedCategory(
                      tab.id as 'all' | ProjectCategory | 'apk_only'
                    )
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

            {canEditActiveProfile && (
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
          {filteredProjects.length === 0 ? (
            <div className="p-12 rounded-3xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 text-center space-y-4">
              <FolderGit2 className="w-10 h-10 mx-auto text-neutral-400" />
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-black dark:text-white">
                  Aún no hay proyectos en esta categoría
                </h3>
                <p className="text-xs text-neutral-500">
                  {canEditActiveProfile
                    ? 'Abre tu Panel de Developer para publicar tu primer proyecto con capturas y links.'
                    : 'Este developer aún no ha publicado proyectos en esta categoría.'}
                </p>
              </div>
              {canEditActiveProfile && (
                <button
                  type="button"
                  onClick={() => {
                    setProjectToEditInAdmin(null);
                    setAdminInitialTab('projects');
                    setIsAdminModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Publicar Proyecto</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredProjects.map((project) => {
                const hasApk = Boolean(
                  project.apkDownloadUrl &&
                    project.apkDownloadUrl.trim().length > 0
                );
                const hasWeb = Boolean(
                  project.webUrl && project.webUrl.trim().length > 0
                );
                const projectPhotos = [
                  project.imageUrl,
                  ...(project.screenshots || []).filter(
                    (s) => s !== project.imageUrl
                  ),
                ].filter((u) => typeof u === 'string' && u.trim().length > 0);

                return (
                  <article
                    key={project.id}
                    onClick={() => setActiveLightboxProject(project)}
                    className="group cursor-pointer rounded-3xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 hover:border-black dark:hover:border-white transition-colors overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      {/* PROMINENT PROJECT NAME HEADER AT TOP OF CARD */}
                      <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full overflow-hidden border border-neutral-300 dark:border-neutral-700 bg-neutral-200 dark:bg-neutral-900 shrink-0">
                            <ResilientImage
                              src={activeProfile.avatarUrl}
                              alt={activeProfile.fullName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-display text-base sm:text-lg font-bold text-black dark:text-white truncate">
                              {project.title}
                            </h3>
                            <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 truncate">
                              {project.platformType}
                              {project.apkVersion
                                ? ` · ${project.apkVersion}`
                                : ''}
                              {project.apkSizeMb
                                ? ` · ${project.apkSizeMb}`
                                : ''}
                            </p>
                          </div>
                        </div>

                        {canEditActiveProfile ? (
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
          )}
        </section>

        {/* 4. COMPACT 3-PILLAR SPECIALTIES & JOIN I'M.DEV BANNER */}
        <section id="especialidad" className="space-y-6 scroll-mt-20">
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

          {/* Join I'm.Dev Banner for Visitors */}
          {!currentUser && (
            <div className="p-6 sm:p-7 rounded-3xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-black dark:text-white">
                    &lt;/I&apos;m.Dev&gt;
                  </span>
                  <span className="text-xs text-neutral-500">· Plataforma para Developers</span>
                </div>
                <h3 className="font-display text-base sm:text-lg font-bold text-black dark:text-white">
                  ¿Eres desarrollador? Crea tu propio perfil portafolio gratis
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Personaliza tu foto, portada, biografía, sube las capturas de tus apps, enlaces APK/Web y tu CV con vista previa.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setProjectToEditInAdmin(null);
                  setAdminInitialTab('profile');
                  setIsAdminModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold transition-colors shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>Crear mi Perfil en I&apos;m.Dev</span>
              </button>
            </div>
          )}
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
              © {new Date().getFullYear()} &lt;/I&apos;m.Dev&gt; · Creado por Nilo Rosales (@nilxrl7)
            </p>
            <button
              type="button"
              onClick={() => {
                setProjectToEditInAdmin(null);
                setAdminInitialTab('projects');
                setIsAdminModalOpen(true);
              }}
              className="p-2 rounded-lg text-neutral-400 dark:text-neutral-700 hover:text-black dark:hover:text-white active:scale-95 transition-all"
              aria-label="Panel de Developer"
              title="Abrir Panel I'm.Dev"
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
            <button
              type="button"
              onClick={() => setIsCVPreviewOpen(true)}
              className="hover:text-black dark:hover:text-white transition-colors cursor-pointer"
            >
              Vista Previa CV
            </button>
          </div>
        </div>
      </footer>

      {/* FLOATING BAR WHEN LOGGED IN */}
      {currentUser && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/95 dark:bg-[#0A0A0A]/95 border border-neutral-300 dark:border-neutral-700 shadow-2xl backdrop-blur-md">
          <span className="text-xs font-mono text-black dark:text-white">
            {isSuperAdmin ? 'Fundador I\'m.Dev' : 'Mi Cuenta I\'m.Dev'}
          </span>
          <button
            type="button"
            onClick={() => {
              setProjectToEditInAdmin(null);
              setAdminInitialTab('projects');
              setIsAdminModalOpen(true);
            }}
            className="px-3.5 py-1 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors"
          >
            Editar Perfil / CV / Proyectos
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
        isAdmin={canEditActiveProfile}
        onEditProject={(proj) => {
          setProjectToEditInAdmin(proj);
          setAdminInitialTab('projects');
          setIsAdminModalOpen(true);
        }}
      />

      {/* INTERACTIVE CV LIVE PREVIEW & DOWNLOAD MODAL */}
      <CVPreviewModal
        isOpen={isCVPreviewOpen}
        onClose={() => setIsCVPreviewOpen(false)}
        profile={activeProfile}
        projects={activeProfileProjects}
        canEdit={canEditActiveProfile}
        onOpenEditCV={() => {
          setProjectToEditInAdmin(null);
          setAdminInitialTab('profile');
          setIsAdminModalOpen(true);
        }}
      />

      {/* DEVELOPER & OWNER ADMIN PANEL MODAL */}
      <AdminDashboardModal
        isOpen={isAdminModalOpen}
        onClose={() => {
          setIsAdminModalOpen(false);
          setProjectToEditInAdmin(null);
        }}
        currentUser={currentUser}
        isAdmin={isSuperAdmin}
        profile={myEditableProfile}
        projects={myEditableProjects}
        initialEditProject={projectToEditInAdmin}
        initialActiveTab={adminInitialTab}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onSaveProfile={handleSaveProfile}
        onSaveProject={handleSaveProject}
        onDeleteProject={handleDeleteProject}
        onRestoreDefaultProjects={handleRestoreDefaults}
        onOpenCVPreview={() => {
          setIsAdminModalOpen(false);
          setIsCVPreviewOpen(true);
        }}
      />

      {/* PWA OFFLINE STATUS BANNER */}
      <OfflineIndicator />
    </div>
  );
}
