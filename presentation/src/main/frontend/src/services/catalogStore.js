/* Runtime Catalog Store — populated from the backend database (/api/bootstrap) */

export const EventHubData = {
  PLATFORM_STATS: [],
  EVENT_CATEGORIES: [],
  PLATFORM_FEATURES: [],
  HOW_IT_WORKS: [],
  SEMESTER_ROADMAP: [],
  STUDENT_ORGANIZATIONS: [],
  CAMPUS_VENUES: [],
  STUDENT_TESTIMONIALS: [],
  FAQ_ITEMS: [],
  CAMPUSES: [],
  VENUE_ZONES: [],
  EVENT_COVER_OPTIONS: [],
  DEFAULT_USERS: [],
  DEMO_ACCOUNTS: {},
  VENDOR_SUBTYPES: [],
  VENDOR_RESOURCE_OPTIONS: [],
  INITIAL_VENDOR_PROFILE: {},
  ORGANIZER_PROFILES: [],
  INITIAL_VENDOR_POSTS: [],
  INITIAL_POST_COMMENTS: [],
  INITIAL_VENDOR_FOLLOWERS: [],
  INITIAL_VENUE_REQUESTS: [],
  INITIAL_VENDOR_ANNOUNCEMENTS: [],
  INITIAL_VENDOR_CERT_REQUESTS: [],
  INITIAL_COMPLETION_REPORTS: [],
  SAMPLE_EVENTS: [],
  INITIAL_SAMPLE_TICKETS: [],
  INITIAL_SAMPLE_CERTIFICATES: [],
  INITIAL_ORGANIZER_APPLICATIONS: [],
  INITIAL_GOVERNANCE_LOGS: [],
  INITIAL_STUDENT_NOTIFICATIONS: [],
  INITIAL_STUDENT_FEEDBACK: [],
  INITIAL_ADMIN_VENUES: [],
  INITIAL_ADMIN_RESOURCES: [],
  INITIAL_UNIVERSITY_ANNOUNCEMENTS: [],
  INITIAL_COMPLAINTS: [],
  INITIAL_SYSTEM_SETTINGS: {},
  CAMPUS_TESTIMONIALS: [],
  TRUSTED_COMPANIES: [],
};

export const UNIVERSITY_ORGANIZATION_GROUPS = [];

let bootstrapSnapshot = null;

function resolveBootstrapApiBase() {
  if (typeof window === 'undefined' || !window.location) return '/api';
  try {
    const saved = window.sessionStorage ? window.sessionStorage.getItem('eventhub_api_base_override') : null;
    if (saved) return saved;
  } catch (_) {}
  if (window.EVENTHUB_API_BASE) return window.EVENTHUB_API_BASE;
  const { hostname, protocol } = window.location;
  if (protocol === 'file:' || hostname.endsWith('vercel.app') || hostname.endsWith('netlify.app')) {
    return 'https://eventhubdbu.onrender.com/api';
  }
  return '/api';
}

export function getBootstrapSnapshot() {
  return bootstrapSnapshot;
}

export async function loadBootstrapFromDatabase() {
  const base = resolveBootstrapApiBase();
  try {
    const res = await fetch(`${base}/bootstrap`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const payload = await res.json();
    if (!payload || !payload.ok) return null;

    bootstrapSnapshot = payload;
    const catalog = payload.catalog || {};
    Object.keys(catalog).forEach((key) => {
      if (key === 'UNIVERSITY_ORGANIZATION_GROUPS' && Array.isArray(catalog[key])) {
        UNIVERSITY_ORGANIZATION_GROUPS.splice(0, UNIVERSITY_ORGANIZATION_GROUPS.length, ...catalog[key]);
      } else {
        EventHubData[key] = catalog[key];
      }
    });
    return payload;
  } catch (_) {
    return null;
  }
}
