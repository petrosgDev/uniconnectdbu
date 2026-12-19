/* EventHub DBU — Clerk Authentication Integration */
import { getApiBase, setTokenProvider, syncClerkSession, signOutLocal } from './apiClient.js';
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
  const accent = (cs && cs.getPropertyValue('--gold').trim()) || '#2D7FB8';
  const onAccent = (cs && cs.getPropertyValue('--on-gold').trim()) || '#FFFFFF';
  const accentInk = (cs && cs.getPropertyValue('--gold-ink').trim()) || (light ? '#1C5D8C' : '#5FB2EA');
  const bg = light ? '#FFFFFF' : '#111113';
  const fg = light ? '#111215' : '#FFFFFF';
  const muted = light ? '#4B5260' : '#A1A1AA';
  const subtle = light ? '#646C7B' : '#71717A';
  const inputBg = light ? '#FFFFFF' : '#09090B';
  const border = light ? '#D1D5DB' : '#292929';
  const linkInk = accentInk;

  return {
    variables: {
      colorPrimary: accent,
      colorPrimaryForeground: onAccent,
      colorBackground: bg,
      colorForeground: fg,
      colorMutedForeground: muted,
      colorText: fg,
      colorTextSecondary: muted,
      colorInput: inputBg,
      colorInputBackground: inputBg,
      colorInputForeground: fg,
      colorInputText: fg,
      colorBorder: border,
      colorNeutral: border,
      borderRadius: '0.375rem',
      fontFamily: "'DM Sans', system-ui, -apple-system, sans-serif",
    },
    elements: {
      rootBox: 'width:100%;max-width:100%;',
      cardBox: 'width:100%;max-width:100%;box-shadow:none;border:none;background:transparent;',
      card: 'background:transparent;border:none;box-shadow:none;padding:0.25rem 0;width:100%;',
      headerTitle: `color:${fg};font-family:Outfit,sans-serif;font-size:1.125rem;`,
      headerSubtitle: `color:${muted};font-size:0.8125rem;`,
      formButtonPrimary: `background:${accent};color:${onAccent};font-weight:600;box-shadow:none;`,
      socialButtonsBlockButton: `background:${inputBg};border:1px solid ${border};color:${fg};`,
      socialButtonsBlockButtonText: `color:${fg};font-weight:500;`,
      formFieldInput: `background:${inputBg};border:1px solid ${border};color:${fg};`,
      formFieldLabel: `color:${muted};font-size:0.875rem;`,
      dividerText: `color:${subtle};`,
      dividerLine: `background:${border};`,
      footerActionText: `color:${muted};`,
      footerActionLink: `color:${linkInk};`,
      footer: 'background:transparent;',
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
        await syncClerkSession();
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
        await syncClerkSession();
      }
      callback(user || null);
    }
  });
}

export async function syncSession(overrides = {}) {
  const state = await initClerk();
  if (!state.enabled || !state.clerk || !state.clerk.user) return null;
  return await syncClerkSession(overrides);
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

