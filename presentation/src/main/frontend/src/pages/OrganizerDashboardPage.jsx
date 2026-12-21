import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { EventHubData } from '../services/catalogStore.js';
import { ROUTES } from '../config/routes.js';
import {
  computeAvailableSeats,
  formatEventDate,
  getActiveVendorProfile,
  getAllVendorProfiles,
  getVendorEvents,
  getVendorFollowers,
  getVendorTickets,
  issueCustomCertificate,
  normalizeImagePath,
  uploadFile,
  uploadImage,
} from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import KpiCard from '../components/common/KpiCard.jsx';
import ProfileSetupBanner from '../components/common/ProfileSetupBanner.jsx';
import CustomSelect from '../components/common/CustomSelect.jsx';
import Icon from '../components/common/Icon.jsx';
import { VendorStatusBadge } from '../components/common/StatusBadge.jsx';
import EventRatingBadge from '../components/events/EventRatingBadge.jsx';
import ProposalForm from '../components/events/ProposalForm.jsx';
import AttendanceTrendChart from '../components/organizer/AttendanceTrendChart.jsx';
import UploadThingEvidenceBox from '../components/organizer/UploadThingEvidenceBox.jsx';
import SocialPostCard from '../components/social/SocialPostCard.jsx';
import CertificateStudioPanel from '../components/certificates/CertificateStudioPanel.jsx';
import ConfirmModal from '../components/common/ConfirmModal.jsx';
import {
  preventInvalidNumberKey,
  sanitizePhoneInput,
  validateEmail,
  validateNumber,
  validatePhone,
  validateSocialHandle,
  validateText,
  validateUrl,
} from '../utils/validation.js';

export const ORGANIZER_NAV_SECTIONS = [
  { section: 'overview', label: 'Event Studio', shortLabel: 'Studio', icon: 'LayoutDashboard' },
  { section: 'create-event', label: 'Create Event', shortLabel: 'Create', icon: 'PlusCircle' },
  { section: 'manage-events', label: 'Manage Events', shortLabel: 'Events', icon: 'Calendar' },
  { section: 'certificates-studio', label: 'Certificates', shortLabel: 'Certs', icon: 'Award' },
  { section: 'posts', label: 'Social Posts', shortLabel: 'Posts', icon: 'MessageSquare' },
  { section: 'followers', label: 'Followers', shortLabel: 'Followers', icon: 'Users' },
  { href: ROUTES.scanner, label: 'QR Scanner', shortLabel: 'Scanner', icon: 'ScanLine', key: 'scanner' },
  { section: 'analytics', label: 'Analytics', shortLabel: 'Stats', icon: 'BarChart3' },
  { section: 'profile', label: 'My Profile', shortLabel: 'Profile', icon: 'User' },
];

const LEGACY_MAP = {
  'my-events': 'manage-events',
  applications: 'manage-events',
  venues: 'manage-events',
  participants: 'manage-events',
  attendance: 'manage-events',
  certificates: 'certificates-studio',
  reports: 'analytics',
  followers: 'followers',
};

const ONBOARDING_VENDOR_SERVICES = [
  'Event hosting',
  'Workshops and training',
  'Career and entrepreneurship',
  'Food and refreshments',
  'Equipment and materials',
  'Other campus services',
];

const ONBOARDING_NOTIFICATIONS = [
  ['event-announcements', 'Event announcements'],
  ['upcoming-event-reminders', 'Upcoming event reminders'],
  ['organization-updates', 'Organization updates'],
  ['new-posts', 'New posts'],
  ['registration-confirmations', 'Registration confirmations'],
  ['certificates-ticket-updates', 'Certificates and ticket updates'],
];

export default function OrganizerDashboardPage() {
  useDocumentTitle(
    'Organizer Studio — UniConnect DBU',
    'Debre Birhan University Organizer Studio for clubs, associations, sponsors, and service vendors.'
  );

  const {
    state,
    currentUser,
    createEvent,
    updateEvent,
    submitVenueRequest,
    publishVendorAnnouncement,
    requestVendorCertificates,
    submitCompletionReport,
    saveVendorProfile,
    saveOnboardingProgress,
    createVendorPost,
    deleteVendorPost,
    toggleLikeVendorPost,
    signOut,
  } = useEventHub();

  const navigate = useNavigate();

  const location = useLocation();
  const params = useMemo(() => new URLSearchParams(location.search || ''), [location.search]);

  const rawSec = params.get('section') || 'overview';
  const [activeSection, setActiveSection] = useState(LEGACY_MAP[rawSec] || rawSec);
  const [managedEventId, setManagedEventId] = useState(params.get('event') || null);
  const [managedEventTab, setManagedEventTab] = useState('details');
  const [manageFilter, setManageFilter] = useState('all');
  const [manageSearch, setManageSearch] = useState('');
  const [statusFlash, setStatusFlash] = useState('');
  const [statusTone, setStatusTone] = useState('success');
  const [onboardingForm, setOnboardingForm] = useState({
    organizationName: currentUser?.organizationName || '',
    organizationLogoUrl: currentUser?.organizationLogoUrl || '',
    organizationDescription: currentUser?.organizationDescription || '',
    organizationCategory: currentUser?.organizationCategory || '',
    contactEmail: currentUser?.contactEmail || currentUser?.email || '',
    contactPhone: currentUser?.contactPhone || currentUser?.phone || '',
    vendorSubtype: currentUser?.vendorSubtype || 'club',
    vendorServices: currentUser?.vendorServices || [],
    notificationPreferences: currentUser?.notificationPreferences || [],
  });
  const [savingOnboardingProfile, setSavingOnboardingProfile] = useState(false);

  useEffect(() => {
    const s = params.get('section');
    if (s) setActiveSection(LEGACY_MAP[s] || s);
    const ev = params.get('event');
    if (ev) setManagedEventId(ev);
  }, [params]);

  const profile = useMemo(() => getActiveVendorProfile(state), [state]);
  const myEvents = useMemo(() => getVendorEvents(state), [state]);
  const myTickets = useMemo(() => getVendorTickets(state), [state]);
  const myFollowers = useMemo(() => getVendorFollowers(profile.slug || profile.organizationName, state), [profile.slug, profile.organizationName, state]);

  useEffect(() => {
    setOnboardingForm({
      organizationName: currentUser?.organizationName || '',
      organizationLogoUrl: currentUser?.organizationLogoUrl || '',
      organizationDescription: currentUser?.organizationDescription || '',
      organizationCategory: currentUser?.organizationCategory || '',
      contactEmail: currentUser?.contactEmail || currentUser?.email || '',
      contactPhone: currentUser?.contactPhone || currentUser?.phone || '',
      vendorSubtype: currentUser?.vendorSubtype || 'club',
      vendorServices: Array.isArray(currentUser?.vendorServices) ? currentUser.vendorServices : [],
      notificationPreferences: Array.isArray(currentUser?.notificationPreferences) ? currentUser.notificationPreferences : [],
    });
  }, [currentUser]);

  const approvedEvents = myEvents.filter((e) => e.status === 'approved');
  const pendingEvents = myEvents.filter((e) => e.status === 'pending' || e.status === 'rejected');
  const totalRegistrations = myEvents.reduce((s, e) => s + (Number(e.registeredCount) || 0), 0);
  const totalCapacity = myEvents.reduce((s, e) => s + (Number(e.capacity) || 0), 0);

  const myReports = (state.completionReports || []).filter(
    (r) =>
      currentUser?.role === 'admin' ||
      (r.organizer || '').toLowerCase() === (profile.organizationName || '').toLowerCase()
  );
  const myEventIds = new Set(myEvents.map((e) => e.id));
  const myFeedback = (state.studentFeedback || []).filter((f) => myEventIds.has(f.eventId));
  const allRatings = [
    ...myFeedback.map((f) => Number(f.rating) || 0),
    ...myReports.map((r) => Number(r.rating) || 0),
  ].filter((n) => n > 0);
  const avgRating = allRatings.length
    ? (allRatings.reduce((a, b) => a + b, 0) / allRatings.length).toFixed(1)
    : '4.8';

  const subtypeObj =
    (EventHubData.VENDOR_SUBTYPES || []).find((s) => s.id === profile.subtype) ||
    EventHubData.VENDOR_SUBTYPES[0];
  const verified = profile.verificationStatus === 'verified';

  const activeEvt = managedEventId ? myEvents.find((e) => e.id === managedEventId) || null : null;

  // Venue request state for selected managed event
  const [vrZone, setVrZone] = useState(EventHubData.VENUE_ZONES[0]);
  const [vrRoom, setVrRoom] = useState('');
  const [vrChairs, setVrChairs] = useState(100);
  const [vrTables, setVrTables] = useState(4);
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);
  const [vrResources, setVrResources] = useState([]);
  const [vrNotes, setVrNotes] = useState('');

  // Announcement state
  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');

  // Cert request state
  const [certElig, setCertElig] = useState(0);
  const [certAtt, setCertAtt] = useState(0);
  const [certNote, setCertNote] = useState('');

  // Custom certificate upload state
  const [customCertTitle, setCustomCertTitle] = useState('Certificate of Participation');
  const [customCertHours, setCustomCertHours] = useState(4);
  const [customCertUrl, setCustomCertUrl] = useState('');
  const [customCertName, setCustomCertName] = useState('');
  const [customCertUploading, setCustomCertUploading] = useState(false);

  // Completion report state
  const [repAtt, setRepAtt] = useState(0);
  const [repRating, setRepRating] = useState('4.8');
  const [repSummary, setRepSummary] = useState('');
  const [repFeedback, setRepFeedback] = useState('');
  const [repDocName, setRepDocName] = useState('');
  const [repDocUrl, setRepDocUrl] = useState('');
  const [repUploadText, setRepUploadText] = useState({ tone: 'text-muted', text: 'PDF, CSV, DOC, or Image up to 10 MB' });

  useEffect(() => {
    if (!activeEvt) return;
    const evtTickets = myTickets.filter((t) => t.eventId === activeEvt.id);
    const evtCheckedIn = evtTickets.filter((t) => t.status === 'checked_in').length;
    setVrZone(activeEvt.venueZone || EventHubData.VENUE_ZONES[0]);
    setVrRoom(activeEvt.location || '');
    setVrChairs(Math.min(300, activeEvt.capacity || 100));
    setVrTables(4);
    setVrResources([]);
    setVrNotes('');
    setCertElig(activeEvt.registeredCount || evtTickets.length);
    setCertAtt(evtCheckedIn || activeEvt.attendedCount || activeEvt.registeredCount || 0);
    setRepAtt(evtCheckedIn || activeEvt.registeredCount || 0);
  }, [activeEvt?.id]);

  // Vendor profile form state
  const [vpForm, setVpForm] = useState({
    subtype: profile.subtype || 'club',
    organizationName: profile.organizationName || '',
    handle: profile.handle || '',
    tagline: profile.tagline || '',
    campus: profile.campus || (EventHubData.CAMPUSES && EventHubData.CAMPUSES[0]) || 'Main Campus',
    college: profile.college || '',
    contactPerson: profile.contactPerson || '',
    contactPhone: profile.contactPhone || '+251 91 000 0000',
    description: profile.description || '',
    avatar: profile.avatar || 'images/dbu-awards-stage.jpg',
    coverImage: profile.coverImage || 'images/dbu-campus-portico.jpg',
    website: profile.website || '',
    telegram: profile.telegram || '',
    instagram: profile.instagram || '',
    verificationMethod: profile.verificationMethod || 'upload_document',
    supportingDocument: profile.supportingDocument || '',
    supportingDocumentUrl: profile.supportingDocumentUrl || '',
    approvalNote: profile.approvalNote || '',
  });
  const [imgStatusMsg, setImgStatusMsg] = useState('');
  const [postForm, setPostForm] = useState({
    content: '',
    tag: 'Update',
    imageUrl: '',
    eventId: '',
  });
  const [postImgStatus, setPostImgStatus] = useState('');

  const mySocialPosts = useMemo(() => {
    const matched = getAllVendorProfiles(state).find(
      (v) => v.organizationName.toLowerCase() === (profile.organizationName || '').toLowerCase()
    );
    return matched ? matched.socialPosts : [];
  }, [profile.organizationName, state]);

  const totalLikes = useMemo(
    () => mySocialPosts.reduce((sum, p) => sum + (Number(p.likesCount) || Number(p.likesDisplay) || 553), 0),
    [mySocialPosts]
  );

  useEffect(() => {
    setVpForm({
      subtype: profile.subtype || 'club',
      organizationName: profile.organizationName || '',
      handle: profile.handle || '',
      tagline: profile.tagline || '',
      campus: profile.campus || (EventHubData.CAMPUSES && EventHubData.CAMPUSES[0]) || 'Main Campus',
      college: profile.college || '',
      contactPerson: profile.contactPerson || '',
      contactPhone: profile.contactPhone || '+251 91 000 0000',
      description: profile.description || '',
      avatar: profile.avatar || 'images/dbu-awards-stage.jpg',
      coverImage: profile.coverImage || 'images/dbu-campus-portico.jpg',
      website: profile.website || '',
      telegram: profile.telegram || '',
      instagram: profile.instagram || '',
      verificationMethod: profile.verificationMethod || 'upload_document',
      supportingDocument: profile.supportingDocument || '',
      supportingDocumentUrl: profile.supportingDocumentUrl || '',
      approvalNote: profile.approvalNote || '',
    });
  }, [profile]);

  const newProposalInitial = useMemo(
    () => ({
      title: '',
      category: 'Technology & AI',
      description: '',
      longDescription: '',
      date: '2027-01-15',
      time: '10:00 – 15:00',
      location: '',
      venueZone: EventHubData.VENUE_ZONES[0],
      organizer: profile.organizationName,
      organizerDepartment: profile.college || 'Debre Birhan University',
      capacity: 120,
      priceEtb: 0,
      image: EventHubData.EVENT_COVER_OPTIONS[0].path,
      targetAudience: 'All DBU Students',
      requiredResources: 'Projector & Screen, Tables & Chairs',
      registrationDeadline: '2027-01-13',
      certificateAvailable: true,
      vendorSubtype: profile.subtype || 'club',
      registrationFields: [],
    }),
    [profile.college, profile.organizationName, profile.subtype]
  );

  const kpiBar = (
    <div className="grid-kpi">
      <KpiCard
        iconName="Calendar"
        label="Total Events"
        value={myEvents.length}
        caption={`${approvedEvents.length} approved · ${pendingEvents.length} in review`}
      />
      <KpiCard
        iconName="Users"
        label={(
          <button type="button" className="kpi-label-link" onClick={() => goToSection('followers')}>
            Followers
          </button>
        )}
        value={profile.followersDisplay ?? myFollowers.length}
        caption={`${myFollowers.length} student followers`}
      />
      <KpiCard
        iconName="QrCode"
        label="Checked In"
        value={myTickets.filter((t) => t.status === 'checked_in').length}
        caption={`${myTickets.length} active QR passes`}
      />
      <KpiCard iconName="Star" label="Avg Event Rating" value={`${avgRating} / 5`} caption="Campus feedback" />
    </div>
  );

  let pageKicker = 'ORGANIZER STUDIO';
  let pageTitle = 'Event Studio';
  let pageSub = `Manage ${profile.organizationName} events, track check-ins, and review attendee feedback.`;

  if (activeSection === 'create-event') {
    pageKicker = 'NEW EVENT PROPOSAL';
    pageTitle = 'Create Event';
    pageSub = 'Configure event details, venue resources, and optional custom registration questions for Student Affairs review.';
  } else if (activeSection === 'manage-events') {
    if (!activeEvt) {
      pageKicker = 'EVENT OPERATIONS';
      pageTitle = 'Manage Events';
      pageSub = `Select any individual event under ${profile.organizationName} to edit details, view participants, check in QR passes, book venues, post notices, or request certificates.`;
    } else {
      pageKicker = 'MANAGING INDIVIDUAL EVENT';
      pageTitle = activeEvt.title;
      pageSub = `${formatEventDate(activeEvt.date)} · ${activeEvt.time} · ${activeEvt.location} (${activeEvt.venueZone})`;
    }
  } else if (activeSection === 'certificates-studio') {
    pageKicker = 'AUTOMATED CREDENTIAL ENGINE';
    pageTitle = 'Certificate Studio';
    pageSub = 'Automatically retrieve verified attendees from the database, preview templates, and generate personalized PDF certificates.';
  } else if (activeSection === 'posts') {
    pageKicker = 'ORGANIZER SOCIAL FEED';
    pageTitle = 'Social Posts';
    pageSub = `Share photos, behind-the-scenes updates, and event highlights directly on your public organizer profile.`;
  } else if (activeSection === 'followers') {
    pageKicker = 'COMMUNITY AUDIENCE';
    pageTitle = `Followers (${myFollowers.length})`;
    pageSub = `Students and campus members following ${profile.organizationName} for instant updates and event announcements.`;
  } else if (activeSection === 'analytics') {
    pageKicker = 'PERFORMANCE ANALYTICS';
    pageTitle = 'Event Analytics';
    pageSub = 'Track capacity fill rates, check-in turnout, and completion reports across all your DBU sessions.';
  } else if (activeSection === 'profile') {
    pageKicker = 'ORGANIZATION PROFILE';
    pageTitle = 'My Profile';
    pageSub = 'Manage your verified club or vendor credentials for Student Affairs governance.';
  }

  const goToSection = (sec) => {
    setActiveSection(sec);
    setManagedEventId(null);
    setStatusFlash('');
  };

  const openManageEvent = (evtId) => {
    setManagedEventId(evtId);
    setManagedEventTab('details');
    setActiveSection('manage-events');
    setStatusFlash('');
  };

  const renderSection = () => {
    if (activeSection === 'overview') {
      return (
        <>
          {kpiBar}
          {(!currentUser?.onboardingCompleted || Number(currentUser?.profileCompletion || 0) < 100) ? (
            <ProfileSetupBanner
              iconName="Building2"
              title="Complete your organization profile"
              subtitle="Add your details so students can find you."
              to={currentUser?.onboardingCompleted ? `${ROUTES.onboarding}?edit=1` : ROUTES.onboarding}
            />
          ) : null}
          <div className="split-12">
            <div className="col-span-8" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <section className="card-surface">
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <div>
                    <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Attendance Trends</h2>
                    <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                      Registration volume across your recent campus events
                    </p>
                  </div>
                  <button
                    type="button"
                    className="inline-gold-link"
                    style={{ background: 'none', border: 'none', fontSize: '0.875rem' }}
                    onClick={() => goToSection('manage-events')}
                  >
                    <span>Manage Events</span>
                    <Icon name="ArrowRight" size={14} />
                  </button>
                </div>
                <AttendanceTrendChart events={myEvents} />
              </section>

              <section className="card-surface">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    paddingBottom: '1rem',
                    borderBottom: '1px solid var(--hairline)',
                  }}
                >
                  <div>
                    <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Your Events</h2>
                    <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.15rem' }}>
                      Select any event to manage its participants, QR check-ins, venue, and announcements.
                    </p>
                  </div>
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => goToSection('manage-events')}>
                    View All ({myEvents.length})
                  </button>
                </div>
                <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                  {myEvents.length ? (
                    myEvents.slice(0, 4).map((evt) => {
                      const s = computeAvailableSeats(evt);
                      return (
                        <div key={evt.id} className="event-manage-card" style={{ padding: '1rem' }}>
                          <div className="event-manage-main">
                            <img
                              src={normalizeImagePath(evt.image)}
                              alt={evt.title}
                              className="event-manage-thumb"
                              referrerPolicy="no-referrer"
                            />
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                <VendorStatusBadge status={evt.status} />
                                <span className="mono text-muted" style={{ fontSize: '0.8125rem' }}>
                                  {formatEventDate(evt.date)}
                                </span>
                              </div>
                              <h3 style={{ marginTop: '0.35rem', fontSize: '1rem', fontWeight: 600 }}>{evt.title}</h3>
                              <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.15rem' }}>
                                {evt.location} · {evt.registeredCount}/{evt.capacity} registered
                              </p>
                              <div className="progress-track" style={{ height: '0.3125rem' }}>
                                <div className="progress-fill" style={{ width: `${s.fillPercent}%` }}></div>
                              </div>
                            </div>
                          </div>
                          <div className="event-manage-actions">
                            <button type="button" className="btn btn-gold btn-xs" onClick={() => openManageEvent(evt.id)}>
                              <Icon name="SlidersHorizontal" size={14} />
                              <span>Manage Event</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-muted" style={{ fontSize: '0.9375rem' }}>
                      No events created yet. Click Create Event to submit your first campus proposal.
                    </p>
                  )}
                </div>
              </section>
            </div>

            <aside className="col-span-4" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <section className="card-surface">
                <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Organizer Tools</h2>
                <div className="dash-tool-list">
                  <Link to={ROUTES.scanner} className="dash-tool-row">
                    <span className="kpi-icon-box is-gold" style={{ width: '2.5rem', height: '2.5rem' }}>
                      <Icon name="QrCode" size={18} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <p className="dash-tool-title">QR Check-in Scanner</p>
                      <p className="dash-tool-sub">Scan student passes at the door</p>
                    </div>
                  </Link>
                  <button type="button" className="dash-tool-row" onClick={() => goToSection('create-event')}>
                    <span className="kpi-icon-box is-gold" style={{ width: '2.5rem', height: '2.5rem' }}>
                      <Icon name="Calendar" size={18} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <p className="dash-tool-title">Create New Event</p>
                      <p className="dash-tool-sub">Submit your next DBU session</p>
                    </div>
                  </button>
                  <button type="button" className="dash-tool-row" onClick={() => goToSection('posts')}>
                    <span className="kpi-icon-box is-gold" style={{ width: '2.5rem', height: '2.5rem' }}>
                      <Icon name="MessageSquare" size={18} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <p className="dash-tool-title">Create Social Post</p>
                      <p className="dash-tool-sub">Publish updates &amp; photos to your feed</p>
                    </div>
                  </button>
                  <button type="button" className="dash-tool-row" onClick={() => goToSection('followers')}>
                    <span className="kpi-icon-box is-gold" style={{ width: '2.5rem', height: '2.5rem' }}>
                      <Icon name="Users" size={18} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <p className="dash-tool-title">View Followers ({myFollowers.length})</p>
                      <p className="dash-tool-sub">Students following your club</p>
                    </div>
                  </button>
                  <button type="button" className="dash-tool-row" onClick={() => goToSection('manage-events')}>
                    <span className="kpi-icon-box is-gold" style={{ width: '2.5rem', height: '2.5rem' }}>
                      <Icon name="SlidersHorizontal" size={18} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <p className="dash-tool-title">Manage Events</p>
                      <p className="dash-tool-sub">Edit, attendees, venue &amp; notices</p>
                    </div>
                  </button>
                  <button type="button" className="dash-tool-row" onClick={() => goToSection('analytics')}>
                    <span className="kpi-icon-box is-emerald" style={{ width: '2.5rem', height: '2.5rem' }}>
                      <Icon name="BarChart3" size={18} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <p className="dash-tool-title">Performance Analytics</p>
                      <p className="dash-tool-sub">View attendance &amp; fill rates</p>
                    </div>
                  </button>
                </div>
              </section>

              <section className="card-surface">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="text-gold">
                      <Icon name="MessageSquare" size={17} />
                    </span>
                    <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Recent Feedback</h2>
                  </div>
                  <span className="vendor-pill pending">
                    <Icon name="Star" size={12} />
                    <span>{avgRating}</span>
                  </span>
                </div>
                <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {myFeedback.length ? (
                    myFeedback.slice(0, 3).map((f) => (
                      <div key={f.id} className="dash-insight-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', fontSize: '0.875rem' }}>
                          <strong style={{ color: 'var(--ink)' }}>{f.eventTitle}</strong>
                          <span className="mono text-gold">{f.rating}/5</span>
                        </div>
                        <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                          &ldquo;{f.comment}&rdquo;
                        </p>
                      </div>
                    ))
                  ) : myReports.length ? (
                    myReports.slice(0, 2).map((r) => (
                      <div key={r.id} className="dash-insight-card">
                        <p style={{ fontSize: '0.875rem', fontWeight: 600 }}>{r.eventTitle}</p>
                        <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                          {r.feedbackHighlight || r.summary}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                      Verified student ratings for your events will appear here.
                    </p>
                  )}
                </div>
              </section>
            </aside>
          </div>
        </>
      );
    }

    if (activeSection === 'create-event') {
      if (!verified && currentUser?.role !== 'admin') {
        return (
          <div className="card-surface" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
              <VendorStatusBadge status={profile.verificationStatus} />
              <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Admin Verification Required</h2>
            </div>
            <p className="text-muted" style={{ marginTop: '0.75rem', fontSize: '0.9375rem', lineHeight: 1.6, maxWidth: '42rem' }}>
              All clubs, external organizers, and campus vendors must be verified by Student Affairs before creating event proposals.
            </p>
            <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-gold btn-sm" onClick={() => goToSection('profile')}>
                Complete Organization Profile
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => goToSection('overview')}>
                Back to Event Studio
              </button>
            </div>
          </div>
        );
      }

      return (
        <ProposalForm
          initialForm={newProposalInitial}
          isInline
          onSave={async (formData) => {
            const created = await createEvent(formData);
            setStatusFlash(`Submitted "${created.title}" for Student Affairs approval.`);
            setStatusTone('success');
            setActiveSection('manage-events');
            setManagedEventId(null);
            return `Submitted "${created.title}" — status: Pending Student Affairs Approval.`;
          }}
        />
      );
    }

    if (activeSection === 'manage-events') {
      if (!activeEvt) {
        const q = manageSearch.trim().toLowerCase();
        const filteredEvents = myEvents.filter((e) => {
          const matchStatus = manageFilter === 'all' || e.status === manageFilter;
          const matchQ =
            !q ||
            (e.title || '').toLowerCase().includes(q) ||
            (e.category || '').toLowerCase().includes(q) ||
            (e.location || '').toLowerCase().includes(q);
          return matchStatus && matchQ;
        });

        return (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
              <div className="dash-pill-tabs" role="tablist" aria-label="Filter events by status">
                {[
                  { id: 'all', label: `All (${myEvents.length})` },
                  { id: 'approved', label: 'Approved' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'rejected', label: 'Needs Revision' },
                  { id: 'completed', label: 'Completed' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`dash-pill-tab ${manageFilter === f.id ? 'active' : ''}`}
                    onClick={() => setManageFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div style={{ minWidth: 'min(100%, 16rem)', flex: '0 1 20rem' }}>
                <input
                  id="mgr-event-search"
                  type="search"
                  className="input"
                  value={manageSearch}
                  onChange={(e) => setManageSearch(e.target.value)}
                  placeholder="Filter your events..."
                />
              </div>
            </div>

            <div className="event-manage-list">
              {filteredEvents.length ? (
                filteredEvents.map((e) => {
                  const seats = computeAvailableSeats(e);
                  const evtTicketCount = myTickets.filter((t) => t.eventId === e.id).length;
                  const fieldCount = Array.isArray(e.registrationFields) ? e.registrationFields.length : 0;
                  return (
                    <article key={e.id} className="event-manage-card">
                      <div className="event-manage-main">
                        <img
                          src={normalizeImagePath(e.image)}
                          alt={e.title}
                          className="event-manage-thumb"
                          referrerPolicy="no-referrer"
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <VendorStatusBadge status={e.status} />
                            <span className="text-gold" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                              {e.category}
                            </span>
                            <span className="mono text-muted" style={{ fontSize: '0.875rem' }}>
                              {formatEventDate(e.date)} · {e.time}
                            </span>
                            <EventRatingBadge eventId={e.id} />
                          </div>
                          <h3 style={{ marginTop: '0.4rem', fontSize: '1.125rem', fontWeight: 600 }}>{e.title}</h3>
                          <p className="text-muted" style={{ marginTop: '0.2rem', fontSize: '0.875rem' }}>
                            {e.location} ({e.venueZone}) · {e.registeredCount}/{e.capacity} registered · {evtTicketCount} QR passes
                            {fieldCount ? ` · ${fieldCount} form field${fieldCount > 1 ? 's' : ''}` : ''}
                          </p>
                          {e.reviewNote ? (
                            <p className="text-crimson" style={{ marginTop: '0.35rem', fontSize: '0.875rem' }}>
                              Student Affairs Note: {e.reviewNote}
                            </p>
                          ) : null}
                          <div className="progress-track" style={{ maxWidth: '24rem', height: '0.3125rem' }}>
                            <div className="progress-fill" style={{ width: `${seats.fillPercent}%` }}></div>
                          </div>
                        </div>
                      </div>
                      <div className="event-manage-actions">
                        {e.status === 'approved' ? (
                          <Link to={ROUTES.eventDetails(e.id)} className="btn btn-outline btn-sm">
                            <Icon name="ExternalLink" size={14} />
                            <span>Public Page</span>
                          </Link>
                        ) : null}
                        <button type="button" className="btn btn-gold btn-sm" onClick={() => openManageEvent(e.id)}>
                          <Icon name="SlidersHorizontal" size={14} />
                          <span>Manage Event</span>
                        </button>
                      </div>
                    </article>
                  );
                })
              ) : (
                <div className="card-surface" style={{ padding: '2.5rem', textAlign: 'center' }}>
                  <p style={{ fontSize: '1.0625rem', fontWeight: 600 }}>No events match this filter</p>
                  <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.9375rem' }}>
                    Create a new event proposal or switch your status filter above.
                  </p>
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    style={{ marginTop: '1.25rem' }}
                    onClick={() => goToSection('create-event')}
                  >
                    <Icon name="PlusCircle" size={15} />
                    <span>Create Event</span>
                  </button>
                </div>
              )}
            </div>
          </>
        );
      }

      const evtTickets = myTickets.filter((t) => t.eventId === activeEvt.id);
      const evtCheckedIn = evtTickets.filter((t) => t.status === 'checked_in').length;
      const evtSeats = computeAvailableSeats(activeEvt);
      const evtFields = Array.isArray(activeEvt.registrationFields) ? activeEvt.registrationFields : [];
      const evtVenues = (state.venueRequests || []).filter((v) => v.eventId === activeEvt.id);
      const evtAnnouncements = (state.vendorAnnouncements || []).filter((a) => a.eventId === activeEvt.id);
      const evtCertReqs = (state.vendorCertRequests || []).filter((c) => c.eventId === activeEvt.id);
      const evtReports = (state.completionReports || []).filter((r) => r.eventId === activeEvt.id);

      const tabs = [
        { id: 'details', label: 'Details & Edit', icon: 'Edit3' },
        { id: 'participants', label: `Participants (${evtTickets.length})`, icon: 'Users' },
        { id: 'attendance', label: 'Attendance & QR', icon: 'QrCode' },
        { id: 'venue', label: 'Venue & Equipment', icon: 'Building2' },
        { id: 'announcements', label: 'Announcements', icon: 'Megaphone' },
        { id: 'certificates', label: 'Certificates & Report', icon: 'Award' },
      ];

      const editInitial = {
        ...activeEvt,
        registrationFields: JSON.parse(JSON.stringify(evtFields)),
      };

      return (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
            <button
              type="button"
              id="back-to-events-list"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setManagedEventId(null);
                setStatusFlash('');
              }}
            >
              <Icon name="ArrowLeft" size={15} />
              <span>Back to All Events</span>
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <VendorStatusBadge status={activeEvt.status} />
              {activeEvt.status === 'approved' ? (
                <Link to={ROUTES.eventDetails(activeEvt.id)} className="btn btn-outline btn-xs">
                  <Icon name="ExternalLink" size={13} />
                  <span>View Public Page</span>
                </Link>
              ) : null}
            </div>
          </div>

          <div className="grid-kpi">
            <KpiCard iconName="Users" label="Registered" value={activeEvt.registeredCount} caption={`of ${activeEvt.capacity} seats`} />
            <KpiCard iconName="QrCode" label="Checked In" value={evtCheckedIn} caption={`${evtTickets.length} QR passes`} />
            <KpiCard iconName="Calendar" label="Seats Left" value={evtSeats.availableSeats} caption={`${evtSeats.fillPercent}% capacity filled`} />
            <KpiCard
              iconName="ClipboardCheck"
              label="Custom Fields"
              value={evtFields.length}
              caption={evtFields.length ? 'Asked on registration' : '1-click registration'}
            />
          </div>

          <div className="dash-pill-tabs" role="tablist" aria-label="Manage individual event sections">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`dash-pill-tab ${managedEventTab === t.id ? 'active' : ''}`}
                onClick={() => {
                  setManagedEventTab(t.id);
                  setStatusFlash('');
                }}
              >
                <Icon name={t.icon} size={15} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {managedEventTab === 'details' ? (
            <>
              {activeEvt.reviewNote ? (
                <div className="status-box error" style={{ marginTop: 0 }}>
                  <strong>Student Affairs Feedback:</strong> {activeEvt.reviewNote}
                </div>
              ) : null}
              <ProposalForm
                initialForm={editInitial}
                existing={activeEvt}
                isInline
                onSave={async (formData, existingEvt) => {
                  const shouldResubmit = existingEvt.status === 'rejected' || existingEvt.status === 'pending';
                  await updateEvent(existingEvt.id, { ...formData, resubmit: shouldResubmit });
                  setStatusTone('success');
                  setStatusFlash(`Saved changes for "${formData.title}".`);
                  return shouldResubmit
                    ? `Updated "${formData.title}" and submitted to Student Affairs for review.`
                    : `Updated event details for "${formData.title}".`;
                }}
              />
            </>
          ) : managedEventTab === 'participants' ? (
            <div className="table-card">
              <div className="table-card-head">
                <div>
                  <h2 className="table-card-title">Event Participants ({evtTickets.length})</h2>
                  <p className="table-card-sub">
                    Registered students and submitted custom registration answers for this event.
                  </p>
                </div>
                <span className="table-count-chip mono">
                  {activeEvt.registeredCount} / {activeEvt.capacity} seats
                </span>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Department</th>
                      <th>Registration Answers</th>
                      <th>Ticket ID</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evtTickets.length ? (
                      evtTickets.map((t) => {
                        const hasResp = Array.isArray(t.registrationResponses) && t.registrationResponses.length > 0;
                        return (
                          <tr key={t.id}>
                            <td>
                              <p style={{ fontWeight: 600 }}>{t.studentName}</p>
                              <p className="mono text-muted" style={{ fontSize: '0.875rem' }}>
                                {t.studentEmail}
                              </p>
                            </td>
                            <td className="text-muted" style={{ fontSize: '0.875rem' }}>
                              {t.studentDepartment}
                            </td>
                            <td style={{ fontSize: '0.875rem' }}>
                              {hasResp ? (
                                t.registrationResponses.map((r) => (
                                  <div key={r.id || r.label}>
                                    <strong>{r.label}:</strong> {r.value}
                                  </div>
                                ))
                              ) : (
                                <span className="text-muted">Standard profile registration</span>
                              )}
                            </td>
                            <td className="mono text-gold" style={{ fontSize: '0.875rem' }}>
                              {t.id}
                            </td>
                            <td>
                              <span className={`status-badge ${t.status === 'checked_in' ? 'is-verified' : 'is-registered'}`}>
                                {t.status === 'checked_in' ? 'Checked In' : 'Confirmed'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="text-muted" style={{ padding: '2rem', textAlign: 'center' }}>
                          No student passes registered for this event yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : managedEventTab === 'attendance' ? (
            <>
              <div
                className="card-surface"
                style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}
              >
                <div>
                  <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Door Attendance Check-In</h2>
                  <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                    Verify attendees for {activeEvt.title} directly below or launch the live camera scanner.
                  </p>
                </div>
                <Link to={ROUTES.scanner} className="btn btn-gold btn-sm">
                  <Icon name="ScanLine" size={15} />
                  <span>Open Full QR Scanner</span>
                </Link>
              </div>
              <div className="table-card">
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Ticket ID</th>
                        <th>Participant</th>
                        <th>Department</th>
                        <th>Status</th>
                        <th className="col-right">Check-In</th>
                      </tr>
                    </thead>
                    <tbody>
                      {evtTickets.length ? (
                        evtTickets.map((t) => (
                          <tr key={t.id}>
                            <td className="mono text-gold" style={{ fontSize: '0.875rem' }}>
                              {t.id}
                            </td>
                            <td style={{ fontWeight: 600 }}>{t.studentName}</td>
                            <td className="text-muted" style={{ fontSize: '0.875rem' }}>
                              {t.studentDepartment}
                            </td>
                            <td>
                              <span className={`status-badge ${t.status === 'checked_in' ? 'is-verified' : 'is-registered'}`}>
                                {t.status === 'checked_in' ? 'Checked In' : 'Ready for Scan'}
                              </span>
                            </td>
                            <td className="col-right">
                              {t.status === 'checked_in' ? (
                                <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--ink)' }}>
                                  Verified
                                </span>
                              ) : (
                                <Link to={`${ROUTES.scanner}?event=${encodeURIComponent(activeEvt.id)}`} className="btn btn-outline btn-xs">
                                  Verify in Scanner
                                </Link>
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="text-muted" style={{ padding: '2rem', textAlign: 'center' }}>
                            No QR passes issued for this event yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : managedEventTab === 'venue' ? (
            <div className="split-12">
              <div className="table-card col-span-7">
                <div className="table-card-head">
                  <div>
                    <h2 className="table-card-title">Venue &amp; Resource Requests ({evtVenues.length})</h2>
                    <p className="table-card-sub">Hall bookings and audio/seating allocations linked to this event.</p>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Hall &amp; Zone</th>
                        <th>Equipment &amp; Seating</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {evtVenues.length ? (
                        evtVenues.map((v) => (
                          <tr key={v.id}>
                            <td>
                              <p style={{ fontWeight: 600 }}>{v.room}</p>
                              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                                {v.venueZone} · {v.eventDate}
                              </p>
                            </td>
                            <td className="text-muted" style={{ fontSize: '0.875rem' }}>
                              <p>{(v.resources || []).join(', ') || 'Standard layout'}</p>
                              <p className="mono" style={{ marginTop: '0.15rem' }}>
                                {v.chairsCount} chairs · {v.tablesCount} tables
                              </p>
                            </td>
                            <td>
                              <VendorStatusBadge status={v.status} />
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="text-muted" style={{ padding: '2rem', textAlign: 'center' }}>
                            No venue requests submitted for this event yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card-surface col-span-5">
                <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Request Venue / Equipment</h2>
                <form
                  id="single-venue-request-form"
                  style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const chairsErr = validateNumber(vrChairs, { min: 0, max: 5000, integer: true, label: 'Chairs needed' });
                    const tablesErr = validateNumber(vrTables, { min: 0, max: 1000, integer: true, label: 'Tables needed' });
                    if (chairsErr || tablesErr) {
                      setStatusTone('error');
                      setStatusFlash(chairsErr || tablesErr);
                      return;
                    }
                    submitVenueRequest({
                      eventId: activeEvt.id,
                      eventTitle: activeEvt.title,
                      eventDate: activeEvt.date,
                      venueZone: vrZone,
                      room: vrRoom,
                      chairsCount: vrChairs,
                      tablesCount: vrTables,
                      resources: vrResources,
                      notes: vrNotes,
                    });
                    setStatusTone('success');
                    setStatusFlash(`Venue & equipment request submitted for "${activeEvt.title}".`);
                    setVrNotes('');
                  }}
                >
                  <div className="grid-2">
                    <div>
                      <label className="auth-field-label" htmlFor="vr-zone">
                        Campus Zone
                      </label>
                      <CustomSelect
                        id="vr-zone"
                        value={vrZone}
                        onChange={setVrZone}
                        options={EventHubData.VENUE_ZONES.map((z) => ({ value: z, label: z }))}
                        ariaLabel="Campus Zone"
                      />
                    </div>
                    <div>
                      <label className="auth-field-label" htmlFor="vr-room">
                        Hall / Room
                      </label>
                      <input
                        id="vr-room"
                        className="input"
                        value={vrRoom}
                        onChange={(e) => setVrRoom(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="grid-2">
                    <div>
                      <label className="auth-field-label" htmlFor="vr-chairs">
                        Chairs Needed
                      </label>
                      <input
                        id="vr-chairs"
                        type="number"
                        className="input mono"
                        value={vrChairs}
                        min={0}
                        max={5000}
                        step={1}
                        onKeyDown={(e) => preventInvalidNumberKey(e)}
                        onChange={(e) => setVrChairs(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="auth-field-label" htmlFor="vr-tables">
                        Tables Needed
                      </label>
                      <input
                        id="vr-tables"
                        type="number"
                        className="input mono"
                        value={vrTables}
                        min={0}
                        max={1000}
                        step={1}
                        onKeyDown={(e) => preventInvalidNumberKey(e)}
                        onChange={(e) => setVrTables(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <p className="auth-field-label">Equipment</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {(EventHubData.VENDOR_RESOURCE_OPTIONS || []).slice(0, 5).map((r) => (
                        <label key={r} className="resource-check-item" style={{ padding: '0.4rem 0.65rem' }}>
                          <input
                            type="checkbox"
                            checked={vrResources.includes(r)}
                            onChange={(e) =>
                              setVrResources((prev) =>
                                e.target.checked ? [...prev, r] : prev.filter((x) => x !== r)
                              )
                            }
                          />
                          <span>{r}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <textarea
                    id="vr-notes"
                    rows={2}
                    className="textarea"
                    value={vrNotes}
                    onChange={(e) => setVrNotes(e.target.value)}
                    placeholder="Setup timing, power outlets, or staging notes."
                  />
                  <button type="submit" className="btn btn-gold btn-sm">
                    Submit Venue Request
                  </button>
                </form>
              </div>
            </div>
          ) : managedEventTab === 'announcements' ? (
            <div className="split-12">
              <div className="card-surface col-span-7">
                <h2
                  style={{
                    fontSize: '1.0625rem',
                    fontWeight: 600,
                    paddingBottom: '0.875rem',
                    borderBottom: '1px solid var(--hairline)',
                  }}
                >
                  Sent Announcements ({evtAnnouncements.length})
                </h2>
                <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                  {evtAnnouncements.length ? (
                    evtAnnouncements.map((a) => (
                      <div key={a.id} className="dash-insight-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <strong style={{ fontSize: '0.9375rem' }}>{a.title}</strong>
                          <span className="mono text-muted" style={{ fontSize: '0.8125rem' }}>
                            {a.publishedAt}
                          </span>
                        </div>
                        <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.875rem' }}>
                          {a.message}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-muted" style={{ fontSize: '0.9375rem' }}>
                      No announcements sent for this event yet.
                    </p>
                  )}
                </div>
              </div>

              <div className="card-surface col-span-5">
                <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Notify Registered Attendees</h2>
                {activeEvt.status === 'approved' || activeEvt.status === 'completed' ? (
                  <form
                    id="single-announce-form"
                    style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const res = publishVendorAnnouncement({
                        eventId: activeEvt.id,
                        title: annTitle,
                        message: annMsg,
                      });
                      setStatusTone(res.ok ? 'success' : 'error');
                      setStatusFlash(
                        res.ok
                          ? `Announcement sent to students registered for "${activeEvt.title}".`
                          : res.message
                      );
                      if (res.ok) {
                        setAnnTitle('');
                        setAnnMsg('');
                      }
                    }}
                  >
                    <div>
                      <label className="auth-field-label" htmlFor="ann-title">
                        Subject
                      </label>
                      <input
                        id="ann-title"
                        className="input"
                        value={annTitle}
                        onChange={(e) => setAnnTitle(e.target.value)}
                        placeholder="e.g., Check-in Desk Opens at 08:30"
                        required
                      />
                    </div>
                    <div>
                      <label className="auth-field-label" htmlFor="ann-msg">
                        Message
                      </label>
                      <textarea
                        id="ann-msg"
                        rows={3}
                        className="textarea"
                        value={annMsg}
                        onChange={(e) => setAnnMsg(e.target.value)}
                        placeholder="Share schedule reminders, room updates, or bring-along instructions."
                        required
                      />
                    </div>
                    <button type="submit" className="btn btn-gold btn-sm">
                      <Icon name="Megaphone" size={14} />
                      <span>Publish Notice</span>
                    </button>
                  </form>
                ) : (
                  <p className="text-muted" style={{ marginTop: '0.75rem', fontSize: '0.875rem' }}>
                    Announcements unlock automatically once Student Affairs approves this event.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <CertificateStudioPanel
                events={myEvents}
                initialEventId={activeEvt.id}
                organizerNameDefault={profile.organizationName}
                signatoryDefault={currentUser?.name || profile.contactPerson}
                onStatus={(tone, msg) => {
                  setStatusTone(tone);
                  setStatusFlash(msg);
                }}
              />
              <div className="split-12">
              <div className="card-surface col-span-6" style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Certificate Authorization</h2>
                  <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                    Submit verified attendance to Student Affairs to unlock digital certificates for attendees.
                  </p>
                </div>
                {evtCertReqs.length ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                    {evtCertReqs.map((c) => (
                      <div key={c.id} className="dash-insight-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                          <span className="mono" style={{ fontSize: '0.875rem' }}>
                            {c.checkedInCount} / {c.eligibleCount} checked in
                          </span>
                          <VendorStatusBadge status={c.status} />
                        </div>
                        <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                          {c.note || 'Submitted for Student Affairs sign-off'}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}

                {activeEvt.status === 'approved' || activeEvt.status === 'completed' ? (
                  <form
                    id="single-cert-form"
                    style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const res = requestVendorCertificates({
                        eventId: activeEvt.id,
                        eligibleCount: certElig,
                        checkedInCount: certAtt,
                        note: certNote,
                      });
                      setStatusTone(res.ok ? 'success' : 'error');
                      setStatusFlash(
                        res.ok
                          ? `Certificate authorization requested for "${activeEvt.title}".`
                          : res.message
                      );
                      if (res.ok) setCertNote('');
                    }}
                  >
                    <div className="grid-2">
                      <div>
                        <label className="auth-field-label" htmlFor="cert-elig">
                          Registered
                        </label>
                        <input
                          id="cert-elig"
                          type="number"
                          min={0}
                          max={10000}
                          step={1}
                          className="input mono"
                          value={certElig}
                          onKeyDown={(e) => preventInvalidNumberKey(e)}
                          onChange={(e) => setCertElig(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="auth-field-label" htmlFor="cert-att">
                          Checked-In Eligible
                        </label>
                        <input
                          id="cert-att"
                          type="number"
                          min={0}
                          max={10000}
                          step={1}
                          className="input mono"
                          value={certAtt}
                          onKeyDown={(e) => preventInvalidNumberKey(e)}
                          onChange={(e) => setCertAtt(e.target.value)}
                        />
                      </div>
                    </div>
                    <textarea
                      id="cert-note"
                      rows={2}
                      className="textarea"
                      value={certNote}
                      onChange={(e) => setCertNote(e.target.value)}
                      placeholder="Attendance sign-off note for Student Affairs review."
                    />
                    <button type="submit" className="btn btn-gold btn-sm">
                      <Icon name="Award" size={14} />
                      <span>Request Certificates</span>
                    </button>
                  </form>
                ) : (
                  <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                    Certificates can be requested once this event is approved.
                  </p>
                )}
              </div>

              <div className="card-surface col-span-12" style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Upload &amp; Send Custom Certificate File</h2>
                  <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                    Upload your custom certificate PDF, document, or image to issue directly to registered/checked-in attendees for this event.
                  </p>
                </div>
                <form
                  id="custom-cert-issue-form"
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const res = issueCustomCertificate({
                      eventId: activeEvt.id,
                      title: customCertTitle,
                      hoursCompleted: customCertHours,
                      fileUrl: customCertUrl,
                      fileName: customCertName,
                    });
                    setStatusTone(res.ok ? 'success' : 'error');
                    setStatusFlash(res.message);
                    if (res.ok) {
                      setCustomCertUrl('');
                      setCustomCertName('');
                    }
                  }}
                >
                  <div className="grid-2">
                    <div>
                      <label className="auth-field-label" htmlFor="cc-title">
                        Certificate Title
                      </label>
                      <input
                        id="cc-title"
                        className="input"
                        value={customCertTitle}
                        onChange={(e) => setCustomCertTitle(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="auth-field-label" htmlFor="cc-hours">
                        Credited Hours
                      </label>
                      <input
                        id="cc-hours"
                        type="number"
                        className="input mono"
                        value={customCertHours}
                        min={1}
                        max={100}
                        step={1}
                        onKeyDown={(e) => preventInvalidNumberKey(e)}
                        onChange={(e) => setCustomCertHours(e.target.value)}
                      />
                    </div>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.75rem',
                      border: '1px dashed var(--hairline-strong)',
                      borderRadius: '0.5rem',
                      background: 'var(--surface)',
                    }}
                  >
                    <label htmlFor="cc-file-upload" className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
                      <span>{customCertUploading ? 'Uploading...' : 'Choose Certificate File (PDF/Image)'}</span>
                    </label>
                    <input
                      id="cc-file-upload"
                      type="file"
                      style={{ display: 'none' }}
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setCustomCertUploading(true);
                        const res = await uploadFile(file);
                        setCustomCertUploading(false);
                        if (res.ok && res.url) {
                          setCustomCertUrl(res.url);
                          setCustomCertName(file.name);
                          setStatusTone('success');
                          setStatusFlash(`Uploaded certificate file "${file.name}". Ready to send.`);
                        } else {
                          setStatusTone('error');
                          setStatusFlash(res.message || 'File upload failed.');
                        }
                      }}
                    />
                    <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
                      {customCertName ? `Attached: ${customCertName}` : 'No file chosen (PDF, image, doc)'}
                    </span>
                  </div>
                  <button type="submit" className="btn btn-gold btn-sm" disabled={!customCertUrl}>
                    <Icon name="Award" size={14} />
                    <span>Send Custom Certificate to Attendees</span>
                  </button>
                </form>
              </div>

              <div className="card-surface col-span-6" style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Post-Event Completion Report</h2>
                  <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                    Record attendance summary, outcomes, and attendee feedback for this event.
                  </p>
                </div>
                {evtReports.map((r) => (
                  <div key={r.id} className="dash-insight-card is-emerald">
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                      <strong>Submitted Report</strong>
                      <span className="mono text-gold">
                        {r.rating}/5 · {r.attendedTotal}/{r.registeredTotal} attended
                      </span>
                    </div>
                    <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.875rem' }}>
                      {r.summary}
                    </p>
                    {r.evidenceFileUrl ? (
                      <p style={{ marginTop: '0.35rem', fontSize: '0.8125rem' }}>
                        <a href={r.evidenceFileUrl} target="_blank" rel="noopener noreferrer" className="text-gold">
                          View Report Evidence ({r.evidenceFileName || 'File'})
                        </a>
                      </p>
                    ) : null}
                  </div>
                ))}

                <form
                  id="single-report-form"
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const attErr = validateNumber(repAtt, { min: 0, max: 10000, integer: true, label: 'Actual attendance' });
                    const rateErr = validateNumber(repRating, { min: 1, max: 5, integer: false, label: 'Rating' });
                    if (attErr || rateErr) {
                      setStatusTone('error');
                      setStatusFlash(attErr || rateErr);
                      return;
                    }
                    submitCompletionReport({
                      eventId: activeEvt.id,
                      attendedTotal: repAtt,
                      rating: repRating,
                      summary: repSummary,
                      feedbackHighlight: repFeedback,
                      evidenceFileName: repDocName,
                      evidenceFileUrl: repDocUrl,
                    });
                    setStatusTone('success');
                    setStatusFlash(`Completion report saved for "${activeEvt.title}".`);
                    setRepSummary('');
                    setRepFeedback('');
                  }}
                >
                  <div className="grid-2">
                    <div>
                      <label className="auth-field-label" htmlFor="rep-att">
                        Actual Attendance
                      </label>
                      <input
                        id="rep-att"
                        type="number"
                        className="input mono"
                        value={repAtt}
                        min={0}
                        max={10000}
                        step={1}
                        onKeyDown={(e) => preventInvalidNumberKey(e)}
                        onChange={(e) => setRepAtt(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="auth-field-label" htmlFor="rep-rating">
                        Rating (1–5)
                      </label>
                      <input
                        id="rep-rating"
                        type="number"
                        step="0.1"
                        min="1"
                        max="5"
                        className="input mono"
                        value={repRating}
                        onKeyDown={(e) => preventInvalidNumberKey(e, { allowDecimal: true })}
                        onChange={(e) => setRepRating(e.target.value)}
                      />
                    </div>
                  </div>
                  <textarea
                    id="rep-summary"
                    rows={3}
                    className="textarea"
                    value={repSummary}
                    onChange={(e) => setRepSummary(e.target.value)}
                    placeholder="Summarize session outcomes and venue handover."
                    required
                  />
                  <input
                    id="rep-feedback"
                    className="input"
                    value={repFeedback}
                    onChange={(e) => setRepFeedback(e.target.value)}
                    placeholder="Key participant feedback highlight"
                  />
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.75rem',
                      border: '1px dashed var(--hairline-strong)',
                      borderRadius: '0.5rem',
                      background: 'var(--surface)',
                    }}
                  >
                    <label htmlFor="rep-evidence-upload" className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
                      <span>Upload Attendance / Report File</span>
                    </label>
                    <input
                      id="rep-evidence-upload"
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.csv,image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files && e.target.files[0];
                        if (!file) return;
                        setRepUploadText({ tone: 'text-gold', text: `Uploading "${file.name}"...` });
                        const res = await uploadFile(file);
                        if (res.ok && res.url) {
                          setRepDocName(res.fileName || file.name);
                          setRepDocUrl(res.url);
                          setRepUploadText({ tone: 'text-emerald', text: `Uploaded "${res.fileName || file.name}".` });
                        } else {
                          setRepUploadText({ tone: 'text-crimson', text: res.message || 'Upload failed.' });
                        }
                      }}
                    />
                    <span id="rep-upload-status" className={repUploadText.tone} style={{ fontSize: '0.8125rem' }}>
                      {repUploadText.text}
                    </span>
                  </div>
                  <button type="submit" className="btn btn-outline btn-sm">
                    Save Completion Report
                  </button>
                </form>
              </div>
              </div>
            </div>
          )}
        </>
      );
    }

    if (activeSection === 'certificates-studio') {
      return (
        <CertificateStudioPanel
          events={myEvents}
          organizerNameDefault={profile.organizationName}
          signatoryDefault={currentUser?.name || profile.contactPerson}
          onStatus={(tone, msg) => {
            setStatusTone(tone);
            setStatusFlash(msg);
          }}
        />
      );
    }

    if (activeSection === 'posts') {
      const handlePostImageUpload = async (file) => {
        if (!file) return;
        setPostImgStatus('Uploading image...');
        const res = await uploadImage(file);
        if (res.ok && res.url) {
          setPostForm((p) => ({ ...p, imageUrl: res.url }));
          setPostImgStatus('Photo attached cleanly.');
        } else {
          setPostImgStatus(res.message || 'Image upload failed.');
        }
      };

      return (
        <div className="social-studio-wrap">
          <form
            id="vendor-social-composer"
            className="card-surface social-composer-card"
            onSubmit={(e) => {
              e.preventDefault();
              const res = createVendorPost(postForm);
              if (!res.ok) {
                setStatusTone('error');
                setStatusFlash(res.message || 'Could not publish post.');
                return;
              }
              setPostForm({ content: '', tag: 'Update', imageUrl: '', eventId: '' });
              setPostImgStatus('');
              setStatusTone('success');
              setStatusFlash('Social post published to your organizer profile feed.');
            }}
          >
            <div className="social-composer-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                <img
                  src={normalizeImagePath(profile.avatar || 'images/dbu-awards-stage.jpg')}
                  alt={profile.organizationName}
                  className="social-post-avatar"
                  referrerPolicy="no-referrer"
                />
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontWeight: 600, color: 'var(--ink)' }}>{profile.organizationName}</p>
                  <p className="text-muted" style={{ fontSize: '0.8125rem' }}>
                    Posting publicly as {profile.handle || '@organizer'}
                  </p>
                </div>
              </div>

              <Link
                to={ROUTES.vendorProfile(profile.organizationName)}
                className="btn btn-outline btn-sm"
              >
                <Icon name="ExternalLink" size={14} />
                <span>View Public Profile</span>
              </Link>
            </div>

            <textarea
              id="vendor-post-content"
              rows={3}
              className="textarea"
              value={postForm.content}
              onChange={(e) => setPostForm((p) => ({ ...p, content: e.target.value }))}
              placeholder={`Share an update, teaser photo, or announcement from ${profile.organizationName}...`}
            />

            {postForm.imageUrl ? (
              <div className="social-composer-img-preview">
                <img src={normalizeImagePath(postForm.imageUrl)} alt="Post attachment preview" referrerPolicy="no-referrer" />
                <button
                  type="button"
                  className="btn btn-outline btn-xs social-composer-remove-img"
                  onClick={() => setConfirmRemovePhoto(true)}
                >
                  <Icon name="X" size={13} />
                  <span>Remove Photo</span>
                </button>
              </div>
            ) : null}

            <div className="social-composer-controls">
              <div className="social-composer-attach-row">
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                  <Icon name="Image" size={15} />
                  <span>Add Photo</span>
                  <input
                    id="vendor-post-image-input"
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => handlePostImageUpload(e.target.files && e.target.files[0])}
                  />
                </label>

                <CustomSelect
                  id="vendor-post-tag"
                  value={postForm.tag}
                  onChange={(val) => setPostForm((p) => ({ ...p, tag: val }))}
                  options={[
                    { value: 'Update', label: 'Update' },
                    { value: 'Announcement', label: 'Announcement' },
                    { value: 'Behind the Scenes', label: 'Behind the Scenes' },
                    { value: 'Event Recap', label: 'Event Recap' },
                    { value: 'Call for Volunteers', label: 'Call for Volunteers' },
                  ]}
                  ariaLabel="Post topic"
                  style={{ width: 'auto', minWidth: '10rem' }}
                />

                {myEvents.length ? (
                  <CustomSelect
                    id="vendor-post-event"
                    value={postForm.eventId}
                    onChange={(val) => setPostForm((p) => ({ ...p, eventId: val }))}
                    options={[
                      { value: '', label: 'Attach event (optional)' },
                      ...myEvents.map((ev) => ({ value: ev.id, label: ev.title })),
                    ]}
                    ariaLabel="Attach event"
                    style={{ width: 'auto', minWidth: '13rem', maxWidth: '18rem' }}
                  />
                ) : null}
              </div>

              <button type="submit" id="vendor-post-submit-btn" className="btn btn-gold btn-sm">
                <Icon name="Send" size={14} />
                <span>Publish Post</span>
              </button>
            </div>

            {postImgStatus ? (
              <p className="text-gold" style={{ fontSize: '0.8125rem', margin: 0 }}>
                {postImgStatus}
              </p>
            ) : null}
          </form>

          <div className="social-feed-head-row">
            <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>
              Published Feed Posts ({mySocialPosts.length})
            </h2>
          </div>

          {mySocialPosts.length ? (
            <div className="vendor-feed-list">
              {mySocialPosts.map((post) => (
                <SocialPostCard
                  key={post.id}
                  post={post}
                  verified={verified}
                  canDelete
                  onToggleLike={toggleLikeVendorPost}
                  onDelete={(id) => {
                    deleteVendorPost(id);
                    setStatusTone('success');
                    setStatusFlash('Post deleted from your organizer feed.');
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="card-surface" style={{ padding: '2rem', textAlign: 'center' }}>
              <p className="text-muted">No social posts published yet. Write your first update above!</p>
            </div>
          )}
        </div>
      );
    }

    if (activeSection === 'followers') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="table-card">
            <div className="table-card-head">
              <div>
                <h2 className="table-card-title">Student Followers ({myFollowers.length})</h2>
                <p className="table-card-sub">
                  Students and campus members who follow {profile.organizationName} to receive updates and event notifications.
                </p>
              </div>
              <span className="table-count-chip mono">
                {profile.followersDisplay ?? myFollowers.length} Followers
              </span>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student Name</th>
                    <th>Department</th>
                    <th>Student ID</th>
                    <th>Academic Year</th>
                    <th>Followed Date</th>
                  </tr>
                </thead>
                <tbody>
                  {myFollowers.length ? (
                    myFollowers.map((f) => (
                      <tr key={f.id || f.studentEmail}>
                        <td style={{ fontWeight: 600 }}>
                          {f.studentName}
                          <p className="mono text-muted" style={{ fontSize: '0.8125rem' }}>
                            {f.studentEmail}
                          </p>
                        </td>
                        <td className="text-muted" style={{ fontSize: '0.875rem' }}>
                          {f.studentDepartment}
                        </td>
                        <td className="mono text-gold" style={{ fontSize: '0.875rem' }}>
                          {f.studentIdNumber || 'DBU/STU'}
                        </td>
                        <td className="text-muted" style={{ fontSize: '0.875rem' }}>
                          {f.yearLevel || 'Undergraduate'}
                        </td>
                        <td className="mono text-muted" style={{ fontSize: '0.875rem' }}>
                          {f.followedAt || 'Recently'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="text-muted" style={{ padding: '2.5rem', textAlign: 'center' }}>
                        No student followers recorded yet. Followers will appear here when students click Follow on your public organizer profile.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      );
    }

    if (activeSection === 'analytics') {
      return (
        <>
          {kpiBar}
          <div className="split-12">
            <section className="card-surface col-span-7">
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Capacity &amp; Fill Rate by Event</h2>
              <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
                {myEvents.length ? (
                  myEvents.map((evt) => {
                    const s = computeAvailableSeats(evt);
                    return (
                      <div key={evt.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', fontSize: '0.9375rem' }}>
                          <button
                            type="button"
                            style={{ background: 'none', border: 'none', padding: 0, fontWeight: 600, color: 'var(--ink)', textAlign: 'left' }}
                            onClick={() => openManageEvent(evt.id)}
                          >
                            {evt.title}
                          </button>
                          <span className="mono text-gold" style={{ fontSize: '0.875rem' }}>
                            {evt.registeredCount}/{evt.capacity} ({s.fillPercent}%)
                          </span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${s.fillPercent}%` }}></div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-muted">No event analytics available yet.</p>
                )}
              </div>
            </section>

            <section className="card-surface col-span-5">
              <h2
                style={{
                  fontSize: '1.125rem',
                  fontWeight: 600,
                  paddingBottom: '0.875rem',
                  borderBottom: '1px solid var(--hairline)',
                }}
              >
                Completion Reports ({myReports.length})
              </h2>
              <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                {myReports.length ? (
                  myReports.map((r) => (
                    <div key={r.id} className="dash-insight-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <strong style={{ fontSize: '0.9375rem' }}>{r.eventTitle}</strong>
                        <span className="mono text-gold">{r.rating}/5</span>
                      </div>
                      <p className="text-muted" style={{ marginTop: '0.3rem', fontSize: '0.875rem' }}>
                        {r.summary}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                    Open any event under Manage Events to submit its post-event completion report.
                  </p>
                )}
              </div>
            </section>
          </div>
        </>
      );
    }

    const handlePhotoUpload = async (field, file) => {
      if (!file) return;
      setImgStatusMsg(`Uploading ${field === 'avatar' ? 'profile photo' : 'cover photo'}...`);
      const res = await uploadImage(file);
      if (res.ok && res.url) {
        setVpForm((p) => ({ ...p, [field]: res.url }));
        setImgStatusMsg(
          `${field === 'avatar' ? 'Profile photo' : 'Cover photo'} ready — click Save Profile to publish.`
        );
      } else {
        setImgStatusMsg(res.message || 'Image upload failed.');
      }
    };

    const handleOnboardingLogoUpload = async (file) => {
      if (!file) return;
      if (!file.type.startsWith('image/') || file.size > 1.3 * 1024 * 1024) {
        setStatusTone('error');
        setStatusFlash('Choose an organization logo smaller than 1.3 MB.');
        return;
      }
      try {
        const result = await uploadImage(file);
        if (!result.ok || !result.url) throw new Error(result.message || 'Could not upload the organization logo.');
        setOnboardingForm((form) => ({ ...form, organizationLogoUrl: result.url }));
        setStatusTone('success');
        setStatusFlash('Organization logo uploaded. Save organization settings to publish it.');
      } catch (error) {
        setStatusTone('error');
        setStatusFlash(error.message || 'Could not upload the organization logo.');
      }
    };

    const toggleOnboardingSetting = (field, value) => {
      setOnboardingForm((form) => ({
        ...form,
        [field]: form[field].includes(value)
          ? form[field].filter((item) => item !== value)
          : [...form[field], value],
      }));
    };

    return (
      <>
      <div className="org-social-profile-editor">
        <div className="org-social-cover-card">
          <div className="org-social-cover-preview">
            <img
              src={normalizeImagePath(vpForm.coverImage)}
              alt="Profile cover"
              referrerPolicy="no-referrer"
            />
            <label className="btn btn-outline btn-xs org-cover-upload-btn" style={{ cursor: 'pointer' }}>
              <Icon name="Camera" size={14} />
              <span>Change Cover Photo</span>
              <input
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => handlePhotoUpload('coverImage', e.target.files && e.target.files[0])}
              />
            </label>
          </div>

          <div className="org-social-identity-bar">
            <div className="org-social-avatar-edit">
              <img
                src={normalizeImagePath(vpForm.avatar)}
                alt={vpForm.organizationName || 'Organizer avatar'}
                className="org-social-avatar-img"
                referrerPolicy="no-referrer"
              />
              <label className="org-avatar-camera-btn" title="Change profile photo" style={{ cursor: 'pointer' }}>
                <Icon name="Camera" size={14} />
                <input
                  id="vp-avatar-upload"
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => handlePhotoUpload('avatar', e.target.files && e.target.files[0])}
                />
              </label>
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '1.375rem', fontWeight: 700, color: 'var(--ink)' }}>
                  {vpForm.organizationName || 'Your Organization'}
                </h2>
                <VendorStatusBadge status={profile.verificationStatus} />
              </div>
              <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                {vpForm.handle || '@organizer'} · {vpForm.campus} · {approvedEvents.length} published posts
              </p>
              {imgStatusMsg ? (
                <p className="text-gold" style={{ fontSize: '0.8125rem', marginTop: '0.25rem', fontWeight: 500 }}>
                  {imgStatusMsg}
                </p>
              ) : null}
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={() => goToSection('posts')}
              >
                <Icon name="Plus" size={14} />
                <span>Create Post</span>
              </button>
              <Link
                to={ROUTES.vendorProfile(vpForm.organizationName || profile.organizationName)}
                className="btn btn-outline btn-sm"
              >
                <Icon name="ExternalLink" size={14} />
                <span>View Public Page</span>
              </Link>
            </div>
          </div>
        </div>

        <div className="card-surface" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h3 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Followers &amp; Likes Overview</h3>
          <div className="grid-2" style={{ gap: '1rem' }}>
            <div style={{ padding: '1.25rem', background: 'var(--surface)', borderRadius: 'var(--radius-md)', border: '1px solid var(--hairline)', textAlign: 'center' }}>
              <p className="font-display tabular text-gold" style={{ fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.1 }}>
                {myFollowers.length}
              </p>
              <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--ink)', marginTop: '0.25rem' }}>
                <button type="button" className="kpi-label-link" onClick={() => goToSection('followers')}>
                  Followers
                </button>
              </p>
            </div>
            <div style={{ padding: '1.25rem', background: 'var(--surface)', borderRadius: 'var(--radius-md)', border: '1px solid var(--hairline)', textAlign: 'center' }}>
              <p className="font-display tabular text-gold" style={{ fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.1 }}>
                {totalLikes}
              </p>
              <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--ink)', marginTop: '0.25rem' }}>Total Likes</p>
            </div>
          </div>
        </div>

        <form
          id="vendor-profile-form"
          className="card-surface"
          style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
          onSubmit={(e) => {
            e.preventDefault();
            const err =
              validateText(vpForm.organizationName, { minLength: 2, maxLength: 160, label: 'Organization name' }) ||
              validateSocialHandle(vpForm.handle, { required: false, label: 'Public handle' }) ||
              validateUrl(vpForm.website, { required: false, label: 'Website URL' }) ||
              validateSocialHandle(vpForm.telegram, { required: false, label: 'Telegram handle' }) ||
              validateSocialHandle(vpForm.instagram, { required: false, label: 'Instagram handle' }) ||
              validateText(vpForm.college, { minLength: 2, maxLength: 200, label: 'College / Department' }) ||
              validateText(vpForm.contactPerson, { minLength: 2, maxLength: 120, label: 'Lead contact name' }) ||
              validatePhone(vpForm.contactPhone, { required: false, label: 'Contact phone' });
            if (err) {
              setStatusTone('error');
              setStatusFlash(err);
              return;
            }
            saveVendorProfile(
              {
                ...vpForm,
                organizationName: vpForm.organizationName.trim(),
                handle: vpForm.handle.trim(),
                tagline: vpForm.tagline.trim(),
                college: vpForm.college.trim(),
                contactPerson: vpForm.contactPerson.trim(),
                contactPhone: vpForm.contactPhone.trim(),
                website: vpForm.website.trim(),
                telegram: vpForm.telegram.trim(),
                instagram: vpForm.instagram.trim(),
                description: vpForm.description.trim(),
              },
              false
            );
            setImgStatusMsg('');
            setStatusTone('success');
            setStatusFlash('Organizer social profile updated and published.');
          }}
        >
          <div className="grid-2">
            <div>
              <label className="auth-field-label" htmlFor="vp-org">
                Display / Organization Name
              </label>
              <input
                id="vp-org"
                className="input"
                value={vpForm.organizationName}
                onChange={(e) => setVpForm((p) => ({ ...p, organizationName: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="auth-field-label" htmlFor="vp-handle">
                Public Handle (@username)
              </label>
              <input
                id="vp-handle"
                className="input"
                value={vpForm.handle}
                onChange={(e) => setVpForm((p) => ({ ...p, handle: e.target.value }))}
                placeholder="@dbufounders"
              />
            </div>
            <div>
              <label className="auth-field-label" htmlFor="vp-campus">
                Primary Campus
              </label>
              <CustomSelect
                id="vp-campus"
                value={vpForm.campus}
                onChange={(val) => setVpForm((p) => ({ ...p, campus: val }))}
                options={(EventHubData.CAMPUSES || ['Main Campus', 'Asrat Weldeyes Campus', 'Mehalmeda Campus']).map(
                  (c) => ({ value: c, label: c })
                )}
                ariaLabel="Primary Campus"
              />
            </div>
            <div>
              <label className="auth-field-label" htmlFor="vp-subtype">
                Organization Type
              </label>
              <CustomSelect
                id="vp-subtype"
                value={vpForm.subtype}
                onChange={(val) => setVpForm((p) => ({ ...p, subtype: val }))}
                options={(EventHubData.VENDOR_SUBTYPES || []).map((s) => ({ value: s.id, label: s.label }))}
                ariaLabel="Organization Type"
              />
            </div>
          </div>

          <div>
            <label className="auth-field-label" htmlFor="vp-tagline">
              Headline Tagline (short one-liner shown under your profile name)
            </label>
            <input
              id="vp-tagline"
              className="input"
              value={vpForm.tagline}
              onChange={(e) => setVpForm((p) => ({ ...p, tagline: e.target.value }))}
              placeholder="e.g., Backing student founders and builders across DBU..."
            />
          </div>

          <div>
            <label className="auth-field-label" htmlFor="vp-desc">
              Bio &amp; About Your Events
            </label>
            <textarea
              id="vp-desc"
              rows={3}
              className="textarea"
              value={vpForm.description}
              onChange={(e) => setVpForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div className="grid-3">
            <div>
              <label className="auth-field-label" htmlFor="vp-website">
                Website URL
              </label>
              <input
                id="vp-website"
                type="url"
                className="input"
                value={vpForm.website}
                onChange={(e) => setVpForm((p) => ({ ...p, website: e.target.value }))}
                placeholder="https://..."
              />
            </div>
            <div>
              <label className="auth-field-label" htmlFor="vp-telegram">
                Telegram Handle
              </label>
              <input
                id="vp-telegram"
                className="input"
                value={vpForm.telegram}
                onChange={(e) => setVpForm((p) => ({ ...p, telegram: e.target.value }))}
                placeholder="@club_channel"
              />
            </div>
            <div>
              <label className="auth-field-label" htmlFor="vp-instagram">
                Instagram Handle
              </label>
              <input
                id="vp-instagram"
                className="input"
                value={vpForm.instagram}
                onChange={(e) => setVpForm((p) => ({ ...p, instagram: e.target.value }))}
                placeholder="@club_ig"
              />
            </div>
          </div>

          <div className="grid-3">
            <div>
              <label className="auth-field-label" htmlFor="vp-college">
                College / Department
              </label>
              <input
                id="vp-college"
                className="input"
                value={vpForm.college}
                onChange={(e) => setVpForm((p) => ({ ...p, college: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="auth-field-label" htmlFor="vp-person">
                Lead Contact Name
              </label>
              <input
                id="vp-person"
                className="input"
                value={vpForm.contactPerson}
                onChange={(e) => setVpForm((p) => ({ ...p, contactPerson: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="auth-field-label" htmlFor="vp-phone">
                Contact Phone
              </label>
              <input
                id="vp-phone"
                type="tel"
                inputMode="tel"
                maxLength={25}
                className="input"
                value={vpForm.contactPhone}
                onChange={(e) => setVpForm((p) => ({ ...p, contactPhone: sanitizePhoneInput(e.target.value) }))}
                placeholder="+251 91 234 5678"
              />
            </div>
          </div>

          <UploadThingEvidenceBox
            idPrefix="vp-ev"
            title="Verification Document or In-Person Check"
            method={vpForm.verificationMethod}
            fileName={vpForm.supportingDocument}
            fileUrl={vpForm.supportingDocumentUrl}
            message={vpForm.approvalNote}
            notePlaceholder="Optional note for Student Affairs (club charter or preferred meeting time)..."
            onChange={(ev) =>
              setVpForm((p) => ({
                ...p,
                verificationMethod: ev.method,
                supportingDocument: ev.fileName,
                supportingDocumentUrl: ev.fileUrl,
                approvalNote: ev.message,
              }))
            }
          />

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="submit" className="btn btn-gold btn-sm">
              Save Profile
            </button>
            <button
              type="button"
              id="vp-verify-btn"
              className="btn btn-outline btn-sm"
              onClick={() => {
                const err =
                  validateText(vpForm.organizationName, { minLength: 2, maxLength: 160, label: 'Organization name' }) ||
                  validateSocialHandle(vpForm.handle, { required: false, label: 'Public handle' }) ||
                  validateUrl(vpForm.website, { required: false, label: 'Website URL' }) ||
                  validateSocialHandle(vpForm.telegram, { required: false, label: 'Telegram handle' }) ||
                  validateSocialHandle(vpForm.instagram, { required: false, label: 'Instagram handle' }) ||
                  validateText(vpForm.college, { minLength: 2, maxLength: 200, label: 'College / Department' }) ||
                  validateText(vpForm.contactPerson, { minLength: 2, maxLength: 120, label: 'Lead contact name' }) ||
                  validatePhone(vpForm.contactPhone, { required: false, label: 'Contact phone' });
                if (err) {
                  setStatusTone('error');
                  setStatusFlash(err);
                  return;
                }
                saveVendorProfile(
                  {
                    ...vpForm,
                    organizationName: vpForm.organizationName.trim(),
                    handle: vpForm.handle.trim(),
                    tagline: vpForm.tagline.trim(),
                    college: vpForm.college.trim(),
                    contactPerson: vpForm.contactPerson.trim(),
                    contactPhone: vpForm.contactPhone.trim(),
                    website: vpForm.website.trim(),
                    telegram: vpForm.telegram.trim(),
                    instagram: vpForm.instagram.trim(),
                    description: vpForm.description.trim(),
                  },
                  true
                );
                setStatusTone('success');
                setStatusFlash('Submitted organization profile & documents for Admin verification.');
              }}
            >
              Submit for Verification
            </button>
            <button
              type="button"
              id="org-profile-signout-btn"
              className="btn btn-outline btn-sm"
              style={{ marginLeft: 'auto' }}
              onClick={async () => {
                await signOut();
                navigate(ROUTES.auth);
              }}
            >
              <Icon name="LogOut" size={15} />
              <span>Sign Out</span>
            </button>
          </div>
        </form>
      </div>
      <form
        className="card-surface"
        style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}
        onSubmit={async (event) => {
          event.preventDefault();
          const err =
            validateText(onboardingForm.organizationName, { minLength: 2, maxLength: 160, label: 'Organization name' }) ||
            validateText(onboardingForm.organizationDescription, { minLength: 0, maxLength: 500, required: false, label: 'Description' }) ||
            validateEmail(onboardingForm.contactEmail, { required: false, label: 'Contact email' }) ||
            validatePhone(onboardingForm.contactPhone, { required: false, label: 'Contact phone' });
          if (err) {
            setStatusTone('error');
            setStatusFlash(err);
            return;
          }
          setSavingOnboardingProfile(true);
          setStatusFlash('');
          try {
            const updated = await saveOnboardingProgress({
              ...onboardingForm,
              organizationName: onboardingForm.organizationName.trim(),
              organizationDescription: onboardingForm.organizationDescription.trim(),
              contactEmail: onboardingForm.contactEmail.trim(),
              contactPhone: onboardingForm.contactPhone.trim(),
            });
            setOnboardingForm((form) => ({ ...form, ...updated }));
            setStatusTone('success');
            setStatusFlash('Organization onboarding profile and preferences saved.');
          } catch (error) {
            setStatusTone('error');
            setStatusFlash(error.message || 'Could not save organization settings.');
          } finally {
            setSavingOnboardingProfile(false);
          }
        }}
      >
        <div>
          <p className="kicker">ONBOARDING PROFILE</p>
          <h2 style={{ marginTop: '0.25rem', fontSize: '1.2rem', fontWeight: 650 }}>Organization information &amp; preferences</h2>
          <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.85rem' }}>
            These are the details collected during setup and shown to DBU members.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          {onboardingForm.organizationLogoUrl ? (
            <img src={normalizeImagePath(onboardingForm.organizationLogoUrl)} alt="" style={{ width: '3.5rem', height: '3.5rem', objectFit: 'cover', borderRadius: '0.8rem' }} />
          ) : (
            <span style={{ width: '3.5rem', height: '3.5rem', display: 'grid', placeItems: 'center', borderRadius: '0.8rem', background: 'var(--surface)', color: 'var(--accent)' }}>
              <Icon name="Building2" size={20} />
            </span>
          )}
          <label className="btn btn-outline btn-xs" htmlFor="onboarding-org-logo" style={{ cursor: 'pointer' }}>
            <Icon name="Camera" size={14} /> Change organization logo
          </label>
          <input id="onboarding-org-logo" type="file" accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }} onChange={(event) => {
            handleOnboardingLogoUpload(event.target.files?.[0]);
            event.target.value = '';
          }} />
        </div>
        <div className="grid-2">
          <label>
            <span className="auth-field-label">Organization or business name</span>
            <input className="input" value={onboardingForm.organizationName} onChange={(event) => setOnboardingForm((form) => ({ ...form, organizationName: event.target.value }))} required />
          </label>
          <label>
            <span className="auth-field-label">Organization category</span>
            <select className="input" value={onboardingForm.organizationCategory} onChange={(event) => setOnboardingForm((form) => ({ ...form, organizationCategory: event.target.value }))} required>
              <option value="">Choose category</option>
              {['Student club or society', 'Academic department or college', 'University organization', 'Vendor or campus service'].map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label>
            <span className="auth-field-label">Contact email</span>
            <input className="input" type="email" value={onboardingForm.contactEmail} onChange={(event) => setOnboardingForm((form) => ({ ...form, contactEmail: event.target.value }))} />
          </label>
          <label>
            <span className="auth-field-label">Contact phone</span>
            <input
              className="input"
              type="tel"
              inputMode="tel"
              maxLength={25}
              value={onboardingForm.contactPhone}
              onChange={(event) => setOnboardingForm((form) => ({ ...form, contactPhone: sanitizePhoneInput(event.target.value) }))}
              placeholder="+251 91 234 5678"
            />
          </label>
          <label>
            <span className="auth-field-label">Account type</span>
            <select className="input" value={onboardingForm.vendorSubtype} onChange={(event) => setOnboardingForm((form) => ({ ...form, vendorSubtype: event.target.value }))}>
              <option value="club">Student club or society</option>
              <option value="vendor">Vendor or service provider</option>
            </select>
          </label>
        </div>
        <label>
          <span className="auth-field-label">Description</span>
          <textarea className="textarea" rows={3} maxLength={500} value={onboardingForm.organizationDescription} onChange={(event) => setOnboardingForm((form) => ({ ...form, organizationDescription: event.target.value }))} />
        </label>
        <fieldset style={{ border: 0, padding: 0 }}>
          <legend className="auth-field-label">Services offered</legend>
          <div className="grid-2" style={{ marginTop: '0.55rem' }}>
            {ONBOARDING_VENDOR_SERVICES.map((service) => (
              <label key={service} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minHeight: '2rem', fontSize: '0.86rem' }}>
                <input type="checkbox" checked={onboardingForm.vendorServices.includes(service)} onChange={() => toggleOnboardingSetting('vendorServices', service)} />
                {service}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset style={{ border: 0, padding: 0 }}>
          <legend className="auth-field-label">Notification preferences</legend>
          <div className="grid-2" style={{ marginTop: '0.55rem' }}>
            {ONBOARDING_NOTIFICATIONS.map(([value, label]) => (
              <label key={value} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minHeight: '2rem', fontSize: '0.86rem' }}>
                <input type="checkbox" checked={onboardingForm.notificationPreferences.includes(value)} onChange={() => toggleOnboardingSetting('notificationPreferences', value)} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="btn btn-gold btn-sm" style={{ alignSelf: 'flex-start' }} disabled={savingOnboardingProfile}>
          {savingOnboardingProfile ? 'Saving...' : 'Save organization settings'}
        </button>
      </form>
      </>
    );
  };

  const navItems = ORGANIZER_NAV_SECTIONS.map((n) => ({
    ...n,
    active: n.section === activeSection,
  }));

  return (
    <DashboardLayout
      portalTitle="Organizer Studio"
      portalArea="organizer"
      portalIcon="Building2"
      navItems={navItems}
      onSectionChange={goToSection}
      onSearch={(q) => {
        setActiveSection('manage-events');
        setManagedEventId(null);
        setManageSearch(q);
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div className="section-header-row">
          <div>
            <p className="kicker" style={{ margin: 0, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {pageKicker}
            </p>
            <h1 className="dash-page-title">{pageTitle}</h1>
            <p className="dash-page-sub">{pageSub}</p>
          </div>
          <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap' }}>
            <Link to={ROUTES.scanner} className="btn btn-outline btn-sm">
              <Icon name="QrCode" size={15} />
              <span>Scanner</span>
            </Link>
            <button type="button" className="btn btn-gold btn-sm" onClick={() => goToSection('create-event')}>
              <Icon name="Calendar" size={15} />
              <span>Create Event</span>
            </button>
          </div>
        </div>

        {statusFlash ? (
          <div role="status" className={`status-box ${statusTone}`} style={{ marginTop: 0 }}>
            {statusFlash}
          </div>
        ) : null}

        {renderSection()}
      </div>
      <ConfirmModal
        isOpen={confirmRemovePhoto}
        title="Remove Attached Photo"
        message="Are you sure you want to remove the attached photo from this post?"
        confirmLabel="Remove Photo"
        onCancel={() => setConfirmRemovePhoto(false)}
        onConfirm={() => {
          setPostForm((p) => ({ ...p, imageUrl: '' }));
          setPostImgStatus('');
          setConfirmRemovePhoto(false);
        }}
      />
    </DashboardLayout>
  );
}

