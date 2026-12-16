import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import EventHubData from '../data/eventHubData.js';
import { ROUTES, routeForRole } from '../config/routes.js';
import { mountAuthWidget, mountUserButton } from '../services/clerkAuth.js';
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
    signInAsDefaultUser,
    signOut,
    syncClerkRole,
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
  const [error, setError] = useState('');

  const clerkAuthSlotRef = useRef(null);
  const clerkUserBtnRef = useRef(null);

  const nextParam = params.get('next') || '';
  const safeNext = nextParam && !/^https?:|\/\//i.test(nextParam) ? nextParam : '';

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
  }, [role]);

  useEffect(() => {
    if (clerkState.enabled && clerkState.user && clerkUserBtnRef.current) {
      mountUserButton(clerkUserBtnRef.current);
    } else if (clerkState.enabled && !clerkState.user && clerkAuthSlotRef.current) {
      mountAuthWidget(clerkAuthSlotRef.current, mode);
    }
  }, [clerkState.enabled, clerkState.user, mode]);

  const destinationForUser = (user) => {
    const r = user && user.role;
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
  };

  const heading =
    clerkState.user || isAuthenticated
      ? 'Your Account'
      : mode === 'register'
        ? 'Create Account'
        : 'Sign In';

  const subheading =
    clerkState.user || isAuthenticated
      ? 'Manage your active session or open your workspace.'
      : safeNext
        ? mode === 'register'
          ? 'Create your DBU account to continue.'
          : 'Sign in with your DBU account to continue.'
        : 'UniConnect DBU · Debre Birhan University';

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
    if (cleanPassword.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }
    if (mode === 'register') {
      if (cleanName.length < 2) {
        setError('Enter your full name or organization name.');
        return;
      }
      const res = await registerWithCredentials({
        name: cleanName,
        email: cleanEmail,
        password: cleanPassword,
        department: cleanDept,
        role,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      navigate(destinationForUser(res.user));
      return;
    }

    const res = await loginWithCredentials(cleanEmail, cleanPassword);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    navigate(destinationForUser(res.user));
  };

  const defaultList = EventHubData.DEFAULT_USERS || [];

  return (
    <PublicLayout activeKey="auth" mainId="auth-root">
      <section className="auth-section">
        <div className="auth-shell">
          <div className="auth-header">
            <h1 className="auth-title">{heading}</h1>
            <p className="auth-subtitle">{subheading}</p>
          </div>

          {clerkState.enabled && clerkState.user ? (
            <div className="auth-card">
              <div className="auth-session-head">
                <div style={{ minWidth: 0 }}>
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
                <div ref={clerkUserBtnRef}></div>
              </div>

              <div style={{ marginTop: '1.25rem' }}>
                <p className="auth-field-label">Portal</p>
                <div className="auth-role-grid-3">
                  {[
                    { id: 'student', label: 'User', icon: 'UserCheck' },
                    { id: 'organizer', label: 'Vendor', icon: 'Building2' },
                    { id: 'admin', label: 'Admin', icon: 'ShieldCheck' },
                  ].map((r) => {
                    const clerkRole = (state.currentUser && state.currentUser.role) || 'student';
                    return (
                      <button
                        key={r.id}
                        type="button"
                        className={`venue-list-btn ${clerkRole === r.id ? 'active' : ''}`}
                        style={{ justifyContent: 'center', gap: '0.375rem', fontSize: '0.875rem', padding: '0.625rem' }}
                        onClick={async () => {
                          await syncClerkRole(r.id);
                          navigate(routeForRole(r.id));
                        }}
                      >
                        <Icon name={r.icon} size={14} />
                        <span>{r.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="auth-actions">
                <Link
                  to={routeForRole((state.currentUser && state.currentUser.role) || 'student')}
                  className="btn btn-gold"
                  style={{ flex: 1 }}
                >
                  <span>Open Dashboard</span>
                  <Icon name="ArrowRight" size={16} />
                </Link>
                <button type="button" id="clerk-signout-btn" className="btn btn-outline" onClick={signOut}>
                  Sign Out
                </button>
              </div>
            </div>
          ) : isAuthenticated && currentUser ? (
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
                <Link to={destinationForUser(currentUser)} className="btn btn-gold" style={{ flex: 1 }}>
                  <span>Open Dashboard</span>
                  <Icon name="ArrowRight" size={16} />
                </Link>
                <button type="button" id="local-signout-btn" className="btn btn-outline" onClick={signOut}>
                  Sign Out
                </button>
              </div>
            </div>
          ) : clerkState.enabled ? (
            <div className="auth-card">
              <div className="segmented auth-tabs">
                <button
                  type="button"
                  id="tab-signin"
                  className={`segmented-btn ${mode === 'signin' ? 'active' : ''}`}
                  onClick={() => {
                    setMode('signin');
                    setError('');
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  id="tab-register"
                  className={`segmented-btn ${mode === 'register' ? 'active' : ''}`}
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                >
                  Create Account
                </button>
              </div>
              <div id="clerk-auth-mount" ref={clerkAuthSlotRef} className="auth-clerk-slot">
                <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                  Loading...
                </p>
              </div>
            </div>
          ) : (
            <div className="auth-card">
              <div className="segmented auth-tabs">
                <button
                  type="button"
                  id="tab-signin"
                  className={`segmented-btn ${mode === 'signin' ? 'active' : ''}`}
                  onClick={() => {
                    setMode('signin');
                    setError('');
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  id="tab-register"
                  className={`segmented-btn ${mode === 'register' ? 'active' : ''}`}
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                >
                  Create Account
                </button>
              </div>

              {mode === 'register' ? (
                <div className="auth-role-grid" style={{ marginBottom: '1rem' }}>
                  <button
                    type="button"
                    id="role-student"
                    className={`venue-list-btn ${role === 'student' ? 'active' : ''}`}
                    style={{ justifyContent: 'center', gap: '0.5rem', fontSize: '0.875rem', padding: '0.625rem' }}
                    onClick={() => setRole('student')}
                  >
                    <Icon name="UserCheck" size={14} />
                    <span>Student / User</span>
                  </button>
                  <button
                    type="button"
                    id="role-organizer"
                    className={`venue-list-btn ${role === 'organizer' ? 'active' : ''}`}
                    style={{ justifyContent: 'center', gap: '0.5rem', fontSize: '0.875rem', padding: '0.625rem' }}
                    onClick={() => setRole('organizer')}
                  >
                    <Icon name="Building2" size={14} />
                    <span>Vendor / Club</span>
                  </button>
                </div>
              ) : null}

              <form id="auth-form" className="auth-form" onSubmit={handleSubmit}>
                {mode === 'register' ? (
                  <div className="grid-2" style={{ gap: '0.75rem' }}>
                    <div>
                      <label htmlFor="auth-name" className="auth-field-label">
                        {role === 'organizer' ? 'Organization / Vendor Name' : 'Full Name'}
                      </label>
                      <input
                        id="auth-name"
                        className="input"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={role === 'organizer' ? 'DBU ICT Club' : 'Abebe Kebede'}
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-dept" className="auth-field-label">
                        Department / Category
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
                    placeholder="abebe.kebede@dbu.edu.et"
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
                    placeholder="Enter your password"
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  />
                </div>

                {error ? (
                  <p role="alert" className="status-box error" style={{ marginTop: 0 }}>
                    {error}
                  </p>
                ) : null}

                <button type="submit" className="btn btn-gold btn-full" style={{ padding: '0.75rem' }}>
                  <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
                  <Icon name="ArrowRight" size={16} />
                </button>
              </form>
            </div>
          )}

          {!clerkState.user && !isAuthenticated ? (
            <div className="auth-default-card">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                  marginBottom: '0.75rem',
                }}
              >
                <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--ink)' }}>
                  Test Accounts (Password: <span className="mono">1212</span>)
                </span>
              </div>
              <div>
                {defaultList.map((u) => {
                  const roleTag = u.role === 'admin' ? 'Admin' : u.role === 'organizer' ? 'Vendor' : 'Student';
                  return (
                    <div key={u.id} className="auth-default-row">
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--ink)' }}>
                          {roleTag} · {u.name}
                        </p>
                        <p
                          className="mono text-muted"
                          style={{ fontSize: '0.8125rem', overflow: 'hidden', textOverflow: 'ellipsis' }}
                        >
                          {u.email} · {u.password}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        onClick={() => {
                          const user = signInAsDefaultUser(u.id);
                          if (user) navigate(destinationForUser(user));
                        }}
                      >
                        Sign In
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </PublicLayout>
  );
}

