import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as api from '../services/apiClient.js';
import { addClerkAuthListener, initClerk, signOutClerk, syncSession } from '../services/clerkAuth.js';
import {
  auth as firebaseAuth,
  isDbuEmail,
  loadUserProfileFromFirestore,
  saveUserOnboardingToFirestore,
  signInWithMicrosoftDbu,
  signOutFirebase,
  subscribeFirebaseAuth,
} from '../services/firebase.js';

const EventHubContext = createContext(null);

export function EventHubProvider({ children }) {
  const [state, setState] = useState(() => api.loadLocalState());
  const [clerkState, setClerkState] = useState({ enabled: false, clerk: null, user: null, ready: false });
  const [firebaseState, setFirebaseState] = useState({ ready: false, user: null });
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

    initClerk().then((res) => {
      if (!active) return;
      setClerkState({ ...res, ready: true });
      refreshState();
      if (res.enabled) {
        unsubClerk = addClerkAuthListener((user) => {
          if (!active) return;
          setClerkState((prev) => ({ ...prev, user }));
          refreshState();
        });
      }
    });

    const unsubFirebase = subscribeFirebaseAuth(async (fbUser) => {
      if (!active) return;
      if (fbUser && isDbuEmail(fbUser.email)) {
        setFirebaseState({ ready: true, user: fbUser });
        if (fbUser.emailVerified) {
          try {
            const profile = await loadUserProfileFromFirestore(fbUser.uid);
            if (active && profile) {
              api.applyExternalAuthSession({ ...profile, id: fbUser.uid });
              refreshState();
            }
          } catch (_) {
            // Firestore errors are logged by handleFirestoreError
          }
        }
      } else {
        setFirebaseState({ ready: true, user: null });
      }
    });

    return () => {
      active = false;
      unsubClerk();
      unsubFirebase();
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
      signInAsDefaultUser(userId) {
        const user = api.signInAsDefaultUser(userId);
        refreshState();
        return user;
      },
      async signInWithMicrosoft(requestedRole = 'student') {
        const res = await signInWithMicrosoftDbu(requestedRole);
        if (res.ok && res.user) {
          api.applyExternalAuthSession(res.user);
          setFirebaseState({ ready: true, user: res.firebaseUser || firebaseAuth.currentUser });
          refreshState();
        }
        return res;
      },
      async signOut() {
        await api.signOutBackendSession();
        api.signOutLocal();
        try {
          await signOutClerk();
        } catch (_) {}
        try {
          await signOutFirebase();
        } catch (_) {}
        setClerkState((prev) => ({ ...prev, user: null }));
        setFirebaseState((prev) => ({ ...prev, user: null }));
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
        if (
          firebaseAuth.currentUser &&
          firebaseAuth.currentUser.emailVerified &&
          user &&
          (user.uid === firebaseAuth.currentUser.uid || user.id === firebaseAuth.currentUser.uid)
        ) {
          try {
            await saveUserOnboardingToFirestore(firebaseAuth.currentUser.uid, {
              ...updates,
              profileCompletion: user.profileCompletion,
            });
          } catch (_) {
            // Structured error already logged by handleFirestoreError
          }
        }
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
      firebaseState,
      synced,
      ...actions,
    }),
    [actions, clerkState, currentUser, firebaseState, isAuthenticated, metrics, state, synced]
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

