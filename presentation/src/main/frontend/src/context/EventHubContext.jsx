import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as api from '../services/apiClient.js';
import {
  addClerkAuthListener,
  initClerk,
  signInWithClerkOAuth,
  signInWithClerkPassword,
  signOutClerk,
  signUpWithClerkPassword,
  syncSession,
  verifyClerkSecondFactor,
  verifyClerkSignUpCode,
} from '../services/clerkAuth.js';

const EventHubContext = createContext(null);

export function EventHubProvider({ children }) {
  const [state, setState] = useState(() => api.loadLocalState());
  const [clerkState, setClerkState] = useState({ enabled: false, clerk: null, user: null, ready: false });
  const [synced, setSynced] = useState(false);

  const refreshState = useCallback(() => {
    setState(api.loadLocalState());
  }, []);

  const syncBackend = useCallback(async () => {
    const next = await api.syncFromBackend();
    setState(next);
    setSynced(true);
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    let unsubClerk = () => {};

    syncBackend();

    initClerk().then(async (res) => {
      if (!active) return;
      if (res.enabled && !res.user) {
        const existingUser = api.getCurrentUser();
        if (existingUser && existingUser.authProvider === 'clerk') {
          await api.signOutBackendSession();
          api.signOutLocal();
        }
      }
      if (!active) return;
      setClerkState({ ...res, ready: true });
      refreshState();
      if (res.enabled) {
        unsubClerk = addClerkAuthListener(async (user) => {
          if (!active) return;
          if (!user) {
            await api.signOutBackendSession();
            api.signOutLocal();
          }
          if (!active) return;
          setClerkState((prev) => ({ ...prev, user }));
          refreshState();
        });
      }
    });

    return () => {
      active = false;
      unsubClerk();
    };
  }, [refreshState, syncBackend]);

  const currentUser = useMemo(
    () => (state.isAuthenticated && state.currentUser && state.currentUser.email ? state.currentUser : null),
    [state.currentUser, state.isAuthenticated]
  );

  const isAuthenticated = Boolean(currentUser);
  const metrics = useMemo(() => api.computeDashboardMetrics(state), [state]);

  const actions = useMemo(
    () => ({
      refreshState,
      syncBackend,
      async loginWithCredentials(email, password) {
        const res = await api.loginWithCredentials(email, password);
        refreshState();
        return res;
      },
      async registerWithCredentials(payload) {
        const res = await api.registerWithCredentials(payload);
        refreshState();
        return res;
      },
      async loginWithClerk(email, password) {
        const res = await signInWithClerkPassword({ email, password });
        if (res.ok) {
          const clerkRes = await initClerk();
          setClerkState({ ...clerkRes, ready: true });
          refreshState();
        }
        return res;
      },
      async verifyClerkLoginCode(attempt, code) {
        const res = await verifyClerkSecondFactor(attempt, code);
        if (res.ok) {
          const clerkRes = await initClerk();
          setClerkState({ ...clerkRes, ready: true });
          refreshState();
        }
        return res;
      },
      async registerWithClerk(payload) {
        const res = await signUpWithClerkPassword(payload);
        if (res.ok) {
          const clerkRes = await initClerk();
          setClerkState({ ...clerkRes, ready: true });
          refreshState();
        }
        return res;
      },
      async verifyClerkRegistrationCode(attempt, code, meta) {
        const res = await verifyClerkSignUpCode(attempt, code, meta);
        if (res.ok) {
          const clerkRes = await initClerk();
          setClerkState({ ...clerkRes, ready: true });
          refreshState();
        }
        return res;
      },
      async startClerkOAuth(strategy, mode, nextUrl) {
        return await signInWithClerkOAuth(strategy, mode, nextUrl);
      },
      signInAsDefaultUser(userId) {
        const user = api.signInAsDefaultUser(userId);
        refreshState();
        return user;
      },
      async signOut() {
        await api.signOutBackendSession();
        api.signOutLocal();
        try {
          await signOutClerk();
        } catch (_) {}
        setClerkState((prev) => ({ ...prev, user: null }));
        refreshState();
      },
      async syncClerkRole(role) {
        await syncSession({ role });
        refreshState();
      },
      async registerForEvent(eventId, customResponses = {}) {
        const res = await api.registerForEvent(eventId, customResponses);
        refreshState();
        return res;
      },
      joinWaitlist(eventId) {
        const res = api.joinWaitlist(eventId);
        refreshState();
        return res;
      },
      markNotificationsRead() {
        const next = api.markNotificationsRead();
        setState(next);
        return next;
      },
      submitStudentFeedback(input) {
        const res = api.submitStudentFeedback(input);
        refreshState();
        return res;
      },
      async cancelTicket(ticketId) {
        const next = await api.cancelTicket(ticketId);
        setState(next);
        return next;
      },
      async createEvent(input) {
        const created = await api.createEvent(input);
        refreshState();
        return created;
      },
      async updateEvent(eventId, input) {
        const next = await api.updateEvent(eventId, input);
        setState(next);
        return next;
      },
      async scanTicket(rawTicketId, eventId = null) {
        const rec = await api.scanTicket(rawTicketId, eventId);
        refreshState();
        return rec;
      },
      async reviewOrganizerApplication(appId, decision, reason = '') {
        const next = await api.reviewOrganizerApplication(appId, decision, reason);
        setState(next);
        return next;
      },
      async updateEventStatus(eventId, status, reviewNote = '') {
        const next = await api.updateEventStatus(eventId, status, reviewNote);
        setState(next);
        return next;
      },
      adminAddVenue(input) {
        const v = api.adminAddVenue(input);
        refreshState();
        return v;
      },
      adminSetVenueStatus(venueId, status) {
        const next = api.adminSetVenueStatus(venueId, status);
        setState(next);
        return next;
      },
      adminDeleteVenue(venueId) {
        const next = api.adminDeleteVenue(venueId);
        setState(next);
        return next;
      },
      reviewVenueRequest(id, status) {
        const next = api.reviewVenueRequest(id, status);
        setState(next);
        return next;
      },
      adminPublishAnnouncement(input) {
        const ann = api.adminPublishAnnouncement(input);
        refreshState();
        return ann;
      },
      adminArchiveAnnouncement(id) {
        const next = api.adminArchiveAnnouncement(id);
        setState(next);
        return next;
      },
      adminApproveCertRequest(reqId) {
        const next = api.adminApproveCertRequest(reqId);
        setState(next);
        return next;
      },
      adminRevokeCertificate(certId, reason) {
        const next = api.adminRevokeCertificate(certId, reason);
        setState(next);
        return next;
      },
      adminToggleStudentStatus(email, suspended) {
        const next = api.adminToggleStudentStatus(email, suspended);
        setState(next);
        return next;
      },
      adminUpdateComplaint(id, updates) {
        const next = api.adminUpdateComplaint(id, updates);
        setState(next);
        return next;
      },
      adminRescheduleEvent(eventId, newDate, newTime) {
        const next = api.adminRescheduleEvent(eventId, newDate, newTime);
        setState(next);
        return next;
      },
      saveVendorProfile(updates, requestVerification = false) {
        const next = api.saveVendorProfile(updates, requestVerification);
        setState(next);
        return next;
      },
      toggleFollowVendor(vendorSlug) {
        const next = api.toggleFollowVendor(vendorSlug);
        setState(next);
        return next;
      },
      createVendorPost(input) {
        const res = api.createVendorPost(input);
        refreshState();
        return res;
      },
      deleteVendorPost(postId) {
        const next = api.deleteVendorPost(postId);
        setState(next);
        return next;
      },
      toggleLikeVendorPost(postId) {
        const next = api.toggleLikeVendorPost(postId);
        setState(next);
        return next;
      },
      addPostComment(postId, content) {
        const res = api.addPostComment(postId, content);
        refreshState();
        return res;
      },
      deletePostComment(commentId) {
        const next = api.deletePostComment(commentId);
        setState(next);
        return next;
      },
      submitVenueRequest(req) {
        const created = api.submitVenueRequest(req);
        refreshState();
        return created;
      },
      publishVendorAnnouncement(input) {
        const res = api.publishVendorAnnouncement(input);
        refreshState();
        return res;
      },
      requestVendorCertificates(input) {
        const res = api.requestVendorCertificates(input);
        refreshState();
        return res;
      },
      async getEligibleParticipantsForEvent(eventId) {
        return api.getEligibleParticipantsForEvent(eventId);
      },
      async generateEventCertificates(input) {
        const res = await api.generateEventCertificates(input);
        refreshState();
        return res;
      },
      async verifyCertificateByCode(code) {
        return api.verifyCertificateByCode(code);
      },
      submitCompletionReport(input) {
        const rep = api.submitCompletionReport(input);
        refreshState();
        return rep;
      },
      updateProfile(updates) {
        const user = api.updateProfile(updates);
        refreshState();
        return user;
      },
      async loadOnboardingProfile() {
        const user = await api.loadOnboardingProfile();
        const next = api.updateProfile(user);
        refreshState();
        return next;
      },
      async saveOnboardingProgress(updates) {
        const user = await api.saveOnboardingProgress(updates);
        refreshState();
        return user;
      },
      resetDemoData() {
        const fresh = api.resetDemoData();
        setState(fresh);
        return fresh;
      },
      toggleFavorite(type, id) {
        const next = api.toggleFavorite(type, id);
        setState(next);
        return next;
      },
    }),
    [refreshState, syncBackend]
  );

  const value = useMemo(
    () => ({
      state,
      currentUser,
      isAuthenticated,
      metrics,
      clerkState,
      synced,
      ...actions,
    }),
    [actions, clerkState, currentUser, isAuthenticated, metrics, state, synced]
  );

  return <EventHubContext.Provider value={value}>{children}</EventHubContext.Provider>;
}

export function useEventHub() {
  const ctx = useContext(EventHubContext);
  if (!ctx) {
    throw new Error('useEventHub must be used within EventHubProvider');
  }
  return ctx;
}

