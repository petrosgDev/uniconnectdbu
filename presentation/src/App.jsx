import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { EventHubProvider } from './context/EventHubContext.jsx';
import ProtectedRoute from './components/auth/ProtectedRoute.jsx';

import HomePage from './pages/HomePage.jsx';
import ExploreEventsPage from './pages/ExploreEventsPage.jsx';
import EventDetailsPage from './pages/EventDetailsPage.jsx';
import VendorProfilePage from './pages/VendorProfilePage.jsx';
import PostsPage from './pages/PostsPage.jsx';
import AuthPage from './pages/AuthPage.jsx';

const StudentDashboardPage = lazy(() => import('./pages/StudentDashboardPage.jsx'));
const TicketsPage = lazy(() => import('./pages/TicketsPage.jsx'));
const CertificatesPage = lazy(() => import('./pages/CertificatesPage.jsx'));
const OrganizerDashboardPage = lazy(() => import('./pages/OrganizerDashboardPage.jsx'));
const CreateEventPage = lazy(() => import('./pages/CreateEventPage.jsx'));
const QrScannerPage = lazy(() => import('./pages/QrScannerPage.jsx'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage.jsx'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage.jsx'));

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = hash.replace(/^#/, '');
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

export default function App() {
  return (
    <ThemeProvider>
      <EventHubProvider>
        <ScrollManager />
        <Suspense fallback={<div className="page-shell" />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/index.html" element={<HomePage />} />

            <Route path="/events" element={<ExploreEventsPage />} />
            <Route path="/events.html" element={<ExploreEventsPage />} />

            <Route path="/event-details" element={<EventDetailsPage />} />
            <Route path="/event-details.html" element={<EventDetailsPage />} />
            <Route path="/events/:id" element={<EventDetailsPage />} />

            <Route path="/organizers" element={<VendorProfilePage />} />
            <Route path="/organizer" element={<VendorProfilePage />} />
            <Route path="/organizer/:slug" element={<VendorProfilePage />} />

            <Route path="/posts" element={<PostsPage />} />
            <Route path="/posts.html" element={<PostsPage />} />

            <Route path="/auth" element={<AuthPage />} />
            <Route path="/auth.html" element={<AuthPage />} />

            <Route
              path="/onboarding"
              element={
                <ProtectedRoute allowedRoles={['student', 'organizer', 'vendor']}>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/student-dashboard"
              element={
                <ProtectedRoute>
                  <StudentDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student-dashboard.html"
              element={
                <ProtectedRoute>
                  <StudentDashboardPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/tickets"
              element={
                <ProtectedRoute>
                  <TicketsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tickets.html"
              element={
                <ProtectedRoute>
                  <TicketsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/certificates"
              element={
                <ProtectedRoute>
                  <CertificatesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/certificates.html"
              element={
                <ProtectedRoute>
                  <CertificatesPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/organizer-dashboard"
              element={
                <ProtectedRoute allowedRoles={['organizer', 'admin']}>
                  <OrganizerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer-dashboard.html"
              element={
                <ProtectedRoute allowedRoles={['organizer', 'admin']}>
                  <OrganizerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vendor-dashboard"
              element={
                <ProtectedRoute allowedRoles={['organizer', 'admin']}>
                  <OrganizerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vendor-dashboard.html"
              element={
                <ProtectedRoute allowedRoles={['organizer', 'admin']}>
                  <OrganizerDashboardPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/create-event"
              element={
                <ProtectedRoute allowedRoles={['organizer', 'admin']}>
                  <CreateEventPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/create-event.html"
              element={
                <ProtectedRoute allowedRoles={['organizer', 'admin']}>
                  <CreateEventPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/qr-scanner"
              element={
                <ProtectedRoute allowedRoles={['organizer', 'admin']}>
                  <QrScannerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/qr-scanner.html"
              element={
                <ProtectedRoute allowedRoles={['organizer', 'admin']}>
                  <QrScannerPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin-dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin-dashboard.html"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </EventHubProvider>
    </ThemeProvider>
  );
}
