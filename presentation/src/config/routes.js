export function slugifyVendor(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'organizer';
}

export const ROUTES = {
  home: '/',
  events: '/events',
  posts: '/posts',
  eventDetails: (id) => `/event-details?id=${encodeURIComponent(id)}`,
  vendorProfile: (nameOrSlug) => `/organizer/${encodeURIComponent(slugifyVendor(nameOrSlug))}`,
  auth: '/auth',
  register: '/auth?mode=register',
  onboarding: '/onboarding',
  student: '/student-dashboard',
  studentSection: (sec) => `/student-dashboard?section=${encodeURIComponent(sec)}`,
  tickets: '/tickets',
  certificates: '/certificates',
  organizer: '/organizer-dashboard',
  vendor: '/vendor-dashboard',
  createEvent: '/create-event',
  editEvent: (id) => `/create-event?edit=${encodeURIComponent(id)}`,
  scanner: '/qr-scanner',
  admin: '/admin-dashboard',
};

export const BRAND_LOGO_SRC = '/assets/aistudio/image_abd70453.png';

export function routeForRole(role) {
  if (role === 'admin') return ROUTES.admin;
  if (role === 'organizer' || role === 'vendor') return ROUTES.organizer;
  return ROUTES.student;
}

