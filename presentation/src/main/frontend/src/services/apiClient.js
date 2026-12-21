/* EventHub DBU — Client Store & API Helpers */
import QRCode from 'qrcode';
import { EventHubData, UNIVERSITY_ORGANIZATION_GROUPS, getBootstrapSnapshot } from './catalogStore.js';
import { validateEmail, validateNumber } from '../utils/validation.js';

const STORAGE_KEY = 'eventhub_dbu_vanilla_state_v2';
const SEED_VERSION = 3;
const API_OVERRIDE_KEY = 'eventhub_api_base_override';
const API_SESSION_KEY = 'eventhub_api_session_token';
const PROD_BACKEND_API = 'https://eventhubdbu.onrender.com/api';
const BACKEND_COOLDOWN_KEY = 'eventhub_backend_offline_until';

function resolveApiBase() {
  if (typeof window === 'undefined' || !window.location) return null;
  try {
    const apiParam = new URLSearchParams(window.location.search || '').get('api');
    if (apiParam && window.sessionStorage) {
      if (apiParam === 'reset') {
        window.sessionStorage.removeItem(API_OVERRIDE_KEY);
      } else {
        const resolved = apiParam === 'local' ? 'http://localhost:8080/api' : apiParam;
        window.sessionStorage.setItem(API_OVERRIDE_KEY, resolved);
      }
    }
    const saved = window.sessionStorage ? window.sessionStorage.getItem(API_OVERRIDE_KEY) : null;
    if (saved) return saved;
  } catch (_) {}

  if (window.EVENTHUB_API_BASE) return window.EVENTHUB_API_BASE;

  const { hostname, protocol } = window.location;
  if (protocol === 'file:') {
    return PROD_BACKEND_API;
  }
  if (hostname.endsWith('vercel.app') || hostname.endsWith('netlify.app')) {
    return PROD_BACKEND_API;
  }
  if (protocol === 'http:' || protocol === 'https:') {
    return '/api';
  }
  return null;
}

const API_BASE = resolveApiBase();
let backendAvailable = API_BASE ? null : false;
let tokenProvider = null;

export function getApiBase() {
  return API_BASE;
}

export function setTokenProvider(fn) {
  tokenProvider = typeof fn === 'function' ? fn : null;
}

function getBackendSessionToken() {
  try {
    return typeof window !== 'undefined' && window.sessionStorage
      ? window.sessionStorage.getItem(API_SESSION_KEY)
      : null;
  } catch (_) {
    return null;
  }
}

function setBackendSessionToken(token) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (token) window.sessionStorage.setItem(API_SESSION_KEY, token);
      else window.sessionStorage.removeItem(API_SESSION_KEY);
    }
  } catch (_) {}
}

const LEGACY_IMAGE_MAP = {
  'images/event-robotics.jpg': 'images/dbu-it-lab.jpg',
  'images/event-science.jpg': 'images/dbu-workshop-411.jpg',
  'images/event-hackathon.jpg': 'images/dbu-it-park.jpg',
  'images/event-cultural.jpg': 'images/dbu-auditorium.jpg',
  'images/event-pitch.jpg': 'images/dbu-awards-stage.jpg',
  'images/hero-campus.jpg': 'images/dbu-campus-portico.jpg',
  'https://3dnxr30ywi.ufs.sh/f/yRnQ3TqQL6GZbGrZrog5qlRwhZMvOzEg1rN9TfXiuCDpxyS6': 'images/dbu-it-lab.jpg',
  'https://3dnxr30ywi.ufs.sh/f/yRnQ3TqQL6GZiAHM0lWdIPo7reZ5xmASJqOBC96fs1LMHGY8': 'images/dbu-workshop-411.jpg',
  'https://3dnxr30ywi.ufs.sh/f/yRnQ3TqQL6GZfgHOAXqmBOoD3ceVsJGpikuzR9g5L0ZIthMl': 'images/dbu-it-park.jpg',
  'https://3dnxr30ywi.ufs.sh/f/yRnQ3TqQL6GZc72sF8okgsLT2x3bM1J9Pz4eKY5OHlSwfnr8': 'images/dbu-auditorium.jpg',
  'https://3dnxr30ywi.ufs.sh/f/yRnQ3TqQL6GZx3gZoW0efVE1j9t8J0SHvZMXR2qiaGwbsyk5': 'images/dbu-awards-stage.jpg',
};

const SAMPLE_EVENT_OFFICIAL_IMAGES = {
  'evt-robotics-lab': 'images/dbu-it-lab.jpg',
  'evt-science-week': 'images/dbu-workshop-411.jpg',
  'evt-fintech-hackathon': 'images/dbu-it-park.jpg',
  'evt-fullstack-bootcamp': 'images/dbu-panel-411.jpg',
  'evt-cultural-night': 'images/dbu-auditorium.jpg',
  'evt-startup-pitch': 'images/dbu-awards-stage.jpg',
  'evt-sunset-concert': 'images/dbu-keynote-411.jpg',
  'evt-career-expo': 'images/dbu-campus-portico.jpg',
  'evt-cyber-seminar': 'images/dbu-seminar-hall.jpg',
  'evt-pitch-clinic-pending': 'images/dbu-seminar-hall.jpg',
  'evt-vendor-revision': 'images/dbu-campus-portico.jpg',
  'evt-past-cohort': 'images/dbu-workshop-411.jpg',
};

export function normalizeImagePath(imgPath) {
  if (!imgPath) return '/images/dbu-campus-portico.jpg';
  const raw = String(imgPath);
  if (LEGACY_IMAGE_MAP[raw]) return `/${LEGACY_IMAGE_MAP[raw]}`;
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  const cleaned = raw.replace(/^\/+/, '');
  const mapped = LEGACY_IMAGE_MAP[cleaned] || cleaned;
  return mapped.startsWith('/') ? mapped : `/${mapped}`;
}

function applyOfficialSampleImage(evt) {
  if (!evt || typeof evt !== 'object') return evt;
  const rawImg = String(evt.image || '');
  const normalized = rawImg.replace(/^\/+images\//, 'images/');
  const isLegacyOrEmpty = !rawImg || Boolean(LEGACY_IMAGE_MAP[normalized]) || Boolean(LEGACY_IMAGE_MAP[rawImg]);
  const official = SAMPLE_EVENT_OFFICIAL_IMAGES[evt.id];
  if (isLegacyOrEmpty && official) {
    return { ...evt, image: normalizeImagePath(official) };
  }
  return { ...evt, image: normalizeImagePath(rawImg) };
}

export function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function defaultState() {
  const snap = getBootstrapSnapshot();
  const remoteState = (snap && snap.state) || {};
  return {
    seedVersion: SEED_VERSION,
    events: JSON.parse(JSON.stringify((snap && snap.events) || EventHubData.SAMPLE_EVENTS || [])).map(applyOfficialSampleImage),
    tickets: JSON.parse(JSON.stringify((snap && snap.tickets) || [])),
    certificates: JSON.parse(JSON.stringify((snap && snap.certificates) || [])),
    organizerApplications: JSON.parse(JSON.stringify((snap && snap.organizerApplications) || EventHubData.INITIAL_ORGANIZER_APPLICATIONS || [])),
    governanceLogs: JSON.parse(JSON.stringify((snap && snap.governanceLogs) || [])),
    vendorProfile: remoteState.vendorProfile || {},
    vendorProfilesByKey: remoteState.vendorProfilesByKey || {},
    followedVendors: [],
    vendorFollowerRecords: remoteState.vendorFollowerRecords || JSON.parse(JSON.stringify(EventHubData.INITIAL_VENDOR_FOLLOWERS || [])),
    vendorPosts: remoteState.vendorPosts || JSON.parse(JSON.stringify(EventHubData.INITIAL_VENDOR_POSTS || [])),
    postComments: remoteState.postComments || JSON.parse(JSON.stringify(EventHubData.INITIAL_POST_COMMENTS || [])),
    likedPostIds: [],
    venueRequests: remoteState.venueRequests || [],
    vendorAnnouncements: remoteState.vendorAnnouncements || [],
    vendorCertRequests: remoteState.vendorCertRequests || [],
    completionReports: remoteState.completionReports || [],
    studentNotifications: remoteState.studentNotifications || [],
    studentFeedback: remoteState.studentFeedback || JSON.parse(JSON.stringify(EventHubData.INITIAL_STUDENT_FEEDBACK || [])),
    studentWaitlist: [],
    adminVenues: remoteState.adminVenues || JSON.parse(JSON.stringify(EventHubData.INITIAL_ADMIN_VENUES || [])),
    adminResources: remoteState.adminResources || JSON.parse(JSON.stringify(EventHubData.INITIAL_ADMIN_RESOURCES || [])),
    universityAnnouncements: remoteState.universityAnnouncements || [],
    complaints: remoteState.complaints || [],
    systemSettings: remoteState.systemSettings || JSON.parse(JSON.stringify(EventHubData.INITIAL_SYSTEM_SETTINGS || {})),
    vendorStatusByEmail: remoteState.vendorStatusByEmail || {
      'fikir@dbu.edu.et': 'verified',
    },
    studentStatusByEmail: remoteState.studentStatusByEmail || {},
    platformStats: (snap && snap.stats) || null,
    currentUser: null,
    isAuthenticated: false,
    scanLogs: [],
    favorites: { events: [], posts: [] },
    userScopedByKey: {},
  };
}

export function sanitizeRegistrationFields(fields) {
  if (!Array.isArray(fields)) return [];
  return fields
    .map((f, idx) => {
      const label = String((f && f.label) || '').trim();
      if (!label) return null;
      const type = ['text', 'textarea', 'number', 'tel', 'email', 'select'].includes(f.type) ? f.type : 'text';
      const options =
        type === 'select'
          ? (Array.isArray(f.options)
              ? f.options
              : String(f.options || '')
                  .split(',')
                  .map((s) => s.trim()))
              .map((s) => String(s).trim())
              .filter(Boolean)
          : [];
      return {
        id: String(f.id || `rf-${Date.now()}-${idx}`),
        label,
        type,
        required: Boolean(f.required),
        placeholder: String(f.placeholder || '').trim(),
        ...(type === 'select' ? { options } : {}),
      };
    })
    .filter(Boolean);
}

function applySampleRegistrationDefaults(evt) {
  if (!evt) return evt;
  const match = (EventHubData.SAMPLE_EVENTS || []).find((e) => e.id === evt.id);
  let next = evt;
  if (!next.campus) {
    next = { ...next, campus: (match && match.campus) || 'Main Campus' };
  }
  if (next.registrationFields === undefined && match && Array.isArray(match.registrationFields)) {
    next = { ...next, registrationFields: JSON.parse(JSON.stringify(match.registrationFields)) };
  }
  return next;
}

function mergeMissingById(existing = [], seeded = []) {
  const seen = new Set(existing.map((item) => item && item.id).filter(Boolean));
  const missing = seeded.filter((item) => item && item.id && !seen.has(item.id));
  return missing.length ? [...existing, ...missing] : existing;
}

export function loadLocalState() {
  try {
    const raw = typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    const needsSeedUpgrade = Number(parsed.seedVersion || 0) < SEED_VERSION;
    const rawEvents = Array.isArray(parsed.events) && parsed.events.length
      ? (needsSeedUpgrade ? mergeMissingById(parsed.events, base.events) : parsed.events)
      : base.events;
    const mergedEvents = rawEvents
      .map(applyOfficialSampleImage)
      .map(applySampleRegistrationDefaults);
    const mergedVendorPosts = Array.isArray(parsed.vendorPosts) && parsed.vendorPosts.length
      ? (needsSeedUpgrade ? mergeMissingById(parsed.vendorPosts, base.vendorPosts) : parsed.vendorPosts)
      : base.vendorPosts;
    const isAuth = Boolean(parsed.isAuthenticated && parsed.currentUser && parsed.currentUser.email);
    const nextState = {
      ...base,
      ...parsed,
      seedVersion: SEED_VERSION,
      events: mergedEvents,
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
      certificates: Array.isArray(parsed.certificates) ? parsed.certificates : [],
      organizerApplications: Array.isArray(parsed.organizerApplications)
        ? parsed.organizerApplications
        : base.organizerApplications,
      governanceLogs: Array.isArray(parsed.governanceLogs) ? parsed.governanceLogs : [],
      vendorProfile: parsed.vendorProfile || {},
      vendorProfilesByKey: parsed.vendorProfilesByKey || {},
      followedVendors: Array.isArray(parsed.followedVendors) ? parsed.followedVendors : [],
      vendorFollowerRecords:
        Array.isArray(parsed.vendorFollowerRecords)
          ? parsed.vendorFollowerRecords
          : base.vendorFollowerRecords,
      vendorPosts: mergedVendorPosts,
      postComments:
        Array.isArray(parsed.postComments)
          ? parsed.postComments
          : base.postComments,
      likedPostIds: Array.isArray(parsed.likedPostIds) ? parsed.likedPostIds : [],
      venueRequests: Array.isArray(parsed.venueRequests) ? parsed.venueRequests : [],
      vendorAnnouncements: Array.isArray(parsed.vendorAnnouncements) ? parsed.vendorAnnouncements : [],
      vendorCertRequests: Array.isArray(parsed.vendorCertRequests) ? parsed.vendorCertRequests : [],
      completionReports: Array.isArray(parsed.completionReports) ? parsed.completionReports : [],
      studentNotifications: Array.isArray(parsed.studentNotifications) ? parsed.studentNotifications : [],
      studentFeedback:
        Array.isArray(parsed.studentFeedback) && parsed.studentFeedback.length
          ? parsed.studentFeedback
          : base.studentFeedback,
      studentWaitlist: Array.isArray(parsed.studentWaitlist) ? parsed.studentWaitlist : [],
      adminVenues: Array.isArray(parsed.adminVenues) && parsed.adminVenues.length ? parsed.adminVenues : base.adminVenues,
      adminResources: Array.isArray(parsed.adminResources) && parsed.adminResources.length ? parsed.adminResources : base.adminResources,
      universityAnnouncements: Array.isArray(parsed.universityAnnouncements) ? parsed.universityAnnouncements : [],
      complaints: Array.isArray(parsed.complaints) ? parsed.complaints : [],
      userScopedByKey: parsed.userScopedByKey && typeof parsed.userScopedByKey === 'object' ? parsed.userScopedByKey : {},
      systemSettings: parsed.systemSettings || base.systemSettings,
      vendorStatusByEmail: parsed.vendorStatusByEmail || base.vendorStatusByEmail,
      studentStatusByEmail: parsed.studentStatusByEmail || {},
      currentUser: isAuth ? parsed.currentUser : null,
      isAuthenticated: isAuth,
      scanLogs: Array.isArray(parsed.scanLogs) ? parsed.scanLogs : [],
      favorites: parsed.favorites && typeof parsed.favorites === 'object' ? parsed.favorites : { events: [], posts: [] },
    };
    if (needsSeedUpgrade) saveLocalState(nextState);
    return nextState;
  } catch (_) {
    return defaultState();
  }
}

let pendingStateSyncTimer = null;
const PERSISTED_STATE_KEYS = [
  'vendorProfile',
  'vendorProfilesByKey',
  'vendorFollowerRecords',
  'vendorPosts',
  'postComments',
  'venueRequests',
  'vendorAnnouncements',
  'vendorCertRequests',
  'completionReports',
  'studentNotifications',
  'studentFeedback',
  'adminVenues',
  'adminResources',
  'universityAnnouncements',
  'complaints',
  'systemSettings',
  'vendorStatusByEmail',
  'studentStatusByEmail',
];

function scheduleRemoteStateSync(state) {
  if (!API_BASE || backendAvailable === false || isBackendInCooldown()) return;
  if (pendingStateSyncTimer) clearTimeout(pendingStateSyncTimer);
  pendingStateSyncTimer = setTimeout(() => {
    const payload = {};
    PERSISTED_STATE_KEYS.forEach((key) => {
      if (state[key] !== undefined) payload[key] = state[key];
    });
    tryBackend('/state', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }).catch(() => {});
  }, 250);
}

export function saveLocalState(state, options = {}) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch (_) {
    // Ignore restricted storage
  }
  if (!options.skipRemoteSync) {
    scheduleRemoteStateSync(state);
  }
}

function isBackendInCooldown() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    const until = Number(window.sessionStorage.getItem(BACKEND_COOLDOWN_KEY) || 0);
    return until > Date.now();
  } catch (_) {
    return false;
  }
}

function markBackendOffline() {
  backendAvailable = false;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(BACKEND_COOLDOWN_KEY, String(Date.now() + 60000));
    }
  } catch (_) {}
}

async function tryBackend(path, options = {}) {
  if (!API_BASE || backendAvailable === false || isBackendInCooldown()) return null;
  try {
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs || (backendAvailable === null ? 8000 : 10000);
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const authHeaders = {};
    let token = null;
    if (tokenProvider) {
      try {
        token = await tokenProvider();
      } catch (_) {}
    }
    if (!token) token = getBackendSessionToken();
    if (token) authHeaders.Authorization = `Bearer ${token}`;
    const { timeoutMs: _ignoreTimeout, ...fetchOptions } = options;
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...authHeaders, ...(fetchOptions.headers || {}) },
      signal: controller.signal,
      ...fetchOptions,
    });
    clearTimeout(timer);
    if (res.status === 404 || res.status === 405 || res.status === 501 || res.status >= 500) {
      markBackendOffline();
      return null;
    }
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      return {
        ok: false,
        message: payload.message || `Request failed (${res.status}).`,
        status: res.status,
      };
    }
    backendAvailable = true;
    if (res.status === 204) return { ok: true };
    return await res.json();
  } catch (_) {
    markBackendOffline();
    return null;
  }
}

async function requestOnboarding(method = 'GET', body = undefined) {
  if (!API_BASE) {
    throw new Error('Onboarding needs a connection to the EventHub account service.');
  }
  let token = null;
  if (tokenProvider) token = await tokenProvider();
  if (!token) token = getBackendSessionToken();
  if (!token) throw new Error('Your sign-in session has expired. Sign in again to continue.');

  const response = await fetch(`${API_BASE}/onboarding`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok || !payload.user) {
    throw new Error(payload.message || `Could not ${method === 'GET' ? 'load' : 'save'} onboarding (${response.status}).`);
  }
  backendAvailable = true;
  return payload.user;
}

function computeClientProfileCompletion(user = {}) {
  const isOrg = user.role === 'organizer' || user.role === 'vendor';
  const checks = isOrg
    ? [
        Boolean(String(user.organizationName || '').trim()),
        Boolean(String(user.organizationCategory || '').trim()),
        Boolean(String(user.organizationDescription || '').trim()),
        Boolean(String(user.contactEmail || user.email || '').trim()),
        Boolean(user.organizationLogoUrl),
      ]
    : [
        Boolean(String(user.name || '').trim()),
        Boolean(String(user.username || '').trim()),
        Boolean(String(user.campus || '').trim()),
        Boolean(String(user.yearLevel || '').trim()),
        Boolean(String(user.department || '').trim()),
        Array.isArray(user.interests) && user.interests.length > 0,
        Array.isArray(user.followedOrganizations) && user.followedOrganizations.length > 0,
      ];
  const filled = checks.filter(Boolean).length;
  return checks.length ? Math.round((filled / checks.length) * 100) : 0;
}

export async function loadOnboardingProfile() {
  try {
    return await requestOnboarding('GET');
  } catch (_) {
    const state = loadLocalState();
    if (state.currentUser) {
      return {
        ...state.currentUser,
        profileCompletion:
          state.currentUser.profileCompletion ?? computeClientProfileCompletion(state.currentUser),
      };
    }
    throw new Error('Could not load your profile.');
  }
}

export async function saveOnboardingProgress(updates) {
  const state = loadLocalState();
  const localMerged = {
    ...(state.currentUser || {}),
    ...updates,
  };
  localMerged.profileCompletion = computeClientProfileCompletion(localMerged);
  state.currentUser = localMerged;
  if (Array.isArray(localMerged.followedOrganizations)) {
    state.followedVendors = toVendorSlugs(localMerged.followedOrganizations);
  }
  saveLocalState(state);

  try {
    const remoteUser = await requestOnboarding('PATCH', updates);
    const refreshed = loadLocalState();
    const merged = { ...refreshed.currentUser, ...remoteUser };
    refreshed.currentUser = merged;
    if (Array.isArray(merged.followedOrganizations)) {
      refreshed.followedVendors = toVendorSlugs(merged.followedOrganizations);
    }
    saveLocalState(refreshed);
    return merged;
  } catch (_) {
    return localMerged;
  }
}

export async function signOutBackendSession() {
  if (getBackendSessionToken()) {
    await tryBackend('/auth/logout', { method: 'POST' });
  }
  setBackendSessionToken(null);
}

function compressImageToDataUrl(file, maxDimension = 1600, quality = 0.85) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL === 'undefined') {
      resolve(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const scale = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mime, quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (_) {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

export async function uploadImage(file) {
  if (!file) return { ok: false, message: 'Please choose an image file to upload.' };
  if (API_BASE) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60000);
      const res = await fetch(`${API_BASE}/uploads/image`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timer);
      const payload = await res.json().catch(() => ({}));
      if (res.ok && payload.ok && payload.url) {
        backendAvailable = true;
        try {
          if (typeof window !== 'undefined' && window.sessionStorage) {
            window.sessionStorage.removeItem(BACKEND_COOLDOWN_KEY);
          }
        } catch (_) {}
        return payload;
      }
      if (res.status !== 503 && res.status < 500 && res.status !== 404) {
        return { ok: false, message: payload.message || `Upload failed (${res.status}).` };
      }
    } catch (_) {
      // Fall back to local data URL below when backend is waking up or unreachable
    }
  }
  try {
    const compressed = file.size > 1024 * 1024 ? await compressImageToDataUrl(file) : null;
    const dataUrl = compressed || (await readLocalFileDataUrl(file));
    return {
      ok: true,
      url: dataUrl,
      fileName: file.name,
      storage: 'local-attachment',
    };
  } catch (err) {
    return { ok: false, message: err.message || 'Could not read selected image.' };
  }
}

function readLocalFileDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('File reader is unavailable in this browser.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadFile(file) {
  if (!file) return { ok: false, message: 'Please choose a file to upload.' };
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, message: 'File size must be 10 MB or less.' };
  }
  if (API_BASE && backendAvailable !== false) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60000);
      const res = await fetch(`${API_BASE}/uploads/file`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timer);
      const payload = await res.json().catch(() => ({}));
      if (res.ok && payload.ok && payload.url) {
        backendAvailable = true;
        return { ...payload, storage: 'uploadthing' };
      }
      if (res.status !== 503) {
        return { ok: false, message: payload.message || `Upload failed (${res.status}).` };
      }
    } catch (_) {
      // Fall back to local attachment encoding below
    }
  }
  if (file.size <= 1.5 * 1024 * 1024) {
    try {
      const dataUrl = await readLocalFileDataUrl(file);
      return {
        ok: true,
        url: dataUrl,
        fileName: file.name,
        storage: 'local-attachment',
      };
    } catch (err) {
      return { ok: false, message: err.message || 'Could not attach file.' };
    }
  }
  return {
    ok: false,
    message: 'Configure UPLOADTHING_TOKEN on the server for files larger than 1.5 MB.',
  };
}

export function computeAvailableSeats(evt) {
  const cap = Math.max(1, Number(evt.capacity) || 1);
  const reg = Math.max(0, Math.min(cap, Number(evt.registeredCount) || 0));
  const availableSeats = Math.max(0, cap - reg);
  const fillPercent = Math.round((reg / cap) * 100);
  let status = 'Open';
  if (availableSeats === 0) status = 'Sold Out';
  else if (fillPercent >= 80 || availableSeats <= 15) status = 'Limited';
  return { availableSeats, fillPercent, status };
}

export function formatEventDate(isoDate) {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate || '';
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatShortDate(isoDate) {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate || '';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function parseDateParts(isoDate) {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return { day: '--', month: 'DBU', year: '2026', weekday: '' };
  }
  return {
    day: parsed.toLocaleDateString('en-US', { day: 'numeric', timeZone: 'UTC' }),
    month: parsed.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
    year: parsed.toLocaleDateString('en-US', { year: 'numeric', timeZone: 'UTC' }),
    weekday: parsed.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
  };
}

export function getUserInitials(name) {
  const parts = String(name || 'DB').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'DB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function filterAndSortEvents(events, filters, referenceDateIso = '2026-12-11') {
  const query = (filters.search || '').trim().toLowerCase();
  const refTime = new Date(`${referenceDateIso}T00:00:00Z`).getTime();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const monthMs = 31 * 24 * 60 * 60 * 1000;

  const filtered = events.filter((event) => {
    if (event.status === 'archived') return false;
    if (filters.category && filters.category !== 'All' && event.category !== filters.category) return false;
    if (filters.campus && filters.campus !== 'All') {
      const eventCampus = event.campus || 'Main Campus';
      if (eventCampus !== filters.campus) return false;
    }
    if (filters.location && filters.location !== 'All') {
      const eventCampus = event.campus || 'Main Campus';
      if (eventCampus !== filters.location && event.venueZone !== filters.location) return false;
    }

    if (filters.dateRange && filters.dateRange !== 'all') {
      const eventTime = new Date(`${event.date}T00:00:00Z`).getTime();
      if (Number.isNaN(eventTime)) return false;
      const diff = eventTime - refTime;
      if (filters.dateRange === 'upcoming' && diff < 0) return false;
      if (filters.dateRange === 'this-week' && (diff < 0 || diff > weekMs)) return false;
      if (filters.dateRange === 'this-month' && (diff < 0 || diff > monthMs)) return false;
    }

    if (query.length > 0) {
      const hay = [
        event.title,
        event.description,
        event.category,
        event.location,
        event.campus,
        event.venueZone,
        event.organizer,
        event.organizerDepartment,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  return filtered.slice().sort((a, b) => {
    if (filters.sortBy === 'upcoming') return (a.date || '').localeCompare(b.date || '');
    if (filters.sortBy === 'seats') return computeAvailableSeats(b).availableSeats - computeAvailableSeats(a).availableSeats;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export function validateEventForm(input) {
  const errors = {};
  if (!input.title || input.title.trim().length < 4) errors.title = 'Enter a clear event title (at least 4 characters).';
  if (!input.category) errors.category = 'Select a campus event category.';
  if (!input.description || input.description.trim().length < 16) errors.description = 'Provide a short summary (at least 16 characters).';
  if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) errors.date = 'Choose a valid event date.';
  if (!input.time || input.time.trim().length < 3) errors.time = 'Specify start and end time (e.g., 10:00 – 14:00).';
  if (!input.location || input.location.trim().length < 3) errors.location = 'Enter the specific building, hall, or room name.';
  if (!input.venueZone) errors.venueZone = 'Select a campus venue zone.';
  if (!input.organizer || input.organizer.trim().length < 2) errors.organizer = 'Enter the hosting club or department name.';
  const capErr = validateNumber(input.capacity, { min: 5, max: 5000, integer: true, label: 'Capacity' });
  if (capErr) errors.capacity = capErr;
  const priceErr = validateNumber(input.priceEtb, { min: 0, max: 50000, integer: true, label: 'Ticket price' });
  if (priceErr) errors.priceEtb = priceErr;
  if (input.organizerEmail) {
    const emailErr = validateEmail(input.organizerEmail, { required: false, label: 'Organizer email' });
    if (emailErr) errors.organizerEmail = emailErr;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

function generateTicketCode(eventId, email, salt = 0) {
  const seed = `${eventId}:${email.toLowerCase()}:${salt}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `DBU-2026-${(Math.abs(hash) % 9000) + 1000}`;
}

export function extractTicketCode(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return '';
  try {
    if (/^https?:\/\//i.test(trimmed) || trimmed.includes('pass=')) {
      const u = new URL(trimmed.startsWith('http') ? trimmed : `https://eventhub.local/${trimmed.replace(/^\/+/, '')}`);
      const pass = u.searchParams.get('pass') || u.searchParams.get('ticketId') || u.searchParams.get('id');
      if (pass) return pass.trim().toUpperCase();
    }
  } catch (_) {}
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const id = parsed.ticketId || parsed.id;
      if (id) return String(id).trim().toUpperCase();
    } catch (_) {}
  }
  return trimmed.toUpperCase();
}

export function generateQrMatrix(code) {
  const text = String(code || '').trim() || 'DBU-2026-0000';
  try {
    const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const size = qr.modules.size;
    const grid = [];
    for (let r = 0; r < size; r += 1) {
      const row = [];
      for (let c = 0; c < size; c += 1) {
        row.push(Boolean(qr.modules.get(r, c)));
      }
      grid.push(row);
    }
    return grid;
  } catch (_) {
    return [[true]];
  }
}

export function buildCertificateSvg(cert) {
  const safe = escapeHtml;
  let accent = '#2D7FB8';
  let accentBright = '#5FB2EA';
  try {
    const cs = typeof getComputedStyle === 'function' && typeof document !== 'undefined'
      ? getComputedStyle(document.documentElement)
      : null;
    const cssPrimary = cs && cs.getPropertyValue('--gold').trim();
    const cssOnDark = cs && cs.getPropertyValue('--gold-on-dark').trim();
    const stored = typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem('eventhub_brand_color') : '';
    if (cssPrimary) accent = cssPrimary;
    else if (stored && /^#[0-9a-fA-F]{6}$/.test(stored)) accent = stored;
    if (cssOnDark) accentBright = cssOnDark;
    else accentBright = accent;
  } catch (_) {}
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <rect width="1200" height="800" fill="#090909"/>
  <rect x="36" y="36" width="1128" height="728" fill="#111111" stroke="${safe(accent)}" stroke-width="2"/>
  <rect x="52" y="52" width="1096" height="696" fill="none" stroke="#292929" stroke-width="1"/>
  <text x="600" y="135" fill="${safe(accentBright)}" font-family="sans-serif" font-size="16" letter-spacing="4" text-anchor="middle">DEBRE BIRHAN UNIVERSITY · UNICONNECT DBU</text>
  <text x="600" y="210" fill="#FFFFFF" font-family="sans-serif" font-size="42" font-weight="600" text-anchor="middle">${safe(cert.title)}</text>
  <text x="600" y="280" fill="#A1A1AA" font-family="sans-serif" font-size="18" text-anchor="middle">This officially certifies that</text>
  <text x="600" y="355" fill="${safe(accentBright)}" font-family="sans-serif" font-size="48" font-weight="600" text-anchor="middle">${safe(cert.recipientName)}</text>
  <text x="600" y="400" fill="#A1A1AA" font-family="sans-serif" font-size="18" text-anchor="middle">${safe(cert.recipientDepartment)}</text>
  <text x="600" y="475" fill="#A1A1AA" font-family="sans-serif" font-size="18" text-anchor="middle">successfully participated in and completed</text>
  <text x="600" y="530" fill="#FFFFFF" font-family="sans-serif" font-size="28" font-weight="600" text-anchor="middle">${safe(cert.eventName)}</text>
  <line x1="180" y1="620" x2="1020" y2="620" stroke="#292929" stroke-width="1"/>
  <text x="220" y="670" fill="#A1A1AA" font-family="sans-serif" font-size="15">ISSUE DATE: ${safe(cert.issueDate)}</text>
  <text x="600" y="670" fill="${safe(accentBright)}" font-family="sans-serif" font-size="15" text-anchor="middle">VERIFICATION CODE: ${safe(cert.certificateCode)}</text>
  <text x="980" y="670" fill="#A1A1AA" font-family="sans-serif" font-size="15" text-anchor="end">${cert.hoursCompleted} CREDITED HRS</text>
</svg>`;
}

export function computeDashboardMetrics(state) {
  const user = state.currentUser || { email: '', name: '' };
  const activeTickets = state.tickets.filter((t) => t.status !== 'cancelled');
  const myTickets = activeTickets.filter(
    (t) => t.studentEmail.toLowerCase() === user.email.toLowerCase()
  );
  const myAttended = myTickets.filter((t) => t.status === 'checked_in').length;
  const myUpcoming = myTickets.filter((t) => t.status === 'valid').length;
  const myCerts = state.certificates.filter(
    (c) => c.recipientName.toLowerCase() === user.name.toLowerCase()
  );
  const activeEvents = state.events.filter((e) => e.status !== 'archived');
  const totalRegistrations = activeEvents.reduce((s, e) => s + (Number(e.registeredCount) || 0), 0);
  const totalAttendance =
    activeEvents.reduce((s, e) => s + (Number(e.attendedCount) || 0), 0) +
    activeTickets.filter((t) => t.status === 'checked_in').length;
  const avgFillRate =
    activeEvents.length === 0
      ? 0
      : Math.round(
          activeEvents.reduce((acc, e) => acc + computeAvailableSeats(e).fillPercent, 0) /
            activeEvents.length
        );

  return {
    student: {
      totalRegistered: myTickets.length,
      upcoming: myUpcoming,
      attended: myAttended,
      certificatesEarned: myCerts.length,
    },
    organizer: {
      totalEvents: activeEvents.length,
      totalRegistrations,
      totalAttendance,
      avgFillRate,
    },
    admin: {
      totalEvents: state.events.length,
      pendingEvents: state.events.filter((e) => e.status === 'pending').length,
      pendingOrganizers: state.organizerApplications.filter((a) => a.status === 'pending').length,
      verifiedOrganizers: state.organizerApplications.filter((a) => a.status === 'approved').length,
      totalTicketsIssued: activeTickets.length,
    },
  };
}

export async function syncFromBackend() {
  const state = loadLocalState();
  const bootstrap = await tryBackend('/bootstrap');
  if (bootstrap && bootstrap.ok && Array.isArray(bootstrap.events)) {
    state.events = bootstrap.events
      .map(applyOfficialSampleImage)
      .map(applySampleRegistrationDefaults)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    if (Array.isArray(bootstrap.tickets)) state.tickets = bootstrap.tickets;
    if (Array.isArray(bootstrap.certificates)) state.certificates = bootstrap.certificates;
    if (Array.isArray(bootstrap.organizerApplications)) state.organizerApplications = bootstrap.organizerApplications;
    if (Array.isArray(bootstrap.governanceLogs)) state.governanceLogs = bootstrap.governanceLogs;
    if (bootstrap.stats && typeof bootstrap.stats === 'object') state.platformStats = bootstrap.stats;
    if (bootstrap.state && typeof bootstrap.state === 'object') {
      PERSISTED_STATE_KEYS.forEach((key) => {
        if (bootstrap.state[key] !== undefined) {
          state[key] = bootstrap.state[key];
        }
      });
    }
    saveLocalState(state, { skipRemoteSync: true });
    return state;
  }

  const remoteEvents = await tryBackend('/events');
  if (Array.isArray(remoteEvents)) {
    state.events = remoteEvents
      .map(applyOfficialSampleImage)
      .map(applySampleRegistrationDefaults)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const [remoteTickets, remoteCerts, remoteApps, remoteLogs, remoteState] = await Promise.all([
      tryBackend('/tickets'),
      tryBackend('/certificates'),
      tryBackend('/admin/applications'),
      tryBackend('/admin/logs'),
      tryBackend('/state'),
    ]);
    if (Array.isArray(remoteTickets)) state.tickets = remoteTickets;
    if (Array.isArray(remoteCerts)) state.certificates = remoteCerts;
    if (Array.isArray(remoteApps)) state.organizerApplications = remoteApps;
    if (Array.isArray(remoteLogs)) state.governanceLogs = remoteLogs;
    if (remoteState && typeof remoteState === 'object') {
      PERSISTED_STATE_KEYS.forEach((key) => {
        if (remoteState[key] !== undefined) {
          state[key] = remoteState[key];
        }
      });
    }
    saveLocalState(state, { skipRemoteSync: true });
  }
  return state;
}

export function isAuthenticated() {
  const state = loadLocalState();
  return Boolean(state.isAuthenticated && state.currentUser && state.currentUser.email);
}

export function getCurrentUser() {
  const state = loadLocalState();
  return state.isAuthenticated && state.currentUser && state.currentUser.email ? state.currentUser : null;
}

export function requireAuth(allowedRoles) {
  const user = getCurrentUser();
  if (!user) return { ok: false, reason: 'unauthenticated', user: null };
  if (Array.isArray(allowedRoles) && allowedRoles.length && !allowedRoles.includes(user.role)) {
    return { ok: false, reason: 'forbidden', user };
  }
  return { ok: true, user };
}

export async function registerForEvent(eventId, customResponses = {}) {
  const state = loadLocalState();
  if (!state.isAuthenticated || !state.currentUser || !state.currentUser.email) {
    return { ok: false, requireAuth: true, message: 'Please sign in first to register for this event.' };
  }
  const evt = state.events.find((e) => e.id === eventId);
  if (!evt) return { ok: false, message: 'Event could not be found.' };

  const regFields = sanitizeRegistrationFields(evt.registrationFields);
  const normalizedResponses = [];
  for (const field of regFields) {
    const rawVal = customResponses && customResponses[field.id] != null ? String(customResponses[field.id]).trim() : '';
    if (field.required && !rawVal) {
      return { ok: false, message: `Please provide a value for "${field.label}" to complete registration.` };
    }
    if (rawVal) {
      normalizedResponses.push({ id: field.id, label: field.label, value: rawVal });
    }
  }

  const remote = await tryBackend('/tickets/register', {
    method: 'POST',
    body: JSON.stringify({
      eventId,
      studentId: state.currentUser.id,
      studentName: state.currentUser.name,
      studentEmail: state.currentUser.email,
      studentDepartment: state.currentUser.department,
      registrationResponses: normalizedResponses,
    }),
  });
  if (remote && remote.ok && remote.ticket) {
    const ticketWithResponses = {
      ...remote.ticket,
      registrationResponses: normalizedResponses,
    };
    state.tickets.unshift(ticketWithResponses);
    evt.registeredCount = Math.min(evt.capacity, evt.registeredCount + 1);
    saveLocalState(state);
    return { ...remote, ticket: ticketWithResponses };
  }

  if (evt.status !== 'approved') {
    return { ok: false, message: 'Registration is only open for approved and published campus events.' };
  }

  const dup = state.tickets.find(
    (t) =>
      t.eventId === eventId &&
      t.studentEmail.toLowerCase() === state.currentUser.email.toLowerCase() &&
      t.status !== 'cancelled'
  );
  if (dup) return { ok: false, message: 'You are already registered for this event.' };

  if (computeAvailableSeats(evt).availableSeats <= 0) {
    return { ok: false, full: true, message: 'This event has reached full capacity. You can join the waitlist.' };
  }

  let salt = 0;
  let id = generateTicketCode(eventId, state.currentUser.email, salt);
  while (state.tickets.some((t) => t.id === id)) {
    salt += 1;
    id = generateTicketCode(eventId, state.currentUser.email, salt);
  }

  const ticket = {
    id,
    eventId: evt.id,
    eventTitle: evt.title,
    eventCategory: evt.category,
    eventDate: evt.date,
    eventTime: evt.time,
    venue: evt.location,
    studentId: state.currentUser.id,
    studentName: state.currentUser.name,
    studentEmail: state.currentUser.email,
    studentDepartment: state.currentUser.department,
    registrationResponses: normalizedResponses,
    issuedAt: new Date().toISOString(),
    status: 'valid',
  };

  state.tickets.unshift(ticket);
  evt.registeredCount = Math.min(evt.capacity, evt.registeredCount + 1);
  state.studentNotifications = state.studentNotifications || [];
  state.studentNotifications.unshift({
    id: `snot-${Date.now()}`,
    type: 'registration',
    title: `Registration Confirmed · ${evt.title}`,
    message: `Your digital pass ${ticket.id} is ready for ${formatEventDate(evt.date)} at ${evt.location}.`,
    timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    read: false,
    eventId: evt.id,
  });
  saveLocalState(state);
  return { ok: true, message: `Seat confirmed! Ticket ${ticket.id} added to My Tickets.`, ticket };
}

export function joinWaitlist(eventId) {
  const state = loadLocalState();
  if (!state.isAuthenticated || !state.currentUser || !state.currentUser.email) {
    return { ok: false, requireAuth: true, message: 'Please sign in first to join the waiting list.' };
  }
  const evt = state.events.find((e) => e.id === eventId);
  if (!evt) return { ok: false, message: 'Event not found.' };
  const email = (state.currentUser.email || '').toLowerCase();
  state.studentWaitlist = state.studentWaitlist || [];
  const exists = state.studentWaitlist.some((w) => w.eventId === eventId && w.studentEmail.toLowerCase() === email);
  if (exists) return { ok: false, message: 'You are already on the waiting list for this event.' };
  state.studentWaitlist.unshift({
    id: `wl-${Date.now()}`,
    eventId,
    eventTitle: evt.title,
    studentEmail: state.currentUser.email,
    joinedAt: new Date().toISOString().slice(0, 10),
  });
  state.studentNotifications = state.studentNotifications || [];
  state.studentNotifications.unshift({
    id: `snot-${Date.now()}`,
    type: 'waitlist',
    title: `Waitlist Joined · ${evt.title}`,
    message: `You will be notified immediately if a seat opens before ${formatEventDate(evt.date)}.`,
    timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    read: false,
    eventId: evt.id,
  });
  saveLocalState(state);
  return { ok: true, message: `Added to waitlist for "${evt.title}".` };
}

export function markNotificationsRead() {
  const state = loadLocalState();
  state.studentNotifications = (state.studentNotifications || []).map((n) => ({ ...n, read: true }));
  state.vendorAnnouncements = (state.vendorAnnouncements || []).map((a) => ({ ...a, read: true }));
  saveLocalState(state);
  return state;
}

export function computeEventRatingStats(eventId, feedbackList = []) {
  const matching = (Array.isArray(feedbackList) ? feedbackList : []).filter(
    (f) => f && f.eventId === eventId
  );
  if (!matching.length) {
    return { average: 0, formatted: '0.0', count: 0, hasRatings: false };
  }
  const total = matching.reduce((sum, f) => sum + Math.max(1, Math.min(5, Number(f.rating) || 0)), 0);
  const average = total / matching.length;
  return {
    average,
    formatted: average.toFixed(1),
    count: matching.length,
    hasRatings: true,
  };
}

export function submitStudentFeedback(input) {
  const state = loadLocalState();
  if (!state.isAuthenticated || !state.currentUser || !state.currentUser.email) {
    return { ok: false, requireAuth: true, message: 'Please sign in first to submit feedback.' };
  }
  const evt = state.events.find((e) => e.id === input.eventId);
  if (!evt) return { ok: false, message: 'Select a valid event.' };
  const email = (state.currentUser.email || '').toLowerCase();
  const hasAttended = (state.tickets || []).some(
    (t) =>
      t.eventId === evt.id &&
      (t.studentEmail || '').toLowerCase() === email &&
      t.status === 'checked_in'
  );
  if (!hasAttended) {
    return {
      ok: false,
      message: 'Feedback is only available after you attend this event (checked-in QR pass required).',
    };
  }
  state.studentFeedback = state.studentFeedback || [];
  const duplicate = state.studentFeedback.some(
    (f) => f.eventId === evt.id && (f.studentEmail || '').toLowerCase() === email
  );
  if (duplicate) {
    return { ok: false, message: 'You have already submitted feedback for this event.' };
  }
  const parsedRating = Number(input.rating);
  if (!Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5) {
    return { ok: false, message: 'Please choose a 1 to 5 star rating.' };
  }
  const safeRating = Math.round(parsedRating);
  const clampStar = (val, fallback) => {
    const num = Number(val);
    return Number.isFinite(num) && num >= 1 && num <= 5 ? Math.round(num) : fallback;
  };
  const review = {
    id: `fb-${Date.now()}`,
    eventId: evt.id,
    eventTitle: evt.title,
    studentEmail: state.currentUser.email,
    studentName: input.anonymous ? 'Anonymous DBU Student' : state.currentUser.name,
    rating: safeRating,
    orgRating: clampStar(input.orgRating, safeRating),
    venueRating: clampStar(input.venueRating, safeRating),
    comment: (input.comment || '').trim(),
    anonymous: Boolean(input.anonymous),
    submittedAt: new Date().toISOString().slice(0, 10),
  };
  state.studentFeedback.unshift(review);
  saveLocalState(state);
  return { ok: true, review, message: 'Thank you — your feedback has been recorded.' };
}

export function verifyCertificateCode(code) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) return { ok: false, message: 'Enter a certificate code to verify.' };
  const state = loadLocalState();
  const match = (state.certificates || []).find((c) => c.certificateCode.toUpperCase() === normalized);
  if (!match) return { ok: false, message: `Certificate "${normalized}" was not found in DBU records.` };
  return { ok: true, certificate: match, message: `Verified authentic certificate issued to ${match.recipientName}.` };
}

export async function cancelTicket(ticketId) {
  await tryBackend(`/tickets/${encodeURIComponent(ticketId)}`, { method: 'DELETE' });
  const state = loadLocalState();
  const ticket = state.tickets.find((t) => t.id === ticketId);
  if (ticket && ticket.status !== 'cancelled') {
    ticket.status = 'cancelled';
    const evt = state.events.find((e) => e.id === ticket.eventId);
    if (evt) evt.registeredCount = Math.max(0, evt.registeredCount - 1);
    saveLocalState(state);
  }
  return state;
}

export async function createEvent(input) {
  const state = loadLocalState();
  const isAdmin = state.currentUser && state.currentUser.role === 'admin';
  const initialStatus = isAdmin && input.status === 'approved' ? 'approved' : 'pending';
  const payload = {
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    longDescription: (input.longDescription || '').trim() || input.description.trim(),
    date: input.date,
    time: input.time.trim(),
    location: input.location.trim(),
    campus: input.campus || 'Main Campus',
    venueZone: input.venueZone,
    organizer: input.organizer.trim(),
    organizerEmail: state.currentUser.email,
    organizerDepartment: (input.organizerDepartment || '').trim() || state.currentUser.department,
    capacity: Number(input.capacity),
    priceEtb: Number(input.priceEtb || 0),
    image: normalizeImagePath(input.image),
    status: initialStatus,
    targetAudience: (input.targetAudience || 'All DBU Students').trim(),
    requiredResources: Array.isArray(input.requiredResources)
      ? input.requiredResources.join(', ')
      : (input.requiredResources || '').trim(),
    registrationDeadline: input.registrationDeadline || input.date,
    certificateAvailable: input.certificateAvailable !== false,
    vendorSubtype: input.vendorSubtype || (state.vendorProfile && state.vendorProfile.subtype) || 'club',
    approvalMethod: input.approvalMethod || 'upload_document',
    evidenceFileName: (input.evidenceFileName || '').trim(),
    evidenceFileUrl: (input.evidenceFileUrl || '').trim(),
    approvalMessage: (input.approvalMessage || '').trim(),
    registrationFields: sanitizeRegistrationFields(input.registrationFields),
  };

  const remote = await tryBackend('/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const created =
    remote && remote.id
      ? { ...payload, ...remote, status: initialStatus }
      : {
          ...payload,
          id: `evt-custom-${Date.now()}`,
          registeredCount: 0,
          attendedCount: 0,
          status: initialStatus,
          createdAt: new Date().toISOString().slice(0, 10),
          isSampleData: false,
          highlights: [
            'Instant in-app QR ticket pass',
            'On-site vendor & organizer check-in verification',
            payload.certificateAvailable
              ? 'Verified DBU Digital Certificate upon attendance'
              : 'Confirmed campus registration pass',
          ],
        };

  state.events.unshift(created);
  state.governanceLogs.unshift({
    id: `log-${Date.now()}`,
    action: `Submitted event proposal "${created.title}" for Student Affairs review`,
    actor: state.currentUser.name,
    timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
  });
  saveLocalState(state);
  return created;
}

export async function updateEvent(eventId, input) {
  const nextStatus = input.resubmit ? 'pending' : input.status;
  const payload = {
    ...input,
    ...(nextStatus ? { status: nextStatus } : {}),
  };
  await tryBackend(`/events/${encodeURIComponent(eventId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  const state = loadLocalState();
  state.events = state.events.map((evt) =>
    evt.id === eventId
      ? {
          ...evt,
          title: input.title.trim(),
          category: input.category,
          description: input.description.trim(),
          longDescription: (input.longDescription || '').trim() || input.description.trim(),
          date: input.date,
          time: input.time.trim(),
          location: input.location.trim(),
          venueZone: input.venueZone,
          organizer: input.organizer.trim(),
          organizerDepartment: (input.organizerDepartment || '').trim() || evt.organizerDepartment,
          capacity: Number(input.capacity),
          priceEtb: Number(input.priceEtb || 0),
          image: normalizeImagePath(input.image || evt.image),
          targetAudience: (input.targetAudience || evt.targetAudience || 'All DBU Students').trim(),
          requiredResources: Array.isArray(input.requiredResources)
            ? input.requiredResources.join(', ')
            : input.requiredResources ?? evt.requiredResources,
          registrationDeadline: input.registrationDeadline || evt.registrationDeadline,
          certificateAvailable: input.certificateAvailable !== undefined ? Boolean(input.certificateAvailable) : evt.certificateAvailable !== false,
          registrationFields:
            input.registrationFields !== undefined
              ? sanitizeRegistrationFields(input.registrationFields)
              : evt.registrationFields || [],
          approvalMethod: input.approvalMethod ?? evt.approvalMethod,
          evidenceFileName: input.evidenceFileName ?? evt.evidenceFileName,
          evidenceFileUrl: input.evidenceFileUrl ?? evt.evidenceFileUrl,
          approvalMessage: input.approvalMessage ?? evt.approvalMessage,
          ...(input.resubmit ? { status: 'pending', reviewNote: null } : {}),
        }
      : evt
  );
  saveLocalState(state);
  return state;
}

export async function scanTicket(rawTicketId, expectedEventId = null) {
  const normalized = extractTicketCode(rawTicketId);
  const state = loadLocalState();
  const timestamp = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (expectedEventId === '') expectedEventId = null;

  const remote = normalized
    ? await tryBackend('/tickets/scan', {
        method: 'POST',
        body: JSON.stringify({
          ticketId: normalized,
          ...(expectedEventId ? { eventId: expectedEventId } : {}),
        }),
      })
    : null;

  let outcome = 'not_found';
  let message = `Ticket "${normalized}" is not registered for an event.`;
  const found = state.tickets.find((t) => String(t.id || '').toUpperCase() === normalized);
  const expectedEvt = expectedEventId ? state.events.find((e) => e.id === expectedEventId) : null;

  if (!normalized) {
    message = 'Scan a valid QR code or enter a registered Ticket ID.';
  } else if (expectedEventId && found && found.eventId !== expectedEventId) {
    outcome = 'wrong_event';
    message = `Ticket "${normalized}" belongs to "${found.eventTitle}", not "${(expectedEvt && expectedEvt.title) || 'the selected event'}".`;
  } else if (remote && remote.outcome) {
    outcome = remote.outcome;
    message = remote.message;
    if (remote.ticket && found && remote.outcome !== 'wrong_event') {
      found.status = remote.ticket.status;
      found.checkedInAt = remote.ticket.checkedInAt;
    }
  } else if (found && found.status === 'cancelled') {
    outcome = 'not_found';
    message = `Registration for ticket "${normalized}" was cancelled and cannot check in.`;
  } else if (found && found.status !== 'cancelled') {
    if (found.status === 'checked_in') {
      outcome = 'already_used';
      message = `Already checked in for ${found.studentName} (${found.eventTitle}).`;
    } else {
      outcome = 'valid';
      found.status = 'checked_in';
      found.checkedInAt = new Date().toISOString();
      message = `Verified & checked in: ${found.studentName} — ${found.eventTitle}.`;

      const hasCert = state.certificates.some(
        (c) => c.eventId === found.eventId && c.recipientName.toLowerCase() === found.studentName.toLowerCase()
      );
      if (!hasCert) {
        state.certificates.unshift({
          id: `cert-${Date.now()}`,
          certificateCode: `CERT-${found.id}`,
          title: 'Certificate of Campus Participation',
          eventId: found.eventId,
          eventName: found.eventTitle,
          recipientName: found.studentName,
          recipientDepartment: `${found.studentDepartment}, DBU`,
          issueDate: new Date().toISOString().slice(0, 10),
          issuer: 'UniConnect DBU · Verified Attendance',
          verificationStatus: 'verified',
          hoursCompleted: 4,
        });
      }
    }
  }

  const record = {
    id: `scan-${Date.now()}`,
    ticketId: normalized || 'EMPTY',
    eventId: found ? found.eventId : expectedEventId || '',
    studentName: found ? found.studentName : 'Unknown Attendee',
    eventTitle: found ? found.eventTitle : (expectedEvt && expectedEvt.title) || 'Unrecognized Event',
    timestamp,
    outcome,
    message,
  };

  state.scanLogs.unshift(record);
  state.scanLogs = state.scanLogs.slice(0, 20);
  saveLocalState(state);
  return record;
}

function appendAuditLog(state, action, recordId = '', prevValue = '', nextValue = '') {
  state.governanceLogs = state.governanceLogs || [];
  state.governanceLogs.unshift({
    id: `log-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    action,
    actor: (state.currentUser && state.currentUser.name) || 'Admin',
    recordId,
    prevValue,
    nextValue,
    timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
  });
}

export async function reviewOrganizerApplication(appId, decision, reason = '') {
  await tryBackend(`/admin/applications/${encodeURIComponent(appId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: decision, reason }),
  });
  const state = loadLocalState();
  const target = state.organizerApplications.find((a) => a.id === appId);
  if (target) {
    const prev = target.status;
    target.status = decision;
    if (reason) target.decisionReason = reason;
    target.reviewedBy = state.currentUser.name;
    target.reviewedAt = new Date().toISOString().slice(0, 10);
    const emailKey = (target.applicantEmail || '').toLowerCase();
    if (emailKey) {
      state.vendorStatusByEmail = state.vendorStatusByEmail || {};
      state.vendorStatusByEmail[emailKey] = decision === 'approved' ? 'verified' : decision;
    }
    appendAuditLog(
      state,
      `Vendor "${target.organizationName}" set to ${decision}${reason ? ` (${reason})` : ''}`,
      target.id,
      prev,
      decision
    );
    saveLocalState(state);
  }
  return state;
}

export function adminCheckVenueConflict(roomOrZone, eventDate, excludeReqId = '', stateOverride = null) {
  const state = stateOverride || loadLocalState();
  return (state.venueRequests || []).find(
    (v) =>
      v.id !== excludeReqId &&
      v.status === 'approved' &&
      v.eventDate === eventDate &&
      ((v.room || '').toLowerCase() === String(roomOrZone || '').toLowerCase() ||
        (v.venueZone || '').toLowerCase() === String(roomOrZone || '').toLowerCase())
  );
}

export function adminAddVenue(input) {
  const state = loadLocalState();
  const venue = {
    id: `ven-${Date.now()}`,
    name: input.name.trim(),
    zone: input.zone,
    capacity: Number(input.capacity || 100),
    status: 'available',
    equipmentSummary: (input.equipmentSummary || 'Standard campus AV').trim(),
  };
  state.adminVenues.unshift(venue);
  appendAuditLog(state, `Added venue "${venue.name}" (${venue.capacity} seats)`, venue.id, 'none', 'available');
  saveLocalState(state);
  return venue;
}

export function adminSetVenueStatus(venueId, status) {
  const state = loadLocalState();
  const v = state.adminVenues.find((x) => x.id === venueId);
  if (v) {
    const prev = v.status;
    v.status = status;
    appendAuditLog(state, `Updated venue "${v.name}" availability to ${status}`, v.id, prev, status);
    saveLocalState(state);
  }
  return state;
}

export function adminDeleteVenue(venueId) {
  const state = loadLocalState();
  const target = state.adminVenues.find((x) => x.id === venueId);
  if (target) {
    state.adminVenues = state.adminVenues.filter((x) => x.id !== venueId);
    appendAuditLog(state, `Removed venue "${target.name}"`, venueId, target.status, 'removed');
    saveLocalState(state);
  }
  return state;
}

export function adminPublishAnnouncement(input) {
  const state = loadLocalState();
  const ann = {
    id: `uann-${Date.now()}`,
    title: input.title.trim(),
    category: input.category,
    target: input.target,
    message: input.message.trim(),
    status: input.status || 'published',
    publishedAt: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    author: state.currentUser.name,
  };
  state.universityAnnouncements.unshift(ann);
  if (ann.status === 'published') {
    state.studentNotifications.unshift({
      id: `snot-${Date.now()}`,
      type: 'announcement',
      title: `[${ann.category}] ${ann.title}`,
      message: `${ann.message} (Target: ${ann.target})`,
      timestamp: ann.publishedAt,
      read: false,
    });
  }
  appendAuditLog(state, `Published university announcement "${ann.title}" to ${ann.target}`, ann.id, 'draft', ann.status);
  saveLocalState(state);
  return ann;
}

export function adminArchiveAnnouncement(id) {
  const state = loadLocalState();
  const a = state.universityAnnouncements.find((x) => x.id === id);
  if (a) {
    const prev = a.status;
    a.status = 'archived';
    appendAuditLog(state, `Archived university announcement "${a.title}"`, id, prev, 'archived');
    saveLocalState(state);
  }
  return state;
}

export function adminApproveCertRequest(reqId) {
  const state = loadLocalState();
  const req = state.vendorCertRequests.find((r) => r.id === reqId);
  if (!req) return state;
  const prev = req.status;
  req.status = 'approved';
  const evt = state.events.find((e) => e.id === req.eventId);
  const matchingTickets = state.tickets.filter((t) => t.eventId === req.eventId && t.status === 'checked_in');
  matchingTickets.forEach((t) => {
    const exists = state.certificates.some(
      (c) => c.eventId === t.eventId && c.recipientName.toLowerCase() === t.studentName.toLowerCase()
    );
    if (!exists) {
      state.certificates.unshift({
        id: `cert-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        certificateCode: `CERT-${t.id}`,
        title: 'Official Certificate of Participation',
        eventId: t.eventId,
        eventName: evt ? evt.title : req.eventTitle,
        recipientName: t.studentName,
        recipientDepartment: `${t.studentDepartment}, DBU`,
        issueDate: new Date().toISOString().slice(0, 10),
        issuer: `${req.organizer} · Authorized by Student Affairs`,
        verificationStatus: 'verified',
        hoursCompleted: 6,
      });
    }
  });
  state.studentNotifications.unshift({
    id: `snot-${Date.now()}`,
    type: 'certificate',
    title: `Certificates Authorized · ${req.eventTitle}`,
    message: 'Official digital participation certificates have been authorized and added to your Certificates Vault.',
    timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    read: false,
    eventId: req.eventId,
  });
  appendAuditLog(state, `Authorized certificate batch for "${req.eventTitle}"`, req.id, prev, 'approved');
  saveLocalState(state);
  return state;
}

export function adminRevokeCertificate(certId, reason = 'Revoked by Admin review') {
  const state = loadLocalState();
  const c = state.certificates.find((x) => x.id === certId);
  if (c) {
    const prev = c.verificationStatus;
    c.verificationStatus = 'revoked';
    appendAuditLog(state, `Revoked certificate ${c.certificateCode} (${reason})`, c.id, prev, 'revoked');
    saveLocalState(state);
  }
  return state;
}

export function adminToggleStudentStatus(email, suspended) {
  const state = loadLocalState();
  const key = String(email || '').toLowerCase();
  state.studentStatusByEmail = state.studentStatusByEmail || {};
  const prev = state.studentStatusByEmail[key] || 'active';
  const next = suspended ? 'suspended' : 'active';
  state.studentStatusByEmail[key] = next;
  appendAuditLog(state, `Set student account ${key} access to ${next}`, key, prev, next);
  saveLocalState(state);
  return state;
}

export function adminUpdateComplaint(id, updates) {
  const state = loadLocalState();
  const c = state.complaints.find((x) => x.id === id);
  if (c) {
    const prev = c.status;
    Object.assign(c, updates);
    appendAuditLog(state, `Updated complaint "${c.subject}" status to ${c.status}`, c.id, prev, c.status);
    saveLocalState(state);
  }
  return state;
}

export function adminUpdateSettings(updates) {
  const state = loadLocalState();
  state.systemSettings = { ...state.systemSettings, ...updates };
  appendAuditLog(state, 'Updated platform system governance configuration', 'system-settings', 'updated', 'saved');
  saveLocalState(state);
  return state;
}

export function adminRescheduleEvent(eventId, newDate, newTime) {
  const state = loadLocalState();
  const e = state.events.find((x) => x.id === eventId);
  if (e) {
    const prev = `${e.date} ${e.time}`;
    if (newDate) e.date = newDate;
    if (newTime) e.time = newTime;
    appendAuditLog(state, `Rescheduled "${e.title}" to ${e.date} ${e.time}`, e.id, prev, `${e.date} ${e.time}`);
    saveLocalState(state);
  }
  return state;
}

export async function updateEventStatus(eventId, status, reviewNote = '') {
  await tryBackend(`/events/${encodeURIComponent(eventId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, reviewNote }),
  });
  const state = loadLocalState();
  const target = state.events.find((e) => e.id === eventId);
  if (target) {
    target.status = status;
    if (reviewNote) target.reviewNote = reviewNote;
    else if (status === 'approved') target.reviewNote = null;
    state.governanceLogs.unshift({
      id: `log-${Date.now()}`,
      action: `Set event "${target.title}" status to ${status}`,
      actor: state.currentUser.name,
      timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    });
    saveLocalState(state);
  }
  return state;
}

export function normalizeRoleKey(role) {
  const raw = String(role || '').trim().toLowerCase();
  if (raw === 'admin' || raw === 'administrator') return 'admin';
  if (raw === 'vendor' || raw === 'organizer') return 'organizer';
  return 'student';
}

export function getActiveVendorProfile(state) {
  const user = state.currentUser || {};
  const stored = state.vendorProfile || {};
  const emailKey = (user.email || stored.contactEmail || '').toLowerCase();
  const overrideStatus = (state.vendorStatusByEmail || {})[emailKey];
  const org = user.organizationName || stored.organizationName || 'DBU Founders & Venture Hub';
  return {
    ...stored,
    vendorId: user.id || stored.vendorId,
    contactPerson: stored.vendorId === user.id ? stored.contactPerson : user.name || stored.contactPerson,
    contactEmail: stored.vendorId === user.id ? stored.contactEmail : user.email || stored.contactEmail,
    organizationName: stored.vendorId === user.id ? stored.organizationName : org,
    subtype: stored.vendorId === user.id ? stored.subtype : user.vendorSubtype || stored.subtype || 'club',
    verificationStatus:
      overrideStatus ||
      (stored.vendorId === user.id
        ? stored.verificationStatus
        : user.verificationStatus || stored.verificationStatus || 'pending'),
  };
}

export function isEventOwnedByVendor(evt, state) {
  const user = state.currentUser || {};
  if (user.role === 'admin') return true;
  const profile = getActiveVendorProfile(state);
  const email = (user.email || '').toLowerCase();
  const org = (profile.organizationName || '').toLowerCase();
  const evtEmail = (evt.organizerEmail || '').toLowerCase();
  const evtOrg = (evt.organizer || '').toLowerCase();
  if (email && evtEmail && email === evtEmail) return true;
  if (org && evtOrg && evtOrg === org) return true;
  return false;
}

export function getVendorEvents(state) {
  return (state.events || []).filter((e) => e.status !== 'archived' && isEventOwnedByVendor(e, state));
}

export function getVendorTickets(state) {
  const ownedIds = new Set(getVendorEvents(state).map((e) => e.id));
  return (state.tickets || []).filter((t) => t.status !== 'cancelled' && ownedIds.has(t.eventId));
}

export function slugifyVendorName(name) {
  return (
    String(name || '')
      .trim()
      .toLowerCase()
      .replace(/&/g, ' ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'organizer'
  );
}

const organizationVendorSlugs = new Map(
  UNIVERSITY_ORGANIZATION_GROUPS.flatMap((group) =>
    group.organizations.map((organization) => [organization.id, slugifyVendorName(organization.name)])
  )
);

function toVendorSlugs(organizationIds) {
  return organizationIds.map((id) => organizationVendorSlugs.get(id) || id);
}

export function getAllVendorProfiles(state) {
  const map = new Map();
  const events = Array.isArray(state?.events) ? state.events : [];
  const feedback = Array.isArray(state?.studentFeedback) ? state.studentFeedback : [];
  const followed = new Set(Array.isArray(state?.followedVendors) ? state.followedVendors : []);
  const followerRecords = Array.isArray(state?.vendorFollowerRecords) ? state.vendorFollowerRecords : [];
  const seededFollowerRecords = Array.isArray(EventHubData.INITIAL_VENDOR_FOLLOWERS)
    ? EventHubData.INITIAL_VENDOR_FOLLOWERS
    : [];
  const currentEmail =
    state?.isAuthenticated && state?.currentUser?.email
      ? String(state.currentUser.email).trim().toLowerCase()
      : '';
  const byKey = state?.vendorProfilesByKey || {};
  const active = state?.vendorProfile || {};

  const upsert = (raw) => {
    if (!raw || !raw.organizationName) return;
    const slug = raw.slug || slugifyVendorName(raw.organizationName);
    const prev = map.get(slug) || {};
    map.set(slug, {
      ...prev,
      ...raw,
      slug,
      handle: raw.handle || prev.handle || `@${slug.replace(/-/g, '')}`,
      avatar: raw.avatar || prev.avatar || 'images/dbu-campus-portico.jpg',
      coverImage: raw.coverImage || prev.coverImage || 'images/dbu-campus-portico.jpg',
      campus: raw.campus || prev.campus || 'Main Campus',
      followersCount: Number(raw.followersCount ?? prev.followersCount ?? 120),
    });
  };

  UNIVERSITY_ORGANIZATION_GROUPS.forEach((group) => {
    group.organizations.forEach((organization) => {
      upsert({
        organizationName: organization.name,
        slug: slugifyVendorName(organization.name),
        handle: `@${slugifyVendorName(organization.name).replace(/-/g, '')}`,
        campus: group.campus,
        college: group.name,
        subtype: 'department',
        verificationStatus: 'verified',
        followersCount: 0,
        description: `${organization.name} at Debre Birhan University.`,
      });
    });
  });

  (EventHubData.ORGANIZER_PROFILES || []).forEach(upsert);
  Object.values(byKey).forEach(upsert);
  if (active && active.organizationName) {
    upsert(active);
  }

  events.forEach((evt) => {
    if (!evt.organizer) return;
    const slug = slugifyVendorName(evt.organizer);
    if (!map.has(slug)) {
      upsert({
        slug,
        organizationName: evt.organizer,
        contactEmail: evt.organizerEmail || 'events@dbu.edu.et',
        college: evt.organizerDepartment || 'Debre Birhan University',
        campus: evt.campus || 'Main Campus',
        verificationStatus: evt.status === 'approved' ? 'verified' : 'pending',
        description: evt.description || `Official campus event host at Debre Birhan University.`,
        avatar: evt.image || 'images/dbu-campus-portico.jpg',
        coverImage: evt.image || 'images/dbu-campus-portico.jpg',
      });
    }
  });

  const allPosts = Array.isArray(state?.vendorPosts) ? state.vendorPosts : [];
  const allComments = Array.isArray(state?.postComments) ? state.postComments : [];
  const likedIds = new Set(Array.isArray(state?.likedPostIds) ? state.likedPostIds : []);

  return Array.from(map.values()).map((profile) => {
    const slug = profile.slug;
    const nameLower = profile.organizationName.toLowerCase();
    const emailLower = (profile.contactEmail || '').toLowerCase();
    const vendorEvents = events.filter((e) => {
      if (e.status === 'archived') return false;
      const eOrg = (e.organizer || '').toLowerCase();
      const eMail = (e.organizerEmail || '').toLowerCase();
      return eOrg === nameLower || (emailLower && eMail === emailLower) || slugifyVendorName(e.organizer) === slug;
    });
    const publicEvents = vendorEvents.filter((e) => e.status === 'approved' || e.status === 'completed');
    const upcomingEvents = vendorEvents.filter((e) => e.status === 'approved');
    const eventIds = new Set(vendorEvents.map((e) => e.id));
    const vendorReviews = feedback.filter((f) => eventIds.has(f.eventId));
    const socialPosts = allPosts
      .filter(
        (p) =>
          p.vendorSlug === slug ||
          (p.organizationName || '').toLowerCase() === nameLower ||
          slugifyVendorName(p.organizationName) === slug
      )
      .map((p) => {
        const isLiked = likedIds.has(p.id);
        const postCommentList = allComments
          .filter((c) => c && c.postId === p.id)
          .slice()
          .sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0));
        return {
          ...p,
          isLiked,
          likesDisplay: Number(p.likesCount || 0) + (isLiked ? 1 : 0),
          comments: postCommentList,
          commentsCount: postCommentList.length,
        };
      })
      .sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
    const ratingAvg = vendorReviews.length
      ? (vendorReviews.reduce((sum, f) => sum + (Number(f.rating) || 0), 0) / vendorReviews.length).toFixed(1)
      : null;

    const trackedForVendor = followerRecords.filter((f) => slugifyVendorName(f.vendorSlug) === slug);
    const seededForVendorCount = seededFollowerRecords.filter((f) => slugifyVendorName(f.vendorSlug) === slug).length;
    const followedByCurrentUser = currentEmail
      ? trackedForVendor.some((f) => String(f.studentEmail || '').trim().toLowerCase() === currentEmail)
      : false;
    const isFollowed = followed.has(slug) || followedByCurrentUser;
    const guestOffset = followed.has(slug) && !followedByCurrentUser ? 1 : 0;
    const delta = trackedForVendor.length - seededForVendorCount + guestOffset;
    const followersDisplay = Math.max(trackedForVendor.length, Number(profile.followersCount || 0) + delta);

    return {
      ...profile,
      isFollowed,
      followersDisplay,
      trackedFollowersCount: trackedForVendor.length,
      totalRegistrations: publicEvents.reduce((sum, e) => sum + (Number(e.registeredCount) || 0), 0),
      postsCount: publicEvents.length,
      socialPostsCount: socialPosts.length,
      socialPosts,
      upcomingCount: upcomingEvents.length,
      publicEvents,
      upcomingEvents,
      reviews: vendorReviews,
      ratingAvg,
      ratingCount: vendorReviews.length,
    };
  });
}

export function findVendorProfile(slugOrName, state) {
  const query = String(slugOrName || '').trim().toLowerCase();
  if (!query) return null;
  const all = getAllVendorProfiles(state);
  const slugTarget = slugifyVendorName(query);
  return (
    all.find(
      (v) =>
        v.slug === query ||
        v.slug === slugTarget ||
        v.organizationName.toLowerCase() === query ||
        (v.handle || '').toLowerCase() === query ||
        (v.contactEmail || '').toLowerCase() === query
    ) || null
  );
}

export function filterVendorProfiles(profiles, { search = '', campus = 'All' } = {}) {
  const q = String(search || '').trim().toLowerCase();
  const c = String(campus || 'All').trim();
  return (Array.isArray(profiles) ? profiles : []).filter((v) => {
    if (c && c !== 'All') {
      const vCampus = v.campus || 'Main Campus';
      if (vCampus !== c) return false;
    }
    if (q) {
      const hay = [
        v.organizationName,
        v.handle,
        v.contactPerson,
        v.college,
        v.tagline,
        v.campus,
        v.description,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function toggleFollowVendor(vendorSlug) {
  const state = loadLocalState();
  const key = slugifyVendorName(vendorSlug);
  const currentUser = state.isAuthenticated && state.currentUser && state.currentUser.email ? state.currentUser : null;

  if (currentUser) {
    const emailLower = String(currentUser.email).trim().toLowerCase();
    const records = Array.isArray(state.vendorFollowerRecords) ? [...state.vendorFollowerRecords] : [];
    const followed = Array.isArray(state.followedVendors) ? [...state.followedVendors] : [];
    const existingIdx = records.findIndex(
      (f) => slugifyVendorName(f.vendorSlug) === key && String(f.studentEmail || '').trim().toLowerCase() === emailLower
    );
    const followedIdx = followed.indexOf(key);
    if (existingIdx >= 0 || followedIdx >= 0) {
      if (existingIdx >= 0) records.splice(existingIdx, 1);
      if (followedIdx >= 0) followed.splice(followedIdx, 1);
    } else {
      records.unshift({
        id: `fol-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        vendorSlug: key,
        studentId: currentUser.id || `stu-${Date.now()}`,
        studentName: currentUser.name || 'DBU Student',
        studentEmail: currentUser.email,
        studentDepartment: currentUser.department || 'Debre Birhan University',
        studentIdNumber: currentUser.studentIdNumber || 'DBU/STU/2026',
        yearLevel: currentUser.yearLevel || 'Undergraduate',
        followedAt: new Date().toISOString().slice(0, 10),
        timestamp: Date.now(),
      });
      if (!followed.includes(key)) followed.push(key);
    }
    state.vendorFollowerRecords = records;
    state.followedVendors = followed;
  } else {
    const list = Array.isArray(state.followedVendors) ? [...state.followedVendors] : [];
    const idx = list.indexOf(key);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(key);
    state.followedVendors = list;
  }

  saveLocalState(state);
  return state;
}

export function getVendorFollowers(vendorSlugOrName, stateOverride = null) {
  const state = stateOverride || loadLocalState();
  const slug = slugifyVendorName(vendorSlugOrName);
  const records = Array.isArray(state?.vendorFollowerRecords) ? state.vendorFollowerRecords : [];
  return records
    .filter((f) => slugifyVendorName(f.vendorSlug) === slug)
    .slice()
    .sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
}

export function getFollowedVendorProfiles(stateOverride = null) {
  const state = stateOverride || loadLocalState();
  return getAllVendorProfiles(state).filter((v) => v.isFollowed);
}

export function getFollowedSocialPosts(stateOverride = null) {
  const state = stateOverride || loadLocalState();
  const followed = getFollowedVendorProfiles(state);
  const posts = [];
  followed.forEach((v) => {
    (v.socialPosts || []).forEach((p) => {
      posts.push({
        ...p,
        vendorVerified: v.verificationStatus === 'verified',
      });
    });
  });
  return posts.sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
}

export function createVendorPost(input) {
  const state = loadLocalState();
  const profile = getActiveVendorProfile(state);
  const content = String(input?.content || '').trim();
  const imageUrl = String(input?.imageUrl || '').trim();
  if (!content && !imageUrl) {
    return { ok: false, message: 'Write a post message or attach a photo to publish.' };
  }
  const slug = profile.slug || slugifyVendorName(profile.organizationName);
  const linkedEvt = input?.eventId ? (state.events || []).find((e) => e.id === input.eventId) : null;
  const post = {
    id: `post-${Date.now()}`,
    vendorSlug: slug,
    organizationName: profile.organizationName,
    handle: profile.handle || `@${slug.replace(/-/g, '')}`,
    avatar: profile.avatar || 'images/dbu-awards-stage.jpg',
    tag: String(input?.tag || 'Update').trim() || 'Update',
    content,
    imageUrl: imageUrl ? normalizeImagePath(imageUrl) : '',
    eventId: linkedEvt ? linkedEvt.id : '',
    eventTitle: linkedEvt ? linkedEvt.title : '',
    createdAt: new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    timestamp: Date.now(),
    likesCount: 0,
  };
  state.vendorPosts = Array.isArray(state.vendorPosts) ? state.vendorPosts : [];
  state.vendorPosts.unshift(post);
  saveLocalState(state);
  return { ok: true, post };
}

export function deleteVendorPost(postId) {
  const state = loadLocalState();
  state.vendorPosts = (state.vendorPosts || []).filter((p) => p.id !== postId);
  state.postComments = (state.postComments || []).filter((c) => c.postId !== postId);
  saveLocalState(state);
  return state;
}

export function toggleLikeVendorPost(postId) {
  const state = loadLocalState();
  const list = Array.isArray(state.likedPostIds) ? [...state.likedPostIds] : [];
  const idx = list.indexOf(postId);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(postId);
  state.likedPostIds = list;
  saveLocalState(state);
  return state;
}

export function addPostComment(postId, rawContent) {
  const state = loadLocalState();
  if (!state.isAuthenticated || !state.currentUser || !state.currentUser.email) {
    return { ok: false, requireAuth: true, message: 'Please sign in first to comment on posts.' };
  }
  const content = String(rawContent || '').trim();
  if (!content) {
    return { ok: false, message: 'Write a comment before posting.' };
  }
  if (content.length > 500) {
    return { ok: false, message: 'Comments must be 500 characters or fewer.' };
  }
  const user = state.currentUser;
  const comment = {
    id: `pcmt-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    postId,
    authorId: user.id || `usr-${Date.now()}`,
    authorName: user.name || 'DBU Student',
    authorEmail: user.email,
    authorRole: user.role || 'student',
    authorDepartment:
      user.role === 'organizer'
        ? user.organizationName || user.department || 'Organizer'
        : user.department || 'DBU Student',
    content,
    createdAt: new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    timestamp: Date.now(),
  };
  state.postComments = Array.isArray(state.postComments) ? [...state.postComments, comment] : [comment];
  saveLocalState(state);
  return { ok: true, comment };
}

export function deletePostComment(commentId) {
  const state = loadLocalState();
  state.postComments = (state.postComments || []).filter((c) => c.id !== commentId);
  saveLocalState(state);
  return state;
}

export function saveVendorProfile(updates, requestVerification = false) {
  const state = loadLocalState();
  const current = getActiveVendorProfile(state);
  const nextStatus = requestVerification ? 'pending' : current.verificationStatus;
  const orgName = (updates.organizationName || current.organizationName || 'DBU Organizer').trim();
  const slug = slugifyVendorName(orgName);
  const rawHandle = (updates.handle || current.handle || `@${slug.replace(/-/g, '')}`).trim();
  const normalizedHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;

  const merged = {
    ...current,
    ...updates,
    organizationName: orgName,
    slug,
    handle: normalizedHandle,
    avatar: updates.avatar ? normalizeImagePath(updates.avatar) : current.avatar || 'images/dbu-campus-portico.jpg',
    coverImage: updates.coverImage
      ? normalizeImagePath(updates.coverImage)
      : current.coverImage || 'images/dbu-campus-portico.jpg',
    vendorId: state.currentUser.id,
    verificationStatus: nextStatus,
  };

  state.vendorProfile = merged;
  state.vendorProfilesByKey = state.vendorProfilesByKey || {};
  state.vendorProfilesByKey[slug] = merged;
  if (current.slug && current.slug !== slug) {
    state.vendorProfilesByKey[current.slug] = merged;
  }

  state.currentUser = {
    ...state.currentUser,
    organizationName: state.vendorProfile.organizationName,
    vendorSubtype: state.vendorProfile.subtype,
    verificationStatus: nextStatus,
  };
  if (requestVerification) {
    state.organizerApplications.unshift({
      id: `app-${Date.now()}`,
      organizationName: state.vendorProfile.organizationName,
      applicantName: state.vendorProfile.contactPerson,
      applicantEmail: state.vendorProfile.contactEmail,
      department: state.vendorProfile.college || 'Debre Birhan University',
      memberCount: 25,
      submittedAt: new Date().toISOString().slice(0, 10),
      status: 'pending',
      verificationMethod: state.vendorProfile.verificationMethod || 'upload_document',
      supportingDocument: state.vendorProfile.supportingDocument || '',
      supportingDocumentUrl: state.vendorProfile.supportingDocumentUrl || '',
      approvalNote: state.vendorProfile.approvalNote || '',
      purpose: `${state.vendorProfile.subtype} verification request — ${state.vendorProfile.description || ''}`,
    });
    state.governanceLogs.unshift({
      id: `log-${Date.now()}`,
      action: `Submitted vendor verification (${state.vendorProfile.verificationMethod === 'meet_in_person' ? 'In-Person Meeting' : 'Evidence Uploaded'}) for ${state.vendorProfile.organizationName}`,
      actor: state.currentUser.name,
      timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    });
  }
  saveLocalState(state);
  return state;
}

export function submitVenueRequest(req) {
  const state = loadLocalState();
  const profile = getActiveVendorProfile(state);
  const created = {
    id: `vr-${Date.now()}`,
    eventId: req.eventId || '',
    eventTitle: req.eventTitle,
    vendorEmail: state.currentUser.email,
    organizer: profile.organizationName,
    venueZone: req.venueZone,
    room: req.room,
    eventDate: req.eventDate,
    resources: Array.isArray(req.resources) ? req.resources : [],
    chairsCount: Number(req.chairsCount || 0),
    tablesCount: Number(req.tablesCount || 0),
    notes: (req.notes || '').trim(),
    status: 'pending',
    reviewedBy: null,
  };
  state.venueRequests.unshift(created);
  state.governanceLogs.unshift({
    id: `log-${Date.now()}`,
    action: `Requested venue & equipment (${created.room}) for "${created.eventTitle}"`,
    actor: state.currentUser.name,
    timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
  });
  saveLocalState(state);
  return created;
}

export function reviewVenueRequest(id, status) {
  const state = loadLocalState();
  const target = state.venueRequests.find((v) => v.id === id);
  if (target) {
    target.status = status;
    target.reviewedBy = state.currentUser.name;
    state.governanceLogs.unshift({
      id: `log-${Date.now()}`,
      action: `${status === 'approved' ? 'Approved' : 'Requested revision on'} venue request for "${target.eventTitle}"`,
      actor: state.currentUser.name,
      timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    });
    saveLocalState(state);
  }
  return state;
}

export function publishVendorAnnouncement(input) {
  const state = loadLocalState();
  const evt = state.events.find((e) => e.id === input.eventId);
  if (!evt || evt.status !== 'approved') {
    return { ok: false, message: 'Announcements can only be published after Student Affairs approves the event.' };
  }
  const profile = getActiveVendorProfile(state);
  const ann = {
    id: `ann-${Date.now()}`,
    eventId: evt.id,
    eventTitle: evt.title,
    organizer: profile.organizationName,
    title: input.title.trim(),
    message: input.message.trim(),
    publishedAt: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
  };
  state.vendorAnnouncements.unshift(ann);
  saveLocalState(state);
  return { ok: true, announcement: ann };
}

export function requestVendorCertificates(input) {
  const state = loadLocalState();
  const evt = state.events.find((e) => e.id === input.eventId);
  if (!evt || (evt.status !== 'approved' && evt.status !== 'completed')) {
    return { ok: false, message: 'Certificates require an approved or completed event with verified attendance.' };
  }
  const profile = getActiveVendorProfile(state);
  const req = {
    id: `vcr-${Date.now()}`,
    eventId: evt.id,
    eventTitle: evt.title,
    organizer: profile.organizationName,
    eligibleCount: Number(input.eligibleCount || evt.registeredCount || 0),
    checkedInCount: Number(input.checkedInCount || evt.attendedCount || 0),
    status: 'pending',
    submittedAt: new Date().toISOString().slice(0, 10),
    note: (input.note || 'Submitted participant attendance records for certificate issuance.').trim(),
  };
  state.vendorCertRequests.unshift(req);
  saveLocalState(state);
  return { ok: true, request: req };
}

export function submitCompletionReport(input) {
  const state = loadLocalState();
  const evt = state.events.find((e) => e.id === input.eventId);
  const profile = getActiveVendorProfile(state);
  const report = {
    id: `rep-${Date.now()}`,
    eventId: evt ? evt.id : input.eventId,
    eventTitle: evt ? evt.title : input.eventTitle,
    organizer: profile.organizationName,
    registeredTotal: Number(input.registeredTotal || (evt ? evt.registeredCount : 0)),
    attendedTotal: Number(input.attendedTotal || (evt ? evt.attendedCount : 0)),
    rating: Number(input.rating || 4.8),
    summary: input.summary.trim(),
    feedbackHighlight: (input.feedbackHighlight || '').trim(),
    evidenceFileName: (input.evidenceFileName || '').trim(),
    evidenceFileUrl: (input.evidenceFileUrl || '').trim(),
    submittedAt: new Date().toISOString().slice(0, 10),
  };
  state.completionReports.unshift(report);
  saveLocalState(state);
  return report;
}

function getUserScopeKey(user) {
  if (!user) return '';
  return String(user.id || user.email || '').trim().toLowerCase();
}

function snapshotUserScopedState(state, user) {
  const key = getUserScopeKey(user);
  if (!key) return;
  if (!state.userScopedByKey || typeof state.userScopedByKey !== 'object') {
    state.userScopedByKey = {};
  }
  state.userScopedByKey[key] = {
    favorites: {
      events: Array.isArray(state.favorites?.events) ? [...state.favorites.events] : [],
      posts: Array.isArray(state.favorites?.posts) ? [...state.favorites.posts] : [],
    },
    followedVendors: Array.isArray(state.followedVendors) ? [...state.followedVendors] : [],
    likedPostIds: Array.isArray(state.likedPostIds) ? [...state.likedPostIds] : [],
    studentNotifications: Array.isArray(state.studentNotifications) ? [...state.studentNotifications] : [],
    studentWaitlist: Array.isArray(state.studentWaitlist) ? [...state.studentWaitlist] : [],
  };
}

function restoreUserScopedState(state, user) {
  const key = getUserScopeKey(user);
  const saved = key && state.userScopedByKey && state.userScopedByKey[key];
  state.favorites = saved && saved.favorites
    ? {
        events: Array.isArray(saved.favorites.events) ? [...saved.favorites.events] : [],
        posts: Array.isArray(saved.favorites.posts) ? [...saved.favorites.posts] : [],
      }
    : { events: [], posts: [] };
  state.followedVendors = saved && Array.isArray(saved.followedVendors) ? [...saved.followedVendors] : [];
  state.likedPostIds = saved && Array.isArray(saved.likedPostIds) ? [...saved.likedPostIds] : [];
  state.studentNotifications = saved && Array.isArray(saved.studentNotifications) ? [...saved.studentNotifications] : [];
  state.studentWaitlist = saved && Array.isArray(saved.studentWaitlist) ? [...saved.studentWaitlist] : [];
}

function switchActiveUserState(state, nextUser) {
  const prevKey = getUserScopeKey(state.currentUser);
  const nextKey = getUserScopeKey(nextUser);
  if (prevKey && prevKey !== nextKey) {
    snapshotUserScopedState(state, state.currentUser);
  }
  if (!prevKey || prevKey !== nextKey) {
    restoreUserScopedState(state, nextUser);
  }
}

export async function syncClerkSession(overrides = {}) {
  const res = await tryBackend('/auth/clerk/sync', {
    method: 'POST',
    body: JSON.stringify(overrides || {}),
  });
  if (res && res.ok && res.user) {
    const state = loadLocalState();
    switchActiveUserState(state, res.user);
    state.isAuthenticated = true;
    state.currentUser = { ...res.user };
    const role = normalizeRoleKey(res.user.role);
    if (role === 'student' && Array.isArray(res.user.followedOrganizations) && res.user.followedOrganizations.length) {
      state.followedVendors = toVendorSlugs(res.user.followedOrganizations);
    }
    saveLocalState(state);
    return res;
  }
  return null;
}

export function signOutLocal() {
  const state = loadLocalState();
  if (state.currentUser) {
    snapshotUserScopedState(state, state.currentUser);
  }
  state.isAuthenticated = false;
  state.currentUser = null;
  state.favorites = { events: [], posts: [] };
  state.followedVendors = [];
  state.likedPostIds = [];
  state.studentNotifications = [];
  state.studentWaitlist = [];
  state.vendorProfile = {};
  setBackendSessionToken(null);
  saveLocalState(state);
  return state;
}

function applyDefaultUserSession(userObj) {
  const state = loadLocalState();
  const role = normalizeRoleKey(userObj.role);
  const clean = {
    ...JSON.parse(JSON.stringify(EventHubData.DEMO_ACCOUNTS[role] || EventHubData.DEMO_ACCOUNTS.student)),
    ...userObj,
    role,
  };
  delete clean.password;
  switchActiveUserState(state, clean);
  state.isAuthenticated = true;
  state.currentUser = clean;
  if (role === 'student' && Array.isArray(clean.followedOrganizations) && clean.followedOrganizations.length) {
    state.followedVendors = toVendorSlugs(clean.followedOrganizations);
  }
  if (role === 'organizer') {
    state.vendorProfile = {
      ...state.vendorProfile,
      vendorId: clean.id,
      contactPerson: clean.name,
      contactEmail: clean.email,
      organizationName: clean.organizationName || clean.department || 'DBU Event Vendor',
      college: clean.department || 'Debre Birhan University',
      subtype: clean.vendorSubtype || 'club',
      verificationStatus: clean.verificationStatus || 'verified',
    };
  }
  saveLocalState(state);
  return clean;
}

export function signInAsRole(role, custom = {}) {
  const normalized = normalizeRoleKey(role);
  const base = EventHubData.DEMO_ACCOUNTS[normalized] || EventHubData.DEMO_ACCOUNTS.student;
  return applyDefaultUserSession({ ...base, ...custom, role: normalized });
}

export function applyExternalAuthSession(userObj) {
  if (!userObj || !userObj.email) return null;
  return applyDefaultUserSession(userObj);
}

export function signInAsDefaultUser(userId) {
  const match = (EventHubData.DEFAULT_USERS || []).find((u) => u.id === userId);
  if (!match) return null;
  return applyDefaultUserSession(match);
}

export async function loginWithCredentials(email, password) {
  const cleanEmail = (email || '').trim().toLowerCase();
  setBackendSessionToken(null);
  const remote = await tryBackend('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: cleanEmail, password }),
  });
  if (remote && remote.ok && remote.user) {
    setBackendSessionToken(remote.sessionToken || null);
    return { ok: true, user: applyDefaultUserSession(remote.user) };
  }
  const localMatch = (EventHubData.DEFAULT_USERS || []).find(
    (u) => u.email.toLowerCase() === cleanEmail && u.password === password
  );
  if (localMatch) {
    return { ok: true, user: applyDefaultUserSession(localMatch) };
  }
  return {
    ok: false,
    message: (remote && remote.message) || 'Invalid email or password. Use a default account below or create a new account.',
  };
}

export async function registerWithCredentials({ name, email, password, department, role }) {
  const normalizedRole = normalizeRoleKey(role);
  setBackendSessionToken(null);
  const remote = await tryBackend('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, department, role: normalizedRole }),
  });
  if (remote && remote.ok && remote.user) {
    setBackendSessionToken(remote.sessionToken || null);
    return { ok: true, user: applyDefaultUserSession(remote.user) };
  }
  if (remote && remote.ok === false && remote.message) {
    return { ok: false, message: remote.message };
  }
  return {
    ok: true,
    user: signInAsRole(normalizedRole, {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      department: (department || 'Computer Science').trim(),
      organizationName: normalizedRole === 'organizer' ? name.trim() : undefined,
      verificationStatus: normalizedRole === 'organizer' ? 'pending' : undefined,
    }),
  };
}

export function updateProfile(updates) {
  const state = loadLocalState();
  state.currentUser = { ...state.currentUser, ...updates };
  saveLocalState(state);
  return state.currentUser;
}

export function resetDemoData() {
  const fresh = defaultState();
  saveLocalState(fresh);
  return fresh;
}

export function toggleFavorite(type, id) {
  const state = loadLocalState();
  if (!state.favorites) state.favorites = { events: [], posts: [] };
  if (!state.favorites[type]) state.favorites[type] = [];
  const list = state.favorites[type];
  const idx = list.indexOf(id);
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.push(id);
  }
  saveLocalState(state);
  return state;
}

export function issueCustomCertificate(input) {
  const state = loadLocalState();
  const evt = (state.events || []).find((e) => e.id === input.eventId);
  if (!evt) return { ok: false, message: 'Event not found.' };
  const fileUrl = String(input.fileUrl || '').trim();
  const title = String(input.title || '').trim() || 'Certificate of Completion';
  if (!fileUrl) return { ok: false, message: 'Please upload a certificate file (PDF or image).' };

  const checkedInTickets = (state.tickets || []).filter(
    (t) => t.eventId === evt.id && t.status === 'checked_in'
  );
  const targetTickets = checkedInTickets.length ? checkedInTickets : (state.tickets || []).filter((t) => t.eventId === evt.id);

  const newCerts = [];
  targetTickets.forEach((t) => {
    const cert = {
      id: `cert-custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      certificateCode: `CERT-CUSTOM-${Math.floor(Math.random() * 90000) + 10000}`,
      title,
      eventId: evt.id,
      eventName: evt.title,
      recipientName: t.studentName,
      recipientDepartment: `${t.studentDepartment || 'DBU'}, DBU`,
      issueDate: new Date().toISOString().slice(0, 10),
      issuer: `${evt.organizer} · Debre Birhan University`,
      verificationStatus: 'verified',
      fileUrl,
      fileName: input.fileName || 'certificate.pdf',
      hoursCompleted: Number(input.hoursCompleted || 4),
    };
    state.certificates.unshift(cert);
    newCerts.push(cert);
  });

  saveLocalState(state);
  return { ok: true, message: `Successfully issued custom certificate "${title}" to ${newCerts.length} attendees!` };
}

function resolveParticipantIdentity(ticket, state) {
  const emailLower = String(ticket.studentEmail || '').trim().toLowerCase();
  const knownUsers = [
    ...(EventHubData.DEFAULT_USERS || []),
    state?.currentUser || null,
  ].filter(Boolean);
  const matchedUser = knownUsers.find(
    (u) => emailLower && String(u.email || '').trim().toLowerCase() === emailLower
  );

  const fullName = (matchedUser && matchedUser.name) || ticket.studentName || 'Verified Student';
  let universityId =
    (matchedUser && matchedUser.studentIdNumber) ||
    (ticket.studentId && !String(ticket.studentId).startsWith('usr-') ? ticket.studentId : '');
  if (!universityId) {
    const num = String(ticket.id || '').replace(/[^0-9]/g, '').slice(-4) || '1001';
    universityId = `DBU/${num}/16`;
  }
  const email = (matchedUser && matchedUser.email) || ticket.studentEmail || '';
  const department =
    (matchedUser && matchedUser.department) || ticket.studentDepartment || 'Debre Birhan University';

  return {
    ticketId: ticket.id,
    fullName,
    universityId,
    email,
    department,
    registrationDate: ticket.issuedAt || '',
    attendanceStatus: ticket.status || 'valid',
    checkedInAt: ticket.checkedInAt || '',
  };
}

export async function getEligibleParticipantsForEvent(eventId) {
  const remote = await tryBackend(`/events/${encodeURIComponent(eventId)}/eligible-participants`);
  if (remote && remote.ok && Array.isArray(remote.participants)) {
    return remote;
  }

  const state = loadLocalState();
  const evt = (state.events || []).find((e) => e.id === eventId);
  if (!evt) {
    return { ok: false, message: 'Event not found.', participants: [], eligibleCount: 0, totalRegisteredCount: 0 };
  }

  const eventTickets = (state.tickets || []).filter((t) => t.eventId === eventId);
  const totalRegisteredCount = eventTickets.filter((t) => t.status !== 'cancelled').length;
  const checkedInTickets = eventTickets.filter((t) => t.status === 'checked_in');
  let alreadyIssuedCount = 0;

  const participants = checkedInTickets.map((t) => {
    const info = resolveParticipantIdentity(t, state);
    const alreadyIssued = (state.certificates || []).some(
      (c) =>
        c.eventId === eventId &&
        ((info.email && String(c.recipientEmail || '').toLowerCase() === info.email.toLowerCase()) ||
          String(c.recipientName || '').toLowerCase() === info.fullName.toLowerCase())
    );
    if (alreadyIssued) alreadyIssuedCount += 1;
    return { ...info, alreadyIssued };
  });

  return {
    ok: true,
    eventId: evt.id,
    eventTitle: evt.title,
    totalRegisteredCount,
    eligibleCount: participants.length,
    alreadyIssuedCount,
    pendingIssueCount: Math.max(0, participants.length - alreadyIssuedCount),
    participants,
  };
}

export async function generateEventCertificates(input) {
  const eventId = String(input?.eventId || '').trim();
  const state = loadLocalState();
  const evt = (state.events || []).find((e) => e.id === eventId);
  if (!evt) {
    return { ok: false, message: 'Selected event could not be found.' };
  }
  if (evt.status !== 'approved' && evt.status !== 'completed') {
    return { ok: false, message: 'Certificates can only be generated for approved or completed events.' };
  }

  const fieldsArr = Array.isArray(input.includedFields)
    ? [...input.includedFields]
    : String(input.includedFields || 'fullName,universityId,department')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
  if (!fieldsArr.includes('fullName')) fieldsArr.unshift('fullName');
  const includedFields = Array.from(new Set(fieldsArr)).join(',');

  const payload = {
    eventId,
    certificateTitle: String(input.certificateTitle || '').trim() || 'Certificate of Completion',
    eventName: String(input.eventName || '').trim() || evt.title,
    eventDescription: String(input.eventDescription || '').trim() || evt.description || '',
    eventDate: String(input.eventDate || '').trim() || evt.date || '',
    completionDate: String(input.completionDate || '').trim() || String(input.eventDate || '').trim() || evt.date || '',
    organizerName: String(input.organizerName || '').trim() || evt.organizer,
    signatoryName: String(input.signatoryName || '').trim() || String(input.organizerName || '').trim() || evt.organizer,
    signatoryTitle: String(input.signatoryTitle || '').trim() || 'Authorized Event Signatory',
    templateId: String(input.templateId || 'classic-crest').trim(),
    logoUrl: String(input.logoUrl || '').trim(),
    signatureUrl: String(input.signatureUrl || '').trim(),
    hoursCompleted: Math.max(1, Number(input.hoursCompleted || 4)),
    includedFields,
  };

  const remote = await tryBackend('/certificates/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (remote && remote.ok && Array.isArray(remote.certificates)) {
    const fresh = loadLocalState();
    const existingCodes = new Set((fresh.certificates || []).map((c) => c.certificateCode));
    remote.certificates.forEach((c) => {
      if (!existingCodes.has(c.certificateCode)) {
        fresh.certificates.unshift(c);
      }
    });
    saveLocalState(fresh);
    return remote;
  }

  const eligibleTickets = (state.tickets || []).filter(
    (t) => t.eventId === eventId && t.status === 'checked_in'
  );
  if (!eligibleTickets.length) {
    return {
      ok: false,
      message: 'No eligible participants found. Only participants with verified QR attendance (checked_in) can receive certificates.',
    };
  }

  const issueDate = new Date().toISOString().slice(0, 10);
  const created = [];
  let skippedCount = 0;

  eligibleTickets.forEach((t, idx) => {
    const info = resolveParticipantIdentity(t, state);
    const exists = (state.certificates || []).some(
      (c) =>
        c.eventId === eventId &&
        ((info.email && String(c.recipientEmail || '').toLowerCase() === info.email.toLowerCase()) ||
          String(c.recipientName || '').toLowerCase() === info.fullName.toLowerCase())
    );
    if (exists) {
      skippedCount += 1;
      return;
    }

    let salt = idx;
    let code = '';
    do {
      const seed = `${eventId}:${info.email}:${t.id}:${salt}`;
      let h = 2166136261;
      for (let i = 0; i < seed.length; i += 1) {
        h ^= seed.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      code = `CERT-DBU-2026-${(Math.abs(h) % 90000) + 10000}`;
      salt += 1;
    } while ((state.certificates || []).some((c) => c.certificateCode === code));

    const cert = {
      id: `cert-${Date.now()}-${idx}`,
      certificateCode: code,
      title: payload.certificateTitle,
      eventId: evt.id,
      eventName: payload.eventName,
      eventDescription: payload.eventDescription,
      eventDate: payload.eventDate,
      completionDate: payload.completionDate,
      recipientName: info.fullName,
      recipientEmail: info.email,
      recipientUniversityId: info.universityId,
      recipientDepartment: info.department,
      ticketId: t.id,
      organizerName: payload.organizerName,
      signatoryName: payload.signatoryName,
      signatoryTitle: payload.signatoryTitle,
      templateId: payload.templateId,
      logoUrl: payload.logoUrl,
      signatureUrl: payload.signatureUrl,
      includedFields: payload.includedFields,
      issueDate,
      issuer: `${payload.organizerName} · Debre Birhan University`,
      verificationStatus: 'verified',
      hoursCompleted: payload.hoursCompleted,
    };
    state.certificates.unshift(cert);
    created.push(cert);
  });

  if (created.length) {
    state.studentNotifications = state.studentNotifications || [];
    state.studentNotifications.unshift({
      id: `snot-${Date.now()}`,
      type: 'certificate',
      title: `Certificate Ready · ${payload.eventName}`,
      message: `${payload.certificateTitle} has been issued for your verified attendance.`,
      timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      read: false,
      eventId: evt.id,
    });
    appendAuditLog(
      state,
      `Generated ${created.length} personalized certificates for "${payload.eventName}"`,
      evt.id,
      'eligible',
      'issued'
    );
    saveLocalState(state);
  }

  return {
    ok: true,
    generatedCount: created.length,
    skippedCount,
    eligibleCount: eligibleTickets.length,
    certificates: created,
    message: created.length
      ? `Generated ${created.length} personalized certificates for verified attendees.`
      : `All ${eligibleTickets.length} eligible participants already have certificates for this event.`,
  };
}

export async function verifyCertificateByCode(code) {
  const clean = String(code || '').trim();
  if (!clean) return { ok: false, valid: false, message: 'Enter a certificate code.' };
  const remote = await tryBackend(`/certificates/verify/${encodeURIComponent(clean)}`);
  if (remote && remote.certificate) return remote;
  const local = verifyCertificateCode(clean);
  if (!local) {
    return { ok: false, valid: false, message: `Certificate "${clean}" was not found.` };
  }
  return {
    ok: true,
    valid: local.verificationStatus === 'verified',
    certificate: local,
  };
}



