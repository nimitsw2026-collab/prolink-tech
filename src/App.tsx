import { useEffect, useRef, useState } from 'react';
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
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { AdminView } from './components/AdminView';
import { AuthModal } from './components/AuthModal';
import { CustomerView } from './components/CustomerView';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { PostJobModal } from './components/PostJobModal';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { TechnicianDetailModal } from './components/TechnicianDetailModal';
import { TechnicianView } from './components/TechnicianView';
import { NEW_CATEGORY_SAMPLE_TECHNICIANS } from './data/seed';
import { auth, db } from './firebase';
import {
  ApprovalStatus,
  JobApplication,
  JobPost,
  TechnicianProfile,
  ToastMessage,
  TradeCategory,
  UserRole,
} from './types';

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
  const [techDefaultTab, setTechDefaultTab] = useState<'profile' | 'jobs'>('profile');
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
  const [activeTechId, setActiveTechId] = useState<string>('');
  const [loadingMap, setLoadingMap] = useState({
    technicians: true,
    jobs: true,
    applications: true,
  });
  const [dbError, setDbError] = useState<string | null>(null);
  const unsubApplicationsRef = useRef<(() => void) | null>(null);
  const autoSeedAttemptedRef = useRef(false);

  // Modals & notifications
  const [isPostJobOpen, setIsPostJobOpen] = useState(false);
  const [viewingTech, setViewingTech] = useState<TechnicianProfile | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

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
        showToast('ไม่สามารถเข้าสู่ระบบด้วย Google ได้ กรุณาลองใหม่อีกครั้ง', 'warning');
      });

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setApplications([]);
        setDbError(null);
      }
      if (!isAdminUser(currentUser)) {
        setActiveRole((curr) => (curr === 'admin' ? 'customer' : curr));
      }
    });
    return () => unsubscribe();
  }, []);

  // Public real-time listeners for technicians and jobs
  useEffect(() => {
    const handleListenError = (collectionName: string, err: unknown) => {
      console.error(`Firestore ${collectionName} listener error:`, err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      const message = err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้';
      // Do not show permission errors to unauthenticated visitors or raw errors during transient offline retries
      if (code === 'unavailable') {
        setDbError('ไม่สามารถเชื่อมต่อฐานข้อมูลได้ชั่วคราว กำลังพยายามเชื่อมต่อใหม่อัตโนมัติ...');
      } else if (code !== 'permission-denied' || Boolean(auth.currentUser)) {
        setDbError(`เกิดข้อผิดพลาดในการเชื่อมต่อ Firestore (${collectionName}): ${message}`);
      }
      setLoadingMap((prev) => ({ ...prev, [collectionName]: false }));
    };

    const unsubTechnicians = onSnapshot(
      collection(db, 'technicians'),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as Omit<TechnicianProfile, 'id'>;
          return { ...data, id: docSnap.id };
        });
        setTechnicians(sortByDateDesc(rows));
        setLoadingMap((prev) => ({ ...prev, technicians: false }));
        setDbError(null);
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
        setDbError(null);
      },
      (err) => handleListenError('jobs', err)
    );

    return () => {
      unsubTechnicians();
      unsubJobs();
    };
  }, []);

  // Authenticated-only real-time listener for applications
  useEffect(() => {
    if (unsubApplicationsRef.current) {
      unsubApplicationsRef.current();
      unsubApplicationsRef.current = null;
    }

    if (!authReady || !user) {
      setApplications([]);
      setLoadingMap((prev) => ({ ...prev, applications: false }));
      setDbError((curr) => (curr && curr.includes('(applications)') ? null : curr));
      return;
    }

    setLoadingMap((prev) => ({ ...prev, applications: true }));
    const unsubApplications = onSnapshot(
      collection(db, 'applications'),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as Omit<JobApplication, 'id'>;
          return { ...data, id: docSnap.id };
        });
        setApplications(sortByDateDesc(rows));
        setLoadingMap((prev) => ({ ...prev, applications: false }));
        setDbError((curr) => (curr && curr.includes('(applications)') ? null : curr));
      },
      (err) => {
        console.error('Firestore applications listener error:', err);
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        const message = err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้';
        const isPermissionError =
          code === 'permission-denied' ||
          message.toLowerCase().includes('missing or insufficient permissions');
        setApplications([]);
        setLoadingMap((prev) => ({ ...prev, applications: false }));
        if (!isPermissionError) {
          setDbError(`เกิดข้อผิดพลาดในการเชื่อมต่อ Firestore (applications): ${message}`);
        }
      }
    );

    unsubApplicationsRef.current = unsubApplications;

    return () => {
      if (unsubApplicationsRef.current) {
        unsubApplicationsRef.current();
        unsubApplicationsRef.current = null;
      }
    };
  }, [authReady, user?.uid]);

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
    setActiveTechId('');
    setDbError(null);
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
    if (role !== 'technician') {
      setTechDefaultTab('profile');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRequestPostJob = () => {
    if (!user) {
      openAuthPrompt('กรุณาเข้าสู่ระบบหรือสมัครสมาชิกก่อนลงประกาศหาช่าง', 'postJob');
      return;
    }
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
    try {
      await addDoc(collection(db, 'jobs'), {
        ...jobData,
        customerUid: user.uid,
        status: 'open',
        createdAt: new Date().toISOString().slice(0, 10),
      });
      showToast('ลงประกาศหาช่างเรียบร้อยแล้ว ช่างสามารถเข้ามาสมัครรับงานได้ทันที');
    } catch (err) {
      console.error('Error adding job:', err);
      showToast('ไม่สามารถบันทึกประกาศงานได้ กรุณาตรวจสอบการตั้งค่าสิทธิ์ Firestore', 'warning');
    }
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
            ownerUid: user.uid,
          }
        : isAdmin
        ? {
            ...editablePayload,
            status: profileData.status,
            featured: profileData.featured,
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
        await updateDoc(doc(db, 'technicians', docId), cleanData);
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
    try {
      await addDoc(collection(db, 'applications'), {
        jobId,
        technicianId: technician.id,
        technicianName: technician.name,
        applicantUid: user.uid,
        message,
        createdAt: new Date().toISOString().slice(0, 10),
      });
      showToast(`สมัครรับงานในนาม "${technician.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      console.error('Error applying for job:', err);
      showToast('ไม่สามารถส่งใบสมัครได้ กรุณาตรวจสอบการเชื่อมต่อ Firestore', 'warning');
    }
  };

  const handleUpdateTechStatus = async (id: string, status: ApprovalStatus) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'technicians', id), { status });
      const label = status === 'approved' ? 'อนุมัติโปรไฟล์' : 'ระงับการใช้งาน';
      showToast(`${label}เรียบร้อยแล้ว ข้อมูลอัปเดตไปยังหน้าลูกค้าทันที`);
    } catch (err) {
      console.error('Error updating technician status:', err);
      showToast('ไม่สามารถอัปเดตสถานะช่างได้', 'warning');
    }
  };

  const handleToggleFeatured = async (id: string) => {
    if (!isAdmin) return;
    const target = technicians.find((t) => t.id === id);
    if (!target) return;
    const nextFeatured = !target.featured;
    try {
      await updateDoc(doc(db, 'technicians', id), { featured: nextFeatured });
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
  };

  const handleToggleJobStatus = async (id: string) => {
    if (!isAdmin) return;
    const target = jobs.find((j) => j.id === id);
    if (!target) return;
    const nextStatus = target.status === 'open' ? 'closed' : 'open';
    try {
      await updateDoc(doc(db, 'jobs', id), { status: nextStatus });
      showToast(
        nextStatus === 'closed'
          ? 'ปิดรับสมัครงานนี้เรียบร้อยแล้ว'
          : 'เปิดรับสมัครงานนี้อีกครั้งแล้ว',
        'info'
      );
    } catch (err) {
      console.error('Error toggling job status:', err);
      showToast('ไม่สามารถเปลี่ยนสถานะประกาศงานได้', 'warning');
    }
  };

  const handleDeleteJob = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'jobs', id));
      const relatedApps = applications.filter((app) => app.jobId === id);
      if (relatedApps.length > 0) {
        const batch = writeBatch(db);
        relatedApps.forEach((app) => {
          batch.delete(doc(db, 'applications', app.id));
        });
        await batch.commit();
      }
      showToast('ลบโพสต์งานออกจากระบบเรียบร้อยแล้ว', 'warning');
    } catch (err) {
      console.error('Error deleting job:', err);
      showToast('ไม่สามารถลบโพสต์งานได้', 'warning');
    }
  };

  const missingNewCategorySamples = NEW_CATEGORY_SAMPLE_TECHNICIANS.filter(
    (sample) => !technicians.some((existing) => existing.id === sample.id)
  );

  // Immediately show sample teams for the 4 new trades on the customer homepage until persisted in Firestore
  const customerTechnicians = loadingMap.technicians
    ? technicians
    : [...technicians, ...missingNewCategorySamples];

  const handleAddSampleNewCategoryTechs = async () => {
    if (!isAdmin || !user) return;
    if (missingNewCategorySamples.length === 0) {
      showToast('มีทีมช่างตัวอย่างทั้ง 4 สายงานใหม่อยู่ในระบบครบแล้ว', 'info');
      return;
    }
    try {
      const batch = writeBatch(db);
      missingNewCategorySamples.forEach((sample) => {
        const { id, ...data } = sample;
        batch.set(doc(db, 'technicians', id), {
          ...data,
          ownerUid: user.uid,
        });
      });
      await batch.commit();
      try {
        window.localStorage.setItem('prolink_seeded_new_4_v1', '1');
      } catch {
        // Ignore storage errors in restricted browsing modes
      }
      showToast(
        `เพิ่มทีมช่างตัวอย่าง ${missingNewCategorySamples.length} ทีม (Telephone, Fire Alarm, Solar Cell, LED & TV) เรียบร้อยแล้ว`
      );
    } catch (err) {
      console.error('Error adding sample technicians:', err);
      showToast(getThaiFirestoreError(err), 'warning');
    }
  };

  // Automatically persist the 4 missing sample teams to Firestore once when admin opens the app
  useEffect(() => {
    if (!authReady || !user || !isAdmin || loadingMap.technicians) return;
    if (autoSeedAttemptedRef.current || missingNewCategorySamples.length === 0) return;
    try {
      if (window.localStorage.getItem('prolink_seeded_new_4_v1') === '1') return;
    } catch {
      // Proceed safely if localStorage is unavailable
    }

    autoSeedAttemptedRef.current = true;
    void handleAddSampleNewCategoryTechs();
  }, [authReady, user, isAdmin, loadingMap.technicians, missingNewCategorySamples.length]);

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

      <main className="flex-1">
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
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onOpenPostJob={handleRequestPostJob}
            onViewTechnician={(tech) => setViewingTech(tech)}
            onGoToApplyJobs={handleGoToApplyJobs}
          />
        )}

        {activeRole === 'technician' &&
          (user ? (
            <TechnicianView
              technicians={technicians}
              currentUserUid={user.uid}
              isAdmin={isAdmin}
              activeTechId={activeTechId}
              onChangeActiveTechId={setActiveTechId}
              onSaveProfile={handleSaveProfile}
              jobs={jobs}
              applications={applications}
              onApplyJob={handleApplyJob}
              onNotify={showToast}
              defaultTab={techDefaultTab}
            />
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
          <AdminView
            technicians={technicians}
            jobs={jobs}
            applications={applications}
            onUpdateTechStatus={handleUpdateTechStatus}
            onToggleFeatured={handleToggleFeatured}
            onToggleJobStatus={handleToggleJobStatus}
            onDeleteJob={handleDeleteJob}
            missingNewCategorySampleCount={missingNewCategorySamples.length}
            onAddSampleNewCategoryTechs={handleAddSampleNewCategoryTechs}
          />
        )}
      </main>

      <Footer
        isAdmin={isAdmin}
        onSelectCategory={(cat) => setSelectedCategory(cat)}
        onChangeRole={handleChangeRole}
      />

      <PostJobModal
        isOpen={isPostJobOpen}
        onClose={() => setIsPostJobOpen(false)}
        onSubmitJob={handleSubmitJob}
      />

      <TechnicianDetailModal technician={viewingTech} onClose={() => setViewingTech(null)} />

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

      <PWAInstallBanner suppress={activeRole === 'technician' || Boolean(toast)} />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-lg"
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
