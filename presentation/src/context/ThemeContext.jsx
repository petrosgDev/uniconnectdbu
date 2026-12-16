import { createContext, useContext, useEffect } from 'react';
import { refreshClerkAppearance } from '../services/clerkAuth.js';

const THEME_KEY = 'eventhub_theme';
const BRAND_COLOR_KEY = 'eventhub_brand_color';
const BRAND_PRESET_KEY = 'eventhub_brand_preset';
const BRAND_TINT_KEY = 'eventhub_brand_surface_tint';
const BRAND_TOKENS_KEY = 'eventhub_brand_tokens';

const SURFACE_TOKEN_KEYS = [
  '--obsidian',
  '--surface',
  '--card',
  '--card-hover',
  '--nav-bg',
  '--hairline',
  '--hairline-strong',
];

const LIGHT_TOKENS = {
  '--gold': '#12679E',
  '--gold-light': '#0E7FB0',
  '--gold-hover': '#1395C8',
  '--gold-ink': '#0B74A8',
  '--gold-ink-hover': '#085A85',
  '--gold-on-dark': '#12679E',
  '--on-gold': '#FFFFFF',
  '--accent-rgb': '18, 103, 158',
};

try {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.removeItem(THEME_KEY);
    localStorage.removeItem(BRAND_COLOR_KEY);
    localStorage.removeItem(BRAND_PRESET_KEY);
    localStorage.removeItem(BRAND_TINT_KEY);
    localStorage.removeItem(BRAND_TOKENS_KEY);
  }
} catch (_) {}

function applyLightThemeToDom() {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.setAttribute('data-theme', 'light');
  const rootStyle = document.documentElement.style;
  SURFACE_TOKEN_KEYS.forEach((k) => rootStyle.removeProperty(k));
  Object.entries(LIGHT_TOKENS).forEach(([k, v]) => rootStyle.setProperty(k, v));
  refreshClerkAppearance();
}

const ThemeContext = createContext({
  theme: 'light',
  isLight: true,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }) {
  useEffect(() => {
    applyLightThemeToDom();
  }, []);

  return (
    <ThemeContext.Provider value={{ theme: 'light', isLight: true, toggleTheme: () => {} }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
