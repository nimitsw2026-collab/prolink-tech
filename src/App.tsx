import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Info, Lock, X } from 'lucide-react';
import {
  User as FirebaseUser,
  getRedirectResult,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  increment,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { CustomerView } from './components/CustomerView';
import { Footer } from './components/Footer';
import { MobileBottomNav, MobileNavTab } from './components/MobileBottomNav';
import { Navbar } from './components/Navbar';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { NEW_CATEGORY_SAMPLE_TECHNICIANS } from './data/seed';
import { auth, db } from './firebase';
import {
  AdminAnalyticsSummary,
  getSavedCookieConsent,
  initFirebaseAnalytics,
  parseSiteStatsDocs,
  trackAppPageView,
  trackNearbyClick,
  trackPhoneClick,
  trackPhoneCopy,
  trackPostJobOpen,
  trackSearchFilter,
  trackTechView,
} from './utils/analytics';
import {
  ApprovalStatus,
  ChatRoom,
  ChatSenderRole,
  EscrowPayment,
  EscrowSettings,
  GeoPoint,
  JobApplication,
  JobPost,
  KycSubmission,
  MembershipBillingCycle,
  MembershipOrder,
  MilestoneFileRef,
  MilestoneRecord,
  PlatformPaymentSettings,
  Review,
  ReviewDirection,
  TechnicianLevel,
  TechnicianProfile,
  ToastMessage,
  TradeCategory,
  UserRole,
} from './types';
import {
  getCustomerSupportRoomId,
  getJobChatRoomId,
  getRoomUnreadCount,
  getTechSupportRoomId,
  notifyNewChatMessage,
} from './utils/chat';
import { calculateEscrowSplit } from './utils/escrow';
import { calculateMilestoneSplit, calculatePlatformFee } from './utils/milestones';
import type { ReviewModalTarget } from './components/ReviewModal';
import type { EscrowViewerRole } from './components/EscrowModal';
import type { MilestoneViewerRole } from './components/MilestoneModal';

// Code-split secondary views and modals to keep initial homepage bundle lean
const AdminView = lazy(() =>
  import('./components/AdminView').then((m) => ({ default: m.AdminView }))
);
const TechnicianView = lazy(() =>
  import('./components/TechnicianView').then((m) => ({ default: m.TechnicianView }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const PostJobModal = lazy(() =>
  import('./components/PostJobModal').then((m) => ({ default: m.PostJobModal }))
);
const JobApplicantsModal = lazy(() =>
  import('./components/JobApplicantsModal').then((m) => ({ default: m.JobApplicantsModal }))
);
const TechnicianDetailModal = lazy(() =>
  import('./components/TechnicianDetailModal').then((m) => ({ default: m.TechnicianDetailModal }))
);
const ReviewModal = lazy(() =>
  import('./components/ReviewModal').then((m) => ({ default: m.ReviewModal }))
);
const EscrowModal = lazy(() =>
  import('./components/EscrowModal').then((m) => ({ default: m.EscrowModal }))
);
const MilestoneModal = lazy(() =>
  import('./components/MilestoneModal').then((m) => ({ default: m.MilestoneModal }))
);
const ChatModal = lazy(() =>
  import('./components/ChatModal').then((m) => ({ default: m.ChatModal }))
);

const SAMPLES_PERSISTED_KEY = 'prolink_new_category_samples_persisted';
const MAX_BATCH_OPS = 450;
const FIRESTORE_IN_CHUNK_SIZE = 10;

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

const ADMIN_EMAIL = 'nimitsw2026@gmail.com';

const isAdminUser = (currentUser: FirebaseUser | null): boolean =>
  currentUser?.email?.trim().toLowerCase() === ADMIN_EMAIL ||
  (currentUser?.providerData?.some((p) => p.email?.trim().toLowerCase() === ADMIN_EMAIL) ?? false);

type PendingAction = null | 'postJob' | 'technicianProfile' | 'technicianJobs';

function sortByDateDesc<T extends { createdAt?: string; updatedAt?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aVal = a.createdAt || a.updatedAt || '';
    const bVal = b.createdAt || b.updatedAt || '';
    return bVal.localeCompare(aVal);
  });
}

export default function App() {
  const [activeRole, setActiveRole] = useState<UserRole>('customer');
  const [techDefaultTab, setTechDefaultTab] = useState<
    'profile' | 'jobs' | 'applied' | 'kyc' | 'upgrade'
  >('profile');
  const [mobileCustomerSection, setMobileCustomerSection] = useState<'home' | 'search'>('home');
  const [selectedCategory, setSelectedCategory] = useState<'all' | TradeCategory>('all');

  // Firebase Auth state
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const isAdmin = isAdminUser(user);

  // Real-time Firestore state
  const [technicians, setTechnicians] = useState<TechnicianProfile[]>([]);
  const [jobs, setJobs] = useState<JobPost[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [escrowPayments, setEscrowPayments] = useState<EscrowPayment[]>([]);
  const [escrowSettings, setEscrowSettings] = useState<EscrowSettings | null>(null);
  const [kycSubmissions, setKycSubmissions] = useState<KycSubmission[]>([]);
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [membershipOrders, setMembershipOrders] = useState<MembershipOrder[]>([]);
  const [platformPayment, setPlatformPayment] = useState<PlatformPaymentSettings | null>(null);
  const [chatRooms, setChatRooms] = useState<ChatRoom[]>([]);
  const [activeChatRoomId, setActiveChatRoomId] = useState<string | null>(null);
  const [chatInitialDraft, setChatInitialDraft] = useState('');
  const [totalViews, setTotalViews] = useState<number | null>(null);
  const [analyticsSummary, setAnalyticsSummary] = useState<AdminAnalyticsSummary | null>(null);
  const [cookieConsentAnswered, setCookieConsentAnswered] = useState<boolean>(() =>
    Boolean(getSavedCookieConsent())
  );
  const [activeTechId, setActiveTechId] = useState<string>('');
  const [loadingMap, setLoadingMap] = useState({
    technicians: true,
    jobs: true,
    applications: true,
  });
  const [listenerErrors, setListenerErrors] = useState<{
    technicians: string | null;
    jobs: string | null;
    applications: string | null;
  }>({
    technicians: null,
    jobs: null,
    applications: null,
  });
  const [samplesEverPersisted, setSamplesEverPersisted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SAMPLES_PERSISTED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const unsubApplicationsRef = useRef<(() => void) | null>(null);
  const inFlightRef = useRef<Set<string>>(new Set());
  const prevChatUnreadRef = useRef<Map<string, number>>(new Map());
  const didInitChatRef = useRef(false);
  const activeChatRoomIdRef = useRef<string | null>(null);
  activeChatRoomIdRef.current = activeChatRoomId;

  const dbError = listenerErrors.technicians || listenerErrors.jobs || listenerErrors.applications;

  const setCollectionError = (
    key: 'technicians' | 'jobs' | 'applications',
    message: string | null
  ) => {
    setListenerErrors((prev) => (prev[key] === message ? prev : { ...prev, [key]: message }));
  };

  const runWithLock = async <T,>(lockKey: string, task: () => Promise<T>): Promise<T | undefined> => {
    if (inFlightRef.current.has(lockKey)) return undefined;
    inFlightRef.current.add(lockKey);
    try {
      return await task();
    } finally {
      inFlightRef.current.delete(lockKey);
    }
  };

  const commitInBatches = async (
    operations: Array<(batch: ReturnType<typeof writeBatch>) => void>
  ): Promise<void> => {
    for (const group of chunkArray(operations, MAX_BATCH_OPS)) {
      const batch = writeBatch(db);
      group.forEach((op) => op(batch));
      await batch.commit();
    }
  };

  // Modals, location & notifications
  const [customerLocation, setCustomerLocation] = useState<GeoPoint | null>(() => {
    try {
      const saved = window.sessionStorage.getItem('prolink_customer_location');
      if (!saved) return null;
      const parsed = JSON.parse(saved) as GeoPoint;
      return typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number' ? parsed : null;
    } catch {
      return null;
    }
  });
  const [isPostJobOpen, setIsPostJobOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobPost | null>(null);
  const [selectedJobIdForApplicants, setSelectedJobIdForApplicants] = useState<string | null>(null);
  const [viewingTech, setViewingTech] = useState<TechnicianProfile | null>(null);
  const [reviewModalTarget, setReviewModalTarget] = useState<ReviewModalTarget | null>(null);
  const [escrowJobId, setEscrowJobId] = useState<string | null>(null);
  const [milestoneJobId, setMilestoneJobId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const handleChangeCustomerLocation = (loc: GeoPoint | null) => {
    setCustomerLocation(loc);
    try {
      if (loc) {
        window.sessionStorage.setItem('prolink_customer_location', JSON.stringify(loc));
      } else {
        window.sessionStorage.removeItem('prolink_customer_location');
      }
    } catch {
      // Ignore storage errors
    }
  };

  const selectedJobForApplicants = selectedJobIdForApplicants
    ? jobs.find((j) => j.id === selectedJobIdForApplicants) || null
    : null;
  const activeEscrowJob = escrowJobId ? jobs.find((j) => j.id === escrowJobId) || null : null;
  const activeEscrowRecord = escrowJobId
    ? escrowPayments.find((e) => e.jobId === escrowJobId) || null
    : null;
  const activeMilestoneJob = milestoneJobId
    ? jobs.find((j) => j.id === milestoneJobId) || null
    : null;
  const activeMilestoneRecord = milestoneJobId
    ? milestones.find((m) => m.jobId === milestoneJobId) || null
    : null;

  const isLoading = loadingMap.technicians || loadingMap.jobs || loadingMap.applications;

  const showToast = (text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `toast-${Date.now()}`;
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3500);
  };

  const openAuthPrompt = (reason: string | null = null, nextAction: PendingAction = null) => {
    setAuthReason(reason);
    setPendingAction(nextAction);
    setIsAuthOpen(true);
  };

  // Track Firebase Authentication state persistently across refreshes and handle redirect sign-in
  useEffect(() => {
    getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          showToast('เข้าสู่ระบบด้วย Google เรียบร้อยแล้ว');
        }
      })
      .catch((err) => {
        console.error('Google redirect sign-in error:', err);
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        if (code === 'auth/unauthorized-domain') {
          showToast(
            `โดเมน ${window.location.hostname} ยังไม่ได้เพิ่มใน Authorized domains ของ Firebase Authentication`,
            'warning'
          );
        } else {
          showToast(
            `ไม่สามารถเข้าสู่ระบบด้วย Google ได้${code ? ` (${code})` : ''} กรุณาลองใหม่อีกครั้ง`,
            'warning'
          );
        }
      });

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setApplications([]);
        setCollectionError('applications', null);
      }
      if (!isAdminUser(currentUser)) {
        setActiveRole((curr) => (curr === 'admin' ? 'customer' : curr));
      }
    });
    return () => unsubscribe();
  }, []);

  // Public real-time listeners for technicians and jobs
  useEffect(() => {
    const handleListenError = (collectionName: 'technicians' | 'jobs', err: unknown) => {
      console.error(`Firestore ${collectionName} listener error:`, err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      const message = err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้';
      // Do not show permission errors to unauthenticated visitors or raw errors during transient offline retries
      if (code === 'unavailable') {
        setCollectionError(
          collectionName,
          'ไม่สามารถเชื่อมต่อฐานข้อมูลได้ชั่วคราว กำลังพยายามเชื่อมต่อใหม่อัตโนมัติ...'
        );
      } else if (code !== 'permission-denied' || Boolean(auth.currentUser)) {
        setCollectionError(
          collectionName,
          `เกิดข้อผิดพลาดในการเชื่อมต่อ Firestore (${collectionName}): ${message}`
        );
      }
      setLoadingMap((prev) => ({ ...prev, [collectionName]: false }));
    };

    const sampleIds = new Set(NEW_CATEGORY_SAMPLE_TECHNICIANS.map((s) => s.id));
    const unsubTechnicians = onSnapshot(
      collection(db, 'technicians'),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as Omit<TechnicianProfile, 'id'>;
          return { ...data, id: docSnap.id };
        });
        if (rows.some((r) => sampleIds.has(r.id))) {
          setSamplesEverPersisted(true);
          try {
            window.localStorage.setItem(SAMPLES_PERSISTED_KEY, '1');
          } catch {
            // Ignore storage errors
          }
        }
        setTechnicians(sortByDateDesc(rows));
        setLoadingMap((prev) => ({ ...prev, technicians: false }));
        setCollectionError('technicians', null);
      },
      (err) => handleListenError('technicians', err)
    );

    const unsubJobs = onSnapshot(
      collection(db, 'jobs'),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as Omit<JobPost, 'id'>;
          return { ...data, id: docSnap.id };
        });
        setJobs(sortByDateDesc(rows));
        setLoadingMap((prev) => ({ ...prev, jobs: false }));
        setCollectionError('jobs', null);
      },
      (err) => handleListenError('jobs', err)
    );

    const unsubReviews = onSnapshot(
      collection(db, 'reviews'),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as Omit<Review, 'id'>;
          return { ...data, id: docSnap.id };
        });
        setReviews(sortByDateDesc(rows));
      },
      (err) => {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        // Ignore permission-denied gracefully if Firestore rules for "reviews" are not yet published
        if (code !== 'permission-denied') {
          console.error('Firestore reviews listener error:', err);
        }
        setReviews([]);
      }
    );

    const unsubGlobalStats = onSnapshot(
      doc(db, 'site_stats', 'global'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          setTotalViews(Number(data.totalViews) || 0);
        } else {
          setTotalViews(0);
        }
      },
      () => {
        // Ignore permission-denied gracefully before site_stats rules are published
        setTotalViews(null);
      }
    );

    return () => {
      unsubTechnicians();
      unsubJobs();
      unsubReviews();
      unsubGlobalStats();
    };
  }, []);

  // Initialize Firebase Analytics (if consented) and count 1 anonymous visit per session
  useEffect(() => {
    void initFirebaseAnalytics();
  }, []);

  useEffect(() => {
    if (!authReady) return;
    trackAppPageView(Boolean(user));
  }, [authReady, user?.uid]);

  // Listen to full site_stats only while Admin is viewing the Admin Dashboard
  useEffect(() => {
    if (!authReady || !isAdmin || activeRole !== 'admin') {
      return;
    }
    const unsubAllStats = onSnapshot(
      collection(db, 'site_stats'),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          data: docSnap.data() as Record<string, unknown>,
        }));
        setAnalyticsSummary(parseSiteStatsDocs(rows));
      },
      () => {
        setAnalyticsSummary(null);
      }
    );
    return () => unsubAllStats();
  }, [authReady, isAdmin, activeRole]);

  // Authenticated-only real-time listeners for escrow settings & role-scoped escrow payments
  useEffect(() => {
    if (!authReady || !user) {
      setEscrowPayments([]);
      setEscrowSettings(null);
      return;
    }

    const unsubSettings = onSnapshot(
      doc(db, 'escrow_settings', 'default'),
      (snap) => {
        if (snap.exists()) {
          setEscrowSettings(snap.data() as EscrowSettings);
        } else {
          setEscrowSettings(null);
        }
      },
      () => {
        setEscrowSettings(null);
      }
    );

    if (isAdmin) {
      const unsubAllEscrows = onSnapshot(
        collection(db, 'escrow_payments'),
        (snapshot) => {
          const rows = snapshot.docs.map((docSnap) => ({
            ...(docSnap.data() as Omit<EscrowPayment, 'id'>),
            id: docSnap.id,
          }));
          setEscrowPayments(sortByDateDesc(rows));
        },
        () => {
          setEscrowPayments([]);
        }
      );
      return () => {
        unsubSettings();
        unsubAllEscrows();
      };
    }

    const buckets = new Map<string, EscrowPayment[]>();
    const flushEscrows = () => {
      const merged = new Map<string, EscrowPayment>();
      buckets.forEach((list) => list.forEach((item) => merged.set(item.id, item)));
      setEscrowPayments(sortByDateDesc(Array.from(merged.values())));
    };

    const unsubAsCustomer = onSnapshot(
      query(collection(db, 'escrow_payments'), where('customerUid', '==', user.uid)),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => ({
          ...(docSnap.data() as Omit<EscrowPayment, 'id'>),
          id: docSnap.id,
        }));
        buckets.set('customer', rows);
        flushEscrows();
      },
      () => {
        buckets.delete('customer');
        flushEscrows();
      }
    );

    const unsubAsTech = onSnapshot(
      query(collection(db, 'escrow_payments'), where('technicianOwnerUid', '==', user.uid)),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => ({
          ...(docSnap.data() as Omit<EscrowPayment, 'id'>),
          id: docSnap.id,
        }));
        buckets.set('tech', rows);
        flushEscrows();
      },
      () => {
        buckets.delete('tech');
        flushEscrows();
      }
    );

    return () => {
      unsubSettings();
      unsubAsCustomer();
      unsubAsTech();
    };
  }, [authReady, user?.uid, isAdmin]);

  // Authenticated-only real-time listener for private KYC submissions (owner or admin only)
  useEffect(() => {
    if (!authReady || !user) {
      setKycSubmissions([]);
      return;
    }

    const sortBySubmittedDesc = (rows: KycSubmission[]) =>
      [...rows].sort((a, b) =>
        (b.submittedAt || b.updatedAt || '').localeCompare(a.submittedAt || a.updatedAt || '')
      );

    const kycQuery = isAdmin
      ? collection(db, 'kyc_submissions')
      : query(collection(db, 'kyc_submissions'), where('ownerUid', '==', user.uid));

    const unsubKyc = onSnapshot(
      kycQuery,
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => ({
          ...(docSnap.data() as Omit<KycSubmission, 'id'>),
          id: docSnap.id,
        }));
        setKycSubmissions(sortBySubmittedDesc(rows));
      },
      (err) => {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        // Ignore permission-denied gracefully before kyc_submissions rules are published
        if (code !== 'permission-denied') {
          console.error('Firestore kyc_submissions listener error:', err);
        }
        setKycSubmissions([]);
      }
    );

    return () => unsubKyc();
  }, [authReady, user?.uid, isAdmin]);

  // Authenticated-only real-time listeners for 30/40/30 milestones, membership orders, and platform PromptPay settings
  useEffect(() => {
    if (!authReady || !user) {
      setMilestones([]);
      setMembershipOrders([]);
      setPlatformPayment(null);
      return;
    }

    const unsubPaymentSettings = onSnapshot(
      doc(db, 'platform_settings', 'payment'),
      (snap) => {
        if (snap.exists()) {
          setPlatformPayment(snap.data() as PlatformPaymentSettings);
        } else {
          setPlatformPayment(null);
        }
      },
      () => {
        setPlatformPayment(null);
      }
    );

    const sortByUpdatedDesc = <T extends { updatedAt?: string; submittedAt?: string }>(rows: T[]) =>
      [...rows].sort((a, b) =>
        (b.updatedAt || b.submittedAt || '').localeCompare(a.updatedAt || a.submittedAt || '')
      );

    if (isAdmin) {
      const unsubAllMilestones = onSnapshot(
        collection(db, 'milestones'),
        (snapshot) => {
          const rows = snapshot.docs.map((docSnap) => ({
            ...(docSnap.data() as Omit<MilestoneRecord, 'id'>),
            id: docSnap.id,
          }));
          setMilestones(sortByUpdatedDesc(rows));
        },
        () => setMilestones([])
      );

      const unsubAllOrders = onSnapshot(
        collection(db, 'membership_orders'),
        (snapshot) => {
          const rows = snapshot.docs.map((docSnap) => ({
            ...(docSnap.data() as Omit<MembershipOrder, 'id'>),
            id: docSnap.id,
          }));
          setMembershipOrders(sortByUpdatedDesc(rows));
        },
        () => setMembershipOrders([])
      );

      return () => {
        unsubPaymentSettings();
        unsubAllMilestones();
        unsubAllOrders();
      };
    }

    const milestoneBuckets = new Map<string, MilestoneRecord[]>();
    const flushMilestones = () => {
      const merged = new Map<string, MilestoneRecord>();
      milestoneBuckets.forEach((list) => list.forEach((item) => merged.set(item.id, item)));
      setMilestones(sortByUpdatedDesc(Array.from(merged.values())));
    };

    const unsubMyCustomerMilestones = onSnapshot(
      query(collection(db, 'milestones'), where('customerUid', '==', user.uid)),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => ({
          ...(docSnap.data() as Omit<MilestoneRecord, 'id'>),
          id: docSnap.id,
        }));
        milestoneBuckets.set('customer', rows);
        flushMilestones();
      },
      () => {
        milestoneBuckets.delete('customer');
        flushMilestones();
      }
    );

    const unsubMyTechMilestones = onSnapshot(
      query(collection(db, 'milestones'), where('technicianOwnerUid', '==', user.uid)),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => ({
          ...(docSnap.data() as Omit<MilestoneRecord, 'id'>),
          id: docSnap.id,
        }));
        milestoneBuckets.set('tech', rows);
        flushMilestones();
      },
      () => {
        milestoneBuckets.delete('tech');
        flushMilestones();
      }
    );

    const unsubMyOrders = onSnapshot(
      query(collection(db, 'membership_orders'), where('ownerUid', '==', user.uid)),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => ({
          ...(docSnap.data() as Omit<MembershipOrder, 'id'>),
          id: docSnap.id,
        }));
        setMembershipOrders(sortByUpdatedDesc(rows));
      },
      () => setMembershipOrders([])
    );

    return () => {
      unsubPaymentSettings();
      unsubMyCustomerMilestones();
      unsubMyTechMilestones();
      unsubMyOrders();
    };
  }, [authReady, user?.uid, isAdmin]);

  // Authenticated-only real-time listeners for 3-channel chat_rooms
  useEffect(() => {
    if (!authReady || !user) {
      setChatRooms([]);
      prevChatUnreadRef.current = new Map();
      didInitChatRef.current = false;
      return;
    }

    const handleChatSnapshotRows = (rows: ChatRoom[]) => {
      const sorted = [...rows].sort((a, b) =>
        (b.lastMessageAt || b.updatedAt || '').localeCompare(a.lastMessageAt || a.updatedAt || '')
      );
      if (didInitChatRef.current) {
        sorted.forEach((room) => {
          const viewerRole: ChatSenderRole =
            isAdmin && activeRole === 'admin'
              ? 'admin'
              : room.type === 'support_customer'
              ? 'customer'
              : room.type === 'support_tech'
              ? 'technician'
              : room.customerUid === user.uid
              ? 'customer'
              : isAdmin
              ? 'admin'
              : 'technician';
          const nextUnread = getRoomUnreadCount(room, viewerRole);
          const prevUnread = prevChatUnreadRef.current.get(room.id) || 0;
          if (nextUnread > prevUnread && activeChatRoomIdRef.current !== room.id) {
            notifyNewChatMessage(
              `ข้อความใหม่ · ${room.title}`,
              room.lastMessageText || 'มีข้อความใหม่ในห้องแชต ProLink-Tech'
            );
          }
          prevChatUnreadRef.current.set(room.id, nextUnread);
        });
      } else {
        sorted.forEach((room) => {
          const viewerRole: ChatSenderRole =
            isAdmin && activeRole === 'admin'
              ? 'admin'
              : room.type === 'support_customer'
              ? 'customer'
              : room.type === 'support_tech'
              ? 'technician'
              : room.customerUid === user.uid
              ? 'customer'
              : isAdmin
              ? 'admin'
              : 'technician';
          prevChatUnreadRef.current.set(room.id, getRoomUnreadCount(room, viewerRole));
        });
        didInitChatRef.current = true;
      }
      setChatRooms(sorted);
    };

    if (isAdmin) {
      const unsubAllChats = onSnapshot(
        collection(db, 'chat_rooms'),
        (snapshot) => {
          const rows = snapshot.docs.map((docSnap) => ({
            ...(docSnap.data() as Omit<ChatRoom, 'id'>),
            id: docSnap.id,
          }));
          handleChatSnapshotRows(rows);
        },
        () => {
          setChatRooms([]);
        }
      );
      return () => unsubAllChats();
    }

    const buckets = new Map<string, ChatRoom[]>();
    const flushRooms = () => {
      const merged = new Map<string, ChatRoom>();
      buckets.forEach((list) => list.forEach((item) => merged.set(item.id, item)));
      handleChatSnapshotRows(Array.from(merged.values()));
    };

    const unsubAsCustomer = onSnapshot(
      query(collection(db, 'chat_rooms'), where('customerUid', '==', user.uid)),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => ({
          ...(docSnap.data() as Omit<ChatRoom, 'id'>),
          id: docSnap.id,
        }));
        buckets.set('customer', rows);
        flushRooms();
      },
      () => {
        buckets.delete('customer');
        flushRooms();
      }
    );

    const unsubAsTech = onSnapshot(
      query(collection(db, 'chat_rooms'), where('technicianOwnerUid', '==', user.uid)),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => ({
          ...(docSnap.data() as Omit<ChatRoom, 'id'>),
          id: docSnap.id,
        }));
        buckets.set('tech', rows);
        flushRooms();
      },
      () => {
        buckets.delete('tech');
        flushRooms();
      }
    );

    return () => {
      unsubAsCustomer();
      unsubAsTech();
    };
  }, [authReady, user?.uid, isAdmin, activeRole]);

  // Stable key of job IDs owned by the signed-in non-admin user (for scoped application queries)
  const myJobIdsKey =
    user && !isAdmin
      ? jobs
          .filter((j) => j.customerUid === user.uid)
          .map((j) => j.id)
          .sort()
          .join(',')
      : '';

  // Authenticated-only real-time listener(s) for applications
  useEffect(() => {
    if (unsubApplicationsRef.current) {
      unsubApplicationsRef.current();
      unsubApplicationsRef.current = null;
    }

    if (!authReady || !user) {
      setApplications([]);
      setLoadingMap((prev) => ({ ...prev, applications: false }));
      setCollectionError('applications', null);
      return;
    }

    const handleAppsError = (err: unknown) => {
      console.error('Firestore applications listener error:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      const message = err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้';
      const isPermissionError =
        code === 'permission-denied' ||
        message.toLowerCase().includes('missing or insufficient permissions');
      setLoadingMap((prev) => ({ ...prev, applications: false }));
      if (!isPermissionError) {
        setCollectionError(
          'applications',
          `เกิดข้อผิดพลาดในการเชื่อมต่อ Firestore (applications): ${message}`
        );
      }
    };

    setLoadingMap((prev) => ({ ...prev, applications: true }));

    // Admin can read all applications
    if (isAdmin) {
      const unsubAll = onSnapshot(
        collection(db, 'applications'),
        (snapshot) => {
          const rows = snapshot.docs.map((docSnap) => {
            const data = docSnap.data() as Omit<JobApplication, 'id'>;
            return { ...data, id: docSnap.id };
          });
          setApplications(sortByDateDesc(rows));
          setLoadingMap((prev) => ({ ...prev, applications: false }));
          setCollectionError('applications', null);
        },
        (err) => {
          setApplications([]);
          handleAppsError(err);
        }
      );

      unsubApplicationsRef.current = unsubAll;
      return () => {
        if (unsubApplicationsRef.current) {
          unsubApplicationsRef.current();
          unsubApplicationsRef.current = null;
        }
      };
    }

    // Non-admin: listen strictly to own submitted applications and chunked owned-job queries (10 jobs per listener)
    const buckets = new Map<string, JobApplication[]>();
    const unsubs: Array<() => void> = [];
    let resolvedCount = 0;
    const jobIds = myJobIdsKey ? myJobIdsKey.split(',') : [];
    const jobChunks = chunkArray(jobIds, FIRESTORE_IN_CHUNK_SIZE);
    const totalSources = 1 + jobChunks.length;

    const flush = () => {
      const merged = new Map<string, JobApplication>();
      buckets.forEach((list) => {
        list.forEach((item) => merged.set(item.id, item));
      });
      setApplications(sortByDateDesc(Array.from(merged.values())));
      setLoadingMap((prev) => ({ ...prev, applications: false }));
      setCollectionError('applications', null);
    };

    const markResolved = () => {
      resolvedCount += 1;
      if (resolvedCount >= totalSources) {
        setLoadingMap((prev) => ({ ...prev, applications: false }));
      }
    };

    const unsubMine = onSnapshot(
      query(collection(db, 'applications'), where('applicantUid', '==', user.uid)),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as Omit<JobApplication, 'id'>;
          return { ...data, id: docSnap.id };
        });
        buckets.set('mine', rows);
        flush();
      },
      (err) => {
        buckets.delete('mine');
        handleAppsError(err);
        markResolved();
      }
    );
    unsubs.push(unsubMine);

    jobChunks.forEach((chunk, index) => {
      const key = `jobs:${index}`;
      const unsubChunk = onSnapshot(
        query(collection(db, 'applications'), where('jobId', 'in', chunk)),
        (snapshot) => {
          const rows = snapshot.docs.map((docSnap) => {
            const data = docSnap.data() as Omit<JobApplication, 'id'>;
            return { ...data, id: docSnap.id };
          });
          buckets.set(key, rows);
          flush();
        },
        (err) => {
          buckets.delete(key);
          handleAppsError(err);
          markResolved();
        }
      );
      unsubs.push(unsubChunk);
    });

    const cleanup = () => {
      unsubs.forEach((fn) => fn());
    };
    unsubApplicationsRef.current = cleanup;

    return () => {
      cleanup();
      if (unsubApplicationsRef.current === cleanup) {
        unsubApplicationsRef.current = null;
      }
    };
  }, [authReady, user?.uid, isAdmin, myJobIdsKey]);

  // Safely sync activeTechId to a profile the current user owns (or any profile for admin)
  useEffect(() => {
    if (!user) {
      setActiveTechId('');
      return;
    }
    const manageable = isAdmin
      ? technicians
      : technicians.filter((t) => t.ownerUid === user.uid);
    setActiveTechId((curr) => {
      if (curr && manageable.some((t) => t.id === curr)) {
        return curr;
      }
      return manageable[0]?.id ?? '';
    });
  }, [technicians, user, isAdmin]);

  const handleAuthSuccess = () => {
    setIsAuthOpen(false);
    const action = pendingAction;
    setAuthReason(null);
    setPendingAction(null);
    showToast('เข้าสู่ระบบเรียบร้อยแล้ว');

    if (action === 'postJob') {
      setIsPostJobOpen(true);
    } else if (action === 'technicianProfile') {
      setTechDefaultTab('profile');
      setActiveRole('technician');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (action === 'technicianJobs') {
      setTechDefaultTab('jobs');
      setActiveRole('technician');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSignOut = async () => {
    if (unsubApplicationsRef.current) {
      unsubApplicationsRef.current();
      unsubApplicationsRef.current = null;
    }
    setApplications([]);
    setKycSubmissions([]);
    setMilestones([]);
    setMembershipOrders([]);
    setPlatformPayment(null);
    setChatRooms([]);
    setActiveChatRoomId(null);
    setChatInitialDraft('');
    prevChatUnreadRef.current = new Map();
    didInitChatRef.current = false;
    setMilestoneJobId(null);
    setActiveTechId('');
    setListenerErrors({ technicians: null, jobs: null, applications: null });
    setActiveRole('customer');
    setIsPostJobOpen(false);
    try {
      await signOut(auth);
      showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
    } catch (err) {
      console.error('Error signing out:', err);
      showToast('ไม่สามารถออกจากระบบได้ กรุณาลองใหม่', 'warning');
    }
  };

  const handleChangeRole = (role: UserRole) => {
    if (role === 'admin' && !isAdmin) {
      showToast('หน้านี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบเท่านั้น', 'warning');
      return;
    }
    if (role === 'technician' && !user) {
      openAuthPrompt(
        'กรุณาเข้าสู่ระบบก่อนจึงจะสามารถสร้างหรือแก้ไขโปรไฟล์ช่างของคุณได้',
        'technicianProfile'
      );
      return;
    }
    setActiveRole(role);
    if (role === 'customer') {
      setMobileCustomerSection('home');
    }
    if (role !== 'technician') {
      setTechDefaultTab('profile');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRequestPostJob = () => {
    trackPostJobOpen();
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบหรือสมัครสมาชิกก่อนลงประกาศหาช่าง', 'postJob');
      return;
    }
    setEditingJob(null);
    setIsPostJobOpen(true);
  };

  const handleRequestEditJob = (job: JobPost) => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนแก้ไขประกาศงาน', null);
      return;
    }
    if (!isAdmin && job.customerUid !== user.uid) {
      showToast('คุณสามารถแก้ไขได้เฉพาะประกาศงานของคุณเองเท่านั้น', 'warning');
      return;
    }
    setEditingJob(job);
    setIsPostJobOpen(true);
  };

  const handleGoToApplyJobs = () => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนสมัครรับงานจากลูกค้า', 'technicianJobs');
      return;
    }
    setTechDefaultTab('jobs');
    setActiveRole('technician');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitJob = async (jobData: Omit<JobPost, 'id' | 'status' | 'createdAt'>) => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนลงประกาศหาช่าง', 'postJob');
      return;
    }
    await runWithLock('submitJob', async () => {
      try {
        await addDoc(collection(db, 'jobs'), {
          ...jobData,
          customerUid: user.uid,
          status: 'open',
          createdAt: new Date().toISOString(),
        });
        showToast('ลงประกาศหาช่างเรียบร้อยแล้ว ช่างสามารถเข้ามาสมัครรับงานได้ทันที');
      } catch (err) {
        console.error('Error adding job:', err);
        showToast('ไม่สามารถบันทึกประกาศงานได้ กรุณาตรวจสอบการตั้งค่าสิทธิ์ Firestore', 'warning');
      }
    });
  };

  const handleUpdateJob = async (
    jobId: string,
    jobData: Omit<JobPost, 'id' | 'status' | 'createdAt' | 'customerUid'>
  ) => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนแก้ไขประกาศงาน', null);
      return;
    }
    const target = jobs.find((j) => j.id === jobId);
    if (!target) return;
    if (!isAdmin && target.customerUid !== user.uid) {
      showToast('คุณสามารถแก้ไขได้เฉพาะประกาศงานของคุณเองเท่านั้น', 'warning');
      return;
    }
    await runWithLock(`updateJob:${jobId}`, async () => {
      try {
        const updatePayload: Record<string, unknown> = {
          ...jobData,
          updatedAt: new Date().toISOString(),
        };
        if (target.location && !jobData.location) {
          updatePayload.location = deleteField();
        }
        await updateDoc(doc(db, 'jobs', jobId), updatePayload);
        setEditingJob(null);
        showToast('บันทึกการแก้ไขประกาศงานเรียบร้อยแล้ว');
      } catch (err) {
        console.error('Error updating job:', err);
        showToast(
          'ไม่สามารถแก้ไขประกาศงานได้ (permission-denied) กรุณาตรวจสอบ Firestore Rules สำหรับ collection "jobs"',
          'warning'
        );
      }
    });
  };

  const stripUndefined = (obj: Record<string, unknown>): Record<string, unknown> => {
    const cleaned: Record<string, unknown> = {};
    Object.entries(obj).forEach(([key, value]) => {
      if (value === undefined) return;
      if (Array.isArray(value)) {
        cleaned[key] = value.map((item) =>
          item && typeof item === 'object'
            ? stripUndefined(item as Record<string, unknown>)
            : item
        );
      } else if (value && typeof value === 'object') {
        cleaned[key] = stripUndefined(value as Record<string, unknown>);
      } else {
        cleaned[key] = value;
      }
    });
    return cleaned;
  };

  const getThaiFirestoreError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    switch (code) {
      case 'permission-denied':
        return 'ไม่มีสิทธิ์บันทึกข้อมูล (permission-denied) กรุณาตรวจสอบ Firestore Rules ใน Firebase Console ให้บัญชีที่ล็อกอินสามารถเขียนข้อมูลใน collection "technicians" ได้';
      case 'unauthenticated':
        return 'เซสชันการเข้าสู่ระบบหมดอายุ (unauthenticated) กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่';
      case 'resource-exhausted':
        return 'ขนาดข้อมูลหรือโควต้า Firestore เต็ม (resource-exhausted) กรุณาลดจำนวนรูปภาพแล้วลองใหม่';
      case 'invalid-argument':
        return 'รูปแบบข้อมูลหรือขนาดไฟล์ไม่ถูกต้อง (invalid-argument) กรุณาลดขนาดหรือจำนวนรูปภาพ';
      case 'unavailable':
        return 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ Firestore ได้ชั่วคราว (unavailable) กรุณาลองใหม่อีกครั้ง';
      default:
        return `ไม่สามารถบันทึกโปรไฟล์ลง Firestore ได้${code ? ` (${code})` : ''} กรุณาลองใหม่อีกครั้ง`;
    }
  };

  const handleSaveProfile = async (
    profile: TechnicianProfile,
    isNew: boolean
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนบันทึกโปรไฟล์ช่าง', 'technicianProfile');
      return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนบันทึกโปรไฟล์ช่าง' };
    }
    const { id, ...profileData } = profile;
    const existing = !isNew ? technicians.find((t) => t.id === id) : undefined;
    if (existing && !isAdmin && existing.ownerUid !== user.uid) {
      const msg = 'คุณสามารถแก้ไขได้เฉพาะโปรไฟล์ของตนเองเท่านั้น';
      showToast(msg, 'warning');
      return { ok: false, error: msg };
    }

    const docId = id || `tech-${Date.now()}`;
    const editablePayload = {
      name: profileData.name,
      type: profileData.type,
      teamSize: profileData.teamSize,
      categories: profileData.categories,
      phone: profileData.phone,
      lineId: profileData.lineId ?? '',
      serviceArea: profileData.serviceArea,
      baseZoneId: profileData.baseZoneId ?? '',
      baseProvince: profileData.baseProvince ?? '',
      baseDistrict: profileData.baseDistrict ?? '',
      serviceProvinces: profileData.serviceProvinces ?? [],
      serviceRadiusKm: profileData.serviceRadiusKm,
      location: profileData.location,
      experienceYears: profileData.experienceYears,
      bio: profileData.bio,
      avatarUrl: profileData.avatarUrl ?? '',
      portfolio: profileData.portfolio,
      updatedAt: profileData.updatedAt,
    };

    const cleanData = stripUndefined(
      isNew || !existing
        ? {
            ...profileData,
            level: isAdmin ? profileData.level ?? 1 : 1,
            ownerUid: user.uid,
          }
        : isAdmin
        ? {
            ...editablePayload,
            status: profileData.status,
            featured: profileData.featured,
            level: profileData.level ?? existing.level ?? 1,
          }
        : editablePayload
    );

    const approxBytes = new Blob([JSON.stringify(cleanData)]).size;
    if (approxBytes > 900 * 1024) {
      const msg =
        'ขนาดรูปภาพรวมในโปรไฟล์ใหญ่เกินขีดจำกัดของ Firestore (ประมาณ 1 MB) กรุณาลบรูปผลงานบางรูปหรือเลือกรูปที่มีขนาดเล็กลง';
      showToast(msg, 'warning');
      return { ok: false, error: msg };
    }

    try {
      if (isNew || !existing) {
        await setDoc(doc(db, 'technicians', docId), cleanData);
        setActiveTechId(docId);
        showToast(`สร้างโปรไฟล์ "${profile.name}" และบันทึกข้อมูลเรียบร้อยแล้ว`);
      } else {
        const updatePayload =
          existing.location && !profileData.location
            ? { ...cleanData, location: deleteField() }
            : cleanData;
        await updateDoc(doc(db, 'technicians', docId), updatePayload);
        showToast(`บันทึกการแก้ไขโปรไฟล์ "${profile.name}" เรียบร้อยแล้ว`);
      }
      return { ok: true };
    } catch (err) {
      console.error('Error saving technician profile:', err);
      const msg = getThaiFirestoreError(err);
      showToast(msg, 'warning');
      return { ok: false, error: msg };
    }
  };

  const handleApplyJob = async (jobId: string, technician: TechnicianProfile, message: string) => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนสมัครรับงาน', 'technicianJobs');
      return;
    }
    const exists = applications.some(
      (app) => app.jobId === jobId && app.technicianId === technician.id
    );
    if (exists) {
      showToast('โปรไฟล์นี้ได้สมัครรับงานดังกล่าวไว้แล้ว', 'info');
      return;
    }
    const targetJob = jobs.find((j) => j.id === jobId);
    const deterministicAppId = `${jobId}_${technician.id}`;
    await runWithLock(`apply:${deterministicAppId}`, async () => {
      try {
        await setDoc(doc(db, 'applications', deterministicAppId), {
          jobId,
          jobOwnerUid: targetJob?.customerUid || '',
          technicianId: technician.id,
          technicianName: technician.name,
          technicianPhone: technician.phone,
          technicianLineId: technician.lineId || '',
          applicantUid: user.uid,
          status: 'pending',
          message,
          createdAt: new Date().toISOString(),
        });
        showToast(`สมัครรับงานในนาม "${technician.name}" เรียบร้อยแล้ว`);
      } catch (err) {
        console.error('Error applying for job:', err);
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        if (code === 'permission-denied') {
          showToast(
            'โปรไฟล์นี้ได้สมัครรับงานนี้แล้ว หรือไม่มีสิทธิ์ส่งใบสมัคร',
            'info'
          );
        } else {
          showToast('ไม่สามารถส่งใบสมัครได้ กรุณาตรวจสอบการเชื่อมต่อ Firestore', 'warning');
        }
      }
    });
  };

  const handleWithdrawApplication = async (applicationId: string) => {
    if (!user) return;
    const targetApp = applications.find((a) => a.id === applicationId);
    if (!targetApp) return;
    const ownsTech = technicians.some(
      (t) => t.id === targetApp.technicianId && t.ownerUid === user.uid
    );
    if (!isAdmin && targetApp.applicantUid !== user.uid && !ownsTech) {
      showToast('คุณสามารถยกเลิกได้เฉพาะใบสมัครของตนเองเท่านั้น', 'warning');
      return;
    }
    await runWithLock(`withdraw:${applicationId}`, async () => {
      try {
        await deleteDoc(doc(db, 'applications', applicationId));
        showToast('ยกเลิกการสมัครรับงานเรียบร้อยแล้ว', 'info');
      } catch (err) {
        console.error('Error withdrawing application:', err);
        showToast(
          'ไม่สามารถยกเลิกใบสมัครได้ (permission-denied) กรุณาตรวจสอบ Firestore Rules สำหรับ collection "applications"',
          'warning'
        );
      }
    });
  };

  const handleSelectApplicant = async (job: JobPost, application: JobApplication) => {
    if (!user) return;
    if (!isAdmin && job.customerUid !== user.uid) {
      showToast('คุณไม่มีสิทธิ์เลือกช่างสำหรับประกาศงานนี้', 'warning');
      return;
    }
    await runWithLock(`select:${job.id}`, async () => {
      const nowIso = new Date().toISOString();
      const relatedApps = applications.filter((a) => a.jobId === job.id);
      try {
        const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
          (batch) =>
            batch.update(doc(db, 'jobs', job.id), {
              selectedApplicationId: application.id,
              selectedTechnicianId: application.technicianId,
              selectedTechnicianName: application.technicianName,
              status: 'closed',
              updatedAt: nowIso,
            }),
          ...relatedApps.map(
            (app) => (batch: ReturnType<typeof writeBatch>) =>
              batch.update(doc(db, 'applications', app.id), {
                status: app.id === application.id ? 'accepted' : 'rejected',
              })
          ),
        ];
        await commitInBatches(ops);
        showToast(`เลือก "${application.technicianName}" และปิดรับสมัครงานนี้เรียบร้อยแล้ว`);
      } catch (err) {
        console.error('Error selecting applicant:', err);
        showToast(
          'ไม่สามารถบันทึกการเลือกช่างได้ (permission-denied) กรุณาตรวจสอบ Firestore Rules สำหรับ "jobs" และ "applications"',
          'warning'
        );
      }
    });
  };

  const handleUnselectApplicant = async (job: JobPost) => {
    if (!user) return;
    if (!isAdmin && job.customerUid !== user.uid) {
      showToast('คุณไม่มีสิทธิ์จัดการประกาศงานนี้', 'warning');
      return;
    }
    await runWithLock(`unselect:${job.id}`, async () => {
      const nowIso = new Date().toISOString();
      const relatedApps = applications.filter((a) => a.jobId === job.id);
      try {
        const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
          (batch) =>
            batch.update(doc(db, 'jobs', job.id), {
              selectedApplicationId: '',
              selectedTechnicianId: '',
              selectedTechnicianName: '',
              status: 'open',
              updatedAt: nowIso,
            }),
          ...relatedApps.map(
            (app) => (batch: ReturnType<typeof writeBatch>) =>
              batch.update(doc(db, 'applications', app.id), {
                status: 'pending',
              })
          ),
        ];
        await commitInBatches(ops);
        showToast('ยกเลิกการเลือกช่างและเปิดรับสมัครใหม่อีกครั้งแล้ว', 'info');
      } catch (err) {
        console.error('Error unselecting applicant:', err);
        showToast(
          'ไม่สามารถยกเลิกการเลือกช่างได้ กรุณาตรวจสอบ Firestore Rules สำหรับ "jobs" และ "applications"',
          'warning'
        );
      }
    });
  };

  const handleUpdateTechStatus = async (id: string, status: ApprovalStatus) => {
    if (!isAdmin) return;
    await runWithLock(`techStatus:${id}`, async () => {
      try {
        await updateDoc(doc(db, 'technicians', id), {
          status,
          updatedAt: new Date().toISOString(),
        });
        const label = status === 'approved' ? 'อนุมัติโปรไฟล์' : 'ระงับการใช้งาน';
        showToast(`${label}เรียบร้อยแล้ว ข้อมูลอัปเดตไปยังหน้าลูกค้าทันที`);
      } catch (err) {
        console.error('Error updating technician status:', err);
        showToast('ไม่สามารถอัปเดตสถานะช่างได้', 'warning');
      }
    });
  };

  const handleUpdateTechLevel = async (id: string, level: TechnicianLevel) => {
    if (!isAdmin) return;
    await runWithLock(`techLevel:${id}`, async () => {
      try {
        await updateDoc(doc(db, 'technicians', id), {
          level,
          updatedAt: new Date().toISOString(),
        });
        showToast(
          `ปรับระดับช่างเป็น Level ${level} เรียบร้อยแล้ว (${level === 5 ? 'รับได้ไม่จำกัดสายงาน' : `รับได้สูงสุด ${level} สายงาน`})`
        );
      } catch (err) {
        console.error('Error updating technician level:', err);
        showToast('ไม่สามารถปรับระดับช่างได้', 'warning');
      }
    });
  };

  const handleToggleFeatured = async (id: string) => {
    if (!isAdmin) return;
    const target = technicians.find((t) => t.id === id);
    if (!target) return;
    const nextFeatured = !target.featured;
    await runWithLock(`techFeatured:${id}`, async () => {
      try {
        await updateDoc(doc(db, 'technicians', id), {
          featured: nextFeatured,
          updatedAt: new Date().toISOString(),
        });
        showToast(
          nextFeatured
            ? `ตั้ง "${target.name}" เป็นโปรไฟล์แนะนำในหน้าแรกแล้ว`
            : `ยกเลิกสถานะแนะนำของ "${target.name}" แล้ว`,
          'info'
        );
      } catch (err) {
        console.error('Error toggling featured:', err);
        showToast('ไม่สามารถเปลี่ยนสถานะแนะนำได้', 'warning');
      }
    });
  };

  const handleToggleJobStatus = async (id: string) => {
    if (!user) return;
    const target = jobs.find((j) => j.id === id);
    if (!target) return;
    if (!isAdmin && target.customerUid !== user.uid) {
      showToast('คุณสามารถเปลี่ยนสถานะได้เฉพาะประกาศงานของคุณเองเท่านั้น', 'warning');
      return;
    }
    const nextStatus = target.status === 'open' ? 'closed' : 'open';
    await runWithLock(`toggleJob:${id}`, async () => {
      try {
        await updateDoc(doc(db, 'jobs', id), {
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        });
        showToast(
          nextStatus === 'closed'
            ? 'ปิดรับสมัครงานนี้เรียบร้อยแล้ว'
            : 'เปิดรับสมัครงานนี้อีกครั้งแล้ว',
          'info'
        );
      } catch (err) {
        console.error('Error toggling job status:', err);
        showToast(
          'ไม่สามารถเปลี่ยนสถานะประกาศงานได้ กรุณาตรวจสอบ Firestore Rules สำหรับ "jobs"',
          'warning'
        );
      }
    });
  };

  const handleDeleteJob = async (id: string) => {
    if (!user) return;
    const target = jobs.find((j) => j.id === id);
    if (!target) return;
    if (!isAdmin && target.customerUid !== user.uid) {
      showToast('คุณสามารถลบได้เฉพาะประกาศงานของคุณเองเท่านั้น', 'warning');
      return;
    }
    await runWithLock(`deleteJob:${id}`, async () => {
      try {
        const relatedApps = applications.filter((app) => app.jobId === id);
        if (relatedApps.length > 0) {
          try {
            await commitInBatches(
              relatedApps.map(
                (app) => (batch: ReturnType<typeof writeBatch>) =>
                  batch.delete(doc(db, 'applications', app.id))
              )
            );
          } catch (appErr) {
            console.error('Error deleting related applications:', appErr);
          }
        }
        await deleteDoc(doc(db, 'jobs', id));
        if (selectedJobIdForApplicants === id) {
          setSelectedJobIdForApplicants(null);
        }
        showToast('ลบโพสต์งานออกจากระบบเรียบร้อยแล้ว', 'warning');
      } catch (err) {
        console.error('Error deleting job:', err);
        showToast(
          'ไม่สามารถลบโพสต์งานได้ กรุณาตรวจสอบ Firestore Rules สำหรับ "jobs"',
          'warning'
        );
      }
    });
  };

  const isJobReviewUnlocked = (jobId: string): boolean => {
    const milestone = milestones.find((m) => m.jobId === jobId);
    if (milestone) {
      return milestone.overallStatus === 'completed' || milestone.stage3.status === 'closed';
    }
    const escrow = escrowPayments.find((e) => e.jobId === jobId);
    return escrow?.status === 'completed';
  };

  const handleOpenReviewTechnician = (job: JobPost) => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนให้คะแนนและรีวิวช่าง', null);
      return;
    }
    if (!job.selectedTechnicianId || !job.selectedTechnicianName) {
      showToast('กรุณาเลือกช่างสำหรับงานนี้ก่อนทำการรีวิว', 'info');
      return;
    }
    if (!isAdmin && job.customerUid !== user.uid) {
      showToast('คุณสามารถให้คะแนนได้เฉพาะงานที่คุณเป็นผู้ประกาศเท่านั้น', 'warning');
      return;
    }
    if (!isJobReviewUnlocked(job.id)) {
      showToast('เปิดสิทธิ์ให้คะแนนรีวิวเมื่อจบงวดที่ 3 และแอดมินกดปิดงานแล้วครับ', 'info');
      return;
    }
    const reviewId = `${job.id}_customer_to_tech`;
    if (reviews.some((r) => r.id === reviewId)) {
      showToast('คุณได้รีวิวช่างสำหรับงานนี้ไปแล้ว', 'info');
      return;
    }
    setReviewModalTarget({
      jobId: job.id,
      jobTitle: job.title,
      direction: 'customer_to_tech',
      targetName: job.selectedTechnicianName,
      targetTechnicianId: job.selectedTechnicianId,
    });
  };

  const handleOpenReviewCustomer = (job: JobPost) => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนให้คะแนนและรีวิวลูกค้า', null);
      return;
    }
    if (!job.customerUid) {
      showToast('ไม่พบข้อมูลบัญชีลูกค้าสำหรับงานนี้', 'warning');
      return;
    }
    if (!isJobReviewUnlocked(job.id)) {
      showToast('เปิดสิทธิ์ให้คะแนนรีวิวเมื่อจบงวดที่ 3 และแอดมินกดปิดงานแล้วครับ', 'info');
      return;
    }
    const reviewId = `${job.id}_tech_to_customer`;
    if (reviews.some((r) => r.id === reviewId)) {
      showToast('คุณได้รีวิวลูกค้าสำหรับงานนี้ไปแล้ว', 'info');
      return;
    }
    setReviewModalTarget({
      jobId: job.id,
      jobTitle: job.title,
      direction: 'tech_to_customer',
      targetName: job.customerName,
      targetCustomerUid: job.customerUid,
    });
  };

  const handleSubmitReview = async (payload: {
    jobId: string;
    jobTitle: string;
    direction: ReviewDirection;
    targetName: string;
    targetTechnicianId?: string;
    targetCustomerUid?: string;
    rating: 1 | 2 | 3 | 4 | 5;
    tags: string[];
    comment: string;
  }): Promise<boolean> => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนส่งคะแนนรีวิว', null);
      return false;
    }
    const reviewId = `${payload.jobId}_${payload.direction}`;
    if (reviews.some((r) => r.id === reviewId)) {
      showToast('มีการรีวิวฝั่งนี้สำหรับงานนี้ไปแล้ว', 'info');
      return false;
    }

    const result = await runWithLock(`review:${reviewId}`, async () => {
      try {
        const myTech =
          payload.direction === 'tech_to_customer'
            ? technicians.find((t) => t.id === activeTechId) ||
              technicians.find((t) => t.ownerUid === user.uid)
            : undefined;
        const reviewerName =
          payload.direction === 'tech_to_customer'
            ? myTech?.name || user.displayName || user.email?.split('@')[0] || 'ช่างในระบบ'
            : user.displayName || user.email?.split('@')[0] || 'ผู้ว่าจ้าง';

        const docData = stripUndefined({
          jobId: payload.jobId,
          jobTitle: payload.jobTitle,
          direction: payload.direction,
          reviewerUid: user.uid,
          reviewerName,
          targetType: payload.direction === 'customer_to_tech' ? 'technician' : 'customer',
          targetTechnicianId: payload.targetTechnicianId,
          targetCustomerUid: payload.targetCustomerUid,
          targetName: payload.targetName,
          rating: payload.rating,
          tags: payload.tags,
          comment: payload.comment,
          createdAt: new Date().toISOString(),
        });

        await setDoc(doc(db, 'reviews', reviewId), docData);
        showToast(
          payload.direction === 'customer_to_tech'
            ? `ขอบคุณสำหรับการให้คะแนน "${payload.targetName}" (${payload.rating} ดาว)`
            : `ขอบคุณสำหรับการให้คะแนนลูกค้า "${payload.targetName}" (${payload.rating} ดาว)`
        );
        return true;
      } catch (err) {
        console.error('Error submitting review:', err);
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        if (code === 'permission-denied') {
          showToast(
            'ยังไม่มีสิทธิ์บันทึกรีวิว (permission-denied) กรุณาเพิ่มและ Publish Firestore Rules สำหรับ collection "reviews"',
            'warning'
          );
        } else {
          showToast('ไม่สามารถบันทึกคะแนนรีวิวได้ กรุณาลองใหม่อีกครั้ง', 'warning');
        }
        return false;
      }
    });

    return Boolean(result);
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!isAdmin) return;
    await runWithLock(`deleteReview:${reviewId}`, async () => {
      try {
        await deleteDoc(doc(db, 'reviews', reviewId));
        showToast('ลบรีวิวออกจากระบบเรียบร้อยแล้ว', 'warning');
      } catch (err) {
        console.error('Error deleting review:', err);
        showToast('ไม่สามารถลบรีวิวได้ กรุณาตรวจสอบสิทธิ์ Firestore Rules', 'warning');
      }
    });
  };

  const getEscrowErrorText = (err: unknown, fallback: string): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      return 'ยังไม่มีสิทธิ์ดำเนินการระบบพักเงิน (permission-denied) กรุณาเพิ่มและ Publish Firestore Rules สำหรับ "escrow_payments" และ "escrow_settings"';
    }
    return fallback;
  };

  const handleOpenEscrow = (job: JobPost) => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนใช้งานระบบพักเงิน 70/30', null);
      return;
    }
    setEscrowJobId(job.id);
  };

  const handleSaveEscrowSettings = async (
    settings: Omit<EscrowSettings, 'updatedAt'>
  ): Promise<boolean> => {
    if (!isAdmin) return false;
    const res = await runWithLock('saveEscrowSettings', async () => {
      try {
        await setDoc(
          doc(db, 'escrow_settings', 'default'),
          stripUndefined({
            ...settings,
            updatedAt: new Date().toISOString(),
          })
        );
        showToast('บันทึกบัญชีกลางสำหรับระบบพักเงินเรียบร้อยแล้ว');
        return true;
      } catch (err) {
        console.error('Error saving escrow settings:', err);
        showToast(getEscrowErrorText(err, 'ไม่สามารถบันทึกตั้งค่าบัญชีกลางได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleCreateEscrow = async (payload: {
    job: JobPost;
    totalAmount: number;
    depositSlipUrl?: string;
    depositTransferRef?: string;
    depositNote?: string;
  }): Promise<boolean> => {
    if (!user) return false;
    const { job } = payload;
    if (!isAdmin && job.customerUid !== user.uid) {
      showToast('คุณสามารถเปิดรายการพักเงินได้เฉพาะงานของคุณเองเท่านั้น', 'warning');
      return false;
    }
    if (!job.selectedTechnicianId || !job.selectedTechnicianName) {
      showToast('กรุณาเลือกช่างก่อนเปิดรายการพักเงิน', 'info');
      return false;
    }
    const tech = technicians.find((t) => t.id === job.selectedTechnicianId);
    const appMatch = applications.find((a) => a.id === job.selectedApplicationId);
    const techOwnerUid = tech?.ownerUid || appMatch?.applicantUid || '';
    const split = calculateEscrowSplit(payload.totalAmount);
    if (split.totalAmount < 1) return false;
    const nowIso = new Date().toISOString();
    const hasSlip = Boolean(payload.depositSlipUrl);

    const res = await runWithLock(`createEscrow:${job.id}`, async () => {
      try {
        await setDoc(
          doc(db, 'escrow_payments', job.id),
          stripUndefined({
            jobId: job.id,
            jobTitle: job.title,
            customerUid: job.customerUid || user.uid,
            customerName: job.customerName,
            technicianId: job.selectedTechnicianId,
            technicianName: job.selectedTechnicianName,
            technicianOwnerUid: techOwnerUid,
            totalAmount: split.totalAmount,
            firstTranchePercent: 70,
            firstTrancheAmount: split.firstAmount,
            secondTranchePercent: 30,
            secondTrancheAmount: split.secondAmount,
            status: hasSlip ? 'awaiting_verification' : 'awaiting_deposit',
            depositSlipUrl: payload.depositSlipUrl,
            depositTransferRef: payload.depositTransferRef,
            depositNote: payload.depositNote,
            depositSubmittedAt: hasSlip ? nowIso : undefined,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
        );
        showToast(
          hasSlip
            ? 'เปิดรายการพักเงินและส่งสลิปให้แอดมินตรวจสอบเรียบร้อยแล้ว'
            : 'เปิดรายการพักเงิน 70/30 เรียบร้อยแล้ว สามารถโอนและแนบสลิปได้ทันที'
        );
        return true;
      } catch (err) {
        console.error('Error creating escrow:', err);
        showToast(getEscrowErrorText(err, 'ไม่สามารถเปิดรายการพักเงินได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleSubmitEscrowDeposit = async (payload: {
    escrow: EscrowPayment;
    depositSlipUrl: string;
    depositTransferRef: string;
    depositNote: string;
  }): Promise<boolean> => {
    if (!user) return false;
    if (!isAdmin && payload.escrow.customerUid !== user.uid) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`escrowDeposit:${payload.escrow.id}`, async () => {
      try {
        await updateDoc(
          doc(db, 'escrow_payments', payload.escrow.id),
          stripUndefined({
            status: 'awaiting_verification',
            depositSlipUrl: payload.depositSlipUrl,
            depositTransferRef: payload.depositTransferRef,
            depositNote: payload.depositNote,
            depositSubmittedAt: nowIso,
            resolutionNote: '',
            updatedAt: nowIso,
          })
        );
        showToast('ส่งหลักฐานการโอนเรียบร้อยแล้ว รอแอดมินตรวจสอบยอด');
        return true;
      } catch (err) {
        console.error('Error submitting escrow deposit:', err);
        showToast(getEscrowErrorText(err, 'ไม่สามารถส่งสลิปการโอนได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleVerifyEscrowDeposit = async (
    escrow: EscrowPayment,
    approved: boolean,
    note: string
  ): Promise<boolean> => {
    if (!isAdmin) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`escrowVerify:${escrow.id}`, async () => {
      try {
        await updateDoc(
          doc(db, 'escrow_payments', escrow.id),
          stripUndefined({
            status: approved ? 'funded' : 'awaiting_deposit',
            depositVerifiedAt: approved ? nowIso : undefined,
            resolutionNote: note,
            updatedAt: nowIso,
          })
        );
        showToast(
          approved
            ? 'ยืนยันเงินพักครบ 100% แล้ว พร้อมโอนงวดที่ 1 (70%) เมื่ออนุมัติงาน'
            : 'ตีกลับสลิปให้ลูกค้าส่งหลักฐานใหม่เรียบร้อยแล้ว',
          approved ? 'success' : 'info'
        );
        return true;
      } catch (err) {
        console.error('Error verifying escrow deposit:', err);
        showToast(getEscrowErrorText(err, 'ไม่สามารถอัปเดตผลการตรวจสลิปได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleReleaseFirstTranche = async (
    escrow: EscrowPayment,
    releaseRef: string
  ): Promise<boolean> => {
    if (!isAdmin) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`escrowRelease70:${escrow.id}`, async () => {
      try {
        await updateDoc(
          doc(db, 'escrow_payments', escrow.id),
          stripUndefined({
            status: 'first_released',
            firstReleaseRef: releaseRef,
            firstReleasedAt: nowIso,
            updatedAt: nowIso,
          })
        );
        showToast('บันทึกการโอนงวดที่ 1 (70%) เรียบร้อยแล้ว คงพักไว้ 30% รอส่งมอบงาน');
        return true;
      } catch (err) {
        console.error('Error releasing first tranche:', err);
        showToast(getEscrowErrorText(err, 'ไม่สามารถบันทึกการโอนงวดที่ 1 ได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleSubmitEscrowDelivery = async (payload: {
    escrow: EscrowPayment;
    deliveryNote: string;
    deliveryProofUrl?: string;
  }): Promise<boolean> => {
    if (!user) return false;
    if (!isAdmin && payload.escrow.technicianOwnerUid !== user.uid) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`escrowDelivery:${payload.escrow.id}`, async () => {
      try {
        await updateDoc(
          doc(db, 'escrow_payments', payload.escrow.id),
          stripUndefined({
            status: 'delivery_submitted',
            deliveryNote: payload.deliveryNote,
            deliveryProofUrl: payload.deliveryProofUrl,
            deliverySubmittedAt: nowIso,
            updatedAt: nowIso,
          })
        );
        showToast('ส่งมอบงานเรียบร้อยแล้ว รอลูกค้าตรวจรับเพื่อปล่อยงวดที่ 2 (30%)');
        return true;
      } catch (err) {
        console.error('Error submitting delivery:', err);
        showToast(getEscrowErrorText(err, 'ไม่สามารถบันทึกการส่งมอบงานได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleConfirmEscrowDelivery = async (escrow: EscrowPayment): Promise<boolean> => {
    if (!user) return false;
    if (!isAdmin && escrow.customerUid !== user.uid) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`escrowConfirm:${escrow.id}`, async () => {
      try {
        await updateDoc(doc(db, 'escrow_payments', escrow.id), {
          status: 'customer_approved',
          customerApprovedAt: nowIso,
          updatedAt: nowIso,
        });
        showToast('ยืนยันรับมอบงานเสร็จเรียบร้อยแล้ว รอแอดมินโอนงวดที่ 2 (30%) ให้ช่าง');
        return true;
      } catch (err) {
        console.error('Error confirming delivery:', err);
        showToast(getEscrowErrorText(err, 'ไม่สามารถยืนยันการรับมอบงานได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleReleaseSecondTranche = async (
    escrow: EscrowPayment,
    releaseRef: string
  ): Promise<boolean> => {
    if (!isAdmin) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`escrowRelease30:${escrow.id}`, async () => {
      try {
        await updateDoc(
          doc(db, 'escrow_payments', escrow.id),
          stripUndefined({
            status: 'completed',
            secondReleaseRef: releaseRef,
            secondReleasedAt: nowIso,
            updatedAt: nowIso,
          })
        );
        showToast('โอนงวดที่ 2 (30%) และปิดยอด 100% เรียบร้อยแล้ว');
        return true;
      } catch (err) {
        console.error('Error releasing second tranche:', err);
        showToast(getEscrowErrorText(err, 'ไม่สามารถบันทึกการโอนงวดที่ 2 ได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleOpenEscrowDispute = async (
    escrow: EscrowPayment,
    role: 'customer' | 'technician',
    reason: string
  ): Promise<boolean> => {
    if (!user) return false;
    const allowed =
      isAdmin ||
      (role === 'customer' && escrow.customerUid === user.uid) ||
      (role === 'technician' && escrow.technicianOwnerUid === user.uid);
    if (!allowed) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`escrowDispute:${escrow.id}`, async () => {
      try {
        await updateDoc(doc(db, 'escrow_payments', escrow.id), {
          status: 'disputed',
          disputeReason: reason,
          disputeByRole: role,
          disputeAt: nowIso,
          updatedAt: nowIso,
        });
        showToast('แจ้งข้อพิพาทเรียบร้อยแล้ว ระบบระงับการปล่อยเงินเพื่อให้แอดมินตรวจสอบ', 'info');
        return true;
      } catch (err) {
        console.error('Error opening dispute:', err);
        showToast(getEscrowErrorText(err, 'ไม่สามารถแจ้งข้อพิพาทได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleResolveEscrowDispute = async (
    escrow: EscrowPayment,
    outcome: 'completed' | 'refunded',
    note: string
  ): Promise<boolean> => {
    if (!isAdmin) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`escrowResolve:${escrow.id}`, async () => {
      try {
        await updateDoc(
          doc(db, 'escrow_payments', escrow.id),
          stripUndefined({
            status: outcome,
            resolutionNote: note,
            secondReleasedAt: outcome === 'completed' ? nowIso : undefined,
            refundedAt: outcome === 'refunded' ? nowIso : undefined,
            updatedAt: nowIso,
          })
        );
        showToast(
          outcome === 'completed'
            ? 'ปิดข้อพิพาทและบันทึกการโอนส่วนที่เหลือให้ช่างเรียบร้อยแล้ว'
            : 'ปิดข้อพิพาทและบันทึกการคืนเงินให้ลูกค้าเรียบร้อยแล้ว'
        );
        return true;
      } catch (err) {
        console.error('Error resolving dispute:', err);
        showToast(getEscrowErrorText(err, 'ไม่สามารถบันทึกผลการตัดสินได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const getKycErrorText = (err: unknown, fallback: string): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      return 'ยังไม่มีสิทธิ์บันทึกข้อมูลยืนยันตัวตน (permission-denied) กรุณาเพิ่มและ Publish Firestore Rules สำหรับ "kyc_submissions"';
    }
    return fallback;
  };

  const handleSubmitKyc = async (
    payload: Omit<KycSubmission, 'id' | 'submittedAt' | 'updatedAt' | 'status'>
  ): Promise<boolean> => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนส่งเอกสารยืนยันตัวตน (KYC)', 'technicianProfile');
      return false;
    }
    const tech = technicians.find((t) => t.id === payload.techId);
    if (!tech) {
      showToast('ไม่พบข้อมูลโปรไฟล์ช่าง กรุณาบันทึกโปรไฟล์ก่อนส่งเอกสารยืนยันตัวตน', 'warning');
      return false;
    }
    if (!isAdmin && tech.ownerUid !== user.uid) {
      showToast('คุณสามารถส่งเอกสารยืนยันตัวตนได้เฉพาะโปรไฟล์ของตนเองเท่านั้น', 'warning');
      return false;
    }

    const nowIso = new Date().toISOString();
    const res = await runWithLock(`submitKyc:${payload.techId}`, async () => {
      try {
        const cleanDoc = stripUndefined({
          techId: payload.techId,
          techName: payload.techName,
          ownerUid: isAdmin ? tech.ownerUid || user.uid : user.uid,
          entityType: payload.entityType,
          primaryCategory: payload.primaryCategory,
          serviceArea: payload.serviceArea,
          baseProvince: payload.baseProvince,
          baseDistrict: payload.baseDistrict,
          phone: payload.phone,
          lineId: payload.lineId,
          pageUrl: payload.pageUrl,
          idCardFile: payload.idCardFile,
          selfieWithIdFile: payload.selfieWithIdFile,
          companyCertFile: payload.companyCertFile,
          vatCertFile: payload.vatCertFile,
          directorIdFile: payload.directorIdFile,
          toolPhotos: payload.toolPhotos,
          portfolioPhotos: payload.portfolioPhotos,
          certificateFiles: payload.certificateFiles,
          experienceRange: payload.experienceRange,
          preferredBrands: payload.preferredBrands,
          teamSizeOption: payload.teamSizeOption,
          warrantyOption: payload.warrantyOption,
          status: 'pending',
          rejectionReason: '',
          submittedAt: nowIso,
          updatedAt: nowIso,
        });

        // Write strictly to private kyc_submissions collection (never put PII URLs on public technicians docs)
        await setDoc(doc(db, 'kyc_submissions', payload.techId), cleanDoc);
        showToast('ส่งเอกสารยืนยันตัวตนเรียบร้อยแล้ว อยู่ระหว่างการตรวจสอบโดยทีมงาน');
        return true;
      } catch (err) {
        console.error('Error submitting KYC:', err);
        showToast(
          getKycErrorText(err, 'ไม่สามารถส่งข้อมูลยืนยันตัวตนได้ กรุณาลองใหม่อีกครั้ง'),
          'warning'
        );
        return false;
      }
    });
    return Boolean(res);
  };

  const handleApproveKyc = async (submission: KycSubmission): Promise<boolean> => {
    if (!isAdmin || !user) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`approveKyc:${submission.id}`, async () => {
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'kyc_submissions', submission.id), {
          status: 'approved',
          rejectionReason: '',
          reviewedAt: nowIso,
          reviewedByEmail: user.email || ADMIN_EMAIL,
          updatedAt: nowIso,
        });
        batch.update(doc(db, 'technicians', submission.techId), {
          kycStatus: 'approved',
          kycEntityType: submission.entityType,
          primaryCategory: submission.primaryCategory,
          kycRejectionReason: '',
          status: 'approved',
          updatedAt: nowIso,
        });
        await batch.commit();
        showToast(
          `อนุมัติยืนยันตัวตน "${submission.techName}" เรียบร้อยแล้ว แสดงป้าย Verified หน้าเว็บทันที`
        );
        return true;
      } catch (err) {
        console.error('Error approving KYC:', err);
        showToast(
          getKycErrorText(err, 'ไม่สามารถอนุมัติข้อมูลยืนยันตัวตนได้ กรุณาตรวจสอบ Firestore Rules'),
          'warning'
        );
        return false;
      }
    });
    return Boolean(res);
  };

  const handleRejectKyc = async (submission: KycSubmission, reason: string): Promise<boolean> => {
    if (!isAdmin || !user) return false;
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      showToast('กรุณาระบุเหตุผลในการไม่อนุมัติ / ขอข้อมูลเพิ่มเติม', 'info');
      return false;
    }
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`rejectKyc:${submission.id}`, async () => {
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'kyc_submissions', submission.id), {
          status: 'rejected',
          rejectionReason: trimmedReason,
          reviewedAt: nowIso,
          reviewedByEmail: user.email || ADMIN_EMAIL,
          updatedAt: nowIso,
        });
        batch.update(doc(db, 'technicians', submission.techId), {
          kycStatus: 'rejected',
          kycRejectionReason: trimmedReason,
          updatedAt: nowIso,
        });
        await batch.commit();
        showToast(
          `ตีกลับเอกสาร KYC ของ "${submission.techName}" เรียบร้อยแล้ว ช่างจะเห็นเหตุผลเพื่อแก้ไขส่งใหม่`,
          'info'
        );
        return true;
      } catch (err) {
        console.error('Error rejecting KYC:', err);
        showToast(
          getKycErrorText(err, 'ไม่สามารถส่งผลการตรวจสอบ KYC ได้ กรุณาตรวจสอบ Firestore Rules'),
          'warning'
        );
        return false;
      }
    });
    return Boolean(res);
  };

  const getMilestoneErrorText = (err: unknown, fallback: string): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      return 'ยังไม่มีสิทธิ์ดำเนินการงวดงาน 30/40/30 (permission-denied) กรุณาเพิ่มและ Publish Firestore Rules สำหรับ "milestones"';
    }
    return fallback;
  };

  const handleOpenMilestone = (job: JobPost) => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนใช้งานระบบติดตามงาน 30/40/30', null);
      return;
    }
    setMilestoneJobId(job.id);
  };

  const handleCreateMilestone = async (payload: {
    job: JobPost;
    totalAmount: number;
  }): Promise<boolean> => {
    if (!user) return false;
    const { job } = payload;
    if (!job.selectedTechnicianId || !job.selectedTechnicianName) {
      showToast('กรุณาเลือกช่างสำหรับงานนี้ก่อนเปิดติดตามงวดงาน', 'info');
      return false;
    }
    const tech = technicians.find((t) => t.id === job.selectedTechnicianId);
    const appMatch = applications.find((a) => a.id === job.selectedApplicationId);
    const techOwnerUid = tech?.ownerUid || appMatch?.applicantUid || '';
    const canCreate =
      isAdmin || job.customerUid === user.uid || (Boolean(techOwnerUid) && techOwnerUid === user.uid);
    if (!canCreate) {
      showToast('คุณสามารถเปิดใบติดตามงานได้เฉพาะงานที่คุณเกี่ยวข้องเท่านั้น', 'warning');
      return false;
    }
    const split = calculateMilestoneSplit(payload.totalAmount);
    if (split.totalAmount < 1) return false;
    const feeCalc = calculatePlatformFee(split.totalAmount);
    const nowIso = new Date().toISOString();

    const res = await runWithLock(`createMilestone:${job.id}`, async () => {
      try {
        const record: Omit<MilestoneRecord, 'id'> = {
          jobId: job.id,
          jobTitle: job.title,
          customerUid: job.customerUid || user.uid,
          customerName: job.customerName,
          technicianId: job.selectedTechnicianId!,
          technicianName: job.selectedTechnicianName!,
          technicianOwnerUid: techOwnerUid,
          totalAmount: split.totalAmount,
          stage1Amount: split.stage1Amount,
          stage2Amount: split.stage2Amount,
          stage3Amount: split.stage3Amount,
          platformFee: feeCalc.amount,
          platformFeeStatus: feeCalc.status,
          stage1: { status: 'pending_slip' },
          stage2: { status: 'locked', sitePhotos: [] },
          stage3: { status: 'locked', completionPhotos: [] },
          overallStatus: 'in_progress',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await setDoc(doc(db, 'milestones', job.id), stripUndefined(record));
        showToast(
          feeCalc.isExempt
            ? 'เปิดใบติดตามงาน 30/40/30 เรียบร้อยแล้ว (ฟรีค่าธรรมเนียมแพลตฟอร์ม)'
            : `เปิดใบติดตามงาน 30/40/30 เรียบร้อยแล้ว ค่าธรรมเนียมเปิดงาน ${feeCalc.amount.toLocaleString('th-TH')} บาท`
        );
        return true;
      } catch (err) {
        console.error('Error creating milestone:', err);
        showToast(getMilestoneErrorText(err, 'ไม่สามารถเปิดใบติดตามงานได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleSubmitPlatformFeeSlip = async (
    milestone: MilestoneRecord,
    slip: MilestoneFileRef,
    note: string
  ): Promise<boolean> => {
    if (!user) return false;
    if (!isAdmin && milestone.technicianOwnerUid !== user.uid) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`milestoneFeeSlip:${milestone.id}`, async () => {
      try {
        await updateDoc(doc(db, 'milestones', milestone.id), {
          platformFeeSlip: stripUndefined(slip as unknown as Record<string, unknown>),
          platformFeeNote: note,
          platformFeeStatus: 'pending',
          platformFeeSubmittedAt: nowIso,
          updatedAt: nowIso,
        });
        showToast('ส่งสลิปชำระค่าธรรมเนียมแพลตฟอร์มเรียบร้อยแล้ว รอแอดมินตรวจสอบ');
        return true;
      } catch (err) {
        console.error('Error submitting platform fee slip:', err);
        showToast(getMilestoneErrorText(err, 'ไม่สามารถส่งสลิปค่าธรรมเนียมได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleAdminVerifyPlatformFee = async (
    milestone: MilestoneRecord,
    alsoVerifyStage1 = false,
    adminNote = ''
  ): Promise<boolean> => {
    if (!isAdmin || !user) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`milestoneVerifyFee:${milestone.id}`, async () => {
      try {
        const updatePayload: Record<string, unknown> = {
          platformFeeStatus: 'paid',
          platformFeeVerifiedAt: nowIso,
          platformFeeVerifiedByEmail: user.email || ADMIN_EMAIL,
          updatedAt: nowIso,
        };
        if (adminNote) {
          updatePayload.adminNote = adminNote;
        }
        if (alsoVerifyStage1) {
          updatePayload.stage1 = stripUndefined({
            ...milestone.stage1,
            status: 'verified',
            adminVerifiedAt: nowIso,
            adminVerifiedByEmail: user.email || ADMIN_EMAIL,
          });
          updatePayload.stage2 = stripUndefined({
            ...milestone.stage2,
            status:
              milestone.stage2.status === 'locked'
                ? 'pending_site_photo'
                : milestone.stage2.status,
          });
        }
        await updateDoc(doc(db, 'milestones', milestone.id), updatePayload);
        showToast(
          alsoVerifyStage1
            ? 'รับทราบงวดที่ 1 และยืนยันชำระค่าธรรมเนียมแพลตฟอร์มเรียบร้อยแล้ว'
            : 'ยืนยันชำระค่าธรรมเนียมแพลตฟอร์มเรียบร้อยแล้ว'
        );
        return true;
      } catch (err) {
        console.error('Error verifying platform fee:', err);
        showToast(getMilestoneErrorText(err, 'ไม่สามารถยืนยันค่าธรรมเนียมได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleUpdateMilestoneTechBank = async (
    milestone: MilestoneRecord,
    bankInfo: {
      techBankName: string;
      techBankAccountName: string;
      techBankAccountNumber: string;
      techPromptPayId: string;
    }
  ): Promise<boolean> => {
    if (!user) return false;
    if (!isAdmin && milestone.technicianOwnerUid !== user.uid) return false;
    const res = await runWithLock(`milestoneBank:${milestone.id}`, async () => {
      try {
        await updateDoc(doc(db, 'milestones', milestone.id), {
          ...bankInfo,
          updatedAt: new Date().toISOString(),
        });
        showToast('บันทึกบัญชีรับเงินตรงของช่างเรียบร้อยแล้ว');
        return true;
      } catch (err) {
        console.error('Error updating milestone bank:', err);
        showToast(getMilestoneErrorText(err, 'ไม่สามารถบันทึกบัญชีรับเงินได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleSubmitMilestoneSlip = async (
    milestone: MilestoneRecord,
    stage: 1 | 2 | 3,
    slip: MilestoneFileRef,
    transferNote: string
  ): Promise<boolean> => {
    if (!user) return false;
    if (!isAdmin && milestone.customerUid !== user.uid) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`milestoneSlip:${milestone.id}:${stage}`, async () => {
      try {
        const updatePayload: Record<string, unknown> = { updatedAt: nowIso };
        if (stage === 1) {
          updatePayload.stage1 = stripUndefined({
            ...milestone.stage1,
            status: 'pending_tech_confirm',
            slip,
            transferNote,
            customerSubmittedAt: nowIso,
          });
        } else if (stage === 2) {
          updatePayload.stage2 = stripUndefined({
            ...milestone.stage2,
            status: 'pending_admin',
            slip,
            transferNote,
            customerSubmittedAt: nowIso,
          });
        } else {
          updatePayload.stage3 = stripUndefined({
            ...milestone.stage3,
            status: 'pending_admin',
            slip,
            transferNote,
            customerSubmittedAt: nowIso,
          });
        }
        await updateDoc(doc(db, 'milestones', milestone.id), updatePayload);
        showToast(
          stage === 1
            ? 'ส่งสลิปมัดจำ 30% เรียบร้อยแล้ว รอช่างกดยืนยันรับเงิน'
            : `ส่งสลิปงวดที่ ${stage} เรียบร้อยแล้ว รอแอดมินตรวจสอบ`
        );
        return true;
      } catch (err) {
        console.error('Error submitting milestone slip:', err);
        showToast(getMilestoneErrorText(err, 'ไม่สามารถบันทึกสลิปงวดงานได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleTechConfirmMilestoneStage1 = async (
    milestone: MilestoneRecord
  ): Promise<boolean> => {
    if (!user) return false;
    if (!isAdmin && milestone.technicianOwnerUid !== user.uid) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`milestoneTechConfirm:${milestone.id}`, async () => {
      try {
        await updateDoc(doc(db, 'milestones', milestone.id), {
          stage1: stripUndefined({
            ...milestone.stage1,
            status: 'pending_admin',
            techConfirmedAt: nowIso,
          }),
          updatedAt: nowIso,
        });
        showToast('ยืนยันได้รับเงินมัดจำ 30% เรียบร้อยแล้ว รอแอดมินกดรับทราบ');
        return true;
      } catch (err) {
        console.error('Error confirming stage 1:', err);
        showToast(getMilestoneErrorText(err, 'ไม่สามารถยืนยันการรับเงินได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleTechSubmitMilestonePhotos = async (
    milestone: MilestoneRecord,
    stage: 2 | 3,
    photos: MilestoneFileRef[],
    note: string
  ): Promise<boolean> => {
    if (!user) return false;
    if (!isAdmin && milestone.technicianOwnerUid !== user.uid) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`milestonePhotos:${milestone.id}:${stage}`, async () => {
      try {
        if (stage === 2) {
          await updateDoc(doc(db, 'milestones', milestone.id), {
            stage2: stripUndefined({
              ...milestone.stage2,
              status: 'pending_slip',
              sitePhotos: [...milestone.stage2.sitePhotos, ...photos].slice(0, 8),
              techNote: note,
              techSubmittedAt: nowIso,
            }),
            updatedAt: nowIso,
          });
          showToast('ส่งรูปหน้างานงวดที่ 2 เรียบร้อยแล้ว รอลูกค้าโอนและแนบสลิป 40%');
        } else {
          await updateDoc(doc(db, 'milestones', milestone.id), {
            stage3: stripUndefined({
              ...milestone.stage3,
              status: 'pending_slip',
              completionPhotos: [...milestone.stage3.completionPhotos, ...photos].slice(0, 8),
              warrantyNote: note,
              techSubmittedAt: nowIso,
            }),
            updatedAt: nowIso,
          });
          showToast('ส่งมอบงานและหลักฐานรับประกันเรียบร้อยแล้ว รอลูกค้าโอนงวดสุดท้าย 30%');
        }
        return true;
      } catch (err) {
        console.error('Error submitting milestone photos:', err);
        showToast(getMilestoneErrorText(err, 'ไม่สามารถบันทึกรูปหลักฐานได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleAdminVerifyMilestoneStage = async (
    milestone: MilestoneRecord,
    stage: 1 | 2 | 3,
    adminNote: string
  ): Promise<boolean> => {
    if (!isAdmin || !user) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`milestoneVerify:${milestone.id}:${stage}`, async () => {
      try {
        const updatePayload: Record<string, unknown> = {
          adminNote,
          updatedAt: nowIso,
        };
        if (stage === 1) {
          updatePayload.stage1 = stripUndefined({
            ...milestone.stage1,
            status: 'verified',
            adminVerifiedAt: nowIso,
            adminVerifiedByEmail: user.email || ADMIN_EMAIL,
          });
          updatePayload.stage2 = stripUndefined({
            ...milestone.stage2,
            status:
              milestone.stage2.status === 'locked'
                ? 'pending_site_photo'
                : milestone.stage2.status,
          });
        } else if (stage === 2) {
          updatePayload.stage2 = stripUndefined({
            ...milestone.stage2,
            status: 'verified',
            adminVerifiedAt: nowIso,
            adminVerifiedByEmail: user.email || ADMIN_EMAIL,
          });
          updatePayload.stage3 = stripUndefined({
            ...milestone.stage3,
            status:
              milestone.stage3.status === 'locked'
                ? 'pending_completion_photo'
                : milestone.stage3.status,
          });
        } else {
          updatePayload.stage3 = stripUndefined({
            ...milestone.stage3,
            status: 'closed',
            adminClosedAt: nowIso,
            adminClosedByEmail: user.email || ADMIN_EMAIL,
          });
          updatePayload.overallStatus = 'completed';
        }
        await updateDoc(doc(db, 'milestones', milestone.id), updatePayload);
        showToast(
          stage === 3
            ? 'ปิดงานครบ 3 งวดสมบูรณ์แล้ว เปิดสิทธิ์ให้ลูกค้าและช่างรีวิว 2 ทางได้ทันที'
            : `แอดมินรับทราบงวดที่ ${stage} เรียบร้อยแล้ว ปลดล็อกงวดถัดไปให้ดำเนินการต่อ`
        );
        return true;
      } catch (err) {
        console.error('Error verifying milestone stage:', err);
        showToast(getMilestoneErrorText(err, 'ไม่สามารถอัปเดตสถานะงวดงานได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleOpenMilestoneDispute = async (
    milestone: MilestoneRecord,
    role: 'customer' | 'technician',
    reason: string
  ): Promise<boolean> => {
    if (!user) return false;
    const allowed =
      isAdmin ||
      (role === 'customer' && milestone.customerUid === user.uid) ||
      (role === 'technician' && milestone.technicianOwnerUid === user.uid);
    if (!allowed) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`milestoneDispute:${milestone.id}`, async () => {
      try {
        await updateDoc(doc(db, 'milestones', milestone.id), {
          overallStatus: 'disputed',
          disputeReason: reason,
          disputeByRole: role,
          disputeAt: nowIso,
          updatedAt: nowIso,
        });
        const jobRoomId = getJobChatRoomId(milestone.jobId);
        if (chatRooms.some((r) => r.id === jobRoomId)) {
          try {
            await updateDoc(doc(db, 'chat_rooms', jobRoomId), {
              hasDispute: true,
              updatedAt: nowIso,
            });
          } catch {
            // Safely ignore if chat rules are not yet published
          }
        }
        showToast('ส่งเรื่องแจ้งปัญหาให้แอดมินช่วยตรวจสอบเรียบร้อยแล้ว', 'info');
        return true;
      } catch (err) {
        console.error('Error opening milestone dispute:', err);
        showToast(getMilestoneErrorText(err, 'ไม่สามารถแจ้งปัญหาได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleAdminResolveMilestoneDispute = async (
    milestone: MilestoneRecord,
    outcome: 'resume' | 'close',
    adminNote: string
  ): Promise<boolean> => {
    if (!isAdmin || !user) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`milestoneResolve:${milestone.id}`, async () => {
      try {
        const updatePayload: Record<string, unknown> = {
          overallStatus: outcome === 'close' ? 'completed' : 'in_progress',
          adminNote,
          resolvedAt: nowIso,
          updatedAt: nowIso,
        };
        if (outcome === 'close') {
          updatePayload.stage3 = stripUndefined({
            ...milestone.stage3,
            status: 'closed',
            adminClosedAt: nowIso,
            adminClosedByEmail: user.email || ADMIN_EMAIL,
          });
        }
        await updateDoc(doc(db, 'milestones', milestone.id), updatePayload);
        const jobRoomId = getJobChatRoomId(milestone.jobId);
        if (chatRooms.some((r) => r.id === jobRoomId)) {
          try {
            await updateDoc(doc(db, 'chat_rooms', jobRoomId), {
              hasDispute: false,
              updatedAt: nowIso,
            });
          } catch {
            // Safely ignore if chat rules are not yet published
          }
        }
        showToast(
          outcome === 'close'
            ? 'ปิดข้อพิพาทและปิดงานเรียบร้อยแล้ว เปิดสิทธิ์รีวิว 2 ทางแล้ว'
            : 'เคลียร์ข้อพิพาทเรียบร้อยแล้ว คู่สัญญาสามารถดำเนินงานต่อได้'
        );
        return true;
      } catch (err) {
        console.error('Error resolving milestone dispute:', err);
        showToast(getMilestoneErrorText(err, 'ไม่สามารถบันทึกผลการตัดสินได้'), 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleSavePlatformPayment = async (
    settings: Omit<PlatformPaymentSettings, 'updatedAt'>
  ): Promise<boolean> => {
    if (!isAdmin) return false;
    const res = await runWithLock('savePlatformPayment', async () => {
      try {
        await setDoc(
          doc(db, 'platform_settings', 'payment'),
          stripUndefined({
            ...settings,
            updatedAt: new Date().toISOString(),
          })
        );
        showToast('บันทึกหมายเลข PromptPay แพลตฟอร์มเรียบร้อยแล้ว');
        return true;
      } catch (err) {
        console.error('Error saving platform payment:', err);
        showToast(
          'ไม่สามารถบันทึกตั้งค่า PromptPay ได้ กรุณาตรวจสอบ Firestore Rules สำหรับ "platform_settings"',
          'warning'
        );
        return false;
      }
    });
    return Boolean(res);
  };

  const handleSubmitMembershipOrder = async (payload: {
    techId: string;
    techName: string;
    ownerUid: string;
    currentLevel: TechnicianLevel;
    targetLevel: TechnicianLevel;
    billingCycle: MembershipBillingCycle;
    amount: number;
    slip: MilestoneFileRef;
    transferRef?: string;
    note?: string;
    avgRatingAtSubmission?: number;
    reviewCountAtSubmission?: number;
  }): Promise<boolean> => {
    if (!user) return false;
    const tech = technicians.find((t) => t.id === payload.techId);
    if (!tech || (!isAdmin && tech.ownerUid !== user.uid)) {
      showToast('คุณสามารถส่งคำขออัปเกรดได้เฉพาะโปรไฟล์ของตนเองเท่านั้น', 'warning');
      return false;
    }
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`submitMembership:${payload.techId}`, async () => {
      try {
        await addDoc(
          collection(db, 'membership_orders'),
          stripUndefined({
            ...payload,
            ownerUid: isAdmin ? tech.ownerUid || user.uid : user.uid,
            status: 'pending',
            rejectionReason: '',
            submittedAt: nowIso,
            updatedAt: nowIso,
          })
        );
        showToast(
          `ส่งสลิปขออัปเกรดเป็น Level ${payload.targetLevel} เรียบร้อยแล้ว รอแอดมินตรวจสอบ`
        );
        return true;
      } catch (err) {
        console.error('Error submitting membership order:', err);
        showToast(
          'ไม่สามารถส่งคำขออัปเกรดได้ กรุณาตรวจสอบ Firestore Rules สำหรับ "membership_orders"',
          'warning'
        );
        return false;
      }
    });
    return Boolean(res);
  };

  const handleApproveMembershipOrder = async (order: MembershipOrder): Promise<boolean> => {
    if (!isAdmin || !user) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`approveMembership:${order.id}`, async () => {
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'membership_orders', order.id), {
          status: 'approved',
          rejectionReason: '',
          reviewedAt: nowIso,
          reviewedByEmail: user.email || ADMIN_EMAIL,
          updatedAt: nowIso,
        });
        const techUpdate: Record<string, unknown> = {
          level: order.targetLevel,
          updatedAt: nowIso,
        };
        if (order.targetLevel >= 4) {
          techUpdate.featured = true;
        }
        batch.update(doc(db, 'technicians', order.techId), techUpdate);
        await batch.commit();
        showToast(
          `อนุมัติอัปเกรด "${order.techName}" เป็น Level ${order.targetLevel} เรียบร้อยแล้ว${
            order.targetLevel >= 4 ? ' (เปิดป้ายแนะนำ Featured อัตโนมัติ)' : ''
          }`
        );
        return true;
      } catch (err) {
        console.error('Error approving membership order:', err);
        showToast('ไม่สามารถอนุมัติการอัปเกรดได้ กรุณาตรวจสอบ Firestore Rules', 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  const handleRejectMembershipOrder = async (
    order: MembershipOrder,
    reason: string
  ): Promise<boolean> => {
    if (!isAdmin || !user) return false;
    const nowIso = new Date().toISOString();
    const res = await runWithLock(`rejectMembership:${order.id}`, async () => {
      try {
        await updateDoc(doc(db, 'membership_orders', order.id), {
          status: 'rejected',
          rejectionReason: reason,
          reviewedAt: nowIso,
          reviewedByEmail: user.email || ADMIN_EMAIL,
          updatedAt: nowIso,
        });
        showToast(`ตีกลับสลิปอัปเกรดของ "${order.techName}" เรียบร้อยแล้ว`, 'info');
        return true;
      } catch (err) {
        console.error('Error rejecting membership order:', err);
        showToast('ไม่สามารถตีกลับคำขออัปเกรดได้', 'warning');
        return false;
      }
    });
    return Boolean(res);
  };

  // --- 3-Channel Chat System Handlers ---
  const getChatErrorText = (err: unknown, fallback: string): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      return 'ยังไม่มีสิทธิ์เข้าใช้งานห้องแชต (permission-denied) กรุณาเพิ่มและ Publish Firestore Rules สำหรับ "chat_rooms"';
    }
    return fallback;
  };

  const resolveChatViewerRole = (room: ChatRoom): ChatSenderRole => {
    if (!user) return 'customer';
    if (isAdmin && activeRole === 'admin') return 'admin';
    if (room.type === 'support_customer') {
      return room.customerUid === user.uid ? 'customer' : isAdmin ? 'admin' : 'customer';
    }
    if (room.type === 'support_tech') {
      return room.technicianOwnerUid === user.uid ? 'technician' : isAdmin ? 'admin' : 'technician';
    }
    if (room.customerUid === user.uid) return 'customer';
    if (isAdmin) return 'admin';
    return 'technician';
  };

  const handleOpenJobChat = async (job: JobPost) => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนใช้งานห้องแชตประจำงาน', null);
      return;
    }
    const tech = technicians.find((t) => t.id === job.selectedTechnicianId);
    const appMatch = applications.find((a) => a.id === job.selectedApplicationId);
    const milestoneMatch = milestones.find((m) => m.jobId === job.id);
    const techOwnerUid =
      tech?.ownerUid || appMatch?.applicantUid || milestoneMatch?.technicianOwnerUid || '';
    const allowed =
      isAdmin ||
      job.customerUid === user.uid ||
      (Boolean(techOwnerUid) && techOwnerUid === user.uid);
    if (!allowed) {
      showToast('ห้องแชตนี้เปิดให้เฉพาะลูกค้า ช่างที่ได้รับเลือก และแอดมินเท่านั้น', 'warning');
      return;
    }
    const roomId = getJobChatRoomId(job.id);
    const existing = chatRooms.find((r) => r.id === roomId);
    setChatInitialDraft('');
    if (existing) {
      setActiveChatRoomId(roomId);
      return;
    }
    const nowIso = new Date().toISOString();
    try {
      await setDoc(
        doc(db, 'chat_rooms', roomId),
        stripUndefined({
          type: 'job_pair',
          jobId: job.id,
          jobTitle: job.title,
          title: job.title,
          customerUid: job.customerUid || user.uid,
          customerName: job.customerName,
          technicianId: job.selectedTechnicianId,
          technicianOwnerUid: techOwnerUid,
          technicianName: job.selectedTechnicianName || tech?.name || 'ช่างประจำงาน',
          hasDispute: milestoneMatch?.overallStatus === 'disputed',
          unreadByCustomer: 0,
          unreadByTechnician: 0,
          unreadByAdmin: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
        { merge: true }
      );
      setActiveChatRoomId(roomId);
    } catch (err) {
      console.error('Error opening job chat room:', err);
      showToast(getChatErrorText(err, 'ไม่สามารถเปิดห้องแชตประจำงานได้'), 'warning');
    }
  };

  const handleOpenCustomerSupportChat = async (draftText = '') => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนติดต่อแอดมินผ่านแชต', null);
      return;
    }
    const roomId = getCustomerSupportRoomId(user.uid);
    const existing = chatRooms.find((r) => r.id === roomId);
    setChatInitialDraft(draftText);
    if (existing) {
      setActiveChatRoomId(roomId);
      return;
    }
    const customerName =
      user.displayName?.trim() ||
      jobs.find((j) => j.customerUid === user.uid)?.customerName ||
      user.email?.split('@')[0] ||
      'ลูกค้า';
    const nowIso = new Date().toISOString();
    try {
      await setDoc(
        doc(db, 'chat_rooms', roomId),
        stripUndefined({
          type: 'support_customer',
          title: `สอบถามแอดมิน · ${customerName}`,
          customerUid: user.uid,
          customerName,
          unreadByCustomer: 0,
          unreadByTechnician: 0,
          unreadByAdmin: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
        { merge: true }
      );
      setActiveChatRoomId(roomId);
    } catch (err) {
      console.error('Error opening customer support chat:', err);
      showToast(getChatErrorText(err, 'ไม่สามารถเปิดแชตติดต่อแอดมินได้'), 'warning');
    }
  };

  const handleOpenTechSupportChat = async (draftText = '') => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบก่อนติดต่อแอดมินผ่านแชต', null);
      return;
    }
    const roomId = getTechSupportRoomId(user.uid);
    const existing = chatRooms.find((r) => r.id === roomId);
    setChatInitialDraft(draftText);
    if (existing) {
      setActiveChatRoomId(roomId);
      return;
    }
    const myTech =
      technicians.find((t) => t.id === activeTechId && t.ownerUid === user.uid) ||
      technicians.find((t) => t.ownerUid === user.uid);
    const technicianName =
      myTech?.name || user.displayName?.trim() || user.email?.split('@')[0] || 'ช่าง';
    const nowIso = new Date().toISOString();
    try {
      await setDoc(
        doc(db, 'chat_rooms', roomId),
        stripUndefined({
          type: 'support_tech',
          title: `ติดต่อแอดมิน · ${technicianName}`,
          technicianId: myTech?.id,
          technicianOwnerUid: user.uid,
          technicianName,
          unreadByCustomer: 0,
          unreadByTechnician: 0,
          unreadByAdmin: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
        { merge: true }
      );
      setActiveChatRoomId(roomId);
    } catch (err) {
      console.error('Error opening tech support chat:', err);
      showToast(getChatErrorText(err, 'ไม่สามารถเปิดแชตติดต่อแอดมินได้'), 'warning');
    }
  };

  const handleSendChatMessage = async (
    room: ChatRoom,
    text: string,
    attachment?: MilestoneFileRef
  ): Promise<boolean> => {
    if (!user) return false;
    const senderRole = resolveChatViewerRole(room);
    const myTech = technicians.find((t) => t.ownerUid === user.uid);
    const senderName =
      senderRole === 'admin'
        ? 'แอดมิน ProLink-Tech'
        : senderRole === 'technician'
        ? myTech?.name || room.technicianName || user.displayName || 'ช่าง'
        : room.customerName || user.displayName || user.email?.split('@')[0] || 'ลูกค้า';
    const nowIso = new Date().toISOString();
    const previewText = text || (attachment ? `[ไฟล์แนบ: ${attachment.name}]` : '');

    try {
      await addDoc(
        collection(db, 'chat_rooms', room.id, 'messages'),
        stripUndefined({
          roomId: room.id,
          senderUid: user.uid,
          senderName,
          senderRole,
          text,
          attachment,
          createdAt: nowIso,
        })
      );

      const roomUpdates: Record<string, unknown> = {
        lastMessageText: previewText.slice(0, 140),
        lastMessageSenderRole: senderRole,
        lastMessageAt: nowIso,
        updatedAt: nowIso,
      };
      if (room.type === 'support_customer') {
        if (senderRole === 'admin') {
          roomUpdates.unreadByAdmin = 0;
          roomUpdates.unreadByCustomer = increment(1);
        } else {
          roomUpdates.unreadByCustomer = 0;
          roomUpdates.unreadByAdmin = increment(1);
        }
      } else if (room.type === 'support_tech') {
        if (senderRole === 'admin') {
          roomUpdates.unreadByAdmin = 0;
          roomUpdates.unreadByTechnician = increment(1);
        } else {
          roomUpdates.unreadByTechnician = 0;
          roomUpdates.unreadByAdmin = increment(1);
        }
      } else {
        if (senderRole === 'admin') {
          roomUpdates.unreadByAdmin = 0;
          roomUpdates.unreadByCustomer = increment(1);
          roomUpdates.unreadByTechnician = increment(1);
        } else if (senderRole === 'customer') {
          roomUpdates.unreadByCustomer = 0;
          roomUpdates.unreadByTechnician = increment(1);
          if (room.hasDispute) roomUpdates.unreadByAdmin = increment(1);
        } else {
          roomUpdates.unreadByTechnician = 0;
          roomUpdates.unreadByCustomer = increment(1);
          if (room.hasDispute) roomUpdates.unreadByAdmin = increment(1);
        }
      }
      await updateDoc(doc(db, 'chat_rooms', room.id), roomUpdates);
      return true;
    } catch (err) {
      console.error('Error sending chat message:', err);
      showToast(getChatErrorText(err, 'ไม่สามารถส่งข้อความได้ กรุณาลองใหม่อีกครั้ง'), 'warning');
      return false;
    }
  };

  const handleMarkChatRoomRead = async (room: ChatRoom, viewerRole: ChatSenderRole) => {
    if (!user) return;
    if (getRoomUnreadCount(room, viewerRole) <= 0) return;
    const field =
      viewerRole === 'admin'
        ? 'unreadByAdmin'
        : viewerRole === 'customer'
        ? 'unreadByCustomer'
        : 'unreadByTechnician';
    try {
      await updateDoc(doc(db, 'chat_rooms', room.id), { [field]: 0 });
    } catch {
      // Ignore silent read-receipt errors
    }
  };

  const activeChatRoom = activeChatRoomId
    ? chatRooms.find((r) => r.id === activeChatRoomId) || null
    : null;

  const missingNewCategorySamples = NEW_CATEGORY_SAMPLE_TECHNICIANS.filter(
    (sample) => !technicians.some((existing) => existing.id === sample.id)
  );

  // Only show preview sample teams before they have ever been persisted in Firestore (avoids resurrecting deleted samples)
  const customerTechnicians =
    loadingMap.technicians || samplesEverPersisted
      ? technicians
      : [...technicians, ...missingNewCategorySamples];

  const handleAddSampleNewCategoryTechs = async () => {
    if (!isAdmin || !user) return;
    if (missingNewCategorySamples.length === 0) {
      showToast('มีทีมช่างตัวอย่างทั้ง 4 สายงานใหม่อยู่ในระบบครบแล้ว', 'info');
      return;
    }
    await runWithLock('addSamples', async () => {
      try {
        for (const sample of missingNewCategorySamples) {
          const { id, ...data } = sample;
          await setDoc(
            doc(db, 'technicians', id),
            stripUndefined({
              ...data,
              ownerUid: user.uid,
              updatedAt: new Date().toISOString(),
            })
          );
        }
        setSamplesEverPersisted(true);
        try {
          window.localStorage.setItem(SAMPLES_PERSISTED_KEY, '1');
        } catch {
          // Ignore storage errors
        }
        showToast(
          `เพิ่มทีมช่างตัวอย่าง ${missingNewCategorySamples.length} ทีม (Telephone, Fire Alarm, Solar Cell, LED & TV) เรียบร้อยแล้ว`
        );
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        if (code === 'permission-denied') {
          showToast(
            'Firestore Rules ยังไม่อนุญาตให้เขียนข้อมูลใน collection "technicians" กรุณาอัปเดตและ Publish Rules ใน Firebase Console ก่อนกดอีกครั้ง',
            'warning'
          );
        } else {
          showToast(getThaiFirestoreError(err), 'warning');
        }
      }
    });
  };

  const pendingCount = isAdmin ? technicians.filter((t) => t.status === 'pending').length : 0;
  const ownProfileAvatar = user
    ? technicians.find((t) => t.ownerUid === user.uid && t.avatarUrl)?.avatarUrl || ''
    : '';

  const handleOpenMyProfile = () => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบเพื่อจัดการโปรไฟล์ของคุณ', 'technicianProfile');
      return;
    }
    setTechDefaultTab('profile');
    setActiveRole('technician');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMobileHome = () => {
    setMobileCustomerSection('home');
    setActiveRole('customer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMobileSearch = () => {
    setMobileCustomerSection('search');
    setActiveRole('customer');
    window.setTimeout(() => {
      const el = document.getElementById('technician-directory');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  const activeMobileTab: MobileNavTab | null =
    activeRole === 'admin'
      ? null
      : activeRole === 'technician'
      ? techDefaultTab === 'jobs' || techDefaultTab === 'applied'
        ? 'jobs'
        : 'profile'
      : mobileCustomerSection;

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 text-slate-900">
      <Navbar
        activeRole={activeRole}
        user={user}
        isAdmin={isAdmin}
        profileAvatarUrl={ownProfileAvatar}
        onChangeRole={handleChangeRole}
        onOpenProfile={handleOpenMyProfile}
        onOpenAuth={() => openAuthPrompt(null, null)}
        onSignOut={handleSignOut}
        pendingCount={pendingCount}
      />

      <main className="flex-1 pb-24 md:pb-0">
        {dbError && (
          <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {dbError}
            </div>
          </div>
        )}

        {(isLoading || !authReady) && (
          <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-blue-900">
              กำลังโหลดข้อมูลล่าสุด...
            </div>
          </div>
        )}

        {activeRole === 'customer' && (
          <CustomerView
            technicians={customerTechnicians}
            jobs={jobs}
            applications={applications}
            reviews={reviews}
            selectedCategory={selectedCategory}
            currentUserUid={user?.uid}
            isAdmin={isAdmin}
            customerLocation={customerLocation}
            onChangeCustomerLocation={handleChangeCustomerLocation}
            onSelectCategory={setSelectedCategory}
            onOpenPostJob={handleRequestPostJob}
            onViewTechnician={(tech) => {
              trackTechView(tech);
              setViewingTech(tech);
            }}
            onGoToApplyJobs={handleGoToApplyJobs}
            onViewJobApplicants={(job) => setSelectedJobIdForApplicants(job.id)}
            onEditJob={handleRequestEditJob}
            onToggleJobStatus={handleToggleJobStatus}
            onDeleteJob={handleDeleteJob}
            onOpenReviewTechnician={handleOpenReviewTechnician}
            escrowPayments={escrowPayments}
            onOpenEscrow={handleOpenEscrow}
            milestones={milestones}
            onOpenMilestone={handleOpenMilestone}
            chatRooms={chatRooms}
            onOpenJobChat={handleOpenJobChat}
            onOpenSupportChat={handleOpenCustomerSupportChat}
            totalViews={totalViews}
            onTrackSearch={trackSearchFilter}
            onTrackNearbyClick={trackNearbyClick}
          />
        )}

        {activeRole === 'technician' &&
          (user ? (
            <Suspense
              fallback={
                <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                  <div className="rounded-2xl border border-gray-200 bg-white px-5 py-10 text-center text-sm text-gray-500">
                    กำลังโหลดหน้าพื้นที่ช่าง...
                  </div>
                </div>
              }
            >
              <TechnicianView
                technicians={technicians}
                currentUserUid={user.uid}
                isAdmin={isAdmin}
                activeTechId={activeTechId}
                onChangeActiveTechId={setActiveTechId}
                onSaveProfile={handleSaveProfile}
                jobs={jobs}
                applications={applications}
                reviews={reviews}
                onApplyJob={handleApplyJob}
                onWithdrawApplication={handleWithdrawApplication}
                onOpenReviewCustomer={handleOpenReviewCustomer}
                escrowPayments={escrowPayments}
                onOpenEscrow={handleOpenEscrow}
                kycSubmissions={kycSubmissions}
                onSubmitKyc={handleSubmitKyc}
                milestones={milestones}
                onOpenMilestone={handleOpenMilestone}
                membershipOrders={membershipOrders}
                platformPayment={platformPayment}
                onSubmitMembershipOrder={handleSubmitMembershipOrder}
                onNotify={showToast}
                defaultTab={techDefaultTab}
                onTabChange={setTechDefaultTab}
                chatRooms={chatRooms}
                onOpenJobChat={handleOpenJobChat}
                onOpenSupportChat={handleOpenTechSupportChat}
              />
            </Suspense>
          ) : (
            <div className="mx-auto max-w-xl px-4 py-16 text-center">
              <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-xs">
                <Lock className="mx-auto h-10 w-10 text-blue-900" strokeWidth={1.8} />
                <h2 className="mt-4 text-xl font-bold text-slate-900">
                  กรุณาเข้าสู่ระบบสำหรับช่างและทีมช่าง
                </h2>
                <p className="mt-2 text-sm text-gray-600">
                  โปรไฟล์ช่างจะผูกกับบัญชีของคุณโดยตรง เพื่อให้คุณสามารถสร้างและแก้ไขข้อมูลได้เฉพาะโปรไฟล์ของตนเอง
                </p>
                <button
                  type="button"
                  onClick={() =>
                    openAuthPrompt(
                      'เข้าสู่ระบบเพื่อจัดการโปรไฟล์ช่างและสมัครรับงาน',
                      'technicianProfile'
                    )
                  }
                  className="mt-6 rounded-lg bg-blue-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                >
                  เข้าสู่ระบบ / สมัครสมาชิก
                </button>
              </div>
            </div>
          ))}

        {activeRole === 'admin' && isAdmin && (
          <Suspense
            fallback={
              <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                <div className="rounded-2xl border border-gray-200 bg-white px-5 py-10 text-center text-sm text-gray-500">
                  กำลังโหลดแดชบอร์ดแอดมิน...
                </div>
              </div>
            }
          >
            <AdminView
              technicians={technicians}
              jobs={jobs}
              applications={applications}
              reviews={reviews}
              onUpdateTechStatus={handleUpdateTechStatus}
              onUpdateTechLevel={handleUpdateTechLevel}
              onToggleFeatured={handleToggleFeatured}
              onToggleJobStatus={handleToggleJobStatus}
              onDeleteJob={handleDeleteJob}
              onDeleteReview={handleDeleteReview}
              onViewJobApplicants={(job) => setSelectedJobIdForApplicants(job.id)}
              onEditJob={handleRequestEditJob}
              missingNewCategorySampleCount={missingNewCategorySamples.length}
              onAddSampleNewCategoryTechs={handleAddSampleNewCategoryTechs}
              analyticsSummary={analyticsSummary}
              kycSubmissions={kycSubmissions}
              onApproveKyc={handleApproveKyc}
              onRejectKyc={handleRejectKyc}
              milestones={milestones}
              onOpenMilestone={handleOpenMilestone}
              onAdminVerifyPlatformFee={handleAdminVerifyPlatformFee}
              membershipOrders={membershipOrders}
              platformPayment={platformPayment}
              onSavePlatformPayment={handleSavePlatformPayment}
              onApproveMembershipOrder={handleApproveMembershipOrder}
              onRejectMembershipOrder={handleRejectMembershipOrder}
              chatRooms={chatRooms}
              onOpenChatRoom={(room) => {
                setChatInitialDraft('');
                setActiveChatRoomId(room.id);
              }}
              onNotify={showToast}
            />
          </Suspense>
        )}
      </main>

      <Footer
        isAdmin={isAdmin}
        onSelectCategory={(cat) => setSelectedCategory(cat)}
        onChangeRole={handleChangeRole}
      />

      <Suspense fallback={null}>
        {isPostJobOpen && (
          <PostJobModal
            isOpen={isPostJobOpen}
            onClose={() => {
              setIsPostJobOpen(false);
              setEditingJob(null);
            }}
            onSubmitJob={handleSubmitJob}
            editingJob={editingJob}
            onUpdateJob={handleUpdateJob}
          />
        )}

        {selectedJobForApplicants && (
          <JobApplicantsModal
            job={selectedJobForApplicants}
            applications={applications}
            technicians={customerTechnicians}
            canManage={Boolean(
              user && (isAdmin || selectedJobForApplicants.customerUid === user.uid)
            )}
            onClose={() => setSelectedJobIdForApplicants(null)}
            onViewTechnician={(tech) => {
              trackTechView(tech);
              setViewingTech(tech);
            }}
            onSelectApplicant={handleSelectApplicant}
            onUnselectApplicant={handleUnselectApplicant}
            onEditJob={handleRequestEditJob}
            onToggleJobStatus={handleToggleJobStatus}
            escrow={escrowPayments.find((e) => e.jobId === selectedJobForApplicants.id) || null}
            onOpenEscrow={handleOpenEscrow}
            milestone={milestones.find((m) => m.jobId === selectedJobForApplicants.id) || null}
            onOpenMilestone={handleOpenMilestone}
          />
        )}

        {viewingTech && (
          <TechnicianDetailModal
            technician={viewingTech}
            customerLocation={customerLocation}
            reviews={reviews}
            onClose={() => setViewingTech(null)}
            onPhoneCopy={(tech) => trackPhoneCopy(tech)}
            onPhoneClick={(tech) => trackPhoneClick(tech)}
          />
        )}

        {reviewModalTarget && (
          <ReviewModal
            target={reviewModalTarget}
            onClose={() => setReviewModalTarget(null)}
            onSubmit={handleSubmitReview}
          />
        )}

        {activeEscrowJob && user && (
          <EscrowModal
            job={activeEscrowJob}
            escrow={activeEscrowRecord}
            escrowSettings={escrowSettings}
            viewerRole={
              (isAdmin && activeRole === 'admin'
                ? 'admin'
                : activeEscrowJob.customerUid === user.uid
                ? 'customer'
                : isAdmin
                ? 'admin'
                : 'technician') as EscrowViewerRole
            }
            onClose={() => setEscrowJobId(null)}
            onCreateEscrow={handleCreateEscrow}
            onSubmitDeposit={handleSubmitEscrowDeposit}
            onVerifyDeposit={handleVerifyEscrowDeposit}
            onReleaseFirstTranche={handleReleaseFirstTranche}
            onSubmitDelivery={handleSubmitEscrowDelivery}
            onConfirmDelivery={handleConfirmEscrowDelivery}
            onReleaseSecondTranche={handleReleaseSecondTranche}
            onOpenDispute={handleOpenEscrowDispute}
            onResolveDispute={handleResolveEscrowDispute}
          />
        )}

        {activeMilestoneJob && user && (() => {
          const viewerRole: MilestoneViewerRole =
            isAdmin && activeRole === 'admin'
              ? 'admin'
              : activeMilestoneJob.customerUid === user.uid
              ? 'customer'
              : isAdmin
              ? 'admin'
              : 'technician';
          const reviewDirection =
            viewerRole === 'customer' ? 'customer_to_tech' : 'tech_to_customer';
          const hasReviewed = reviews.some(
            (r) => r.id === `${activeMilestoneJob.id}_${reviewDirection}`
          );
          return (
            <MilestoneModal
              job={activeMilestoneJob}
              milestone={activeMilestoneRecord}
              viewerRole={viewerRole}
              currentUserUid={user.uid}
              onClose={() => setMilestoneJobId(null)}
              onCreateMilestone={handleCreateMilestone}
              onUpdateTechBank={handleUpdateMilestoneTechBank}
              onSubmitStageSlip={handleSubmitMilestoneSlip}
              onTechConfirmStage1={handleTechConfirmMilestoneStage1}
              onTechSubmitStagePhotos={handleTechSubmitMilestonePhotos}
              platformPayment={platformPayment}
              onSubmitPlatformFeeSlip={handleSubmitPlatformFeeSlip}
              onAdminVerifyPlatformFee={handleAdminVerifyPlatformFee}
              onAdminVerifyStage={handleAdminVerifyMilestoneStage}
              onOpenDispute={handleOpenMilestoneDispute}
              onAdminResolveDispute={handleAdminResolveMilestoneDispute}
              hasReviewed={hasReviewed}
              onOpenReview={
                viewerRole === 'customer'
                  ? () => handleOpenReviewTechnician(activeMilestoneJob)
                  : viewerRole === 'technician'
                  ? () => handleOpenReviewCustomer(activeMilestoneJob)
                  : undefined
              }
              onOpenJobChat={handleOpenJobChat}
              onOpenAdminChat={
                viewerRole === 'customer'
                  ? (draft) => handleOpenCustomerSupportChat(draft)
                  : viewerRole === 'technician'
                  ? (draft) => handleOpenTechSupportChat(draft)
                  : undefined
              }
              onNotify={showToast}
            />
          );
        })()}

        {activeChatRoom && user && (() => {
          const viewerRole = resolveChatViewerRole(activeChatRoom);
          const myTech = technicians.find((t) => t.ownerUid === user.uid);
          const currentUserName =
            viewerRole === 'admin'
              ? 'แอดมิน ProLink-Tech'
              : viewerRole === 'technician'
              ? myTech?.name || activeChatRoom.technicianName || user.displayName || 'ช่าง'
              : activeChatRoom.customerName ||
                user.displayName ||
                user.email?.split('@')[0] ||
                'ลูกค้า';
          return (
            <ChatModal
              room={activeChatRoom}
              viewerRole={viewerRole}
              currentUserUid={user.uid}
              currentUserName={currentUserName}
              initialDraft={chatInitialDraft}
              onClose={() => {
                setActiveChatRoomId(null);
                setChatInitialDraft('');
              }}
              onSendMessage={handleSendChatMessage}
              onMarkRead={handleMarkChatRoomRead}
              onNotify={showToast}
            />
          );
        })()}

        {isAuthOpen && (
          <AuthModal
            isOpen={isAuthOpen}
            reasonMessage={authReason}
            onClose={() => {
              setIsAuthOpen(false);
              setAuthReason(null);
              setPendingAction(null);
            }}
            onSuccess={handleAuthSuccess}
          />
        )}
      </Suspense>

      <PWAInstallBanner
        suppress={activeRole === 'technician' || Boolean(toast) || !cookieConsentAnswered}
      />

      <CookieConsentBanner onChoice={() => setCookieConsentAnswered(true)} />

      <MobileBottomNav
        activeTab={activeMobileTab}
        onSelectHome={handleMobileHome}
        onSelectSearch={handleMobileSearch}
        onSelectJobs={handleGoToApplyJobs}
        onSelectProfile={handleOpenMyProfile}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-4 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-lg sm:left-auto sm:right-5 md:bottom-5"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-sky-600" />
          )}
          <span className="leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="ปิดการแจ้งเตือน"
            className="ml-1 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
