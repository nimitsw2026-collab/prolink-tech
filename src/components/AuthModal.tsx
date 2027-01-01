import { FormEvent, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { AlertCircle, ArrowLeft, CheckCircle2, Lock, Mail, X } from 'lucide-react';
import { auth } from '../firebase';

function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Line\/|FBAN|FBAV|FB_IAB|Messenger|Instagram|MicroMessenger|Twitter|TikTok|BytedanceWebview|wv\)/i.test(
    ua
  );
}

interface AuthModalProps {
  isOpen: boolean;
  reasonMessage?: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

function getThaiAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง';
    case 'auth/user-not-found':
      return 'ไม่พบบัญชีผู้ใช้นี้ กรุณาสมัครสมาชิกก่อนเข้าสู่ระบบ';
    case 'auth/email-already-in-use':
      return 'อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบหรือใช้อีเมลอื่น';
    case 'auth/weak-password':
      return 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
    case 'auth/too-many-requests':
      return 'คุณพยายามทำรายการบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่';
    case 'auth/popup-closed-by-user':
      return 'ยกเลิกการเข้าสู่ระบบด้วย Google';
    case 'auth/cancelled-popup-request':
      return 'มีการเปิดหน้าต่างเข้าสู่ระบบซ้ำ กรุณากดลองใหม่อีกครั้ง';
    case 'auth/popup-blocked':
      return 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กำลังเปลี่ยนไปใช้วิธีเปลี่ยนหน้าแทน';
    case 'auth/operation-not-supported-in-this-environment':
      return 'เบราว์เซอร์นี้ไม่รองรับหน้าต่างป๊อปอัป กรุณาเปิดใน Chrome หรือ Safari';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return `โดเมน ${host} ยังไม่ได้รับอนุญาตใน Firebase Authentication กรุณาเพิ่มโดเมนนี้ใน Firebase Console → Authentication → Settings → Authorized domains`;
    }
    case 'auth/account-exists-with-different-credential':
      return 'อีเมลนี้ถูกลงทะเบียนด้วยวิธีอื่นไว้แล้ว กรุณาเข้าสู่ระบบด้วยอีเมลและรหัสผ่าน';
    case 'auth/web-storage-unsupported':
      return 'เบราว์เซอร์ปิดกั้นคุกกี้หรือพื้นที่จัดเก็บ กรุณาเปิดใน Chrome หรือ Safari';
    case 'auth/network-request-failed':
      return 'ไม่สามารถเชื่อมต่อเครือข่ายได้ กรุณาตรวจสอบอินเทอร์เน็ต';
    case 'auth/operation-not-allowed':
      return 'วิธีเข้าสู่ระบบนี้ยังไม่ถูกเปิดใช้งานใน Firebase Console';
    default:
      return `เกิดข้อผิดพลาดในการยืนยันตัวตน${code ? ` (${code})` : ''} กรุณาลองใหม่อีกครั้ง`;
  }
}

export function AuthModal({ isOpen, reasonMessage, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inAppBrowser = useMemo(() => isInAppBrowser(), []);

  if (!isOpen) return null;

  const resetMessages = () => {
    setError('');
    setSuccessMsg('');
  };

  const resetForm = () => {
    resetMessages();
    setPassword('');
    setConfirmPassword('');
  };

  const handleSwitchMode = (nextMode: 'login' | 'register' | 'reset') => {
    setMode(nextMode);
    resetForm();
  };

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    if (mode === 'reset') {
      if (!trimmedEmail) {
        setError('กรุณากรอกอีเมลที่ใช้สมัครสมาชิก');
        return;
      }
      resetMessages();
      setSubmitting(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setSuccessMsg(
          `ส่งลิงก์รีเซ็ตรหัสผ่านไปยัง ${trimmedEmail} เรียบร้อยแล้ว กรุณาตรวจสอบกล่องจดหมายหรือโฟลเดอร์สแปม`
        );
      } catch (err) {
        console.error('Password reset error:', err);
        setError(getThaiAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!trimmedEmail || !password) {
      setError('กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน');
      return;
    }

    if (mode === 'register') {
      if (password.length < 6) {
        setError('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
        return;
      }
      if (password !== confirmPassword) {
        setError('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
        return;
      }
    }

    resetMessages();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      }
      resetForm();
      setEmail('');
      onSuccess();
    } catch (err) {
      console.error('Email auth error:', err);
      setError(getThaiAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setSubmitting(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(auth, provider);
      resetForm();
      setEmail('');
      onSuccess();
    } catch (err) {
      console.error('Google sign-in error:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr) {
          console.error('Google redirect error:', redirectErr);
          setError(getThaiAuthError(redirectErr));
        }
      } else {
        setError(getThaiAuthError(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const headerTitle =
    mode === 'login'
      ? 'เข้าสู่ระบบ PROLINK-TECH'
      : mode === 'register'
      ? 'สมัครสมาชิกใหม่'
      : 'ลืมรหัสผ่าน';

  const headerSubtitle =
    mode === 'login'
      ? 'เข้าสู่ระบบเพื่อโพสต์งาน จัดการโปรไฟล์ช่าง หรือสมัครรับงาน'
      : mode === 'register'
      ? 'สร้างบัญชีด้วยอีเมลหรือบัญชี Google เพื่อเริ่มใช้งาน'
      : 'กรอกอีเมลที่ใช้สมัครสมาชิก ระบบจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ให้';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-gray-200 px-6 py-4">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold text-blue-900">
              {headerTitle}
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">{headerSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {reasonMessage && mode !== 'reset' && (
            <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-blue-900">
              {reasonMessage}
            </div>
          )}

          {/* Mode Tabs (hidden on reset view) */}
          {mode !== 'reset' && (
            <div className="grid grid-cols-2 rounded-xl bg-gray-100 p-1">
              <button
                type="button"
                onClick={() => handleSwitchMode('login')}
                className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                เข้าสู่ระบบ
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('register')}
                className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                สมัครสมาชิก
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm leading-relaxed text-red-700"
            >
              {error}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm leading-relaxed text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode !== 'reset' && (
            <>
              {inAppBrowser && (
                <div
                  role="note"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    หากกดเข้าสู่ระบบด้วย Google ไม่ได้ กรุณากดเมนู ⋮ แล้วเลือกเปิดในเบราว์เซอร์ (Chrome/Safari)
                  </span>
                </div>
              )}

              {/* Google Sign-In */}
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleSignIn}
                className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                  />
                </svg>
                เข้าสู่ระบบด้วย Google
              </button>

              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-gray-200" />
                <span className="text-xs text-gray-400">หรือใช้อีเมล</span>
                <div className="h-px flex-1 bg-gray-200" />
              </div>
            </>
          )}

          <form onSubmit={handleEmailAuth} className={mode === 'reset' ? 'mt-4 space-y-4' : 'space-y-4'}>
            <div>
              <label htmlFor="auth-email" className="block text-sm font-semibold text-gray-800">
                อีเมล
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="auth-password" className="block text-sm font-semibold text-gray-800">
                    รหัสผ่าน
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('reset')}
                      className="text-xs font-semibold text-sky-700 transition-colors hover:text-sky-800 hover:underline"
                    >
                      ลืมรหัสผ่าน?
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="อย่างน้อย 6 ตัวอักษร"
                    className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-sm font-semibold text-gray-800"
                >
                  ยืนยันรหัสผ่าน
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="auth-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านอีกครั้ง"
                    className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'กำลังดำเนินการ...'
                : mode === 'login'
                ? 'เข้าสู่ระบบ'
                : mode === 'register'
                ? 'สมัครสมาชิก'
                : 'ส่งลิงก์รีเซ็ตรหัสผ่าน'}
            </button>

            {mode === 'reset' && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSwitchMode('login')}
                className="flex w-full items-center justify-center gap-1.5 py-1 text-sm font-medium text-gray-600 transition-colors hover:text-blue-900"
              >
                <ArrowLeft className="h-4 w-4" />
                กลับไปหน้าเข้าสู่ระบบ
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
