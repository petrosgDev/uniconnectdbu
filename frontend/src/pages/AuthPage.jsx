import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES, routeForRole } from '../config/routes.js';
import { isClerkCallbackUrl, mountUserButton } from '../services/clerkAuth.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import PublicLayout from '../components/layout/PublicLayout.jsx';
import Icon from '../components/common/Icon.jsx';

export default function AuthPage() {
  useDocumentTitle(
    'Sign In / Register — UniConnect DBU',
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

  const heading = isAuthLoading
    ? 'Signing You In'
    : clerkState.user || isAuthenticated
      ? 'Your Account'
      : pendingVerification
        ? 'Verify Your Email'
        : mode === 'register'
          ? 'Create Account'
          : 'Sign In';

  const subheading = isAuthLoading
    ? 'Preparing your UniConnect DBU session...'
    : clerkState.user || isAuthenticated
      ? 'Manage your profile or continue to your workspace.'
      : pendingVerification
        ? `Enter the verification code sent to ${email.trim()}`
        : safeNext
          ? mode === 'register'
            ? 'Create your DBU account to continue.'
            : 'Sign in with your DBU account to continue.'
          : 'UniConnect DBU · Debre Birhan University';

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
    if (code.length < 4) {
      setError('Enter the verification code sent to your email.');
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

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter a valid email address.');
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
    if (mode === 'register' && cleanName.length < 2) {
      setError('Enter your full name or organization name.');
      return;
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

  return (
    <PublicLayout activeKey="auth" mainId="auth-root">
      <section className="auth-section">
        <div className="auth-shell">
          <div className="auth-header">
            <h1 className="auth-title">{heading}</h1>
            <p className="auth-subtitle">{subheading}</p>
          </div>

          {isAuthLoading ? (
            <div className="auth-card auth-loading-card" role="status" aria-live="polite">
              <span className="auth-spinner" aria-hidden="true" />
              <p className="auth-loading-title">
                {oauthProvider || isSsoReturning ? 'Completing sign-in...' : 'Loading account...'}
              </p>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                Please wait while we verify your session and redirect you.
              </p>
            </div>
          ) : clerkState.enabled && clerkState.user ? (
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
                {(() => {
                  const activeUser = currentUser || state.currentUser;
                  const needsOnboarding = Boolean(activeUser && activeUser.role !== 'admin' && !activeUser.onboardingCompleted);
                  const target = needsOnboarding
                    ? safeNext
                      ? `${ROUTES.onboarding}?next=${encodeURIComponent(safeNext)}`
                      : ROUTES.onboarding
                    : routeForRole((activeUser && activeUser.role) || 'student');
                  return (
                    <Link to={target} className="btn btn-gold btn-full" style={{ padding: '0.75rem' }}>
                      <span>{needsOnboarding ? 'Complete Onboarding' : 'Open Dashboard'}</span>
                      <Icon name="ArrowRight" size={16} />
                    </Link>
                  );
                })()}
              </div>
            </div>
          ) : !clerkState.enabled && isAuthenticated && currentUser ? (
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
          ) : pendingVerification ? (
            <div className="auth-card">
              <form className="auth-form" onSubmit={handleVerificationSubmit}>
                <div>
                  <label htmlFor="auth-verify-code" className="auth-field-label">
                    Verification Code
                  </label>
                  <input
                    id="auth-verify-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    className="input"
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

                <button
                  type="submit"
                  className="btn btn-gold btn-full"
                  disabled={submitting}
                  style={{ padding: '0.75rem' }}
                >
                  {submitting ? (
                    <>
                      <span className="auth-spinner auth-spinner-sm" aria-hidden="true" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <span>Verify &amp; Continue</span>
                      <Icon name="ArrowRight" size={16} />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn btn-outline btn-full"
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
            <div className="auth-card">
              <div className="segmented auth-tabs">
                <button
                  type="button"
                  id="tab-signin"
                  className={`segmented-btn ${mode === 'signin' ? 'active' : ''}`}
                  onClick={() => resetFormMode('signin')}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  id="tab-register"
                  className={`segmented-btn ${mode === 'register' ? 'active' : ''}`}
                  onClick={() => resetFormMode('register')}
                >
                  Create Account
                </button>
              </div>

              {clerkState.enabled ? (
                <>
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

                  <div className="auth-divider">
                    <span className="auth-divider-line" />
                    <span>or continue with email</span>
                    <span className="auth-divider-line" />
                  </div>
                </>
              ) : (
                <div className="auth-role-grid" style={{ marginBottom: '1rem' }}>
                  <button
                    type="button"
                    id="role-student"
                    className={`venue-list-btn ${role === 'student' ? 'active' : ''}`}
                    style={{ justifyContent: 'center', gap: '0.5rem', fontSize: '0.875rem', padding: '0.625rem' }}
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
                    style={{ justifyContent: 'center', gap: '0.5rem', fontSize: '0.875rem', padding: '0.625rem' }}
                    onClick={() => {
                      setRole('organizer');
                      setError('');
                    }}
                  >
                    <Icon name="Building2" size={14} />
                    <span>Organizer / Vendor</span>
                  </button>
                </div>
              )}

              <form id="auth-form" className="auth-form" onSubmit={handleSubmit}>
                {mode === 'register' ? (
                  <div className="grid-2" style={{ gap: '0.75rem' }}>
                    <div>
                      <label htmlFor="auth-name" className="auth-field-label">
                        {!clerkState.enabled && role === 'organizer' ? 'Organization / Vendor Name' : 'Full Name'}
                      </label>
                      <input
                        id="auth-name"
                        className="input"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={!clerkState.enabled && role === 'organizer' ? 'DBU ICT Club' : 'Abebe Bikila'}
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-dept" className="auth-field-label">
                        {!clerkState.enabled && role === 'organizer' ? 'Department / Category' : 'Department'}
                      </label>
                      <input
                        id="auth-dept"
                        className="input"
                        value={dept}
                        onChange={(e) => setDept(e.target.value)}
                      />
                    </div>
                  </div>
                ) : null}

                <div>
                  <label htmlFor="auth-email" className="auth-field-label">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    className="input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@dbu.edu.et"
                    autoComplete="email"
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className="auth-field-label">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    className="input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={clerkState.enabled ? 'At least 8 characters' : 'Enter your password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  />
                </div>

                {error ? (
                  <p role="alert" className="status-box error" style={{ marginTop: 0 }}>
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  className="btn btn-gold btn-full"
                  disabled={submitting}
                  style={{ padding: '0.75rem' }}
                >
                  {submitting ? (
                    <>
                      <span className="auth-spinner auth-spinner-sm" aria-hidden="true" />
                      <span>{mode === 'signin' ? 'Signing in...' : 'Creating account...'}</span>
                    </>
                  ) : (
                    <>
                      <span>{mode === 'signin' ? 'Continue' : 'Create Account'}</span>
                      <Icon name="ArrowRight" size={16} />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
