import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES, routeForRole } from '../config/routes.js';
import { isClerkCallbackUrl, mountUserButton } from '../services/clerkAuth.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import PublicLayout from '../components/layout/PublicLayout.jsx';
import Icon from '../components/common/Icon.jsx';
import { validateEmail, validateText } from '../utils/validation.js';

export default function AuthPage() {
  useDocumentTitle(
    'Login / Sign Up — UniConnect DBU',
    'Sign in or create your Debre Birhan University UniConnect account for QR tickets, certificates, and event management.'
  );

  const {
    state,
    currentUser,
    isAuthenticated,
    clerkState,
    loginWithCredentials,
    registerWithCredentials,
    loginWithClerk,
    verifyClerkLoginCode,
    registerWithClerk,
    verifyClerkRegistrationCode,
    startClerkOAuth,
    signOut,
  } = useEventHub();

  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search || '');

  const [mode, setMode] = useState(params.get('mode') === 'register' ? 'register' : 'signin');
  const [role, setRole] = useState(params.get('role') === 'organizer' ? 'organizer' : 'student');
  const [name, setName] = useState('');
  const [dept, setDept] = useState('Computer Science');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [pendingVerification, setPendingVerification] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [oauthProvider, setOauthProvider] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const clerkUserBtnRef = useRef(null);
  const didAutoRedirectRef = useRef(false);

  const nextParam = params.get('next') || '';
  const safeNext = nextParam && !/^https?:|\/\//i.test(nextParam) ? nextParam : '';
  const isSsoReturning = isClerkCallbackUrl() || params.get('sso_complete') === '1';

  useEffect(() => {
    const p = new URLSearchParams(location.search || '');
    setMode(p.get('mode') === 'register' ? 'register' : 'signin');
    const urlRole = p.get('role');
    if (urlRole === 'organizer' || urlRole === 'student') {
      setRole(urlRole);
    }
  }, [location.search]);

  useEffect(() => {
    if (role === 'organizer' && dept === 'Computer Science') {
      setDept('College of Computing');
    } else if (role === 'student' && dept === 'College of Computing') {
      setDept('Computer Science');
    }
  }, [role, dept]);

  useEffect(() => {
    if (clerkState.enabled && clerkState.user && clerkUserBtnRef.current) {
      mountUserButton(clerkUserBtnRef.current);
    }
  }, [clerkState.enabled, clerkState.user]);

  const destinationForUser = useCallback(
    (user, { isNewAccount = false } = {}) => {
      const r = user && user.role;
      const needsOnboarding = Boolean(user && r !== 'admin' && !user.onboardingCompleted);
      if ((isNewAccount || needsOnboarding) && user && r !== 'admin') {
        return safeNext ? `${ROUTES.onboarding}?next=${encodeURIComponent(safeNext)}` : ROUTES.onboarding;
      }
      if (safeNext) {
        if (safeNext.includes('admin-dashboard') && r !== 'admin') return routeForRole(r);
        if (
          (safeNext.includes('organizer-dashboard') ||
            safeNext.includes('vendor-dashboard') ||
            safeNext.includes('create-event') ||
            safeNext.includes('qr-scanner')) &&
          r !== 'organizer' &&
          r !== 'admin'
        ) {
          return routeForRole(r);
        }
        return safeNext.startsWith('/') ? safeNext : `/${safeNext}`;
      }
      return routeForRole(r);
    },
    [safeNext]
  );

  useEffect(() => {
    if (!isSsoReturning || didAutoRedirectRef.current) return;
    if (clerkState.ready && clerkState.user && currentUser) {
      didAutoRedirectRef.current = true;
      navigate(destinationForUser(currentUser, { isNewAccount: !currentUser.onboardingCompleted }), {
        replace: true,
      });
    }
  }, [clerkState.ready, clerkState.user, currentUser, destinationForUser, isSsoReturning, navigate]);

  const isAuthLoading =
    !clerkState.ready ||
    Boolean(oauthProvider) ||
    (isSsoReturning && (!clerkState.user || !currentUser)) ||
    (clerkState.enabled && Boolean(clerkState.user) && !currentUser);

  const resetFormMode = (nextMode) => {
    setMode(nextMode);
    setPendingVerification(null);
    setVerificationCode('');
    setError('');
    setNotice('');
  };

  const handleOAuth = async (strategy) => {
    setError('');
    setNotice('');
    setOauthProvider(strategy);
    const res = await startClerkOAuth(strategy, mode, safeNext);
    if (!res.ok) {
      setOauthProvider('');
      setError(res.message || 'Social sign-in could not be started.');
    }
  };

  const handleVerificationSubmit = async (e) => {
    e.preventDefault();
    if (!pendingVerification) return;
    const code = verificationCode.trim();
    if (!/^\d{4,8}$/.test(code)) {
      setError('Enter the numeric verification code sent to your email.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res =
        pendingVerification.kind === 'signup'
          ? await verifyClerkRegistrationCode(pendingVerification.attempt, code, pendingVerification.meta)
          : await verifyClerkLoginCode(pendingVerification.attempt, code);
      if (!res.ok) {
        setError(res.message || 'Invalid verification code.');
        setSubmitting(false);
        return;
      }
      navigate(
        destinationForUser(res.user, {
          isNewAccount: pendingVerification.kind === 'signup' || !res.user?.onboardingCompleted,
        }),
        { replace: true }
      );
    } catch (err) {
      setError((err && err.message) || 'Verification failed.');
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const cleanPassword = password.trim();
    const cleanName = name.trim();
    const cleanDept = (dept || 'Computer Science').trim();

    const emailErr = validateEmail(cleanEmail, { label: 'Email' });
    if (emailErr) {
      setError(emailErr);
      return;
    }
    if (cleanPassword.length < (clerkState.enabled ? 8 : 4)) {
      setError(
        clerkState.enabled
          ? 'Password must be at least 8 characters.'
          : 'Password must be at least 4 characters.'
      );
      return;
    }
    if (mode === 'register') {
      const nameErr = validateText(cleanName, { minLength: 2, maxLength: 120, label: 'Name' });
      if (nameErr) {
        setError(nameErr);
        return;
      }
      const deptErr = validateText(cleanDept, { minLength: 2, maxLength: 120, label: 'Department' });
      if (deptErr) {
        setError(deptErr);
        return;
      }
    }

    setError('');
    setNotice('');
    setSubmitting(true);

    try {
      if (clerkState.enabled) {
        if (mode === 'register') {
          const res = await registerWithClerk({
            name: cleanName,
            email: cleanEmail,
            password: cleanPassword,
            department: cleanDept,
            role: 'student',
          });
          if (res.needsVerification) {
            setPendingVerification({ kind: 'signup', attempt: res.attempt, meta: res.meta });
            setNotice(res.message || 'Check your inbox for a verification code.');
            setSubmitting(false);
            return;
          }
          if (!res.ok) {
            setError(res.message || 'Could not create your account.');
            setSubmitting(false);
            return;
          }
          navigate(destinationForUser(res.user, { isNewAccount: true }), { replace: true });
          return;
        }

        const res = await loginWithClerk(cleanEmail, cleanPassword);
        if (res.needsSecondFactor) {
          setPendingVerification({ kind: 'signin', attempt: res.attempt });
          setNotice(res.message || 'Check your inbox for a verification code.');
          setSubmitting(false);
          return;
        }
        if (!res.ok) {
          setError(res.message || 'Invalid email or password.');
          setSubmitting(false);
          return;
        }
        navigate(destinationForUser(res.user, { isNewAccount: !res.user?.onboardingCompleted }), { replace: true });
        return;
      }

      if (mode === 'register') {
        const res = await registerWithCredentials({
          name: cleanName,
          email: cleanEmail,
          password: cleanPassword,
          department: cleanDept,
          role,
        });
        if (!res.ok) {
          setError(res.message);
          setSubmitting(false);
          return;
        }
        navigate(destinationForUser(res.user, { isNewAccount: true }), { replace: true });
        return;
      }

      const res = await loginWithCredentials(cleanEmail, cleanPassword);
      if (!res.ok) {
        setError(res.message);
        setSubmitting(false);
        return;
      }
      navigate(destinationForUser(res.user, { isNewAccount: !res.user?.onboardingCompleted }), { replace: true });
    } catch (err) {
      setError((err && err.message) || 'Authentication failed.');
      setSubmitting(false);
    }
  };

  const googleIcon = (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.24-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );

  const microsoftIcon = (
    <svg width="16" height="16" viewBox="0 0 21 21" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );

  const campusIllustration = (
    <svg
      viewBox="0 0 340 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="auth-welcome-illustration"
      aria-hidden="true"
    >
      <ellipse cx="170" cy="212" rx="118" ry="12" fill="rgba(255,255,255,0.22)" />
      <ellipse cx="170" cy="212" rx="92" ry="7" fill="rgba(255,255,255,0.88)" />
      {/* Speech bubble */}
      <rect x="148" y="24" width="38" height="28" rx="6" fill="#FFFFFF" />
      <path d="M161 52L166 59L171 52H161Z" fill="#FFFFFF" />
      <circle cx="160" cy="38" r="2.2" fill="#12679E" />
      <circle cx="167" cy="38" r="2.2" fill="#12679E" />
      <circle cx="174" cy="38" r="2.2" fill="#12679E" />
      {/* Student 1 (left) */}
      <circle cx="96" cy="84" r="9" fill="#F3C6B6" />
      <path d="M88 80C89 74 98 72 103 77C105 80 104 84 102 85C99 81 92 81 88 80Z" fill="#1F2937" />
      <path d="M86 96C88 92 104 92 107 97L112 128L84 128L86 96Z" fill="#1F2937" />
      <path d="M105 98L128 74L133 79L108 108Z" fill="#F3C6B6" />
      <path d="M85 98L76 124L84 126L90 104Z" fill="#F3C6B6" />
      <rect x="75" y="114" width="14" height="17" rx="3" fill="#E5E7EB" />
      <path d="M86 128L79 204H88L96 154L114 204H123L109 128H86Z" fill="#F9FAFB" />
      <rect x="76" y="204" width="13" height="5" rx="2.5" fill="#111827" />
      <rect x="113" y="204" width="13" height="5" rx="2.5" fill="#111827" />
      {/* Student 2 (center) */}
      <circle cx="168" cy="74" r="8.5" fill="#F0BFA8" />
      <path d="M160 72C160 64 173 63 176 70C178 75 174 82 170 82C167 76 163 75 160 72Z" fill="#111827" />
      <path d="M159 86C161 82 175 82 177 87L179 120L157 120L159 86Z" fill="#374151" />
      <path d="M175 88L192 64L197 68L179 95Z" fill="#F0BFA8" />
      <path d="M158 88L149 112L156 115L163 94Z" fill="#F0BFA8" />
      <rect x="143" y="96" width="12" height="14" rx="2" fill="#FDE68A" transform="rotate(-10 143 96)" />
      <path d="M158 120L148 198H157L168 148L177 198H186L178 120H158Z" fill="#FFFFFF" />
      <rect x="145" y="198" width="13" height="5" rx="2.5" fill="#111827" />
      <rect x="176" y="198" width="13" height="5" rx="2.5" fill="#111827" />
      {/* Student 3 (right) */}
      <circle cx="242" cy="80" r="9" fill="#F3C6B6" />
      <path d="M234 77C235 71 247 70 250 76C251 79 249 82 246 82C242 78 238 78 234 77Z" fill="#1F2937" />
      <path d="M231 92C234 88 250 88 253 93L255 128L229 128L231 92Z" fill="#FFFFFF" />
      <path d="M231 94L214 70L219 66L235 88Z" fill="#F3C6B6" />
      <path d="M252 94L261 124L254 126L248 102Z" fill="#F3C6B6" />
      <path d="M230 128L226 204H235L242 152L252 204H261L254 128H230Z" fill="#4B5563" />
      <rect x="223" y="204" width="13" height="5" rx="2.5" fill="#111827" />
      <rect x="250" y="204" width="13" height="5" rx="2.5" fill="#111827" />
    </svg>
  );

  if (isAuthLoading) {
    return (
      <PublicLayout activeKey="auth" mainId="auth-root">
        <section className="auth-section">
          <div className="auth-shell">
            <div className="auth-card auth-loading-card" role="status" aria-live="polite">
              <span className="auth-spinner" aria-hidden="true" />
              <p className="auth-loading-title">
                {oauthProvider || isSsoReturning ? 'Completing sign-in...' : 'Loading account...'}
              </p>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                Please wait while we verify your session and redirect you.
              </p>
            </div>
          </div>
        </section>
      </PublicLayout>
    );
  }

  if (clerkState.enabled && clerkState.user) {
    const activeUser = currentUser || state.currentUser;
    const needsOnboarding = Boolean(activeUser && activeUser.role !== 'admin' && !activeUser.onboardingCompleted);
    const target = needsOnboarding
      ? safeNext
        ? `${ROUTES.onboarding}?next=${encodeURIComponent(safeNext)}`
        : ROUTES.onboarding
      : routeForRole((activeUser && activeUser.role) || 'student');

    return (
      <PublicLayout activeKey="auth" mainId="auth-root">
        <section className="auth-section">
          <div className="auth-shell">
            <div className="auth-header">
              <h1 className="auth-title">Your Account</h1>
              <p className="auth-subtitle">Manage your profile or continue to your workspace.</p>
            </div>
            <div className="auth-card">
              <div className="auth-session-head">
                <div style={{ minWidth: 0 }}>
                  <p className="kicker" style={{ margin: '0 0 0.25rem' }}>
                    Active Session
                  </p>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>
                    {clerkState.user.fullName ||
                      clerkState.user.username ||
                      (state.currentUser && state.currentUser.name) ||
                      'DBU User'}
                  </h2>
                  <p
                    className="mono text-muted"
                    style={{
                      marginTop: '0.125rem',
                      fontSize: '0.875rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {(clerkState.user.primaryEmailAddress && clerkState.user.primaryEmailAddress.emailAddress) ||
                      (state.currentUser && state.currentUser.email) ||
                      ''}
                  </p>
                </div>
                <div className="auth-clerk-profile-slot" ref={clerkUserBtnRef} title="Manage account or sign out" />
              </div>

              <div className="auth-actions">
                <Link to={target} className="btn btn-gold btn-full" style={{ padding: '0.75rem' }}>
                  <span>{needsOnboarding ? 'Complete Onboarding' : 'Open Dashboard'}</span>
                  <Icon name="ArrowRight" size={16} />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </PublicLayout>
    );
  }

  if (!clerkState.enabled && isAuthenticated && currentUser) {
    return (
      <PublicLayout activeKey="auth" mainId="auth-root">
        <section className="auth-section">
          <div className="auth-shell">
            <div className="auth-header">
              <h1 className="auth-title">Your Account</h1>
              <p className="auth-subtitle">Manage your profile or continue to your workspace.</p>
            </div>
            <div className="auth-card">
              <div className="auth-session-head">
                <div style={{ minWidth: 0 }}>
                  <p className="kicker" style={{ margin: '0 0 0.25rem' }}>
                    {currentUser.role === 'admin'
                      ? 'Administrator'
                      : currentUser.role === 'organizer' || currentUser.role === 'vendor'
                        ? 'Vendor / Organizer'
                        : 'Student'}
                  </p>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>{currentUser.name}</h2>
                  <p
                    className="mono text-muted"
                    style={{
                      marginTop: '0.125rem',
                      fontSize: '0.875rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {currentUser.email}
                  </p>
                </div>
              </div>
              <div className="auth-actions">
                <Link
                  to={
                    currentUser.role !== 'admin' && !currentUser.onboardingCompleted
                      ? safeNext
                        ? `${ROUTES.onboarding}?next=${encodeURIComponent(safeNext)}`
                        : ROUTES.onboarding
                      : destinationForUser(currentUser)
                  }
                  className="btn btn-gold"
                  style={{ flex: 1 }}
                >
                  <span>
                    {currentUser.role !== 'admin' && !currentUser.onboardingCompleted
                      ? 'Complete Onboarding'
                      : 'Open Dashboard'}
                  </span>
                  <Icon name="ArrowRight" size={16} />
                </Link>
                <button type="button" id="local-signout-btn" className="btn btn-outline" onClick={signOut}>
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout activeKey="auth" mainId="auth-root">
      <section className="auth-section auth-split-section">
        <div className="auth-split-card">
          <div className="auth-split-left">
            {pendingVerification ? (
              <div className="auth-split-form-wrap">
                <h1 className="auth-split-title">Verify Email</h1>
                <p className="auth-split-subtitle">
                  Enter the verification code sent to <strong>{email.trim()}</strong>
                </p>

                <form className="auth-form" onSubmit={handleVerificationSubmit} style={{ marginTop: '1.75rem' }}>
                  <div className="auth-underline-field">
                    <label htmlFor="auth-verify-code" className="sr-only">
                      Verification Code
                    </label>
                    <input
                      id="auth-verify-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      className="auth-underline-input"
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value)}
                      placeholder="Enter 6-digit code"
                    />
                  </div>

                  {notice ? (
                    <p role="status" className="status-box" style={{ marginTop: 0 }}>
                      {notice}
                    </p>
                  ) : null}
                  {error ? (
                    <p role="alert" className="status-box error" style={{ marginTop: 0 }}>
                      {error}
                    </p>
                  ) : null}

                  <button type="submit" className="btn btn-gold auth-split-submit" disabled={submitting}>
                    {submitting ? (
                      <>
                        <span className="auth-spinner auth-spinner-sm" aria-hidden="true" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <span>Verify &amp; Continue</span>
                    )}
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline auth-split-submit"
                    onClick={() => {
                      setPendingVerification(null);
                      setVerificationCode('');
                      setError('');
                      setNotice('');
                    }}
                  >
                    Back
                  </button>
                </form>
              </div>
            ) : (
              <div className="auth-split-form-wrap">
                <h1 className="auth-split-title">{mode === 'signin' ? 'Login' : 'Sign Up'}</h1>
                <p className="auth-split-subtitle">
                  {mode === 'signin'
                    ? 'Enter your account details'
                    : 'Create your UniConnect DBU account'}
                </p>

                {!clerkState.enabled && mode === 'register' ? (
                  <div className="auth-role-grid" style={{ marginTop: '1.25rem' }}>
                    <button
                      type="button"
                      id="role-student"
                      className={`venue-list-btn ${role === 'student' ? 'active' : ''}`}
                      style={{ justifyContent: 'center', gap: '0.5rem', fontSize: '0.875rem', padding: '0.55rem' }}
                      onClick={() => {
                        setRole('student');
                        setError('');
                      }}
                    >
                      <Icon name="UserCheck" size={14} />
                      <span>Student</span>
                    </button>
                    <button
                      type="button"
                      id="role-organizer"
                      className={`venue-list-btn ${role === 'organizer' ? 'active' : ''}`}
                      style={{ justifyContent: 'center', gap: '0.5rem', fontSize: '0.875rem', padding: '0.55rem' }}
                      onClick={() => {
                        setRole('organizer');
                        setError('');
                      }}
                    >
                      <Icon name="Building2" size={14} />
                      <span>Organizer / Vendor</span>
                    </button>
                  </div>
                ) : null}

                <form id="auth-form" className="auth-split-form" onSubmit={handleSubmit}>
                  {mode === 'register' ? (
                    <div className="auth-split-row-2">
                      <div className="auth-underline-field">
                        <label htmlFor="auth-name" className="sr-only">
                          {!clerkState.enabled && role === 'organizer' ? 'Organization / Vendor Name' : 'Full Name'}
                        </label>
                        <input
                          id="auth-name"
                          className="auth-underline-input"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={!clerkState.enabled && role === 'organizer' ? 'Organization Name' : 'Full Name'}
                        />
                      </div>
                      <div className="auth-underline-field">
                        <label htmlFor="auth-dept" className="sr-only">
                          Department
                        </label>
                        <input
                          id="auth-dept"
                          className="auth-underline-input"
                          value={dept}
                          onChange={(e) => setDept(e.target.value)}
                          placeholder="Department"
                        />
                      </div>
                    </div>
                  ) : null}

                  <div className="auth-underline-field">
                    <label htmlFor="auth-email" className="sr-only">
                      Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      className="auth-underline-input"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email"
                      autoComplete="email"
                    />
                  </div>

                  <div className="auth-underline-field auth-password-wrap">
                    <label htmlFor="auth-password" className="sr-only">
                      Password
                    </label>
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      className="auth-underline-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    />
                    <button
                      type="button"
                      className="auth-eye-btn"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      <Icon name={showPassword ? 'EyeOff' : 'Eye'} size={16} />
                    </button>
                  </div>

                  {notice ? (
                    <p role="status" className="status-box" style={{ marginTop: 0 }}>
                      {notice}
                    </p>
                  ) : null}
                  {error ? (
                    <p role="alert" className="status-box error" style={{ marginTop: 0 }}>
                      {error}
                    </p>
                  ) : null}

                  <button type="submit" className="btn btn-gold auth-split-submit" disabled={submitting}>
                    {submitting ? (
                      <>
                        <span className="auth-spinner auth-spinner-sm" aria-hidden="true" />
                        <span>{mode === 'signin' ? 'Logging in...' : 'Creating account...'}</span>
                      </>
                    ) : (
                      <span>{mode === 'signin' ? 'Login' : 'Sign Up'}</span>
                    )}
                  </button>
                </form>

                {clerkState.enabled ? (
                  <>
                    <div className="auth-divider" style={{ margin: '1.25rem 0 1rem' }}>
                      <span className="auth-divider-line" />
                      <span>or continue with</span>
                      <span className="auth-divider-line" />
                    </div>

                    <div className="auth-oauth-grid">
                      <button
                        type="button"
                        id="clerk-oauth-google"
                        className="btn btn-outline auth-oauth-btn"
                        disabled={submitting}
                        onClick={() => handleOAuth('oauth_google')}
                      >
                        {googleIcon}
                        <span>Google</span>
                      </button>
                      <button
                        type="button"
                        id="clerk-oauth-microsoft"
                        className="btn btn-outline auth-oauth-btn"
                        disabled={submitting}
                        onClick={() => handleOAuth('oauth_microsoft')}
                      >
                        {microsoftIcon}
                        <span>Microsoft</span>
                      </button>
                    </div>
                  </>
                ) : null}

                <p className="auth-split-switch">
                  {mode === 'signin' ? (
                    <>
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        id="tab-register"
                        className="auth-split-switch-btn"
                        onClick={() => resetFormMode('register')}
                      >
                        Sign Up
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        id="tab-signin"
                        className="auth-split-switch-btn"
                        onClick={() => resetFormMode('signin')}
                      >
                        Login
                      </button>
                    </>
                  )}
                </p>
              </div>
            )}
          </div>

          <div className="auth-split-right">
            <div className="auth-welcome-inner">
              {campusIllustration}
              <h2 className="auth-welcome-title">
                <strong>Welcome</strong> to UniConnect
              </h2>
              <p className="auth-welcome-subtitle">
                {mode === 'signin'
                  ? 'Login to access your DBU campus account'
                  : 'Create an account to explore DBU events & passes'}
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
