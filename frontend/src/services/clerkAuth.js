/* EventHub DBU — Clerk Authentication Integration */
import { getApiBase, setTokenProvider, syncClerkSession, applyExternalAuthSession, loadLocalState, signOutLocal } from './apiClient.js';
import { ROUTES } from '../config/routes.js';

let initPromise = null;
let clerkInstance = null;
let configCache = null;
let lastAuthMount = null;
const userButtonContainers = new Set();

function isLightTheme() {
  return true;
}

export function getClerkAppearance() {
  const light = isLightTheme();
  const cs = typeof getComputedStyle === 'function' && typeof document !== 'undefined'
    ? getComputedStyle(document.documentElement)
    : null;
  const accent = (cs && cs.getPropertyValue('--gold').trim()) || '#12679E';
  const onAccent = (cs && cs.getPropertyValue('--on-gold').trim()) || '#FFFFFF';
  const accentInk = (cs && cs.getPropertyValue('--gold-ink').trim()) || (light ? '#0B74A8' : '#5FB2EA');
  const bg = light ? '#FFFFFF' : '#111113';
  const fg = light ? '#111215' : '#FFFFFF';
  const muted = light ? '#2C313B' : '#A1A1AA';
  const subtle = light ? '#4B5260' : '#71717A';
  const inputBg = light ? '#FFFFFF' : '#09090B';
  const border = light ? 'rgba(17, 18, 21, 0.22)' : '#292929';

  return {
    variables: {
      colorPrimary: accent,
      colorPrimaryForeground: onAccent,
      colorBackground: bg,
      colorForeground: fg,
      colorMutedForeground: subtle,
      colorText: fg,
      colorTextSecondary: subtle,
      colorInput: inputBg,
      colorInputBackground: inputBg,
      colorInputForeground: fg,
      colorInputText: fg,
      colorBorder: border,
      colorNeutral: fg,
      borderRadius: '0.5rem',
      fontFamily: "'DM Sans', system-ui, -apple-system, sans-serif",
      fontFamilyButtons: "'DM Sans', system-ui, -apple-system, sans-serif",
    },
    elements: {
      rootBox: 'uc-cl-root',
      cardBox: 'uc-cl-cardbox',
      card: 'uc-cl-card',
      headerTitle: 'uc-cl-title',
      headerSubtitle: 'uc-cl-subtitle',
      formButtonPrimary: 'uc-cl-primary-btn',
      socialButtonsBlockButton: 'uc-cl-social-btn',
      socialButtonsBlockButtonText: 'uc-cl-social-text',
      formFieldInput: 'uc-cl-input',
      formFieldLabel: 'uc-cl-label',
      dividerText: 'uc-cl-divider-text',
      dividerLine: 'uc-cl-divider-line',
      footerActionText: 'uc-cl-footer-text',
      footerActionLink: 'uc-cl-footer-link',
      footer: 'uc-cl-footer',
    },
  };
}

async function fetchConfig() {
  if (configCache) return configCache;
  const envKey = typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || ''
    : '';
  try {
    const base = getApiBase() || '/api';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${base}/auth/config`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data && data.clerkEnabled && data.publishableKey) {
        configCache = data;
        return configCache;
      }
    }
  } catch (_) {
    // Fall back to Vite env variable if backend config is unavailable
  }
  configCache = envKey ? { clerkEnabled: true, publishableKey: envKey } : { clerkEnabled: false };
  return configCache;
}

function loadScript(src, attrs = {}) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', resolve);
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)));
      return;
    }
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = src;
    Object.entries(attrs).forEach(([k, v]) => script.setAttribute(k, v));
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

async function loadClerkScript(publishableKey, frontendApi) {
  if (window.Clerk && window.__internal_ClerkUICtor) {
    return window.Clerk;
  }
  const uiSrc = frontendApi
    ? `https://${frontendApi}/npm/@clerk/ui@1/dist/ui.browser.js`
    : 'https://cdn.jsdelivr.net/npm/@clerk/ui@1/dist/ui.browser.js';
  const jsSrc = frontendApi
    ? `https://${frontendApi}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`
    : 'https://cdn.jsdelivr.net/npm/@clerk/clerk-js@6/dist/clerk.browser.js';

  await Promise.all([
    loadScript(uiSrc),
    loadScript(jsSrc, { 'data-clerk-publishable-key': publishableKey }),
  ]);
  return window.Clerk;
}

async function syncClerkUserSession(clerk, overrides = {}) {
  const user = clerk && clerk.user;
  const email = user
    ? (user.primaryEmailAddress && user.primaryEmailAddress.emailAddress) ||
      (Array.isArray(user.emailAddresses) && user.emailAddresses[0] && user.emailAddresses[0].emailAddress) ||
      ''
    : '';
  const name = user ? user.fullName || user.username || (email ? email.split('@')[0] : '') : '';
  const payload = {
    ...(name ? { name } : {}),
    ...(email ? { email } : {}),
    ...(overrides || {}),
  };
  const res = await syncClerkSession(payload);
  if (res && res.ok && res.user) {
    return res;
  }
  if (!user || !email) return null;
  const existing = loadLocalState();
  const existingRole = existing.currentUser && existing.currentUser.email === email ? existing.currentUser.role : null;
  const role =
    (overrides && overrides.role) ||
    (user.publicMetadata && user.publicMetadata.role) ||
    existingRole ||
    'student';
  const localUser = applyExternalAuthSession({
    id: user.id,
    name: name || 'DBU Member',
    email,
    role,
    authProvider: 'clerk',
  });
  return localUser ? { ok: true, verified: false, user: localUser } : null;
}

export async function initClerk() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const cfg = await fetchConfig();
    if (!cfg.clerkEnabled || !cfg.publishableKey) {
      return { enabled: false, clerk: null, user: null };
    }
    try {
      const clerk = await loadClerkScript(cfg.publishableKey, cfg.frontendApi);
      if (!clerk) return { enabled: false, clerk: null, user: null };
      const loadOpts = { appearance: getClerkAppearance() };
      if (window.__internal_ClerkUICtor) {
        loadOpts.ui = { ClerkUI: window.__internal_ClerkUICtor };
      }
      await clerk.load(loadOpts);
      clerkInstance = clerk;

      setTokenProvider(async () => {
        if (clerk.session) {
          return await clerk.session.getToken();
        }
        return null;
      });

      if (clerk.user) {
        await syncClerkUserSession(clerk);
      }
      return { enabled: true, clerk, user: clerk.user || null };
    } catch (err) {
      console.error('Clerk initialization failed:', err);
      return { enabled: false, clerk: null, user: null };
    }
  })();
  return initPromise;
}

export function addClerkAuthListener(callback) {
  if (!clerkInstance || typeof callback !== 'function') return () => {};
  let lastUserId = clerkInstance.user ? clerkInstance.user.id : null;
  return clerkInstance.addListener(async ({ user }) => {
    const nextId = user ? user.id : null;
    if (nextId !== lastUserId) {
      lastUserId = nextId;
      if (user) {
        await syncClerkUserSession(clerkInstance);
      }
      callback(user || null);
    }
  });
}

export async function syncSession(overrides = {}) {
  const state = await initClerk();
  if (!state.enabled || !state.clerk || !state.clerk.user) return null;
  return await syncClerkUserSession(state.clerk, overrides);
}

export async function mountUserButton(container) {
  if (!container) return false;
  const state = await initClerk();
  if (!state.enabled || !state.clerk || !state.clerk.user) return false;
  userButtonContainers.add(container);
  container.innerHTML = '';
  state.clerk.mountUserButton(container, {
    appearance: getClerkAppearance(),
    afterSignOutUrl: ROUTES.auth,
  });
  return true;
}

export async function mountAuthWidget(container, mode = 'signin') {
  if (!container) return false;
  const state = await initClerk();
  if (!state.enabled || !state.clerk) return false;
  lastAuthMount = { container, mode };
  try {
    state.clerk.unmountSignIn(container);
  } catch (_) {}
  try {
    state.clerk.unmountSignUp(container);
  } catch (_) {}
  container.innerHTML = '';

  const opts = {
    appearance: getClerkAppearance(),
    routing: 'hash',
    fallbackRedirectUrl: ROUTES.auth,
    signUpFallbackRedirectUrl: ROUTES.auth,
  };
  if (mode === 'register') {
    state.clerk.mountSignUp(container, opts);
  } else {
    state.clerk.mountSignIn(container, opts);
  }
  return true;
}

export async function refreshClerkAppearance() {
  if (!clerkInstance) return;
  if (lastAuthMount && lastAuthMount.container && document.body.contains(lastAuthMount.container)) {
    await mountAuthWidget(lastAuthMount.container, lastAuthMount.mode);
  }
  userButtonContainers.forEach((el) => {
    if (document.body.contains(el)) {
      mountUserButton(el);
    } else {
      userButtonContainers.delete(el);
    }
  });
}

export async function signOutClerk() {
  if (clerkInstance) {
    await clerkInstance.signOut();
  }
  signOutLocal();
}

