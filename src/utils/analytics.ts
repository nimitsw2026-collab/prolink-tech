import { Analytics, getAnalytics, isSupported, logEvent } from 'firebase/analytics';
import { doc, increment, setDoc } from 'firebase/firestore';
import { app, db } from '../firebase';
import { TechnicianProfile, TradeCategory } from '../types';
import { RegionZoneId } from '../data/filterData';

export type CookieConsentValue = 'accepted' | 'essential';

export const COOKIE_CONSENT_KEY = 'prolink_cookie_consent';
const SESSION_PV_KEY = 'prolink_session_pv_logged';

let analyticsInstance: Analytics | null = null;
let analyticsInitPromise: Promise<Analytics | null> | null = null;

export interface GlobalSiteStats {
  totalViews: number;
  totalTechViews: number;
  totalPhoneClicks: number;
  totalPhoneCopies: number;
  totalSearches: number;
  totalNearbyClicks: number;
  totalPostJobOpens: number;
  mobileViews: number;
  desktopViews: number;
  pwaViews: number;
  guestViews: number;
  memberViews: number;
  updatedAt?: string;
}

export interface DailyStat {
  date: string; // YYYY-MM-DD
  views: number;
  techViews: number;
  phoneClicks: number;
  phoneCopies: number;
  searches: number;
  nearbyClicks: number;
}

export interface TechStat {
  techId: string;
  techName: string;
  views: number;
  phoneClicks: number;
  phoneCopies: number;
}

export interface RankedStat {
  id: string;
  count: number;
}

export interface AdminAnalyticsSummary {
  global: GlobalSiteStats;
  daily: DailyStat[];
  topTechs: TechStat[];
  topCategories: RankedStat[];
  topZones: RankedStat[];
}

export const EMPTY_GLOBAL_STATS: GlobalSiteStats = {
  totalViews: 0,
  totalTechViews: 0,
  totalPhoneClicks: 0,
  totalPhoneCopies: 0,
  totalSearches: 0,
  totalNearbyClicks: 0,
  totalPostJobOpens: 0,
  mobileViews: 0,
  desktopViews: 0,
  pwaViews: 0,
  guestViews: 0,
  memberViews: 0,
};

function getTodayKey(): string {
  // Use Thailand timezone (Asia/Bangkok) so daily bars match local days accurately
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true
  );
}

function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}

export function getSavedCookieConsent(): CookieConsentValue | null {
  try {
    const val = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (val === 'accepted' || val === 'essential') return val;
    return null;
  } catch {
    return null;
  }
}

export function saveCookieConsent(value: CookieConsentValue): void {
  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, value);
  } catch {
    // Ignore storage errors
  }
  if (value === 'accepted') {
    void initFirebaseAnalytics().then((instance) => {
      if (instance) {
        logEvent(instance, 'page_view', {
          page_title: document.title,
          page_location: window.location.href,
        });
      }
    });
  }
}

export async function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') return null;
  if (getSavedCookieConsent() !== 'accepted') return null;
  if (analyticsInstance) return analyticsInstance;
  if (!analyticsInitPromise) {
    analyticsInitPromise = isSupported()
      .then((supported) => {
        if (!supported) return null;
        analyticsInstance = getAnalytics(app);
        return analyticsInstance;
      })
      .catch(() => null);
  }
  return analyticsInitPromise;
}

function sendGaEvent(name: string, params?: Record<string, string | number | boolean>): void {
  if (getSavedCookieConsent() !== 'accepted') return;
  void initFirebaseAnalytics().then((instance) => {
    if (!instance) return;
    try {
      logEvent(instance, name, params);
    } catch {
      // Ignore GA errors silently
    }
  });
}

function safeIncrementDoc(docId: string, payload: Record<string, unknown>): void {
  void setDoc(doc(db, 'site_stats', docId), payload, { merge: true }).catch(() => {
    // Fail silently (e.g., if Firestore rules for site_stats are not yet published or offline)
  });
}

export function trackAppPageView(isSignedIn: boolean): void {
  if (typeof window === 'undefined') return;
  let alreadyCounted = false;
  try {
    alreadyCounted = window.sessionStorage.getItem(SESSION_PV_KEY) === '1';
  } catch {
    alreadyCounted = false;
  }
  if (alreadyCounted) return;

  try {
    window.sessionStorage.setItem(SESSION_PV_KEY, '1');
  } catch {
    // Ignore storage errors
  }

  const today = getTodayKey();
  const isMobile = isMobileViewport();
  const isPwa = isStandalonePWA();
  const nowIso = new Date().toISOString();

  safeIncrementDoc('global', {
    type: 'global',
    totalViews: increment(1),
    mobileViews: increment(isMobile ? 1 : 0),
    desktopViews: increment(isMobile ? 0 : 1),
    pwaViews: increment(isPwa ? 1 : 0),
    guestViews: increment(isSignedIn ? 0 : 1),
    memberViews: increment(isSignedIn ? 1 : 0),
    updatedAt: nowIso,
  });

  safeIncrementDoc(`daily_${today}`, {
    type: 'daily',
    date: today,
    views: increment(1),
  });

  sendGaEvent('prolink_visit', {
    device: isMobile ? 'mobile' : 'desktop',
    mode: isPwa ? 'pwa' : 'web',
    user_type: isSignedIn ? 'member' : 'guest',
  });
}

export function trackTechView(tech: Pick<TechnicianProfile, 'id' | 'name' | 'type'>): void {
  const today = getTodayKey();
  const nowIso = new Date().toISOString();

  safeIncrementDoc('global', {
    type: 'global',
    totalTechViews: increment(1),
    updatedAt: nowIso,
  });
  safeIncrementDoc(`daily_${today}`, {
    type: 'daily',
    date: today,
    techViews: increment(1),
  });
  safeIncrementDoc(`tech_${tech.id}`, {
    type: 'tech',
    techId: tech.id,
    techName: tech.name,
    views: increment(1),
    updatedAt: nowIso,
  });

  sendGaEvent('view_technician', {
    tech_id: tech.id,
    tech_type: tech.type,
  });
}

export function trackPhoneClick(tech: Pick<TechnicianProfile, 'id' | 'name'>): void {
  const today = getTodayKey();
  const nowIso = new Date().toISOString();

  safeIncrementDoc('global', {
    type: 'global',
    totalPhoneClicks: increment(1),
    updatedAt: nowIso,
  });
  safeIncrementDoc(`daily_${today}`, {
    type: 'daily',
    date: today,
    phoneClicks: increment(1),
  });
  safeIncrementDoc(`tech_${tech.id}`, {
    type: 'tech',
    techId: tech.id,
    techName: tech.name,
    phoneClicks: increment(1),
    updatedAt: nowIso,
  });

  sendGaEvent('click_call_tech', {
    tech_id: tech.id,
  });
}

export function trackPhoneCopy(tech: Pick<TechnicianProfile, 'id' | 'name'>): void {
  const today = getTodayKey();
  const nowIso = new Date().toISOString();

  safeIncrementDoc('global', {
    type: 'global',
    totalPhoneCopies: increment(1),
    updatedAt: nowIso,
  });
  safeIncrementDoc(`daily_${today}`, {
    type: 'daily',
    date: today,
    phoneCopies: increment(1),
  });
  safeIncrementDoc(`tech_${tech.id}`, {
    type: 'tech',
    techId: tech.id,
    techName: tech.name,
    phoneCopies: increment(1),
    updatedAt: nowIso,
  });

  sendGaEvent('copy_tech_phone', {
    tech_id: tech.id,
  });
}

export function trackSearchFilter(params: {
  category: 'all' | TradeCategory;
  zone: '' | RegionZoneId;
  hasKeyword: boolean;
}): void {
  const today = getTodayKey();
  const nowIso = new Date().toISOString();

  safeIncrementDoc('global', {
    type: 'global',
    totalSearches: increment(1),
    updatedAt: nowIso,
  });
  safeIncrementDoc(`daily_${today}`, {
    type: 'daily',
    date: today,
    searches: increment(1),
  });

  if (params.category !== 'all') {
    safeIncrementDoc(`category_${params.category}`, {
      type: 'category',
      categoryId: params.category,
      count: increment(1),
    });
  }
  if (params.zone) {
    safeIncrementDoc(`zone_${params.zone}`, {
      type: 'zone',
      zoneId: params.zone,
      count: increment(1),
    });
  }

  sendGaEvent('search_technician', {
    category: params.category,
    zone: params.zone || 'all',
    has_keyword: params.hasKeyword,
  });
}

export function trackNearbyClick(): void {
  const today = getTodayKey();
  const nowIso = new Date().toISOString();

  safeIncrementDoc('global', {
    type: 'global',
    totalNearbyClicks: increment(1),
    updatedAt: nowIso,
  });
  safeIncrementDoc(`daily_${today}`, {
    type: 'daily',
    date: today,
    nearbyClicks: increment(1),
  });

  sendGaEvent('click_nearby_gps');
}

export function trackPostJobOpen(): void {
  const nowIso = new Date().toISOString();
  safeIncrementDoc('global', {
    type: 'global',
    totalPostJobOpens: increment(1),
    updatedAt: nowIso,
  });
  sendGaEvent('open_post_job');
}

export function parseSiteStatsDocs(
  rows: Array<{ id: string; data: Record<string, unknown> }>
): AdminAnalyticsSummary {
  const global: GlobalSiteStats = { ...EMPTY_GLOBAL_STATS };
  const daily: DailyStat[] = [];
  const topTechs: TechStat[] = [];
  const topCategories: RankedStat[] = [];
  const topZones: RankedStat[] = [];

  for (const row of rows) {
    const d = row.data;
    if (row.id === 'global' || d.type === 'global') {
      global.totalViews = Number(d.totalViews) || 0;
      global.totalTechViews = Number(d.totalTechViews) || 0;
      global.totalPhoneClicks = Number(d.totalPhoneClicks) || 0;
      global.totalPhoneCopies = Number(d.totalPhoneCopies) || 0;
      global.totalSearches = Number(d.totalSearches) || 0;
      global.totalNearbyClicks = Number(d.totalNearbyClicks) || 0;
      global.totalPostJobOpens = Number(d.totalPostJobOpens) || 0;
      global.mobileViews = Number(d.mobileViews) || 0;
      global.desktopViews = Number(d.desktopViews) || 0;
      global.pwaViews = Number(d.pwaViews) || 0;
      global.guestViews = Number(d.guestViews) || 0;
      global.memberViews = Number(d.memberViews) || 0;
      if (typeof d.updatedAt === 'string') global.updatedAt = d.updatedAt;
    } else if (d.type === 'daily' || row.id.startsWith('daily_')) {
      const date =
        typeof d.date === 'string' ? d.date : row.id.replace(/^daily_/, '');
      daily.push({
        date,
        views: Number(d.views) || 0,
        techViews: Number(d.techViews) || 0,
        phoneClicks: Number(d.phoneClicks) || 0,
        phoneCopies: Number(d.phoneCopies) || 0,
        searches: Number(d.searches) || 0,
        nearbyClicks: Number(d.nearbyClicks) || 0,
      });
    } else if (d.type === 'tech' || row.id.startsWith('tech_')) {
      const techId =
        typeof d.techId === 'string' ? d.techId : row.id.replace(/^tech_/, '');
      topTechs.push({
        techId,
        techName: typeof d.techName === 'string' ? d.techName : techId,
        views: Number(d.views) || 0,
        phoneClicks: Number(d.phoneClicks) || 0,
        phoneCopies: Number(d.phoneCopies) || 0,
      });
    } else if (d.type === 'category' || row.id.startsWith('category_')) {
      const id =
        typeof d.categoryId === 'string'
          ? d.categoryId
          : row.id.replace(/^category_/, '');
      topCategories.push({ id, count: Number(d.count) || 0 });
    } else if (d.type === 'zone' || row.id.startsWith('zone_')) {
      const id =
        typeof d.zoneId === 'string' ? d.zoneId : row.id.replace(/^zone_/, '');
      topZones.push({ id, count: Number(d.count) || 0 });
    }
  }

  daily.sort((a, b) => a.date.localeCompare(b.date));
  const recentDaily = daily.slice(-14);

  topTechs.sort(
    (a, b) =>
      b.phoneClicks + b.phoneCopies - (a.phoneClicks + a.phoneCopies) ||
      b.views - a.views
  );
  topCategories.sort((a, b) => b.count - a.count);
  topZones.sort((a, b) => b.count - a.count);

  return {
    global,
    daily: recentDaily,
    topTechs: topTechs.slice(0, 10),
    topCategories: topCategories.slice(0, 8),
    topZones: topZones.slice(0, 7),
  };
}
