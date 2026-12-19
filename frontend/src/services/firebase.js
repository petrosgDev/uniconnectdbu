import { initializeApp } from 'firebase/app';
import {
  getAuth,
  OAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const DBU_DOMAIN = 'dbu.edu.et';

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export function isDbuEmail(email) {
  return typeof email === 'string' && /^[^@\s]+@dbu\.edu\.et$/i.test(email.trim());
}

function sanitizeId(value, fallback = 'doc') {
  const cleaned = String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 120);
  return cleaned || fallback;
}

function clampString(value, maxLen) {
  return String(value ?? '').trim().slice(0, maxLen);
}

function clampStringArray(value, maxItems = 50, maxItemLen = 100) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((v) => clampString(v, maxItemLen)).filter(Boolean))].slice(0, maxItems);
}

function formatMicrosoftAuthError(error) {
  const code = error && error.code ? String(error.code) : '';
  if (code === 'auth/operation-not-allowed') {
    return 'Microsoft sign-in is not yet enabled in Firebase Console. Open Authentication -> Sign-in method -> Microsoft and add your Azure Entra ID credentials.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in was canceled before completing Microsoft verification.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This preview domain is not yet allowlisted in Firebase Console -> Authentication -> Settings -> Authorized domains.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'An account already exists with this email using a different sign-in method.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while contacting Microsoft authentication. Check your connection and try again.';
  }
  return (error && error.message) || 'Microsoft sign-in failed. Please try again.';
}

export function subscribeFirebaseAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function loadUserProfileFromFirestore(uid) {
  if (!uid || !auth.currentUser || !auth.currentUser.emailVerified) return null;
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid));
    return snap.exists() ? snap.data() : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncUserProfileToFirestore(firebaseUser, requestedRole = 'student') {
  if (!firebaseUser || !firebaseUser.uid) return { profile: null, isNewAccount: false };
  const safeUid = sanitizeId(firebaseUser.uid);
  const email = String(firebaseUser.email || '').trim().toLowerCase();
  const normalizedRole = requestedRole === 'organizer' ? 'organizer' : 'student';

  const baseProfile = {
    id: safeUid,
    uid: safeUid,
    name: clampString(firebaseUser.displayName || email.split('@')[0] || 'DBU Member', 120),
    email: clampString(email, 254),
    role: normalizedRole,
    authProvider: 'microsoft',
    department: normalizedRole === 'organizer' ? 'DBU Organization' : 'Computer Science',
    campus: 'Main Campus',
    onboardingCompleted: false,
    onboardingStep: 0,
    ...(normalizedRole === 'organizer'
      ? {
          organizationName: clampString(firebaseUser.displayName || email.split('@')[0] || 'DBU Club', 160),
          verificationStatus: 'pending',
        }
      : {}),
  };

  if (!firebaseUser.emailVerified) {
    return { profile: baseProfile, isNewAccount: true, emailVerifiedWarning: true };
  }

  const path = `users/${safeUid}`;
  try {
    const ref = doc(db, 'users', safeUid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { profile: { ...snap.data(), id: safeUid }, isNewAccount: false };
    }

    const payload = {
      uid: safeUid,
      name: baseProfile.name,
      email: baseProfile.email,
      role: normalizedRole,
      authProvider: 'microsoft',
      department: baseProfile.department,
      campus: baseProfile.campus,
      onboardingCompleted: false,
      onboardingStep: 0,
      ...(normalizedRole === 'organizer'
        ? {
            organizationName: baseProfile.organizationName,
            verificationStatus: 'pending',
          }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      profile: {
        ...baseProfile,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      isNewAccount: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function signInWithMicrosoftDbu(requestedRole = 'student') {
  const provider = new OAuthProvider('microsoft.com');
  provider.setCustomParameters({
    prompt: 'select_account',
    domain_hint: DBU_DOMAIN,
  });

  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;
    const email = String(user?.email || '').trim().toLowerCase();

    if (!isDbuEmail(email)) {
      await firebaseSignOut(auth);
      return {
        ok: false,
        message: `Access restricted: please sign in with an official @${DBU_DOMAIN} Microsoft email account (received "${email || 'no email'}").`,
      };
    }

    const { profile, isNewAccount, emailVerifiedWarning } = await syncUserProfileToFirestore(user, requestedRole);
    return {
      ok: true,
      user: profile,
      firebaseUser: user,
      isNewAccount,
      emailVerifiedWarning: Boolean(emailVerifiedWarning),
    };
  } catch (error) {
    return {
      ok: false,
      message: formatMicrosoftAuthError(error),
    };
  }
}

export async function signOutFirebase() {
  if (!auth.currentUser) return;
  try {
    await firebaseSignOut(auth);
  } catch (_) {
    // Ignore sign-out errors if session already expired
  }
}

export async function saveUserOnboardingToFirestore(uid, updates = {}) {
  if (!uid || !auth.currentUser || !auth.currentUser.emailVerified || auth.currentUser.uid !== uid) {
    return null;
  }
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  const allowedStringLimits = {
    name: 120,
    username: 30,
    department: 200,
    college: 200,
    campus: 120,
    yearLevel: 80,
    studentIdNumber: 64,
    bio: 280,
    phone: 40,
    gender: 40,
    organizationName: 160,
    organizationCategory: 100,
    organizationDescription: 500,
    contactEmail: 254,
    contactPhone: 40,
    vendorSubtype: 40,
  };
  const allowedListKeys = [
    'interests',
    'eventPreferences',
    'followedOrganizations',
    'postPreferences',
    'vendorServices',
    'notificationPreferences',
  ];

  const payload = { updatedAt: serverTimestamp() };
  Object.entries(allowedStringLimits).forEach(([key, maxLen]) => {
    if (typeof updates[key] === 'string') {
      const val = clampString(updates[key], maxLen);
      if (key === 'username' && val && !/^[a-zA-Z0-9._]{3,30}$/.test(val)) return;
      if (key === 'name' && !val) return;
      payload[key] = val;
    }
  });
  allowedListKeys.forEach((key) => {
    if (Array.isArray(updates[key])) {
      payload[key] = clampStringArray(updates[key], 50, 100);
    }
  });
  if (typeof updates.onboardingCompleted === 'boolean') {
    payload.onboardingCompleted = updates.onboardingCompleted;
  }
  if (Number.isFinite(Number(updates.onboardingStep))) {
    payload.onboardingStep = Math.max(0, Math.min(10, Math.round(Number(updates.onboardingStep))));
  }
  if (Number.isFinite(Number(updates.profileCompletion))) {
    payload.profileCompletion = Math.max(0, Math.min(100, Math.round(Number(updates.profileCompletion))));
  }

  try {
    await updateDoc(doc(db, 'users', safeUid), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadApprovedEventsFromFirestore() {
  const path = 'events';
  try {
    const q = query(collection(db, path), where('status', 'in', ['approved', 'completed']), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadUserTicketsFromFirestore(uid) {
  if (!uid || !auth.currentUser || !auth.currentUser.emailVerified) return [];
  const safeUid = sanitizeId(uid);
  const path = 'tickets';
  try {
    const q = query(collection(db, path), where('studentUid', '==', safeUid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadUserCertificatesFromFirestore(uid) {
  if (!uid || !auth.currentUser || !auth.currentUser.emailVerified) return [];
  const safeUid = sanitizeId(uid);
  const path = 'certificates';
  try {
    const q = query(collection(db, path), where('recipientUid', '==', safeUid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTicketToFirestore(ticket, eventOwnerUid) {
  if (!auth.currentUser || !auth.currentUser.emailVerified || !ticket?.id || !ticket?.eventId) return null;
  const safeTicketId = sanitizeId(ticket.id);
  const safeEventId = sanitizeId(ticket.eventId);
  const safeOwnerUid = sanitizeId(eventOwnerUid);
  const safeStudentUid = sanitizeId(auth.currentUser.uid);
  const path = `tickets/${safeTicketId}`;
  try {
    const payload = {
      id: safeTicketId,
      eventId: safeEventId,
      eventOwnerUid: safeOwnerUid,
      eventTitle: clampString(ticket.eventTitle, 160),
      eventCategory: clampString(ticket.eventCategory || 'General', 80),
      eventDate: clampString(ticket.eventDate || '', 20),
      eventTime: clampString(ticket.eventTime || '', 80),
      venue: clampString(ticket.venue || '', 160),
      studentUid: safeStudentUid,
      studentName: clampString(ticket.studentName || 'DBU Student', 120),
      studentDepartment: clampString(ticket.studentDepartment || '', 200),
      status: 'valid',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'tickets', safeTicketId), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cancelTicketInFirestore(ticketId) {
  if (!auth.currentUser || !auth.currentUser.emailVerified || !ticketId) return null;
  const safeTicketId = sanitizeId(ticketId);
  const path = `tickets/${safeTicketId}`;
  try {
    await updateDoc(doc(db, 'tickets', safeTicketId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
