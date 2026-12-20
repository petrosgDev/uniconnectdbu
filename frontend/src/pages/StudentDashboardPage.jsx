import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import EventHubData from '../data/eventHubData.js';
import ConfirmModal from '../components/common/ConfirmModal.jsx';
import { ROUTES } from '../config/routes.js';
import {
  computeAvailableSeats,
  filterAndSortEvents,
  filterVendorProfiles,
  findVendorProfile,
  formatEventDate,
  getAllVendorProfiles,
  getFollowedSocialPosts,
  getFollowedVendorProfiles,
  getUserInitials,
  normalizeImagePath,
  slugifyVendorName,
  uploadImage,
  verifyCertificateCode,
} from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import { UNIVERSITY_ORGANIZATION_GROUPS } from '../data/universityOrganizations.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import KpiCard from '../components/common/KpiCard.jsx';
import CustomSelect from '../components/common/CustomSelect.jsx';
import Icon from '../components/common/Icon.jsx';
import Modal from '../components/common/Modal.jsx';
import QrCodeSvg from '../components/common/QrCodeSvg.jsx';
import EventRatingBadge from '../components/events/EventRatingBadge.jsx';
import RegistrationModal from '../components/events/RegistrationModal.jsx';
import PassInspectorModal from '../components/tickets/PassInspectorModal.jsx';
import SocialPostCard from '../components/social/SocialPostCard.jsx';
import { copyTextToClipboard, downloadQrCodeSvg } from '../components/tickets/passUtils.js';

export function buildStudentNav(activeKey, { unreadCount = 0, followingCount = 0, favoritesCount = 0 } = {}) {
  const homeActive = ['overview', 'registered', 'history', 'feedback', 'settings'].includes(activeKey);
  return [
    { section: 'overview', label: 'Home Feed', shortLabel: 'Home', icon: 'Home', active: homeActive, hrefFallback: ROUTES.studentSection('overview') },
    { href: ROUTES.tickets, label: 'My QR Passes', shortLabel: 'QR', icon: 'Ticket', active: activeKey === 'tickets' },
    { href: ROUTES.certificates, label: 'Certificates', shortLabel: 'Certs', icon: 'Award', active: activeKey === 'certificates' },
    { section: 'explore', label: 'Discover Events', shortLabel: 'Events', icon: 'Search', active: activeKey === 'explore', hrefFallback: ROUTES.studentSection('explore') },
    {
      section: 'favorites',
      label: 'Favorites',
      shortLabel: 'Saved',
      icon: 'Heart',
      badge: favoritesCount > 0 ? favoritesCount : '',
      active: activeKey === 'favorites',
      hrefFallback: ROUTES.studentSection('favorites'),
    },
    {
      section: 'posts',
      label: 'Posts',
      shortLabel: 'Posts',
      icon: 'FileText',
      active: activeKey === 'posts',
      hrefFallback: ROUTES.studentSection('posts'),
    },
    {
      section: 'notifications',
      label: 'Notifications',
      shortLabel: 'Alerts',
      icon: 'Bell',
      badge: unreadCount > 0 ? unreadCount : '',
      active: activeKey === 'notifications',
      hrefFallback: ROUTES.studentSection('notifications'),
    },
    { section: 'profile', label: 'My Profile', shortLabel: 'Profile', icon: 'User', active: activeKey === 'profile', hrefFallback: ROUTES.studentSection('profile') },
  ];
}

const PROFILE_INTERESTS = [
  ['technology-innovation', 'Technology and Innovation'],
  ['programming', 'Programming'],
  ['artificial-intelligence', 'Artificial Intelligence'],
  ['entrepreneurship', 'Entrepreneurship'],
  ['business', 'Business'],
  ['science-research', 'Science and Research'],
  ['sports', 'Sports'],
  ['arts-culture', 'Arts and Culture'],
  ['education', 'Education'],
  ['leadership', 'Leadership'],
  ['community-development', 'Community Development'],
  ['competitions', 'Competitions'],
];

const PROFILE_EVENT_PREFERENCES = [
  ['academic', 'Academic events'],
  ['workshops-seminars', 'Workshops and seminars'],
  ['conferences', 'Conferences'],
  ['competitions-hackathons', 'Competitions and hackathons'],
  ['cultural', 'Cultural events'],
  ['sports-events', 'Sports events'],
  ['club-activities', 'Club activities'],
  ['career-entrepreneurship', 'Career and entrepreneurship'],
];

const PROFILE_POST_PREFERENCES = [
  ['organization-announcements', 'Organization announcements'],
  ['event-highlights', 'Event highlights and recaps'],
  ['academic-research', 'Academic and research updates'],
  ['student-projects', 'Student projects and showcases'],
  ['career-opportunities', 'Career and volunteer opportunities'],
  ['campus-community', 'Campus community stories'],
];

const PROFILE_NOTIFICATION_PREFERENCES = [
  ['event-announcements', 'Event announcements'],
  ['upcoming-event-reminders', 'Upcoming event reminders'],
  ['organization-updates', 'Organization updates'],
  ['new-posts', 'New posts'],
  ['registration-confirmations', 'Registration confirmations'],
  ['certificates-ticket-updates', 'Certificates and ticket updates'],
];

function StarPicker({ fieldKey, label, value, onChange }) {
  return (
    <div className="fb-rating-group">
      <div className="fb-rating-head">
        <span className="fb-rating-label">{label}</span>
        <span className="mono fb-rating-score">{value} / 5</span>
      </div>
      <div className="fb-star-row" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className={`fb-star-btn ${n <= value ? 'is-filled' : ''}`}
            aria-label={`${label} ${n} out of 5`}
            aria-checked={n === value}
            role="radio"
            onClick={() => onChange(fieldKey, n)}
          >
            <Icon name="Star" size={18} />
          </button>
        ))}
      </div>
    </div>
  );
}

function StaticStars({ count }) {
  const n = Math.max(0, Math.min(5, Number(count) || 0));
  return (
    <span className="fb-static-stars" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`fb-static-star ${i <= n ? 'is-filled' : ''}`}>
          <Icon name="Star" size={14} />
        </span>
      ))}
    </span>
  );
}

export default function StudentDashboardPage() {
  useDocumentTitle(
    'Student Portal — UniConnect DBU',
    'Track your DBU event registrations, attendance history, QR tickets, and verified digital certificates.'
  );

  const {
    state,
    currentUser,
    metrics,
    registerForEvent,
    joinWaitlist,
    markNotificationsRead,
    submitStudentFeedback,
    cancelTicket,
    toggleFollowVendor,
    toggleLikeVendorPost,
    toggleFavorite,
    updateProfile,
    saveOnboardingProgress,
    resetDemoData,
    signOut,
  } = useEventHub();

  const navigate = useNavigate();

  const location = useLocation();
  const params = useMemo(() => new URLSearchParams(location.search || ''), [location.search]);
  const [section, setSection] = useState(params.get('section') || 'overview');

  useEffect(() => {
    const sec = params.get('section');
    if (sec) setSection(sec);
  }, [params]);

  const [exploreSearch, setExploreSearch] = useState('');
  const [exploreCat, setExploreCat] = useState('All');
  const [exploreZone, setExploreZone] = useState('All');
  const [savedMsg, setSavedMsg] = useState('');
  const [statusTone, setStatusTone] = useState('success');
  const [certVerifyInput, setCertVerifyInput] = useState('');
  const [certVerifyResult, setCertVerifyResult] = useState(null);
  const [pwResetMsg, setPwResetMsg] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [nextPassIdx, setNextPassIdx] = useState(0);

  const [fbDrafts, setFbDrafts] = useState({});
  const [favTab, setFavTab] = useState('events');

  const [regModalEvent, setRegModalEvent] = useState(null);
  const [inspectTicketId, setInspectTicketId] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);

  const user = currentUser || { name: 'Student', email: '', department: 'Computer Science' };
  const [profileForm, setProfileForm] = useState({
    name: user.name || '',
    username: user.username || '',
    bio: user.bio || '',
    gender: user.gender || '',
    avatarUrl: user.avatarUrl || '',
    studentIdNumber: user.studentIdNumber || 'DBU/1408/16',
    college: user.college || 'College of Computing',
    department: user.department || 'Computer Science',
    yearLevel: user.yearLevel || '3rd Year',
    campus: user.campus || '',
    phone: user.phone || '',
    interests: user.interests || [],
    eventPreferences: user.eventPreferences || [],
    followedOrganizations: user.followedOrganizations || [],
    postPreferences: user.postPreferences || [],
    notificationPreferences: user.notificationPreferences || [],
  });

  useEffect(() => {
    if (currentUser) {
      setProfileForm({
        name: currentUser.name || '',
        username: currentUser.username || '',
        bio: currentUser.bio || '',
        gender: currentUser.gender || '',
        avatarUrl: currentUser.avatarUrl || '',
        studentIdNumber: currentUser.studentIdNumber || 'DBU/1408/16',
        college: currentUser.college || 'College of Computing',
        department: currentUser.department || 'Computer Science',
        yearLevel: currentUser.yearLevel || '3rd Year',
        campus: currentUser.campus || '',
        phone: currentUser.phone || '',
        interests: Array.isArray(currentUser.interests) ? currentUser.interests : [],
        eventPreferences: Array.isArray(currentUser.eventPreferences) ? currentUser.eventPreferences : [],
        followedOrganizations: Array.isArray(currentUser.followedOrganizations) ? currentUser.followedOrganizations : [],
        postPreferences: Array.isArray(currentUser.postPreferences) ? currentUser.postPreferences : [],
        notificationPreferences: Array.isArray(currentUser.notificationPreferences) ? currentUser.notificationPreferences : [],
      });
    }
  }, [currentUser]);

  const profileOrganizations = useMemo(
    () => getAllVendorProfiles(state).map((organization) => ({
      id: organization.slug || slugifyVendorName(organization.organizationName),
      name: organization.organizationName,
      campus: organization.campus,
    })),
    [state]
  );

  const toggleProfilePreference = (field, value) => {
    setProfileForm((current) => ({
      ...current,
      [field]: current[field].includes(value)
        ? current[field].filter((item) => item !== value)
        : [...current[field], value],
    }));
  };

  const handleProfileAvatarUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 1.3 * 1024 * 1024) {
      setStatusTone('error');
      setSavedMsg('Choose an image smaller than 1.3 MB.');
      event.target.value = '';
      return;
    }
    try {
      const result = await uploadImage(file);
      if (!result.ok || !result.url) throw new Error(result.message || 'Could not upload this profile photo.');
      setProfileForm((current) => ({ ...current, avatarUrl: result.url }));
      setStatusTone('success');
      setSavedMsg('Profile photo uploaded. Save your profile to publish it.');
    } catch (error) {
      setStatusTone('error');
      setSavedMsg(error.message || 'Could not upload this profile photo.');
    }
    event.target.value = '';
  };

  const emailLower = (user.email || '').toLowerCase();
  const allMyTickets = (state.tickets || []).filter((t) => (t.studentEmail || '').toLowerCase() === emailLower);
  const activeTickets = allMyTickets.filter((t) => t.status !== 'cancelled');
  const attendedTickets = allMyTickets.filter((t) => t.status === 'checked_in');
  const approvedEvents = (state.events || []).filter((e) => e.status === 'approved');

  const notifications = [
    ...(state.studentNotifications || []),
    ...(state.vendorAnnouncements || []).map((a) => ({
      id: a.id,
      type: 'announcement',
      title: `${a.title} · ${a.eventTitle}`,
      message: a.message,
      timestamp: a.publishedAt,
      read: Boolean(a.read),
      eventId: a.eventId,
    })),
  ];
  const unreadCount = notifications.filter((n) => !n.read).length;
  const myFeedback = (state.studentFeedback || []).filter((f) => (f.studentEmail || '').toLowerCase() === emailLower);
  const myWaitlist = (state.studentWaitlist || []).filter((w) => (w.studentEmail || '').toLowerCase() === emailLower);

  const allVendorProfiles = useMemo(() => getAllVendorProfiles(state), [state]);
  const followedVendors = useMemo(() => getFollowedVendorProfiles(state), [state]);
  const followedPosts = useMemo(() => getFollowedSocialPosts(state), [state]);

  const attendanceRate = metrics.student.totalRegistered
    ? Math.round((metrics.student.attended / metrics.student.totalRegistered) * 100)
    : 0;

  const favEventsCount = (state.favorites?.events || []).length;
  const favPostsCount = (state.favorites?.posts || []).length;
  const favoritesCount = favEventsCount + favPostsCount;

  const studentNavItems = buildStudentNav(section, {
    unreadCount,
    followingCount: followedVendors.length,
    favoritesCount,
  }).map((item) => ({
    ...item,
    href: item.href || undefined,
  }));

  const handleQuickRegister = (evt) => {
    if (!evt) return;
    setRegModalEvent(evt);
  };

  const renderDiscoveryEventCard = (e) => {
    const seats = computeAvailableSeats(e);
    const isReg = activeTickets.some((t) => t.eventId === e.id);
    const isFavEvent = (state.favorites?.events || []).includes(e.id);
    const priceLabel = e.priceEtb === 0 ? 'Free' : `${e.priceEtb} ETB`;
    const posterVendor = e.organizer ? findVendorProfile(e.organizer, state) : null;
    const posterUrl = ROUTES.vendorProfile((posterVendor && posterVendor.slug) || e.organizer);
    return (
      <article key={e.id} className="event-card" style={{ position: 'relative' }}>
        <button
          type="button"
          onClick={() => toggleFavorite('events', e.id)}
          style={{ position: 'absolute', top: '0.75rem', right: '0.75rem', background: 'var(--card)', border: '1px solid var(--hairline)', borderRadius: '50%', width: '2.25rem', height: '2.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: isFavEvent ? 'var(--gold)' : 'var(--muted)', cursor: 'pointer', zIndex: 3 }}
          title={isFavEvent ? 'Remove from favorites' : 'Save to favorites'}
        >
          <Icon name="Heart" size={16} fill={isFavEvent ? 'currentColor' : 'none'} />
        </button>
        <Link to={ROUTES.eventDetails(e.id)} className="event-card-media">
          <img src={normalizeImagePath(e.image)} alt={e.title} referrerPolicy="no-referrer" loading="lazy" />
          <span className="event-badge-cat">{e.category}</span>
          <span className="event-badge-price">{priceLabel}</span>
        </Link>
        <div className="event-card-body">
          {e.organizer ? (
            <Link to={posterUrl} className="event-poster-row" title={`View ${e.organizer} profile & posts`}>
              <img
                src={normalizeImagePath((posterVendor && posterVendor.avatar) || e.image)}
                alt={e.organizer}
                className="event-poster-avatar"
                referrerPolicy="no-referrer"
                loading="lazy"
              />
              <span className="event-poster-name">{e.organizer}</span>
              {posterVendor && posterVendor.verificationStatus === 'verified' ? (
                <Icon name="CheckCircle2" size={13} className="vendor-verified-ico" />
              ) : null}
            </Link>
          ) : null}
          <div className="event-meta-line">
            <span>{formatEventDate(e.date)}</span>
            <span aria-hidden="true">·</span>
            <span>{seats.availableSeats > 0 ? `${seats.availableSeats} seats left` : 'Full'}</span>
          </div>
          <Link to={ROUTES.eventDetails(e.id)} style={{ marginTop: '0.3rem', display: 'block' }}>
            <h3 className="event-title">{e.title}</h3>
          </Link>
          <p className="event-desc">{e.description}</p>
          <div className="event-card-footer" style={{ marginBottom: '0.875rem' }}>
            <span className="event-card-meta-text">{e.campus || e.venueZone || 'Main Campus'}</span>
            <EventRatingBadge eventId={e.id} />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Link to={ROUTES.eventDetails(e.id)} className="btn btn-outline btn-xs" style={{ flex: 1 }}>
              Details
            </Link>
            {isReg ? (
              <Link to={ROUTES.tickets} className="btn btn-card btn-xs" style={{ flex: 1 }}>
                View Pass
              </Link>
            ) : seats.availableSeats > 0 ? (
              <button type="button" className="btn btn-gold btn-xs" style={{ flex: 1 }} onClick={() => handleQuickRegister(e)}>
                Register
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-outline btn-xs"
                style={{ flex: 1 }}
                onClick={() => {
                  const res = joinWaitlist(e.id);
                  setStatusTone(res.ok ? 'success' : 'error');
                  setSavedMsg(res.message);
                }}
              >
                Waitlist
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const renderOrgCard = (v, isFollowed) => (
    <article key={v.slug} className="following-org-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', background: 'var(--card)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', border: 'none' }}>
      <div className="following-org-top" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
        <Link to={ROUTES.vendorProfile(v.slug)} className="following-org-identity" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', textDecoration: 'none', minWidth: 0, flex: 1 }}>
          <img
            src={normalizeImagePath(v.avatar)}
            alt={v.organizationName}
            className="following-org-avatar"
            style={{ width: '3rem', height: '3rem', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
            referrerPolicy="no-referrer"
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
              <h3 className="following-org-name" style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--ink)' }}>{v.organizationName}</h3>
              {v.verificationStatus === 'verified' ? (
                <Icon name="CheckCircle2" size={14} className="vendor-verified-ico" />
              ) : null}
            </div>
            <p className="following-org-meta" style={{ fontSize: '0.8125rem', color: 'var(--muted)' }}>
              {v.handle} · {v.campus || 'Main Campus'}
            </p>
          </div>
        </Link>
        <button
          type="button"
          className={`btn ${isFollowed ? 'btn-outline' : 'btn-gold'} btn-xs`}
          onClick={() => {
            toggleFollowVendor(v.slug);
            setStatusTone('success');
            setSavedMsg(isFollowed ? `Unfollowed ${v.organizationName}.` : `Now following ${v.organizationName}.`);
          }}
          style={{ borderRadius: '9999px', fontWeight: 600, padding: '0.3rem 0.8rem' }}
        >
          <Icon name={isFollowed ? 'Check' : 'UserPlus'} size={13} />
          <span>{isFollowed ? 'Following' : 'Follow'}</span>
        </button>
      </div>

      {v.tagline || v.description ? (
        <p className="following-org-bio" style={{ fontSize: '0.9rem', color: 'var(--ink-soft)', lineHeight: 1.5, margin: 0 }}>
          {v.tagline || v.description}
        </p>
      ) : null}

      <div className="following-org-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.25rem' }}>
        <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
          <strong>{v.followersDisplay}</strong> followers · <strong>{v.postsCount}</strong> events
        </span>
        <Link to={ROUTES.vendorProfile(v.slug)} className="inline-gold-link" style={{ fontSize: '0.8125rem' }}>
          <span>View Profile</span>
          <Icon name="ArrowRight" size={13} />
        </Link>
      </div>

      {v.coverImage ? (
        <div style={{ margin: '0.25rem -1.25rem -1.25rem -1.25rem', overflow: 'hidden', borderBottomLeftRadius: 'var(--radius-lg)', borderBottomRightRadius: 'var(--radius-lg)' }}>
          <img
            src={normalizeImagePath(v.coverImage)}
            alt={v.organizationName}
            style={{ width: '100%', height: '14rem', objectFit: 'cover', display: 'block' }}
            referrerPolicy="no-referrer"
            loading="lazy"
          />
        </div>
      ) : null}
    </article>
  );

  const kpiBlock = (
    <div className="grid-kpi">
      <KpiCard iconName="Ticket" label="Registered Events" value={metrics.student.totalRegistered} caption="Active campus passes" />
      <KpiCard iconName="Calendar" label="Upcoming" value={metrics.student.upcoming} caption="Awaiting door scan" />
      <KpiCard iconName="Award" label="Certificates" value={metrics.student.certificatesEarned} caption="Verified credentials" />
      <KpiCard iconName="Activity" label="Attendance Rate" value={`${attendanceRate}%`} caption={`${metrics.student.attended} checked in`} />
    </div>
  );

  const subTabsBlock = null;

  const renderSection = () => {
    if (section === 'overview') {
      const firstName = (user.name || 'Student').split(' ')[0];
      const upcomingPasses = activeTickets.filter((t) => t.status === 'valid');
      const passPool = upcomingPasses.length ? upcomingPasses : activeTickets;
      const safeIdx = passPool.length ? nextPassIdx % passPool.length : 0;
      const nextPass = passPool[safeIdx] || null;
      const nextEvent = nextPass ? (state.events || []).find((e) => e.id === nextPass.eventId) : null;

      const catCounts = {};
      activeTickets.forEach((t) => {
        const k = t.eventCategory || 'Campus';
        catCounts[k] = (catCounts[k] || 0) + 1;
      });
      const topCats = Object.entries(catCounts).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const maxCatVal = Math.max(1, ...topCats.map((c) => c[1]));

      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="section-header-row">
            <div>
              <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                STUDENT WORKSPACE
              </p>
              <h1 className="dash-page-title">Welcome back, {firstName}</h1>
              <p className="dash-page-sub">Track your upcoming DBU tickets, certificates, and campus schedule.</p>
            </div>
            <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={() => {
                  setSection('explore');
                  setSavedMsg('');
                }}
              >
                <span>Explore Campus Events</span>
                <Icon name="ArrowRight" size={15} />
              </button>
            </div>
          </div>

          {savedMsg ? (
            <div role="status" className={`status-box ${statusTone}`} style={{ marginTop: 0 }}>
              {savedMsg}
            </div>
          ) : null}

          {(!user.onboardingCompleted || Number(user.profileCompletion || 0) < 100) ? (
            <div
              className="card-surface"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                padding: '1rem 1.15rem',
                border: '1px solid var(--hairline)',
                borderRadius: 'var(--radius-lg)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', minWidth: 0 }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '2.5rem',
                    height: '2.5rem',
                    display: 'grid',
                    placeItems: 'center',
                    flex: '0 0 auto',
                    borderRadius: '0.7rem',
                    background: 'rgba(var(--accent-rgb), 0.1)',
                    color: 'var(--gold)',
                  }}
                >
                  <Icon name="UserCheck" size={18} />
                </span>
                <div>
                  <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>Finish personalizing your profile</p>
                  <p className="text-muted" style={{ marginTop: '0.15rem', fontSize: '0.78rem' }}>
                    {Number(user.profileCompletion || 0)}% complete · Your campus feed gets better with a few details.
                  </p>
                </div>
              </div>
              <Link
                to={user.onboardingCompleted ? `${ROUTES.onboarding}?edit=1` : ROUTES.onboarding}
                className="btn btn-outline btn-sm"
                style={{ flex: '0 0 auto' }}
              >
                Continue setup <Icon name="ArrowRight" size={14} />
              </Link>
            </div>
          ) : null}

          {kpiBlock}
          {subTabsBlock}

          <div className="split-12">
            <div className="col-span-8" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    marginBottom: '0.875rem',
                  }}
                >
                  <h2 style={{ fontSize: '1.125rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="text-gold">
                      <Icon name="Zap" size={17} />
                    </span>
                    <span>Your Next Event QR Pass</span>
                  </h2>
                  {passPool.length > 1 ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                      <button
                        type="button"
                        id="next-pass-prev"
                        className="btn btn-outline btn-xs"
                        aria-label="Previous pass"
                        onClick={() => setNextPassIdx((prev) => (prev - 1 + passPool.length) % passPool.length)}
                      >
                        <Icon name="ArrowLeft" size={13} />
                      </button>
                      <span className="mono text-muted" style={{ fontSize: '0.75rem', padding: '0 0.25rem' }}>
                        {safeIdx + 1} / {passPool.length}
                      </span>
                      <button
                        type="button"
                        id="next-pass-next"
                        className="btn btn-outline btn-xs"
                        aria-label="Next pass"
                        onClick={() => setNextPassIdx((prev) => (prev + 1) % passPool.length)}
                      >
                        <Icon name="ArrowRight" size={13} />
                      </button>
                    </div>
                  ) : null}
                </div>

                {nextPass ? (
                  <article className="next-pass-card">
                    <div className="next-pass-qr">
                      <QrCodeSvg code={nextPass.id} size={132} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span className={`vendor-pill ${nextPass.status === 'checked_in' ? 'verified' : 'pending'}`}>
                          {nextPass.eventCategory} · {nextPass.status === 'checked_in' ? 'Checked In' : 'Confirmed'}
                        </span>
                        <button
                          type="button"
                          className="pass-copy-chip"
                          title="Copy ticket code"
                          onClick={() => {
                            copyTextToClipboard(nextPass.id, () => {
                              setStatusTone('success');
                              setSavedMsg(`Copied ticket code ${nextPass.id}.`);
                            });
                          }}
                        >
                          <span>{nextPass.id}</span>
                          <Icon name="Copy" size={12} />
                        </button>
                      </div>
                      <h3 style={{ fontSize: '1.25rem', fontWeight: 600, lineHeight: 1.3 }}>{nextPass.eventTitle}</h3>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1.25rem', fontSize: '0.875rem', color: 'var(--muted)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <Icon name="Calendar" size={14} />
                          <span>{formatEventDate(nextPass.eventDate)}</span>
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <Icon name="Clock" size={14} />
                          <span>{nextPass.eventTime}</span>
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <Icon name="MapPin" size={14} />
                          <span>{nextPass.venue}</span>
                        </span>
                      </div>
                      {Array.isArray(nextPass.registrationResponses) && nextPass.registrationResponses.length ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem' }}>
                          {nextPass.registrationResponses.slice(0, 2).map((r) => (
                            <span key={r.id || r.label} className="pass-tier-pill" style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}>
                              {r.label}: {r.value}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      <div
                        style={{
                          marginTop: 'auto',
                          paddingTop: '0.875rem',
                          borderTop: '1px solid var(--hairline)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
                          {nextEvent ? nextEvent.organizer : 'Debre Birhan University'}
                        </span>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn-gold btn-xs" onClick={() => setInspectTicketId(nextPass.id)}>
                            <Icon name="QrCode" size={13} />
                            <span>View QR Code</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => {
                              downloadQrCodeSvg(nextPass);
                              setStatusTone('success');
                              setSavedMsg('QR code downloaded.');
                            }}
                          >
                            <Icon name="Download" size={13} />
                            <span>Download QR Code</span>
                          </button>
                          <Link to={ROUTES.tickets} className="btn btn-outline btn-xs">
                            All Passes
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                ) : (
                  <div className="card-surface" style={{ padding: '2rem', textAlign: 'center' }}>
                    <p style={{ fontWeight: 600 }}>No upcoming event passes yet</p>
                    <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.875rem' }}>
                      Register for an approved DBU event to generate your instant door QR pass.
                    </p>
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      style={{ marginTop: '1rem' }}
                      onClick={() => setSection('explore')}
                    >
                      Discover Campus Events
                    </button>
                  </div>
                )}
              </div>

              <section className="card-surface">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingBottom: '1rem',
                    borderBottom: '1px solid var(--hairline)',
                  }}
                >
                  <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Quick Event Discovery</h2>
                  <button
                    type="button"
                    className="inline-gold-link"
                    style={{ background: 'none', border: 'none', fontSize: '0.875rem' }}
                    onClick={() => setSection('explore')}
                  >
                    <span>View List</span>
                    <Icon name="ArrowRight" size={14} />
                  </button>
                </div>
                <div className="grid-2" style={{ marginTop: '1rem' }}>
                  {approvedEvents.slice(0, 4).map(renderDiscoveryEventCard)}
                </div>
              </section>
            </div>

            <aside className="col-span-4" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <section className="card-surface">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className="text-gold">
                    <Icon name="TrendingUp" size={17} />
                  </span>
                  <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Campus Profile</h2>
                </div>
                <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                  Based on your DBU event registrations
                </p>
                <div style={{ marginTop: '1.125rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                  {topCats.length ? (
                    topCats.map(([cat, cnt]) => (
                      <div key={cat}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                          <span style={{ fontWeight: 500 }}>{cat}</span>
                          <span className="mono text-gold">{cnt}</span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${Math.round((cnt / maxCatVal) * 100)}%` }}></div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                      Register for events to build your extracurricular campus profile.
                    </p>
                  )}
                </div>
                <div className="dash-insight-card" style={{ marginTop: '1.25rem' }}>
                  <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    NEXT MILESTONE
                  </p>
                  <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                    {metrics.student.certificatesEarned > 0
                      ? `You have ${metrics.student.certificatesEarned} verified DBU certificate${metrics.student.certificatesEarned > 1 ? 's' : ''} ready in your vault.`
                      : 'Check in at your next campus session to earn a verified DBU certificate.'}
                  </p>
                </div>
              </section>

              <section className="card-surface">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingBottom: '0.875rem',
                    borderBottom: '1px solid var(--hairline)',
                  }}
                >
                  <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                    Following ({followedVendors.length})
                  </h2>
                  <button
                    type="button"
                    className="text-gold"
                    style={{ background: 'none', border: 'none', fontSize: '0.875rem', fontWeight: 500 }}
                    onClick={() => setSection('following')}
                  >
                    Manage
                  </button>
                </div>
                <div style={{ marginTop: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {followedVendors.length ? (
                    followedVendors.slice(0, 3).map((v) => (
                      <Link key={v.slug} to={ROUTES.vendorProfile(v.slug)} className="vendor-mini-profile-card">
                        <img
                          src={normalizeImagePath(v.avatar)}
                          alt={v.organizationName}
                          className="vendor-mini-avatar"
                          referrerPolicy="no-referrer"
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <p className="vendor-mini-name">
                            <span>{v.organizationName}</span>
                            {v.verificationStatus === 'verified' ? (
                              <Icon name="CheckCircle2" size={13} className="vendor-verified-ico" />
                            ) : null}
                          </p>
                          <p className="vendor-mini-meta">
                            {v.socialPostsCount || 0} posts · {v.postsCount} events
                          </p>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                      Follow DBU clubs and organizers to see their posts and updates here.
                    </p>
                  )}
                </div>
              </section>
            </aside>
          </div>
        </div>
      );
    }

    if (section === 'posts') {
      const allPosts = state.vendorPosts || [];
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          <div className="section-header-row">
            <div>
              <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                STUDENT WORKSPACE
              </p>
              <h1 className="dash-page-title">All Organizer Posts ({allPosts.length})</h1>
              <p className="dash-page-sub">
                Latest updates, announcements, and photos from all campus organizers and clubs.
              </p>
            </div>
            <Link to={ROUTES.organizers} className="btn btn-gold btn-sm">
              Discover Organizers
            </Link>
          </div>

          {savedMsg ? (
            <div role="status" className={`status-box ${statusTone}`} style={{ marginTop: 0 }}>
              {savedMsg}
            </div>
          ) : null}

          {allPosts.length ? (
            <div className="vendor-feed-list" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {allPosts.map((post) => (
                <SocialPostCard
                  key={post.id}
                  post={post}
                  verified={post.vendorVerified !== false}
                  onToggleLike={toggleLikeVendorPost}
                />
              ))}
            </div>
          ) : (
            <div className="card-surface" style={{ padding: '3rem', textAlign: 'center' }}>
              <p className="text-muted" style={{ fontSize: '0.9375rem' }}>
                No posts published by campus organizers yet.
              </p>
            </div>
          )}
        </div>
      );
    }

    if (section === 'favorites') {
      const favEvents = state.favorites?.events || [];
      const favPosts = state.favorites?.posts || [];
      return (
        <div className="dash-section-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="section-header-row">
            <div>
              <h1 className="dash-page-title">My Favorites</h1>
              <p className="dash-page-sub">Access your saved campus events and posts in one place.</p>
            </div>
            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${favTab === 'events' ? 'active' : ''}`}
                onClick={() => setFavTab('events')}
              >
                Events ({favEvents.length})
              </button>
              <button
                type="button"
                className={`segmented-btn ${favTab === 'posts' ? 'active' : ''}`}
                onClick={() => setFavTab('posts')}
              >
                Posts ({favPosts.length})
              </button>
            </div>
          </div>

          {favTab === 'events' ? (
            favEvents.length ? (
              <div className="grid-3">
                {favEvents.map((eventId) => {
                  const evt = (state.events || []).find((e) => e.id === eventId);
                  if (!evt) return null;
                  return renderDiscoveryEventCard(evt);
                })}
              </div>
            ) : (
              <div className="card-surface" style={{ padding: '3rem', textAlign: 'center' }}>
                <p className="text-muted">No favorite events saved yet. Click the heart icon on any event card to save it here.</p>
              </div>
            )
          ) : (
            favPosts.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {favPosts.map((postId) => {
                  const post = (state.vendorPosts || []).find((p) => p.id === postId);
                  if (!post) return null;
                  return <SocialPostCard key={post.id} post={post} />;
                })}
              </div>
            ) : (
              <div className="card-surface" style={{ padding: '3rem', textAlign: 'center' }}>
                <p className="text-muted">No favorite posts saved yet. Click the heart icon on any post to save it here.</p>
              </div>
            )
          )}
        </div>
      );
    }

    if (section === 'explore') {
      const filtered = filterAndSortEvents(approvedEvents, {
        search: exploreSearch,
        category: exploreCat,
        dateRange: 'all',
        campus: exploreZone,
        location: exploreZone,
        sortBy: 'newest',
      });
      const filteredVendors =
        exploreSearch.trim() || exploreZone !== 'All'
          ? filterVendorProfiles(getAllVendorProfiles(state), {
              search: exploreSearch,
              campus: exploreZone,
            })
          : [];
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="section-header-row">
            <div>
              <p className="kicker">Published Campus Events</p>
              <h1 style={{ marginTop: '0.25rem', fontSize: '1.75rem', fontWeight: 600 }}>Explore Events</h1>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                Only Student Affairs–approved events appear here. Register in one click for an instant QR pass.
              </p>
            </div>
          </div>

          {savedMsg ? (
            <div role="status" className={`status-box ${statusTone}`} style={{ marginTop: 0 }}>
              {savedMsg}
            </div>
          ) : null}

          <div className="card-surface" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
            <input
              id="stu-explore-search"
              type="search"
              className="input"
              style={{ flex: 1, minWidth: 'min(100%, 14rem)' }}
              value={exploreSearch}
              onChange={(e) => setExploreSearch(e.target.value)}
              placeholder="Search event title, club, or venue..."
            />
            <CustomSelect
              id="stu-explore-cat"
              value={exploreCat}
              onChange={setExploreCat}
              options={[
                { value: 'All', label: 'All Categories' },
                ...(EventHubData.EVENT_CATEGORIES || []).map((c) => ({ value: c.name, label: c.name })),
              ]}
              ariaLabel="Filter category"
              style={{ width: 'auto', minWidth: '12rem' }}
            />
            <CustomSelect
              id="stu-explore-zone"
              value={exploreZone}
              onChange={setExploreZone}
              options={[
                { value: 'All', label: 'All Campus' },
                ...(EventHubData.CAMPUSES || ['Main Campus', 'Asrat Weldeyes Campus', 'Mehalmeda Campus']).map((c) => ({
                  value: c,
                  label: c,
                })),
              ]}
              ariaLabel="Filter campus"
              style={{ width: 'auto', minWidth: '12rem' }}
            />
          </div>

          {filteredVendors.length ? (
            <div className="vendor-search-strip" style={{ marginTop: 0 }}>
              <div className="vendor-search-strip-head">
                <p className="vendor-search-strip-title">
                  {exploreZone !== 'All'
                    ? `Organizers at ${exploreZone} (${filteredVendors.length})`
                    : `Matching Organizers (${filteredVendors.length})`}
                </p>
              </div>
              <div className="vendor-search-grid">
                {filteredVendors.slice(0, 6).map((v) => (
                  <Link key={v.slug} to={ROUTES.vendorProfile(v.slug)} className="vendor-mini-profile-card">
                    <img
                      src={normalizeImagePath(v.avatar)}
                      alt={v.organizationName}
                      className="vendor-mini-avatar"
                      referrerPolicy="no-referrer"
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <p className="vendor-mini-name">
                        <span>{v.organizationName}</span>
                        {v.verificationStatus === 'verified' ? (
                          <Icon name="CheckCircle2" size={13} className="vendor-verified-ico" />
                        ) : null}
                      </p>
                      <p className="vendor-mini-meta">
                        {v.handle} · {v.postsCount} events · {v.campus}
                      </p>
                    </div>
                    <span className="btn btn-outline btn-xs">View</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div className="grid-3">
            {filtered.length ? (
              filtered.map(renderDiscoveryEventCard)
            ) : (
              <p className="text-muted">No matching approved events found.</p>
            )}
          </div>
        </div>
      );
    }

    if (section === 'registered') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="section-header-row">
            <div>
              <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                STUDENT WORKSPACE
              </p>
              <h1 className="dash-page-title">My Registrations ({activeTickets.length})</h1>
              <p className="dash-page-sub">
                Manage your active DBU campus bookings, open your QR pass, or free up your seat if plans change.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap' }}>
              <Link to={ROUTES.tickets} className="btn btn-gold btn-sm">
                <Icon name="QrCode" size={15} />
                <span>Open Full QR Passes</span>
              </Link>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSection('explore')}>
                Find Events
              </button>
            </div>
          </div>

          {subTabsBlock}

          {savedMsg ? (
            <div role="status" className={`status-box ${statusTone}`} style={{ marginTop: 0 }}>
              {savedMsg}
            </div>
          ) : null}

          <div className="table-card">
            <div className="table-card-head">
              <div>
                <h2 className="table-card-title">Active Event Passes</h2>
                <p className="table-card-sub">Present your QR Pass at the venue door for instant check-in.</p>
              </div>
              <span className="table-count-chip mono">
                {activeTickets.length} {activeTickets.length === 1 ? 'Pass' : 'Passes'}
              </span>
            </div>
            <div className="table-scroll">
              <table className="data-table data-table--structured">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Date &amp; Time</th>
                    <th>Venue</th>
                    <th>Ticket ID</th>
                    <th>Status</th>
                    <th className="col-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeTickets.length ? (
                    activeTickets.map((t) => {
                      const attended = t.status === 'checked_in';
                      return (
                        <tr key={t.id}>
                          <td data-label="Event">
                            <div className="table-event-cell">
                              <Link to={ROUTES.eventDetails(t.eventId)} className="table-primary-title">
                                {t.eventTitle}
                              </Link>
                              <span className="table-secondary-meta">{t.eventCategory}</span>
                            </div>
                          </td>
                          <td data-label="Date & Time">
                            <div className="table-date-cell">
                              <span className="table-date-main">{formatEventDate(t.eventDate)}</span>
                              <span className="table-date-time mono">{t.eventTime}</span>
                            </div>
                          </td>
                          <td data-label="Venue">
                            <span className="table-venue-cell">{t.venue}</span>
                          </td>
                          <td data-label="Ticket ID">
                            <span className="ticket-id-chip mono">{t.id}</span>
                          </td>
                          <td data-label="Status">
                            <span className={`status-badge ${attended ? 'is-verified' : 'is-registered'}`}>
                              <Icon name={attended ? 'CheckCircle2' : 'Ticket'} size={13} />
                              <span>{attended ? 'Attended' : 'Registered'}</span>
                            </span>
                          </td>
                          <td data-label="Actions" className="col-right">
                            <div className="table-actions-row">
                              <button type="button" className="btn btn-outline btn-xs" onClick={() => setInspectTicketId(t.id)}>
                                <Icon name="QrCode" size={13} />
                                <span>QR Pass</span>
                              </button>
                              {t.status === 'valid' ? (
                                <button
                                  type="button"
                                  className="btn btn-danger-outline btn-xs"
                                  onClick={() =>
                                    setConfirmAction({
                                      title: 'Cancel Registration',
                                      message: `Are you sure you want to cancel your registration for "${t.eventTitle}"?`,
                                      confirmLabel: 'Cancel Registration',
                                      onConfirm: async () => {
                                        await cancelTicket(t.id);
                                        setStatusTone('success');
                                        setSavedMsg('Registration cancelled.');
                                      },
                                    })
                                  }
                                >
                                  Cancel
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="table-empty-cell">
                        No active registrations yet. Explore upcoming DBU events to reserve your first QR pass.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {myWaitlist.length ? (
            <div className="card-surface">
              <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Waitlisted Events ({myWaitlist.length})</h2>
              <div style={{ marginTop: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                {myWaitlist.map((w) => (
                  <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <span>{w.eventTitle}</span>
                    <span className="mono text-muted">Joined {w.joinedAt}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      );
    }

    if (section === 'notifications') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="section-header-row">
            <div>
              <p className="kicker">Campus Updates &amp; Event Alerts</p>
              <h1 style={{ marginTop: '0.25rem', fontSize: '1.75rem', fontWeight: 600 }}>
                Notifications ({notifications.length})
              </h1>
            </div>
            <button type="button" id="stu-mark-read" className="btn btn-outline btn-sm" onClick={markNotificationsRead}>
              Mark All Read
            </button>
          </div>
          <div className="table-card">
            {notifications.length ? (
              notifications.map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: '1.125rem 1.5rem',
                    borderBottom: '1px solid var(--hairline)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '1rem',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {!n.read ? (
                        <span className="vendor-pill pending" style={{ padding: '0.125rem 0.5rem', fontSize: '0.875rem' }}>
                          New
                        </span>
                      ) : null}
                      <span className="mono text-muted" style={{ fontSize: '0.875rem' }}>
                        {n.timestamp || ''}
                      </span>
                    </div>
                    <p style={{ marginTop: '0.375rem', fontWeight: 600 }}>{n.title}</p>
                    <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.8125rem' }}>
                      {n.message}
                    </p>
                  </div>
                  {n.eventId ? (
                    <Link to={ROUTES.eventDetails(n.eventId)} className="btn btn-outline btn-xs">
                      View
                    </Link>
                  ) : null}
                </div>
              ))
            ) : (
              <p className="text-muted" style={{ padding: '2rem', textAlign: 'center' }}>
                No notifications yet.
              </p>
            )}
          </div>
        </div>
      );
    }

    if (section === 'certificates') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="section-header-row">
            <div>
              <p className="kicker">Verified Attendance Credentials</p>
              <h1 style={{ marginTop: '0.25rem', fontSize: '1.75rem', fontWeight: 600 }}>
                My Certificates ({(state.certificates || []).length})
              </h1>
              <p className="text-muted" style={{ fontSize: '0.8125rem' }}>
                Certificates are unlocked only after organizer attendance verification and authorization.
              </p>
            </div>
            <Link to={ROUTES.certificates} className="btn btn-gold btn-sm">
              Open Certificate Vault
            </Link>
          </div>

          <div className="card-surface">
            <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Verify Certificate Authenticity</h2>
            <form
              id="stu-cert-verify-form"
              style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}
              onSubmit={(e) => {
                e.preventDefault();
                setCertVerifyResult(verifyCertificateCode(certVerifyInput));
              }}
            >
              <input
                id="stu-cert-code"
                className="input mono"
                style={{ flex: 1, minWidth: 'min(100%, 14rem)' }}
                value={certVerifyInput}
                onChange={(e) => setCertVerifyInput(e.target.value)}
                placeholder="Enter Certificate ID (e.g., CERT-DBU-2026-0914)"
              />
              <button type="submit" className="btn btn-gold btn-sm">
                Verify Authenticity
              </button>
            </form>
            {certVerifyResult ? (
              <div className={`status-box ${certVerifyResult.ok ? 'success' : 'error'}`}>
                {certVerifyResult.message}
              </div>
            ) : null}
          </div>

          <div className="grid-2">
            {(state.certificates || []).map((c) => (
              <article key={c.id} className="card-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="mono text-gold" style={{ fontSize: '0.875rem' }}>
                    {c.certificateCode}
                  </span>
                  <span className="text-emerald" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                    {c.verificationStatus}
                  </span>
                </div>
                <h3 style={{ marginTop: '0.75rem', fontSize: '1.125rem', fontWeight: 600 }}>{c.title}</h3>
                <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.8125rem' }}>
                  {c.eventName}
                </p>
                <p className="text-subtle" style={{ marginTop: '0.5rem', fontSize: '0.875rem' }}>
                  Issued {formatEventDate(c.issueDate)} · {c.hoursCompleted} credited hrs
                </p>
                <div style={{ marginTop: '1rem' }}>
                  <Link to={ROUTES.certificates} className="btn btn-outline btn-xs">
                    Download / Print PDF
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      );
    }

    if (section === 'history') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div>
            <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              STUDENT WORKSPACE
            </p>
            <h1 className="dash-page-title">Participation History</h1>
            <p className="dash-page-sub">
              Track every event registered, attended via QR scan, cancelled, waitlisted, and certified.
            </p>
          </div>
          {kpiBlock}
          {subTabsBlock}
          <div className="table-card">
            <div className="table-card-head">
              <div>
                <h2 className="table-card-title">Activity History</h2>
                <p className="table-card-sub">Verified registrations and issued DBU credentials.</p>
              </div>
              <span className="table-count-chip mono">
                {allMyTickets.length + (state.certificates || []).length} Records
              </span>
            </div>
            <div className="table-scroll">
              <table className="data-table data-table--structured">
                <thead>
                  <tr>
                    <th>Activity / Event</th>
                    <th>Date</th>
                    <th>Event ID</th>
                    <th>Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {allMyTickets.map((t) => {
                    const label =
                      t.status === 'checked_in' ? 'Attended' : t.status === 'cancelled' ? 'Cancelled' : 'Registered';
                    const badgeCls =
                      t.status === 'checked_in' ? 'is-verified' : t.status === 'cancelled' ? 'is-cancelled' : 'is-registered';
                    const ic =
                      t.status === 'checked_in' ? 'CheckCircle2' : t.status === 'cancelled' ? 'XCircle' : 'Ticket';
                    return (
                      <tr key={t.id}>
                        <td data-label="Activity">
                          <span className="table-primary-title">{t.eventTitle}</span>
                        </td>
                        <td data-label="Date">
                          <span className="table-date-main">{formatEventDate(t.eventDate)}</span>
                        </td>
                        <td data-label="Event ID">
                          <span className="ticket-id-chip mono">{t.id}</span>
                        </td>
                        <td data-label="Outcome">
                          <span className={`status-badge ${badgeCls}`}>
                            <Icon name={ic} size={13} />
                            <span>{label}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {(state.certificates || []).map((c) => (
                    <tr key={c.id}>
                      <td data-label="Activity">
                        <span className="table-primary-title">Certificate: {c.eventName}</span>
                      </td>
                      <td data-label="Date">
                        <span className="table-date-main">{formatEventDate(c.issueDate)}</span>
                      </td>
                      <td data-label="Event ID">
                        <span className="ticket-id-chip mono">{c.certificateCode}</span>
                      </td>
                      <td data-label="Outcome">
                        <span className="status-badge is-verified">
                          <Icon name="Award" size={13} />
                          <span>Certificate Earned</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      );
    }

    if (section === 'feedback') {
      const avgOverall = myFeedback.length
        ? (myFeedback.reduce((s, f) => s + (Number(f.rating) || 0), 0) / myFeedback.length).toFixed(1)
        : '—';

      const attendedEventCards = [];
      const seenEventIds = new Set();
      attendedTickets.forEach((ticket) => {
        if (!ticket.eventId || seenEventIds.has(ticket.eventId)) return;
        seenEventIds.add(ticket.eventId);
        const evt = (state.events || []).find((e) => e.id === ticket.eventId) || {
          id: ticket.eventId,
          title: ticket.eventTitle,
          category: ticket.eventCategory || 'Campus Event',
          date: ticket.eventDate,
          time: ticket.eventTime || '',
          location: ticket.venue || 'DBU Campus',
          campus: 'Main Campus',
          image: 'images/dbu-campus-portico.jpg',
          description: '',
        };
        const existingReview = myFeedback.find((f) => f.eventId === evt.id) || null;
        attendedEventCards.push({ event: evt, ticket, existingReview });
      });

      const getCardDraft = (eventId) =>
        fbDrafts[eventId] || {
          rating: 5,
          comment: '',
          anonymous: false,
        };

      const updateCardDraft = (eventId, patch) => {
        setFbDrafts((prev) => ({
          ...prev,
          [eventId]: { ...getCardDraft(eventId), ...patch },
        }));
      };

      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          <div className="section-header-row">
            <div>
              <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                ATTENDED EVENTS ONLY
              </p>
              <h1 className="dash-page-title">Feedback &amp; Ratings</h1>
              <p className="dash-page-sub">
                Rate and review only the events you have attended (checked-in QR pass required, 1 review per event).
              </p>
            </div>
            <div className="fb-summary-strip">
              <div className="fb-summary-metric">
                <span className="fb-summary-val mono">{attendedEventCards.length}</span>
                <span className="fb-summary-lbl">Attended</span>
              </div>
              <div className="fb-summary-metric">
                <span className="fb-summary-val mono">{myFeedback.length}</span>
                <span className="fb-summary-lbl">Rated</span>
              </div>
              <div className="fb-summary-metric">
                <span className="fb-summary-val mono">{avgOverall}</span>
                <span className="fb-summary-lbl">Avg Given</span>
              </div>
            </div>
          </div>

          {subTabsBlock}

          {savedMsg ? (
            <div role="status" className={`status-box ${statusTone}`} style={{ marginTop: 0 }}>
              {savedMsg}
            </div>
          ) : null}

          {attendedEventCards.length ? (
            <div className="fb-attended-grid">
              {attendedEventCards.map(({ event: evt, ticket, existingReview }) => {
                const draft = getCardDraft(evt.id);
                return (
                  <article key={evt.id} className="event-card fb-event-card">
                    <div className="event-card-media">
                      <img
                        src={normalizeImagePath(evt.image)}
                        alt={evt.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                      />
                      <span className="event-badge-cat">{evt.category}</span>
                      <span className="event-badge-price">Attended</span>
                    </div>

                    <div className="event-card-body">
                      <div className="event-meta-line">
                        <span>{formatEventDate(evt.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{evt.campus || evt.venueZone || evt.location}</span>
                        <span aria-hidden="true">·</span>
                        <span className="mono">{ticket.id}</span>
                      </div>

                      <div className="fb-event-title-row">
                        <Link to={ROUTES.eventDetails(evt.id)} className="event-title">
                          {evt.title}
                        </Link>
                        <EventRatingBadge eventId={evt.id} />
                      </div>

                      {evt.description ? <p className="event-desc">{evt.description}</p> : null}

                      {existingReview ? (
                        <div className="fb-submitted-box">
                          <div className="fb-review-top">
                            <span className="status-badge is-verified">
                              <Icon name="CheckCircle2" size={13} />
                              <span>Feedback Submitted</span>
                            </span>
                            <div className="fb-review-score-box">
                              <StaticStars count={existingReview.rating} />
                              <span className="mono fb-review-num">{existingReview.rating}/5</span>
                            </div>
                          </div>
                          <p className="fb-review-comment">{existingReview.comment}</p>
                          <div className="fb-review-footer">
                            <span>By {existingReview.studentName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="mono">{existingReview.submittedAt}</span>
                          </div>
                        </div>
                      ) : (
                        <form
                          className="fb-card-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const res = submitStudentFeedback({
                              eventId: evt.id,
                              rating: draft.rating,
                              orgRating: draft.rating,
                              venueRating: draft.rating,
                              comment: draft.comment,
                              anonymous: draft.anonymous,
                            });
                            setStatusTone(res.ok ? 'success' : 'error');
                            setSavedMsg(res.message);
                            if (res.ok) {
                              updateCardDraft(evt.id, { comment: '' });
                            }
                          }}
                        >
                          <StarPicker
                            fieldKey={evt.id}
                            label="Rate this event (1–5 Stars)"
                            value={draft.rating}
                            onChange={(id, val) => updateCardDraft(id, { rating: val })}
                          />
                          <textarea
                            rows={2}
                            className="textarea"
                            value={draft.comment}
                            onChange={(e) => updateCardDraft(evt.id, { comment: e.target.value })}
                            placeholder="Share your feedback about speakers, session quality, and venue..."
                            required
                          />
                          <div className="fb-card-form-actions">
                            <label className="resource-check-item fb-anon-check" style={{ padding: '0.45rem 0.75rem' }}>
                              <input
                                type="checkbox"
                                checked={draft.anonymous}
                                onChange={(e) => updateCardDraft(evt.id, { anonymous: e.target.checked })}
                              />
                              <span>Anonymous</span>
                            </label>
                            <button type="submit" className="btn btn-gold btn-sm">
                              <Icon name="Star" size={14} />
                              <span>Submit 5-Star Rating</span>
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="fb-empty-state">
              <p className="fb-empty-title">No attended events available for feedback yet</p>
              <p className="fb-empty-desc">
                You can only submit 5-star ratings and feedback for events where your QR ticket was checked in at the door.
              </p>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                style={{ marginTop: '1rem' }}
                onClick={() => setSection('explore')}
              >
                Explore Campus Events
              </button>
            </div>
          )}
        </div>
      );
    }

    if (section === 'profile') {
      return (
        <div style={{ maxWidth: '54rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div>
            <p className="kicker">University Identity</p>
            <h1 style={{ marginTop: '0.25rem', fontSize: '1.875rem', fontWeight: 600 }}>My Student Profile</h1>
            <p className="text-muted" style={{ marginTop: '0.45rem' }}>
              Manage your personal details, academics, interests, followed organizations, and feed preferences.
            </p>
          </div>
          {savedMsg ? (
            <div role="status" className={`status-box ${statusTone}`} style={{ marginTop: 0 }}>
              {savedMsg}
            </div>
          ) : null}
          <form
            id="student-profile-form"
            style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
            onSubmit={async (e) => {
              e.preventDefault();
              setSavedMsg('');
              try {
                const updated = await saveOnboardingProgress({
                name: profileForm.name.trim() || user.name,
                  username: profileForm.username.trim(),
                  bio: profileForm.bio.trim(),
                  phone: profileForm.phone.trim(),
                  gender: profileForm.gender,
                  avatarUrl: profileForm.avatarUrl,
                  studentIdNumber: profileForm.studentIdNumber.trim(),
                  college: profileForm.college.trim(),
                  department: profileForm.department.trim(),
                  yearLevel: profileForm.yearLevel.trim(),
                  campus: profileForm.campus,
                  interests: profileForm.interests,
                  eventPreferences: profileForm.eventPreferences,
                  followedOrganizations: profileForm.followedOrganizations,
                  postPreferences: profileForm.postPreferences,
                  notificationPreferences: profileForm.notificationPreferences,
                });
                setProfileForm((current) => ({ ...current, ...updated }));
                setStatusTone('success');
                setSavedMsg('Student profile and preferences saved.');
              } catch (saveError) {
                setStatusTone('error');
                setSavedMsg(saveError.message || 'Could not save your profile. Please try again.');
              }
            }}
          >
            <section className="card-surface" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ width: '4.5rem', height: '4.5rem', overflow: 'hidden', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--surface)', color: 'var(--accent)' }}>
                  {profileForm.avatarUrl
                    ? <img src={normalizeImagePath(profileForm.avatarUrl)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <span style={{ fontSize: '1.1rem', fontWeight: 700 }}>{getUserInitials(profileForm.name)}</span>}
                </div>
                <div>
                  <strong>Profile picture</strong>
                  <p className="text-muted" style={{ fontSize: '0.82rem', marginTop: '0.2rem' }}>JPG, PNG or WebP, up to 1.3 MB.</p>
                  <label className="btn btn-outline btn-xs" htmlFor="profile-avatar-upload" style={{ marginTop: '0.55rem', cursor: 'pointer' }}>
                    <Icon name="Camera" size={14} /> Change photo
                  </label>
                  <input id="profile-avatar-upload" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleProfileAvatarUpload} style={{ display: 'none' }} />
                </div>
              </div>
              <div className="grid-2">
                <label>
                  <span className="auth-field-label">Full Name</span>
                  <input className="input" value={profileForm.name} onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))} required />
                </label>
                <label>
                  <span className="auth-field-label">Username</span>
                  <input className="input" value={profileForm.username} onChange={(e) => setProfileForm((p) => ({ ...p, username: e.target.value }))} minLength={3} maxLength={30} required />
                </label>
                <label>
                  <span className="auth-field-label">Phone Number</span>
                  <input className="input" value={profileForm.phone} onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))} placeholder="+251 91 ..." />
                </label>
                <label>
                  <span className="auth-field-label">Gender</span>
                  <select className="input" value={profileForm.gender} onChange={(e) => setProfileForm((p) => ({ ...p, gender: e.target.value }))}>
                    <option value="">Prefer not to say</option>
                    <option>Female</option><option>Male</option><option>Non-binary</option><option>Self-describe</option>
                  </select>
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  <span className="auth-field-label">Short Bio</span>
                  <textarea className="textarea" rows={3} maxLength={280} value={profileForm.bio} onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))} placeholder="A few words about what you are studying or building..." />
                </label>
              </div>
            </section>

            <section className="card-surface" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 650 }}>Academic information</h2>
                <p className="text-muted" style={{ fontSize: '0.82rem', marginTop: '0.2rem' }}>Your DBU campus and academic community.</p>
              </div>
              <div className="grid-2">
                <label>
                  <span className="auth-field-label">College or School</span>
                  <input className="input" value={profileForm.college} onChange={(e) => setProfileForm((p) => ({ ...p, college: e.target.value }))} />
                </label>
                <label>
                  <span className="auth-field-label">Department</span>
                  <input className="input" value={profileForm.department} onChange={(e) => setProfileForm((p) => ({ ...p, department: e.target.value }))} required />
                </label>
                <label>
                  <span className="auth-field-label">Academic Year</span>
                  <select className="input" value={profileForm.yearLevel} onChange={(e) => setProfileForm((p) => ({ ...p, yearLevel: e.target.value }))}>
                    <option value="">Select year</option>
                    {['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', '6th Year', 'Postgraduate', 'Other'].map((year) => <option key={year}>{year}</option>)}
                  </select>
                </label>
                <label>
                  <span className="auth-field-label">Campus</span>
                  <select className="input" value={profileForm.campus} onChange={(e) => setProfileForm((p) => ({ ...p, campus: e.target.value }))}>
                    <option value="">Select campus</option>
                    {(EventHubData.CAMPUSES || []).map((campus) => <option key={campus}>{campus}</option>)}
                  </select>
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  <span className="auth-field-label">Student ID</span>
                  <input className="input mono" value={profileForm.studentIdNumber} onChange={(e) => setProfileForm((p) => ({ ...p, studentIdNumber: e.target.value }))} />
                </label>
              </div>
            </section>

            {[
              ['Interests', PROFILE_INTERESTS, 'interests'],
              ['Event feed', PROFILE_EVENT_PREFERENCES, 'eventPreferences'],
              ['Post feed', PROFILE_POST_PREFERENCES, 'postPreferences'],
              ['Notifications', PROFILE_NOTIFICATION_PREFERENCES, 'notificationPreferences'],
            ].map(([title, options, field]) => (
              <fieldset key={field} className="card-surface" style={{ border: '1px solid var(--hairline)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <legend style={{ padding: '0 0.25rem', fontWeight: 650 }}>{title}</legend>
                <div className="grid-2">
                  {options.map(([value, label]) => (
                    <label key={value} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minHeight: '2rem', fontSize: '0.86rem' }}>
                      <input type="checkbox" checked={profileForm[field].includes(value)} onChange={() => toggleProfilePreference(field, value)} />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}

            <details className="card-surface">
              <summary style={{ cursor: 'pointer', fontWeight: 650 }}>
                Followed organizations ({profileForm.followedOrganizations.length})
              </summary>
              <p className="text-muted" style={{ margin: '0.4rem 0 0.9rem', fontSize: '0.82rem' }}>Choose the DBU groups you want to hear from.</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(15rem, 1fr))', gap: '0.25rem 1rem', maxHeight: '18rem', overflowY: 'auto' }}>
                {profileOrganizations.map((organization) => (
                  <label key={organization.id} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', padding: '0.35rem 0', fontSize: '0.82rem' }}>
                    <input type="checkbox" checked={profileForm.followedOrganizations.includes(organization.id)} onChange={() => toggleProfilePreference('followedOrganizations', organization.id)} />
                    <span>{organization.name}</span>
                  </label>
                ))}
              </div>
            </details>

            <div className="card-surface grid-2" style={{ paddingTop: '1rem', fontSize: '0.9375rem' }}>
              <div>
                <p className="text-muted">University Email</p>
                <p className="mono" style={{ marginTop: '0.25rem' }}>
                  {user.email}
                </p>
              </div>
              <div>
                <p className="text-muted">Portal Role</p>
                <p className="text-gold" style={{ marginTop: '0.25rem', fontWeight: 600 }}>
                  Student
                </p>
              </div>
            </div>
            <div className="card-surface" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                id="profile-signout-btn"
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  await signOut();
                  navigate(ROUTES.auth);
                }}
              >
                <Icon name="LogOut" size={15} />
                <span>Sign Out</span>
              </button>
              <button type="submit" className="btn btn-gold btn-sm">
                Save Profile Changes
              </button>
            </div>
          </form>
        </div>
      );
    }

    return (
      <div style={{ maxWidth: '48rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div>
          <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            STUDENT WORKSPACE
          </p>
          <h1 className="dash-page-title">Account Settings</h1>
        </div>
        {subTabsBlock}
        <div className="table-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              padding: '1.5rem',
              borderBottom: '1px solid var(--hairline)',
            }}
          >
            <div>
              <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>Event Reminder Notifications</p>
              <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                Receive reminders 24 hours before registered DBU workshops and seminars.
              </p>
            </div>
            <button
              type="button"
              id="toggle-notif"
              role="switch"
              aria-checked={Boolean(user.notificationsEnabled)}
              className={`switch-btn ${user.notificationsEnabled ? 'on' : ''}`}
              onClick={() => updateProfile({ notificationsEnabled: !user.notificationsEnabled })}
            >
              <span className="switch-knob"></span>
            </button>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              padding: '1.5rem',
              borderBottom: '1px solid var(--hairline)',
            }}
          >
            <div>
              <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>Weekly Campus Calendar Digest</p>
              <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                Summary of newly approved events across your department and clubs.
              </p>
            </div>
            <button
              type="button"
              id="toggle-digest"
              role="switch"
              aria-checked={Boolean(user.emailDigest)}
              className={`switch-btn ${user.emailDigest ? 'on' : ''}`}
              onClick={() => updateProfile({ emailDigest: !user.emailDigest })}
            >
              <span className="switch-knob"></span>
            </button>
          </div>
          <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--hairline)' }}>
            <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>Reset Password</p>
            <form
              id="stu-pw-form"
              style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}
              onSubmit={(e) => {
                e.preventDefault();
                setPwResetMsg(
                  newPassword.trim().length >= 6
                    ? 'Password updated for this session.'
                    : 'Password must be at least 6 characters.'
                );
              }}
            >
              <input
                id="stu-new-pw"
                type="password"
                className="input"
                style={{ flex: 1, minWidth: 'min(100%, 14rem)' }}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password (min 6 chars)"
              />
              <button type="submit" className="btn btn-outline btn-sm">
                Update Password
              </button>
            </form>
            {pwResetMsg ? (
              <p className="text-emerald" style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>
                {pwResetMsg}
              </p>
            ) : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', padding: '1.5rem' }}>
            <div>
              <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>Reset Demonstration Data</p>
              <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                Restore initial sample DBU events, tickets, and certificates.
              </p>
            </div>
            <button type="button" id="reset-demo-btn" className="btn btn-card btn-sm text-gold-light" onClick={resetDemoData}>
              Reset Demo
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <DashboardLayout
      portalTitle="Student Portal"
      portalArea="student"
      portalIcon="Compass"
      navItems={studentNavItems}
      unreadCount={unreadCount}
      onSectionChange={(sec) => {
        setSection(sec);
        setSavedMsg('');
        setPwResetMsg('');
      }}
      onSearch={(q) => {
        setSection('explore');
        setExploreSearch(q);
      }}
    >
      {renderSection()}

      <RegistrationModal
        event={regModalEvent}
        onClose={() => setRegModalEvent(null)}
        onSubmit={async (evtId, responses) => {
          const res = await registerForEvent(evtId, responses);
          if (res.ok) {
            setRegModalEvent(null);
            setStatusTone('success');
            setSavedMsg(res.message);
          }
          return res;
        }}
      />

      <PassInspectorModal
        ticketId={inspectTicketId}
        onClose={() => setInspectTicketId(null)}
        onUpdated={(msg) => {
          setStatusTone('success');
          setSavedMsg(msg || '');
        }}
      />

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (confirmAction?.onConfirm) await confirmAction.onConfirm();
          setConfirmAction(null);
        }}
      />

    </DashboardLayout>
  );
}

