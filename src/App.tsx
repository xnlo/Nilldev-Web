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
  QOMERY_DEFAULT_PHOTOS,
  NILLINK_DEFAULT_PHOTOS,
  DROOV_DEFAULT_PHOTOS,
  zynlo404BannerSvg,
  asistencia404BannerSvg,
  CANONICAL_PROJECT_ORDER,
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
import nilDevLogoImg from './assets/images/nill_dev_app_icon_1796070246536.jpg';

const PROFILE_CACHE_KEY = 'nil_dev_profiles_cache_v8';
const PROJECTS_CACHE_KEY = 'nil_dev_projects_cache_v8';

function stripParentheses(text: string): string {
  return text
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
}

function loadCachedProfiles(): { profiles: PortfolioProfileData[]; hasCache: boolean } {
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return {
          profiles: parsed.map((p: PortfolioProfileData) => ({
            ...p,
            careerTitle: stripParentheses(p.careerTitle || ''),
            bio: stripParentheses(p.bio || ''),
            specialties: stripParentheses(p.specialties || ''),
          })),
          hasCache: true,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { profiles: [DEFAULT_PORTFOLIO_PROFILE], hasCache: false };
}

function loadCachedProjects(): PortfolioProjectData[] {
  try {
    const raw = localStorage.getItem(PROJECTS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PORTFOLIO_PROJECTS;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [, setAuthReady] = useState(false);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('nilo_portfolio_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage errors
    }
    return 'dark';
  });

  // Load cached profile & projects synchronously on frame 0 so custom avatar/cover appear immediately without flashing default images
  const initialProfileState = useMemo(() => loadCachedProfiles(), []);
  const [allProfiles, setAllProfiles] = useState<PortfolioProfileData[]>(
    initialProfileState.profiles
  );
  const [isProfileHydrated, setIsProfileHydrated] = useState<boolean>(
    initialProfileState.hasCache
  );
  const [selectedProfileId, setSelectedProfileId] = useState<string>('main');
  const [allProjects, setAllProjects] = useState<PortfolioProjectData[]>(() =>
    loadCachedProjects()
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
    currentUser && isAuthorizedAdminEmail(currentUser.email)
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

  // Bootstrap logged-in user (Strictly Nill.Dev Owner Only)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user && !isAuthorizedAdminEmail(user.email)) {
        // Block any non-owner account immediately
        await signOut(auth);
        setCurrentUser(null);
        setAuthReady(true);
        return;
      }

      setCurrentUser(user);
      setAuthReady(true);

      if (!user) return;

      const isFounder = isAuthorizedAdminEmail(user.email);

      if (isFounder) {
        try {
          if (user.emailVerified) {
            const adminRef = doc(db, 'admins', user.uid);
            const adminSnap = await getDoc(adminRef);
            if (!adminSnap.exists()) {
              await setDoc(adminRef, {
                uid: user.uid,
                role: 'owner',
                createdAt: serverTimestamp(),
              });
            }
          }

          const profileRef = doc(db, 'portfolio_profile', 'main');
          const profileSnap = await getDoc(profileRef);
          if (!profileSnap.exists()) {
            const { id: _unusedId, ...profileData } = DEFAULT_PORTFOLIO_PROFILE;
            await setDoc(profileRef, {
              ...profileData,
              username: 'NillDev',
              ownerUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn('Founder bootstrap notice:', err);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // Listen immediately to public developer profiles (no authReady wait so custom avatar/cover load at 0ms)
  useEffect(() => {
    const fallbackTimer = window.setTimeout(() => {
      setIsProfileHydrated(true);
    }, 1200);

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
            const rawUsername = data.username || 'NillDev';
            const cleanUsername =
              rawUsername.toLowerCase() === 'nilxrl7' ? 'NillDev' : rawUsername;
            loadedProfiles.unshift({
              id: 'main',
              username: cleanUsername,
              fullName: data.fullName || DEFAULT_PORTFOLIO_PROFILE.fullName,
              careerTitle: stripParentheses(
                (
                  data.careerTitle || DEFAULT_PORTFOLIO_PROFILE.careerTitle
                ).replace(/nilxrl7/gi, 'Nill.Dev')
              ),
              roleHeadline:
                data.roleHeadline || DEFAULT_PORTFOLIO_PROFILE.roleHeadline,
              bio: stripParentheses(
                (data.bio || DEFAULT_PORTFOLIO_PROFILE.bio)
                  .replace(/NilView|NiTuv/gi, 'Nituv')
                  .replace(/nilxrl7/gi, 'Nill.Dev')
              ),
              avatarUrl:
                !data.avatarUrl || data.avatarUrl.includes('nil_dev_pwa_logo')
                  ? DEFAULT_PORTFOLIO_PROFILE.avatarUrl
                  : data.avatarUrl,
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
              specialties: stripParentheses(
                data.specialties || DEFAULT_PORTFOLIO_PROFILE.specialties
              ),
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
        setIsProfileHydrated(true);
        window.clearTimeout(fallbackTimer);
        try {
          localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(loadedProfiles));
        } catch {
          // ignore quota errors
        }
      },
      (error) => {
        console.debug('Profiles listener fallback:', error.message);
        setIsProfileHydrated(true);
      }
    );
    return () => {
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, []);

  // Listen immediately to public projects (no authReady wait)
  useEffect(() => {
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
            let title = d.title || '';
            let shortSummary = d.shortSummary || '';
            let description = d.description || '';
            let imageUrl = d.imageUrl;
            let screenshots = d.screenshots || [];
            let webUrl = d.webUrl;
            let apkDownloadUrl = d.apkDownloadUrl;
            let apkVersion = d.apkVersion;
            let apkSizeMb = d.apkSizeMb;

            let clientOrRole = (d.clientOrRole || '').replace(
              /\(?nilxrl7\)?/gi,
              '(Nill.Dev)'
            );

            title = title.replace(/NilView|NiTuv/gi, 'Nituv');
            shortSummary = shortSummary.replace(/NilView|NiTuv/gi, 'Nituv');
            description = description.replace(/NilView|NiTuv/gi, 'Nituv');

            if (docSnap.id === 'nilview-streaming-flutter') {
              if (!webUrl || webUrl === 'https://nilview.lat') {
                webUrl = 'https://nilview.vercel.app';
              }
              if (
                !apkDownloadUrl ||
                apkDownloadUrl === 'https://nilview.lat' ||
                apkDownloadUrl === 'https://nilview.vercel.app' ||
                apkDownloadUrl.includes('releases.nilorosales.dev')
              ) {
                apkDownloadUrl =
                  'https://github.com/xnlo/Nituv-Downloads/releases/download/v3.2.3/Nituv_v3.2.3.apk';
                apkVersion = 'v3.2.3';
              }
              imageUrl = NILVIEW_DEFAULT_PHOTOS[0];
              screenshots = NILVIEW_DEFAULT_PHOTOS.slice(1);
            }

            if (docSnap.id === 'qomery-digital-commerce') {
              if (!webUrl) {
                webUrl = 'https://qomery.com';
              }
              imageUrl = QOMERY_DEFAULT_PHOTOS[0];
              screenshots = QOMERY_DEFAULT_PHOTOS.slice(1);
            }

            if (docSnap.id === 'nillink-realtime-messenger') {
              if (!webUrl || webUrl === 'https://nillink.nilorosales.dev') {
                webUrl = 'https://nillink.vercel.app';
              }
              imageUrl = NILLINK_DEFAULT_PHOTOS[0];
              screenshots = NILLINK_DEFAULT_PHOTOS.slice(1);
            }

            if (docSnap.id === 'droov-media-downloader') {
              if (!webUrl) {
                webUrl = 'https://droovx.web.app';
              }
              imageUrl = DROOV_DEFAULT_PHOTOS[0];
              screenshots = DROOV_DEFAULT_PHOTOS.slice(1);
            }

            if (docSnap.id === 'zynlo-social-cinema') {
              imageUrl = zynlo404BannerSvg;
              screenshots = [];
              webUrl = '';
              apkDownloadUrl = '';
              apkVersion = '404 · Fuera de línea';
              apkSizeMb = 'No desplegado';
            }

            if (docSnap.id === 'control-asistencia-docente-ia') {
              imageUrl = asistencia404BannerSvg;
              screenshots = [];
              webUrl = '';
              apkDownloadUrl = '';
              apkVersion = '404 · Fuera de línea';
              apkSizeMb = 'No desplegado';
            }

            const canonicalOrder = CANONICAL_PROJECT_ORDER[docSnap.id];
            const displayOrder =
              canonicalOrder !== undefined ? canonicalOrder : d.displayOrder || 99;

            return {
              ...d,
              id: docSnap.id,
              title,
              shortSummary,
              description,
              clientOrRole,
              imageUrl,
              screenshots,
              webUrl,
              apkDownloadUrl,
              apkVersion,
              apkSizeMb,
              displayOrder,
            };
          });

          // Ensure all canonical default projects (like Qomery and Droov) are present even if Firestore was seeded earlier
          for (const defProj of DEFAULT_PORTFOLIO_PROJECTS) {
            if (!loaded.some((p) => p.id === defProj.id)) {
              loaded.push(defProj);
            }
          }

          loaded.sort(
            (a, b) => (a.displayOrder || 99) - (b.displayOrder || 99)
          );
          setAllProjects(loaded);
          setHasLoadedCloudProjects(true);
          try {
            localStorage.setItem(PROJECTS_CACHE_KEY, JSON.stringify(loaded));
          } catch {
            // ignore quota errors
          }
        } else if (hasLoadedCloudProjects) {
          setAllProjects([]);
        }
      },
      (error) => {
        console.debug('Projects listener notice:', error.message);
      }
    );
    return () => unsubscribe();
  }, [hasLoadedCloudProjects]);

  const seedDefaultProjectsToFirestore = async (
    uid: string,
    forceOverwrite = false
  ) => {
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
        if (!isAuthorizedAdminEmail(result.user.email)) {
          await signOut(auth);
          setCurrentUser(null);
          throw new Error(
            'Acceso denegado: Esta cuenta no está autorizada como propietaria de Nill.Dev.'
          );
        }
        setSelectedProfileId('main');
        if (result.user.emailVerified) {
          await seedDefaultProjectsToFirestore(result.user.uid);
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
    const payload = {
      username:
        (updated.username || '').trim() ||
        (isSuperAdmin ? 'NillDev' : `dev_${currentUser.uid.slice(0, 5)}`),
      fullName: updated.fullName || DEFAULT_PORTFOLIO_PROFILE.fullName,
      careerTitle:
        updated.careerTitle || DEFAULT_PORTFOLIO_PROFILE.careerTitle,
      roleHeadline:
        updated.roleHeadline || DEFAULT_PORTFOLIO_PROFILE.roleHeadline,
      bio: updated.bio || DEFAULT_PORTFOLIO_PROFILE.bio,
      avatarUrl: updated.avatarUrl || DEFAULT_PORTFOLIO_PROFILE.avatarUrl,
      coverUrl: updated.coverUrl || '',
      location: updated.location || DEFAULT_PORTFOLIO_PROFILE.location,
      availabilityLabel:
        updated.availabilityLabel ||
        DEFAULT_PORTFOLIO_PROFILE.availabilityLabel,
      publicEmail:
        updated.publicEmail || DEFAULT_PORTFOLIO_PROFILE.publicEmail,
      githubUrl: updated.githubUrl ?? DEFAULT_PORTFOLIO_PROFILE.githubUrl,
      linkedinUrl:
        updated.linkedinUrl ?? DEFAULT_PORTFOLIO_PROFILE.linkedinUrl,
      whatsappUrl:
        updated.whatsappUrl ?? DEFAULT_PORTFOLIO_PROFILE.whatsappUrl,
      cvUrl: updated.cvUrl || '#descargar-cv',
      specialties:
        updated.specialties || DEFAULT_PORTFOLIO_PROFILE.specialties,
      isPublic: true,
      ownerUid: currentUser.uid,
    };

    // Optimistically update local profile state and localStorage immediately so the user sees their new photo/cover at 0ms
    const optimisticProfile: PortfolioProfileData = {
      id: targetDocId,
      ...payload,
    };
    setAllProfiles((prev) => {
      const exists = prev.some((p) => (p.id || 'main') === targetDocId);
      const next = exists
        ? prev.map((p) =>
            (p.id || 'main') === targetDocId ? optimisticProfile : p
          )
        : [optimisticProfile, ...prev];
      try {
        localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    setSelectedProfileId(targetDocId);

    try {
      let existingCreatedAt: unknown = null;
      try {
        const snap = await getDoc(profileRef);
        if (snap.exists() && snap.data()?.createdAt) {
          existingCreatedAt = snap.data()?.createdAt;
        }
      } catch {
        // proceed with serverTimestamp() if getDoc fails
      }

      await setDoc(profileRef, {
        ...payload,
        createdAt: existingCreatedAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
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
    const handle = activeProfile.username || 'NillDev';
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
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-white dark:bg-[#000000] text-black dark:text-white transition-colors duration-200">
      {/* 1. TOP BAR: </Nill.Dev> PERSONAL PORTFOLIO */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#000000]/85 backdrop-blur-xl border-b border-neutral-200 dark:border-neutral-900">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3">
          {/* Left: </Nill.Dev> Brand Identity */}
          <a
            href="#inicio"
            onClick={() => setSelectedProfileId('main')}
            className="flex items-center gap-3 group min-w-0"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden border border-neutral-300 dark:border-neutral-800 bg-black shrink-0 shadow-sm flex items-center justify-center">
              <img
                src={nilDevLogoImg}
                alt="</Nill.Dev> Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-sm font-extrabold tracking-tight text-black dark:text-white">
                  &lt;/Nill.Dev&gt;
                </span>
                <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate">
                  · {activeProfile.fullName}
                </span>
              </div>
              <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 truncate">
                @{activeProfile.username || 'NillDev'} · {activeProfileProjects.length} proyectos
              </p>
            </div>
          </a>

          {/* Center: Quick Nav */}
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
              Proyectos ({activeProfileProjects.length})
            </a>
            <button
              type="button"
              onClick={() => setIsCVPreviewOpen(true)}
              className="hover:text-black dark:hover:text-white transition-colors cursor-pointer"
            >
              Ver CV
            </button>
          </nav>

          {/* Right: PWA Install + Theme Toggle + Admin Button (when logged in) */}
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

            {canEditActiveProfile && (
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
                <span>Panel Admin</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main
        id="inicio"
        className="relative max-w-5xl mx-auto px-2 sm:px-6 pt-2 sm:pt-4 pb-12 sm:pb-16 space-y-6 sm:space-y-12"
      >
        {/* 2. SOCIAL NETWORK PROFILE HEADER:
            - Foto de portada al fondo
            - Foto de perfil al canto (izquierda) y AL COSTADO JUSTO ABAJO DE LA FOTO DE PORTADA los iconos de redes y CV
            - EL NOMBRE ABAJO de la foto de perfil y la DESCRIPCIÓN ABAJO */}
        <section className="rounded-2xl sm:rounded-3xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-sm">
          {/* Background Cover Photo ("Foto de portada al fondo") */}
          <div className="relative h-44 sm:h-60 md:h-68 w-full bg-neutral-200 dark:bg-neutral-900 overflow-hidden">
            {!isProfileHydrated ? (
              <div className="w-full h-full animate-pulse bg-neutral-200 dark:bg-neutral-900" />
            ) : activeProfile.coverUrl ? (
              <ResilientImage
                src={activeProfile.coverUrl}
                alt="Portada de perfil"
                fallbackTitle={activeProfile.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-neutral-200 via-neutral-100 to-neutral-300 dark:from-neutral-900 dark:via-[#050505] dark:to-neutral-950" />
            )}

            {/* Subtle bottom gradient so avatar border contrasts cleanly */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

            {/* Top-Right Cover Badge / Edit Cover Button */}
            <div className="absolute top-3 right-3 sm:top-3.5 sm:right-3.5 flex items-center gap-2">
              <span className="px-2.5 sm:px-3 py-1 rounded-full bg-black/75 text-white backdrop-blur-md border border-white/15 text-[10px] sm:text-[11px] font-mono max-w-[230px] sm:max-w-none truncate">
                {activeProfile.availabilityLabel}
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
          <div className="px-3.5 sm:px-8 pb-5 sm:pb-7">
            {/* FILA 1: FOTO DE PERFIL AL CANTO (IZQUIERDA) + ICONOS DE REDES Y CONTACTO AL COSTADO JUSTO ABAJO DE LA FOTO DE PORTADA (DERECHA) */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3.5 sm:gap-4 -mt-14 sm:-mt-16 mb-4 sm:mb-5 relative z-10">
              {/* Foto de Perfil Al Canto */}
              <div className="relative inline-block self-start">
                <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden border-4 border-white dark:border-[#0A0A0A] bg-neutral-200 dark:bg-[#000000] shadow-xl">
                  {!isProfileHydrated ? (
                    <div className="w-full h-full animate-pulse bg-neutral-300 dark:bg-neutral-900" />
                  ) : (
                    <ResilientImage
                      src={activeProfile.avatarUrl}
                      alt={activeProfile.fullName}
                      fallbackTitle={activeProfile.fullName}
                      className="w-full h-full object-cover"
                    />
                  )}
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

              {/* Al costado justo abajo de la foto de portada: Iconos Reales de Redes/Contacto + CV */}
              <div className="flex flex-wrap items-center gap-2 sm:pt-16">
                {activeProfile.githubUrl && (
                  <a
                    href={activeProfile.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                    title="GitHub Oficial"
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
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                    title="WhatsApp Directo"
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
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                    title="LinkedIn Oficial"
                  >
                    <LinkedInBrandIcon className="w-4 h-4 shrink-0" />
                    <span>LinkedIn</span>
                  </a>
                )}

                {activeProfile.publicEmail && (
                  <a
                    href={`mailto:${activeProfile.publicEmail}`}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-semibold text-black dark:text-white transition-colors"
                    title={activeProfile.publicEmail}
                  >
                    <EmailBrandIcon className="w-4 h-4 shrink-0" />
                    <span>Email</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setIsCVPreviewOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold transition-colors shadow-sm"
                  title="Ver Currículum Vitae (incluye opción de descarga adentro)"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>Ver CV</span>
                </button>

                {canEditActiveProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setProjectToEditInAdmin(null);
                      setAdminInitialTab('profile');
                      setIsAdminModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-neutral-400 dark:border-neutral-700 text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-neutral-900 text-xs font-semibold transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar Perfil</span>
                  </button>
                )}
              </div>
            </div>

            {/* FILA 2: EL NOMBRE ABAJO DE MI FOTO DE PERFIL, Y DESCRIPCIÓN ABAJO */}
            <div className="space-y-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-black dark:text-white tracking-tight">
                    {activeProfile.fullName}
                  </h1>
                  <BadgeCheck
                    className="w-5 h-5 sm:w-6 sm:h-6 text-black dark:text-white shrink-0"
                    aria-label="Perfil Verificado"
                  />
                  <button
                    type="button"
                    onClick={handleShareProfile}
                    className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-200/70 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 text-xs font-medium text-neutral-600 dark:text-neutral-300 transition-colors"
                    title="Copiar link de perfil"
                  >
                    {copiedProfileLink ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Compartir</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[13px] sm:text-sm font-mono text-neutral-500 dark:text-neutral-400 mt-1">
                  @{activeProfile.username || 'NillDev'} · {activeProfile.careerTitle}
                </p>
              </div>

              {/* Descripción / Biografía abajo con fuente más grande y legible */}
              <p className="text-[15px] sm:text-base text-neutral-700 dark:text-neutral-200 leading-relaxed max-w-3xl">
                {activeProfile.bio}
              </p>

              {/* Metadata & Stack Row */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs sm:text-[13px] text-neutral-500 dark:text-neutral-400">
                <div className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-black dark:text-white" />
                  <span>{activeProfile.location}</span>
                </div>

                <div className="inline-flex items-center gap-1.5">
                  <FolderGit2 className="w-3.5 h-3.5 text-black dark:text-white" />
                  <span>
                    <strong className="text-black dark:text-white font-semibold">
                      {activeProfileProjects.length}
                    </strong>{' '}
                    Proyectos Publicados
                  </span>
                </div>

                <div className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-black dark:text-white" />
                  <span className="font-mono text-xs text-neutral-600 dark:text-neutral-300">
                    {activeProfile.specialties}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. BELOW PROFILE: PROJECTS FEED WITH EDITABLE NAMES & ANIMATED SCREENSHOT SLIDERS */}
        <section id="proyectos" className="space-y-5 sm:space-y-6 scroll-mt-20">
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
                  className={`px-4 py-2 text-xs sm:text-[13px] font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 ${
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

          {/* 2-Column Projects Feed Cards (Also 2-columns on Mobile with larger readable fonts) */}
          {filteredProjects.length === 0 ? (
            <div className="p-8 sm:p-12 rounded-2xl sm:rounded-3xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 text-center space-y-4">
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
            <div className="grid grid-cols-2 gap-2.5 sm:gap-6">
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
                    className="group cursor-pointer rounded-2xl sm:rounded-3xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 hover:border-black dark:hover:border-white transition-colors overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      {/* PROMINENT PROJECT NAME HEADER AT TOP OF CARD */}
                      <div className="px-2.5 sm:px-5 py-2.5 sm:py-4 flex items-start sm:items-center justify-between gap-2 sm:gap-3 border-b border-neutral-200 dark:border-neutral-800">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full overflow-hidden border border-neutral-300 dark:border-neutral-700 bg-neutral-200 dark:bg-neutral-900 shrink-0">
                            {isProfileHydrated && (
                              <ResilientImage
                                src={activeProfile.avatarUrl}
                                alt={activeProfile.fullName}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-display text-[13.5px] sm:text-lg font-bold text-black dark:text-white leading-tight line-clamp-2 sm:truncate">
                              {project.title}
                            </h3>
                            <p className="text-[11px] sm:text-xs font-mono text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                              {project.platformType}
                              {project.apkVersion
                                ? ` · ${project.apkVersion}`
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
                            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-neutral-200 dark:bg-neutral-900 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black text-[11px] sm:text-xs font-semibold transition-colors shrink-0"
                            title="Editar nombre, fotos o links de este proyecto"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span className="hidden sm:inline">Editar</span>
                          </button>
                        ) : (
                          <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-neutral-200/70 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 text-[11px] font-mono text-neutral-600 dark:text-neutral-400 shrink-0">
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
                      <div className="p-2.5 sm:p-6 space-y-2 sm:space-y-3">
                        <p className="text-[13px] sm:text-sm text-neutral-700 dark:text-neutral-200 leading-snug sm:leading-relaxed line-clamp-3">
                          {project.shortSummary}
                        </p>
                        <p className="text-[11px] sm:text-xs font-mono text-neutral-500 dark:text-neutral-400 line-clamp-1">
                          {project.techStack}
                        </p>
                      </div>
                    </div>

                    {/* Card Footer: Direct Download APK & Web Buttons */}
                    <div
                      className="px-2.5 sm:px-6 pb-3 sm:pb-5 pt-2 sm:pt-3 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-1.5 sm:gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {hasApk && (
                        <a
                          href={project.apkDownloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
                        >
                          <Download className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          <span>APK</span>
                        </a>
                      )}

                      {hasWeb && (
                        <a
                          href={project.webUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full font-semibold text-xs transition-colors whitespace-nowrap shrink-0 ${
                            hasApk
                              ? 'bg-neutral-200/80 text-black hover:bg-neutral-300 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800'
                              : 'bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200'
                          }`}
                        >
                          <Globe className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          <span>Web</span>
                          <ExternalLink className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                        </a>
                      )}

                      {!hasApk && !hasWeb && (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-neutral-200/60 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                          404 · Archivado
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => setActiveLightboxProject(project)}
                        className="ml-auto inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-neutral-200/60 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Ver más</span>
                        <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. COMPACT 3-PILLAR SPECIALTIES */}
        <section id="especialidad" className="space-y-4 sm:space-y-6 scroll-mt-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
            <div className="p-4 sm:p-5 rounded-2xl bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 space-y-2">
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
              © {new Date().getFullYear()} &lt;/Nill.Dev&gt; · {activeProfile.fullName} (@{activeProfile.username || 'NillDev'})
            </p>
            <button
              type="button"
              onClick={() => {
                setProjectToEditInAdmin(null);
                setAdminInitialTab('projects');
                setIsAdminModalOpen(true);
              }}
              className="p-2 rounded-lg text-neutral-400 dark:text-neutral-700 hover:text-black dark:hover:text-white active:scale-95 transition-all"
              aria-label="Panel Admin"
              title="Abrir Panel Admin Nill.Dev"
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
              Ver CV
            </button>
          </div>
        </div>
      </footer>

      {/* FLOATING ADMIN BAR WHEN LOGGED IN */}
      {canEditActiveProfile && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/95 dark:bg-[#0A0A0A]/95 border border-neutral-300 dark:border-neutral-700 shadow-2xl backdrop-blur-md">
          <span className="text-xs font-mono text-black dark:text-white">
            Admin &lt;/Nill.Dev&gt;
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
