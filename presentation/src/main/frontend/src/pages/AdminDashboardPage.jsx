import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import EventHubData from '../data/eventHubData.js';
import { ROUTES } from '../config/routes.js';
import { adminCheckVenueConflict } from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import KpiCard from '../components/common/KpiCard.jsx';
import CustomSelect from '../components/common/CustomSelect.jsx';
import Icon from '../components/common/Icon.jsx';
import { AdminStatusPill } from '../components/common/StatusBadge.jsx';
import AdminBarChart from '../components/admin/AdminBarChart.jsx';
import { downloadCertificatePdf } from '../components/certificates/certificateGenerator.js';
import ConfirmModal from '../components/common/ConfirmModal.jsx';
import { preventInvalidNumberKey, validateNumber } from '../utils/validation.js';

const ADMIN_NAV = [
  { section: 'overview', label: 'Overview', shortLabel: 'Home', icon: 'LayoutDashboard' },
  { section: 'events', label: 'All Events', shortLabel: 'Events', icon: 'Calendar' },
  { section: 'vendors', label: 'Vendors', shortLabel: 'Vendors', icon: 'Building2' },
  { section: 'venues', label: 'Venues', shortLabel: 'Venues', icon: 'MapPin' },
  { section: 'students', label: 'Students', shortLabel: 'Students', icon: 'Users' },
  { section: 'reports', label: 'Reports', shortLabel: 'Reports', icon: 'BarChart3' },
];

const ANNOUNCEMENT_CATEGORIES = [
  'General University Announcements',
  'Upcoming University Events',
  'Registration Announcements',
  'Event Cancellations',
  'Venue Changes',
  'Emergency Notices',
];

const ANNOUNCEMENT_TARGETS = [
  'All DBU Students',
  'Selected Departments (Computing & Engineering)',
  'All Verified Vendors & Clubs',
  'Entire Campus Community',
];

export default function AdminDashboardPage() {
  useDocumentTitle(
    'Admin Governance — UniConnect DBU',
    'Approve DBU student organizers, moderate campus events, and audit platform governance activity.'
  );

  const {
    state,
    currentUser,
    reviewOrganizerApplication,
    updateEventStatus,
    adminRescheduleEvent,
    reviewVenueRequest,
    adminAddVenue,
    adminSetVenueStatus,
    adminDeleteVenue,
    adminToggleStudentStatus,
    adminApproveCertRequest,
    adminRevokeCertificate,
    adminPublishAnnouncement,
    adminArchiveAnnouncement,
    adminUpdateComplaint,
    signOut,
  } = useEventHub();

  const navigate = useNavigate();

  const location = useLocation();
  const params = useMemo(() => new URLSearchParams(location.search || ''), [location.search]);
  const requestedSection = params.get('section') || 'overview';
  const initialSec =
    requestedSection === 'settings' || requestedSection === 'appearance' ? 'overview' : requestedSection;

  const [activeSection, setActiveSection] = useState(initialSec);
  const [vendorFilter, setVendorFilter] = useState('all');
  const [eventFilter, setEventFilter] = useState('all');
  const [studentSearch, setStudentSearch] = useState('');
  const [studentDeptFilter, setStudentDeptFilter] = useState('All');
  const [statusFlash, setStatusFlash] = useState('');
  const [statusTone, setStatusTone] = useState('success');
  const [rescheduleEventId, setRescheduleEventId] = useState(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);

  // Add venue form
  const [avName, setAvName] = useState('');
  const [avZone, setAvZone] = useState(EventHubData.VENUE_ZONES[0]);
  const [avCap, setAvCap] = useState('200');
  const [avEq, setAvEq] = useState('Projector, wireless mics, seating');

  // Announcement form
  const [uaTitle, setUaTitle] = useState('');
  const [uaCat, setUaCat] = useState(ANNOUNCEMENT_CATEGORIES[0]);
  const [uaTarget, setUaTarget] = useState(ANNOUNCEMENT_TARGETS[0]);
  const [uaMsg, setUaMsg] = useState('');

  useEffect(() => {
    const s = params.get('section');
    if (s) {
      setActiveSection(s === 'settings' || s === 'appearance' ? 'overview' : s);
    }
  }, [params]);

  const user = currentUser || { name: 'Admin' };

  const pendingVendors = (state.organizerApplications || []).filter(
    (a) => a.status === 'pending' || a.status === 'under_review'
  );
  const approvedVendors = (state.organizerApplications || []).filter((a) => a.status === 'approved');
  const pendingEvents = (state.events || []).filter((e) => e.status === 'pending');
  const pendingVenues = (state.venueRequests || []).filter((v) => v.status === 'pending');
  const pendingCerts = (state.vendorCertRequests || []).filter((c) => c.status === 'pending');
  const totalRegistrations = (state.events || []).reduce((sum, e) => sum + (Number(e.registeredCount) || 0), 0);
  const totalPendingCount = pendingVendors.length + pendingEvents.length + pendingVenues.length + pendingCerts.length;

  const downloadCsvReport = () => {
    const headers = ['Event ID', 'Title', 'Category', 'Organizer', 'Date', 'Venue', 'Capacity', 'Registered', 'Status'];
    const rows = (state.events || []).map((e) => [
      e.id,
      `"${String(e.title || '').replace(/"/g, '""')}"`,
      `"${String(e.category || '').replace(/"/g, '""')}"`,
      `"${String(e.organizer || '').replace(/"/g, '""')}"`,
      e.date,
      `"${String(e.location || '').replace(/"/g, '""')}"`,
      e.capacity,
      e.registeredCount,
      e.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dbu-eventhub-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const adminKpis = (
    <div className="grid-kpi">
      <KpiCard iconName="Calendar" label="Total Events" value={(state.events || []).length} caption="Across all campus portals" />
      <KpiCard iconName="Building2" label="Approved Vendors" value={approvedVendors.length} caption="Verified DBU clubs & partners" />
      <KpiCard iconName="Clock" label="Pending Approvals" value={totalPendingCount} caption="Vendors, events, venues & certs" />
      <KpiCard iconName="Users" label="Total Registrations" value={totalRegistrations.toLocaleString()} caption="Active student bookings" />
    </div>
  );

  const showGovTabs = ['overview', 'certificates', 'announcements', 'complaints'].includes(activeSection);
  const navActiveKey = showGovTabs ? 'overview' : activeSection;

  const goSection = (sec) => {
    setActiveSection(sec);
    setStatusFlash('');
    setRescheduleEventId(null);
  };

  const openReschedule = (evt) => {
    setRescheduleEventId(evt.id);
    setReschedDate(evt.date || '');
    setReschedTime(evt.time || '');
  };

  const renderSection = () => {
    if (activeSection === 'profile') {
      const adminUser = currentUser || {
        name: 'Dr. Dawit Tesfaye',
        email: 'dawit.tesfaye@dbu.edu.et',
        department: 'Office of Student Affairs',
        studentIdNumber: 'DBU/ADM/001',
      };
      return (
        <div className="card-surface" style={{ maxWidth: '40rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Administrator Profile</h2>
            <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
              Account details and session controls for your administrator account.
            </p>
          </div>
          <div className="grid-2" style={{ fontSize: '0.9375rem' }}>
            <div>
              <p className="text-muted">Full Name</p>
              <p style={{ fontWeight: 600, marginTop: '0.2rem' }}>{adminUser.name}</p>
            </div>
            <div>
              <p className="text-muted">University Email</p>
              <p style={{ fontWeight: 600, marginTop: '0.2rem' }}>{adminUser.email}</p>
            </div>
            <div>
              <p className="text-muted">Department</p>
              <p style={{ fontWeight: 600, marginTop: '0.2rem' }}>{adminUser.department || 'Office of Student Affairs'}</p>
            </div>
            <div>
              <p className="text-muted">Portal Role</p>
              <p className="text-gold" style={{ fontWeight: 600, marginTop: '0.2rem' }}>Super Admin</p>
            </div>
          </div>
          <div style={{ paddingTop: '1rem', borderTop: '1px solid var(--hairline)', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              id="adm-profile-signout-btn"
              className="btn btn-outline btn-sm"
              onClick={async () => {
                await signOut();
                navigate(ROUTES.auth);
              }}
            >
              <Icon name="LogOut" size={15} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      );
    }

    if (activeSection === 'overview') {
      const regByCat = {};
      (state.events || []).forEach((e) => {
        regByCat[e.category] = (regByCat[e.category] || 0) + (Number(e.registeredCount) || 0);
      });
      const chartItems = Object.entries(regByCat)
        .sort((a, b) => b[1] - a[1])
        .map(([label, value]) => ({ label: label.split('&')[0].trim(), value }));
      const topCatNames = Object.entries(regByCat)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k]) => k.split('&')[0].trim());

      return (
        <>
          {adminKpis}

          <div className="dash-metric-strip">
            <div className="dash-metric-mini">
              <div>
                <p className="dash-metric-mini-title">
                  <span className="text-gold">
                    <Icon name="Calendar" size={14} />
                  </span>
                  <span>Pending Event Proposals</span>
                </p>
                <p className="dash-metric-mini-val text-emerald">{pendingEvents.length}</p>
                <p className="kpi-sub">Awaiting Student Affairs review</p>
              </div>
              <button type="button" className="btn btn-outline btn-xs" onClick={() => goSection('events')}>
                Review
              </button>
            </div>
            <div className="dash-metric-mini">
              <div>
                <p className="dash-metric-mini-title">
                  <span className="text-gold">
                    <Icon name="Building2" size={14} />
                  </span>
                  <span>Pending Vendor Accounts</span>
                </p>
                <p className="dash-metric-mini-val">{pendingVendors.length}</p>
                <p className="kpi-sub">Clubs &amp; organizers in queue</p>
              </div>
              <button type="button" className="btn btn-outline btn-xs" onClick={() => goSection('vendors')}>
                Review
              </button>
            </div>
            <div className="dash-metric-mini">
              <div>
                <p className="dash-metric-mini-title">
                  <span className="text-gold">
                    <Icon name="Award" size={14} />
                  </span>
                  <span>Venue &amp; Cert Queue</span>
                </p>
                <p className="dash-metric-mini-val text-gold">{pendingVenues.length + pendingCerts.length}</p>
                <p className="kpi-sub">
                  {pendingVenues.length} venues · {pendingCerts.length} certificates
                </p>
              </div>
              <button type="button" className="btn btn-outline btn-xs" onClick={() => goSection('venues')}>
                Inspect
              </button>
            </div>
          </div>

          <div className="split-12">
            <div className="col-span-8" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <section className="card-surface">
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <div>
                    <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Platform Growth Analytics</h2>
                    <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                      Student registration volume across DBU campus categories
                    </p>
                  </div>
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => goSection('reports')}>
                    Full Reports
                  </button>
                </div>
                <AdminBarChart items={chartItems} />
              </section>

              <section className="table-card">
                <div className="table-card-head">
                  <div>
                    <h2 className="table-card-title">Recent Vendor &amp; Event Queue</h2>
                    <p className="table-card-sub">Approve pending clubs and campus event proposals directly.</p>
                  </div>
                  <button
                    type="button"
                    className="inline-gold-link"
                    style={{ background: 'none', border: 'none', fontSize: '0.875rem' }}
                    onClick={() => goSection('events')}
                  >
                    <span>All Events</span>
                    <Icon name="ArrowRight" size={14} />
                  </button>
                </div>
                <div className="table-scroll">
                  <table className="data-table" style={{ fontSize: '0.875rem' }}>
                    <thead>
                      <tr>
                        <th>Proposal / Vendor</th>
                        <th>Type</th>
                        <th>Status</th>
                        <th className="col-right">Quick Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingVendors.slice(0, 3).map((a) => (
                        <tr key={a.id}>
                          <td>
                            <p style={{ fontWeight: 600 }}>{a.organizationName}</p>
                            <p className="text-muted">{a.applicantName}</p>
                          </td>
                          <td>Vendor Account</td>
                          <td>
                            <AdminStatusPill status={a.status} />
                          </td>
                          <td className="col-right">
                            <button
                              type="button"
                              className="btn btn-gold btn-xs"
                              onClick={async () => {
                                await reviewOrganizerApplication(a.id, 'approved', 'Verified by Student Affairs');
                                setStatusTone('success');
                                setStatusFlash('Vendor approved and activated.');
                              }}
                            >
                              Approve
                            </button>
                          </td>
                        </tr>
                      ))}
                      {pendingEvents.slice(0, 4).map((e) => (
                        <tr key={e.id}>
                          <td>
                            <p style={{ fontWeight: 600 }}>{e.title}</p>
                            <p className="text-muted">
                              {e.organizer} · {e.date}
                            </p>
                          </td>
                          <td>Event Proposal</td>
                          <td>
                            <AdminStatusPill status={e.status} />
                          </td>
                          <td className="col-right">
                            <button
                              type="button"
                              className="btn btn-gold btn-xs"
                              onClick={async () => {
                                await updateEventStatus(e.id, 'approved');
                                setStatusTone('success');
                                setStatusFlash('Event approved and published to DBU directory.');
                              }}
                            >
                              Approve
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!pendingVendors.length && !pendingEvents.length ? (
                        <tr>
                          <td colSpan={4} className="text-muted" style={{ textAlign: 'center', padding: '1.75rem' }}>
                            All vendor accounts and event proposals are up to date.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <aside className="col-span-4" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <section className="card-surface" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="text-gold">
                      <Icon name="TrendingUp" size={17} />
                    </span>
                    <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Platform Insights</h2>
                  </div>
                  <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                    Operational summary across DBU venues
                  </p>
                </div>

                <div className="dash-insight-card is-emerald">
                  <p style={{ fontSize: '0.9375rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span className="text-emerald">
                      <Icon name="TrendingUp" size={15} />
                    </span>
                    <span>Attendance Momentum</span>
                  </p>
                  <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.875rem', lineHeight: 1.5 }}>
                    {totalRegistrations.toLocaleString()} student registrations are active across{' '}
                    {(state.events || []).filter((e) => e.status === 'approved').length} published DBU events.
                  </p>
                </div>

                <div className="dash-insight-card">
                  <p style={{ fontSize: '0.9375rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span className="text-gold">
                      <Icon name="Zap" size={15} />
                    </span>
                    <span>Top Campus Categories</span>
                  </p>
                  <div style={{ marginTop: '0.625rem', display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    {topCatNames.map((name) => (
                      <span key={name} className="table-count-chip">
                        {name}
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ paddingTop: '0.5rem', borderTop: '1px solid var(--hairline)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <h3 style={{ fontSize: '0.9375rem', fontWeight: 600 }}>Recent Audit Trail</h3>
                    <button
                      type="button"
                      className="text-gold"
                      style={{ background: 'none', border: 'none', fontSize: '0.875rem' }}
                      onClick={() => goSection('reports')}
                    >
                      All logs
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                    {(state.governanceLogs || []).slice(0, 4).map((l) => (
                      <div key={l.id} style={{ paddingBottom: '0.5rem', borderBottom: '1px solid var(--hairline)' }}>
                        <p style={{ fontSize: '0.875rem', lineHeight: 1.4 }}>{l.action}</p>
                        <p className="mono text-muted" style={{ marginTop: '0.15rem', fontSize: '0.8125rem' }}>
                          {l.actor} · {l.timestamp}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </aside>
          </div>
        </>
      );
    }

    if (activeSection === 'vendors') {
      const list = (state.organizerApplications || []).filter(
        (a) => vendorFilter === 'all' || a.status === vendorFilter
      );
      return (
        <>
          <div className="vendor-banner">
            <div>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Vendor Verification &amp; Access Control</h2>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                Vendors require Student Affairs approval before proposing or managing campus events.
              </p>
            </div>
            <div className="segmented" style={{ flexWrap: 'wrap' }}>
              {['all', 'pending', 'under_review', 'approved', 'rejected', 'suspended', 'inactive'].map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`segmented-btn ${vendorFilter === f ? 'active' : ''}`}
                  style={{ fontSize: '0.875rem' }}
                  onClick={() => setVendorFilter(f)}
                >
                  {f.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="table-card">
            {list.length ? (
              list.map((app) => {
                const evtCount = (state.events || []).filter(
                  (e) =>
                    (e.organizer || '').toLowerCase() === (app.organizationName || '').toLowerCase() ||
                    (e.organizerEmail || '').toLowerCase() === (app.applicantEmail || '').toLowerCase()
                ).length;
                return (
                  <div
                    key={app.id}
                    style={{
                      padding: '1.25rem 1.5rem',
                      borderBottom: '1px solid var(--hairline)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '1rem',
                    }}
                  >
                    <div style={{ maxWidth: '44rem' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
                        <AdminStatusPill status={app.status} />
                        <span className="text-gold" style={{ fontWeight: 500 }}>
                          {app.department}
                        </span>
                        <span className="mono text-muted">
                          {app.memberCount || 25} members · {evtCount} events
                        </span>
                        <span className="mono text-muted">Submitted {app.submittedAt}</span>
                      </div>
                      <h3 style={{ marginTop: '0.375rem', fontSize: '1.0625rem', fontWeight: 600 }}>
                        {app.organizationName}
                      </h3>
                      <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.8125rem' }}>
                        Rep: {app.applicantName} (<span className="mono">{app.applicantEmail}</span>)
                      </p>
                      <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                        {app.purpose}
                      </p>
                      <div style={{ marginTop: '0.375rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', fontSize: '0.8125rem' }}>
                        <span className="vendor-pill">
                          {app.verificationMethod === 'meet_in_person'
                            ? 'Meet Student Affairs in Person'
                            : 'Uploaded Evidence File'}
                        </span>
                        {app.supportingDocumentUrl ? (
                          <a
                            href={app.supportingDocumentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-gold"
                            style={{ fontWeight: 500 }}
                          >
                            View Evidence: {app.supportingDocument || 'Attached File'}
                          </a>
                        ) : app.supportingDocument ? (
                          <span className="mono text-muted">Doc: {app.supportingDocument}</span>
                        ) : null}
                      </div>
                      {app.approvalNote ? (
                        <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.8125rem' }}>
                          Vendor message: {app.approvalNote}
                        </p>
                      ) : null}
                      {app.decisionReason ? (
                        <p className="text-crimson" style={{ marginTop: '0.375rem', fontSize: '0.875rem' }}>
                          Decision note: {app.decisionReason}
                        </p>
                      ) : null}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem' }}>
                      {app.status !== 'approved' ? (
                        <button
                          type="button"
                          className="btn btn-gold btn-xs"
                          onClick={async () => {
                            await reviewOrganizerApplication(app.id, 'approved', 'Verified by Student Affairs');
                            setStatusTone('success');
                            setStatusFlash('Vendor approved and activated.');
                          }}
                        >
                          Approve
                        </button>
                      ) : null}
                      {app.status === 'pending' ? (
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={async () => {
                            await reviewOrganizerApplication(app.id, 'under_review', 'Documents under inspection');
                            setStatusTone('success');
                            setStatusFlash('Vendor marked Under Review.');
                          }}
                        >
                          Under Review
                        </button>
                      ) : null}
                      {app.status !== 'rejected' ? (
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-xs"
                          onClick={async () => {
                            await reviewOrganizerApplication(
                              app.id,
                              'rejected',
                              'Missing Student Affairs authorization letter or documentation.'
                            );
                            setStatusTone('error');
                            setStatusFlash('Vendor rejected with reason and recorded in audit log.');
                          }}
                        >
                          Reject
                        </button>
                      ) : null}
                      {app.status === 'approved' ? (
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-xs"
                          onClick={async () => {
                            await reviewOrganizerApplication(
                              app.id,
                              'suspended',
                              'Temporary administrative suspension; history preserved.'
                            );
                            setStatusTone('error');
                            setStatusFlash('Vendor suspended cleanly (historical events and registrations preserved).');
                          }}
                        >
                          Suspend
                        </button>
                      ) : null}
                      {app.status === 'suspended' || app.status === 'inactive' ? (
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={async () => {
                            await reviewOrganizerApplication(app.id, 'approved', 'Verified by Student Affairs');
                            setStatusTone('success');
                            setStatusFlash('Vendor approved and activated.');
                          }}
                        >
                          Reactivate
                        </button>
                      ) : null}
                      {app.status !== 'inactive' ? (
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={async () => {
                            await reviewOrganizerApplication(app.id, 'inactive', 'Deactivated by Administrator.');
                            setStatusTone('error');
                            setStatusFlash('Vendor deactivated.');
                          }}
                        >
                          Deactivate
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-muted" style={{ padding: '2rem', textAlign: 'center' }}>
                No vendor accounts match this filter.
              </p>
            )}
          </div>
        </>
      );
    }

    if (activeSection === 'events') {
      const list = (state.events || []).filter((e) => eventFilter === 'all' || e.status === eventFilter);
      const reschedTarget = rescheduleEventId ? (state.events || []).find((e) => e.id === rescheduleEventId) : null;
      return (
        <>
          <div className="vendor-banner">
            <div>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Event Proposal Review &amp; Moderation ({list.length})</h2>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                Approve, publish, request changes, reject with feedback, reschedule, or cancel campus events.
              </p>
            </div>
            <div className="segmented" style={{ flexWrap: 'wrap' }}>
              {['all', 'pending', 'approved', 'rejected', 'completed', 'archived'].map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`segmented-btn ${eventFilter === f ? 'active' : ''}`}
                  style={{ fontSize: '0.875rem' }}
                  onClick={() => setEventFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {reschedTarget ? (
            <form
              id="adm-resched-form"
              className="card-surface"
              style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '0.75rem' }}
              onSubmit={(e) => {
                e.preventDefault();
                adminRescheduleEvent(rescheduleEventId, reschedDate, reschedTime);
                setRescheduleEventId(null);
                setStatusTone('success');
                setStatusFlash('Event rescheduled and audited.');
              }}
            >
              <div style={{ flex: 1, minWidth: '12rem' }}>
                <p className="kicker">Rescheduling</p>
                <p style={{ fontWeight: 600, marginTop: '0.125rem' }}>{reschedTarget.title}</p>
              </div>
              <div>
                <label className="auth-field-label" htmlFor="rs-date">
                  New Date
                </label>
                <input
                  id="rs-date"
                  type="date"
                  className="input"
                  value={reschedDate}
                  onChange={(e) => setReschedDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="auth-field-label" htmlFor="rs-time">
                  New Time
                </label>
                <input
                  id="rs-time"
                  className="input"
                  value={reschedTime}
                  onChange={(e) => setReschedTime(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-gold btn-sm">
                Save Schedule
              </button>
              <button type="button" id="rs-cancel" className="btn btn-outline btn-sm" onClick={() => setRescheduleEventId(null)}>
                Cancel
              </button>
            </form>
          ) : null}

          <div className="table-card">
            <div className="table-scroll">
              <table className="data-table" style={{ fontSize: '0.875rem' }}>
                <thead>
                  <tr>
                    <th>Event &amp; Vendor</th>
                    <th>Schedule &amp; Venue</th>
                    <th>Details &amp; Resources</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Admin Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <Link to={ROUTES.eventDetails(e.id)} style={{ fontWeight: 600 }}>
                          {e.title}
                        </Link>
                        <p className="text-muted" style={{ marginTop: '0.125rem' }}>
                          {e.organizer} · {e.category}
                        </p>
                      </td>
                      <td className="text-muted">
                        <p className="mono">
                          {e.date} · {e.time}
                        </p>
                        <p>
                          {e.location} ({e.venueZone})
                        </p>
                      </td>
                      <td className="text-muted">
                        <p>
                          {e.capacity} seats · {e.targetAudience || 'All DBU Students'}
                        </p>
                        <p style={{ fontSize: '0.875rem' }}>{e.requiredResources || 'Standard setup'}</p>
                        <p style={{ fontSize: '0.8125rem', marginTop: '0.2rem' }}>
                          {e.approvalMethod === 'meet_in_person' ? 'In-Person Review' : 'Evidence'}:{' '}
                          {e.evidenceFileUrl ? (
                            <a href={e.evidenceFileUrl} target="_blank" rel="noopener noreferrer" className="text-gold">
                              {e.evidenceFileName || 'View File'}
                            </a>
                          ) : (
                            e.evidenceFileName || 'None attached'
                          )}
                        </p>
                        {e.approvalMessage ? (
                          <p style={{ fontSize: '0.8125rem', marginTop: '0.15rem' }}>Note: {e.approvalMessage}</p>
                        ) : null}
                      </td>
                      <td>
                        <AdminStatusPill status={e.status} />
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '0.375rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {e.status !== 'approved' && e.status !== 'completed' ? (
                            <button
                              type="button"
                              className="btn btn-gold btn-xs"
                              onClick={async () => {
                                await updateEventStatus(e.id, 'approved');
                                setStatusTone('success');
                                setStatusFlash('Event approved and published to DBU directory.');
                              }}
                            >
                              Approve &amp; Publish
                            </button>
                          ) : null}
                          {e.status === 'pending' ? (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-xs"
                              onClick={async () => {
                                await updateEventStatus(
                                  e.id,
                                  'rejected',
                                  'Student Affairs requested schedule/resource revision before publication.'
                                );
                                setStatusTone('error');
                                setStatusFlash('Requested vendor revisions with audit log entry.');
                              }}
                            >
                              Request Changes
                            </button>
                          ) : null}
                          <button type="button" className="btn btn-outline btn-xs" onClick={() => openReschedule(e)}>
                            Reschedule
                          </button>
                          {e.status !== 'archived' ? (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-xs"
                              onClick={() =>
                                setConfirmAction({
                                  title: 'Cancel & Archive Event',
                                  message: `Are you sure you want to cancel and archive "${e.title}"?`,
                                  confirmLabel: 'Cancel Event',
                                  onConfirm: async () => {
                                    await updateEventStatus(e.id, 'archived', 'Cancelled by Student Affairs.');
                                    setStatusTone('error');
                                    setStatusFlash('Event cancelled / archived.');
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
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      );
    }

    if (activeSection === 'venues') {
      return (
        <>
          <div className="split-12">
            <div className="table-card col-span-7">
              <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--hairline)' }}>
                <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>
                  University Venues Registry ({(state.adminVenues || []).length})
                </h2>
                <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                  Manage campus hall capacities and availability status to prevent double-booking.
                </p>
              </div>
              <div className="table-scroll">
                <table className="data-table" style={{ fontSize: '0.875rem' }}>
                  <thead>
                    <tr>
                      <th>Venue</th>
                      <th>Capacity</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Manage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(state.adminVenues || []).map((v) => (
                      <tr key={v.id}>
                        <td>
                          <p style={{ fontWeight: 600 }}>{v.name}</p>
                          <p className="text-muted">
                            {v.zone} · {v.equipmentSummary}
                          </p>
                        </td>
                        <td className="mono">{v.capacity} seats</td>
                        <td>
                          <AdminStatusPill status={v.status} />
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', gap: '0.375rem' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => adminSetVenueStatus(v.id, v.status === 'available' ? 'booked' : 'available')}
                            >
                              {v.status === 'available' ? 'Mark Booked' : 'Mark Available'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-xs"
                              onClick={() =>
                                setConfirmAction({
                                  title: 'Remove Campus Venue',
                                  message: `Are you sure you want to remove "${v.name}" from the venues registry?`,
                                  confirmLabel: 'Remove Venue',
                                  onConfirm: () => adminDeleteVenue(v.id),
                                })
                              }
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="col-span-5" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <form
                id="adm-add-venue-form"
                className="card-surface"
                style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const capErr = validateNumber(avCap, { min: 10, max: 10000, integer: true, label: 'Venue capacity' });
                  if (capErr) {
                    setStatusTone('error');
                    setStatusFlash(capErr);
                    return;
                  }
                  adminAddVenue({
                    name: avName,
                    zone: avZone,
                    capacity: avCap,
                    equipmentSummary: avEq,
                  });
                  setAvName('');
                  setStatusTone('success');
                  setStatusFlash('Added new DBU campus venue.');
                }}
              >
                <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Add University Venue</h2>
                <input
                  id="av-name"
                  className="input"
                  value={avName}
                  onChange={(e) => setAvName(e.target.value)}
                  placeholder="Venue Name (e.g., Graduate Conference Hall)"
                  required
                />
                <div className="grid-2">
                  <CustomSelect
                    id="av-zone"
                    value={avZone}
                    onChange={setAvZone}
                    options={EventHubData.VENUE_ZONES.map((z) => ({ value: z, label: z }))}
                    ariaLabel="Venue Zone"
                  />
                  <input
                    id="av-cap"
                    type="number"
                    className="input mono"
                    placeholder="Capacity"
                    value={avCap}
                    onKeyDown={(e) => preventInvalidNumberKey(e)}
                    onChange={(e) => setAvCap(e.target.value)}
                    min={10}
                    max={10000}
                    step={1}
                    required
                  />
                </div>
                <input
                  id="av-eq"
                  className="input"
                  placeholder="Included equipment summary"
                  value={avEq}
                  onChange={(e) => setAvEq(e.target.value)}
                />
                <button type="submit" className="btn btn-gold btn-sm">
                  Add Venue
                </button>
              </form>

              <div className="card-surface">
                <h2
                  style={{
                    fontSize: '1.0625rem',
                    fontWeight: 600,
                    paddingBottom: '0.625rem',
                    borderBottom: '1px solid var(--hairline)',
                  }}
                >
                  Equipment &amp; Resource Stock
                </h2>
                <div style={{ marginTop: '0.625rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem' }}>
                  {(state.adminResources || []).map((r) => (
                    <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{r.name}</span>
                      <span className="mono text-gold">
                        {r.available} / {r.total} available
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <section className="table-card">
            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--hairline)' }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Vendor Venue &amp; Resource Booking Requests</h2>
            </div>
            <div className="table-scroll">
              <table className="data-table" style={{ fontSize: '0.875rem' }}>
                <thead>
                  <tr>
                    <th>Event &amp; Vendor</th>
                    <th>Hall &amp; Date</th>
                    <th>Resources</th>
                    <th>Conflict Check</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {(state.venueRequests || []).map((v) => {
                    const conflict =
                      v.status === 'pending' ? adminCheckVenueConflict(v.room, v.eventDate, v.id, state) : null;
                    return (
                      <tr key={v.id}>
                        <td>
                          <p style={{ fontWeight: 600 }}>{v.eventTitle}</p>
                          <p className="text-muted">{v.organizer}</p>
                        </td>
                        <td className="text-muted">
                          {v.room}
                          <br />
                          <span className="mono">{v.eventDate}</span>
                        </td>
                        <td className="text-muted">
                          {(v.resources || []).join(', ')} ({v.chairsCount} chairs)
                        </td>
                        <td>
                          {conflict ? (
                            <span className="text-crimson">Double booking with {conflict.eventTitle}</span>
                          ) : (
                            <span className="text-emerald">Clear</span>
                          )}
                        </td>
                        <td>
                          <AdminStatusPill status={v.status} />
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', gap: '0.375rem' }}>
                            {v.status !== 'approved' ? (
                              <button
                                type="button"
                                className="btn btn-gold btn-xs"
                                onClick={() => {
                                  reviewVenueRequest(v.id, 'approved');
                                  setStatusTone('success');
                                  setStatusFlash('Venue & resource request approved.');
                                }}
                              >
                                Approve
                              </button>
                            ) : null}
                            {v.status === 'pending' ? (
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-xs"
                                onClick={() => {
                                  reviewVenueRequest(v.id, 'rejected');
                                  setStatusTone('error');
                                  setStatusFlash('Venue request declined.');
                                }}
                              >
                                Reject
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      );
    }

    if (activeSection === 'students') {
      const studentUsers = (EventHubData.DEFAULT_USERS || []).filter((u) => u.accountGroup === 'user');
      const q = studentSearch.trim().toLowerCase();
      const filtered = studentUsers.filter((s) => {
        const matchQ =
          !q ||
          s.name.toLowerCase().includes(q) ||
          (s.studentIdNumber || '').toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q);
        const matchDept = studentDeptFilter === 'All' || s.department === studentDeptFilter;
        return matchQ && matchDept;
      });
      const depts = ['All', ...new Set(studentUsers.map((s) => s.department))];

      return (
        <>
          <div className="vendor-banner">
            <div>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Student Accounts &amp; Participation Directory</h2>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                Admin Privacy Rule: Attendance and certificate records remain immutable and audited.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap' }}>
              <input
                id="adm-stu-search"
                className="input"
                style={{ minWidth: '13rem' }}
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search Student ID or name..."
              />
              <CustomSelect
                id="adm-stu-dept"
                value={studentDeptFilter}
                onChange={setStudentDeptFilter}
                options={depts.map((d) => ({ value: d, label: d }))}
                ariaLabel="Filter student department"
                style={{ width: 'auto' }}
              />
            </div>
          </div>

          <div className="table-card">
            <div className="table-scroll">
              <table className="data-table" style={{ fontSize: '0.875rem' }}>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Student ID</th>
                    <th>Department &amp; Year</th>
                    <th>Participation</th>
                    <th>Access Status</th>
                    <th style={{ textAlign: 'right' }}>Control</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => {
                    const emailLower = s.email.toLowerCase();
                    const accStatus = (state.studentStatusByEmail || {})[emailLower] || 'active';
                    const regCount = (state.tickets || []).filter(
                      (t) => (t.studentEmail || '').toLowerCase() === emailLower && t.status !== 'cancelled'
                    ).length;
                    const attCount = (state.tickets || []).filter(
                      (t) => (t.studentEmail || '').toLowerCase() === emailLower && t.status === 'checked_in'
                    ).length;
                    return (
                      <tr key={s.id}>
                        <td>
                          <p style={{ fontWeight: 600 }}>{s.name}</p>
                          <p className="mono text-muted">{s.email}</p>
                        </td>
                        <td className="mono text-gold">{s.studentIdNumber}</td>
                        <td className="text-muted">
                          {s.department}
                          <br />
                          {s.yearLevel}
                        </td>
                        <td className="mono">
                          {regCount} registered · {attCount} attended
                        </td>
                        <td>
                          <AdminStatusPill status={accStatus} />
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className={`btn ${accStatus === 'active' ? 'btn-danger-outline' : 'btn-gold'} btn-xs`}
                            onClick={() => adminToggleStudentStatus(s.email, accStatus === 'active')}
                          >
                            {accStatus === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      );
    }

    if (activeSection === 'certificates') {
      return (
        <>
          <section className="table-card">
            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--hairline)' }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Vendor Certificate Generation Requests</h2>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                Student Affairs authorizes official certificate issuance after verifying organizer attendance records.
              </p>
            </div>
            <div className="table-scroll">
              <table className="data-table" style={{ fontSize: '0.875rem' }}>
                <thead>
                  <tr>
                    <th>Event &amp; Vendor</th>
                    <th>Submitted Attendance</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Authorization</th>
                  </tr>
                </thead>
                <tbody>
                  {(state.vendorCertRequests || []).map((c) => (
                    <tr key={c.id}>
                      <td>
                        <p style={{ fontWeight: 600 }}>{c.eventTitle}</p>
                        <p className="text-muted">
                          {c.organizer} · {c.note}
                        </p>
                      </td>
                      <td className="mono">
                        {c.checkedInCount} / {c.eligibleCount} checked in
                      </td>
                      <td className="mono text-muted">{c.submittedAt}</td>
                      <td>
                        <AdminStatusPill status={c.status} />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {c.status !== 'approved' ? (
                          <button
                            type="button"
                            className="btn btn-gold btn-xs"
                            onClick={() => {
                              adminApproveCertRequest(c.id);
                              setStatusTone('success');
                              setStatusFlash('Authorized and issued digital certificates for verified checked-in attendees.');
                            }}
                          >
                            Authorize &amp; Generate
                          </button>
                        ) : (
                          <span className="text-emerald">Authorized</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="table-card">
            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--hairline)' }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>
                Issued Certificates ({(state.certificates || []).length})
              </h2>
            </div>
            <div className="table-scroll">
              <table className="data-table" style={{ fontSize: '0.875rem' }}>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Recipient</th>
                    <th>Event</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(state.certificates || []).map((c) => (
                    <tr key={c.id}>
                      <td className="mono text-gold">{c.certificateCode}</td>
                      <td>
                        <p style={{ fontWeight: 500 }}>{c.recipientName}</p>
                        <p className="text-muted">{c.recipientDepartment}</p>
                      </td>
                      <td>{c.eventName}</td>
                      <td>
                        <AdminStatusPill status={c.verificationStatus} />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => downloadCertificatePdf(c)}
                          >
                            <Icon name="Download" size={12} />
                            <span>PDF</span>
                          </button>
                          {c.verificationStatus !== 'revoked' ? (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-xs"
                              onClick={() => {
                                adminRevokeCertificate(c.id, 'Revoked by Admin governance');
                                setStatusTone('error');
                                setStatusFlash('Certificate revoked and logged to Audit Trail.');
                              }}
                            >
                              Revoke
                            </button>
                          ) : (
                            <span className="text-crimson">Revoked</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      );
    }

    if (activeSection === 'announcements') {
      return (
        <div className="split-12">
          <div className="table-card col-span-7">
            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--hairline)' }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>
                University-Wide Announcements ({(state.universityAnnouncements || []).length})
              </h2>
            </div>
            <div>
              {(state.universityAnnouncements || []).map((a) => (
                <div
                  key={a.id}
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <AdminStatusPill status={a.status} />
                      <span className="how-preview-pill">{a.category}</span>
                      <span className="text-muted" style={{ fontSize: '0.875rem' }}>
                        Target: {a.target}
                      </span>
                    </div>
                    <h3 style={{ marginTop: '0.375rem', fontSize: '0.9375rem', fontWeight: 600 }}>{a.title}</h3>
                    <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.8125rem' }}>
                      {a.message}
                    </p>
                    <p className="mono text-subtle" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                      By {a.author} · {a.publishedAt}
                    </p>
                  </div>
                  {a.status !== 'archived' ? (
                    <button type="button" className="btn btn-outline btn-xs" onClick={() => adminArchiveAnnouncement(a.id)}>
                      Archive
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <form
            id="adm-uann-form"
            className="card-surface col-span-5"
            style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}
            onSubmit={(e) => {
              e.preventDefault();
              adminPublishAnnouncement({
                title: uaTitle,
                category: uaCat,
                target: uaTarget,
                message: uaMsg,
              });
              setUaTitle('');
              setUaMsg('');
              setStatusTone('success');
              setStatusFlash('University announcement published and delivered to target notifications.');
            }}
          >
            <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Publish Notice or Alert</h2>
            <input
              id="ua-title"
              className="input"
              value={uaTitle}
              onChange={(e) => setUaTitle(e.target.value)}
              placeholder="Announcement Title"
              required
            />
            <CustomSelect
              id="ua-cat"
              value={uaCat}
              onChange={setUaCat}
              options={ANNOUNCEMENT_CATEGORIES.map((c) => ({ value: c, label: c }))}
              ariaLabel="Announcement Category"
            />
            <CustomSelect
              id="ua-target"
              value={uaTarget}
              onChange={setUaTarget}
              options={ANNOUNCEMENT_TARGETS.map((t) => ({ value: t, label: t }))}
              ariaLabel="Announcement Target"
            />
            <textarea
              id="ua-msg"
              rows={3}
              className="textarea"
              value={uaMsg}
              onChange={(e) => setUaMsg(e.target.value)}
              placeholder="Write official notice text..."
              required
            />
            <button type="submit" className="btn btn-gold btn-sm">
              <Icon name="Megaphone" size={14} />
              <span>Publish Immediately</span>
            </button>
          </form>
        </div>
      );
    }

    if (activeSection === 'reports') {
      const catCounts = {};
      const zoneCounts = {};
      (state.events || []).forEach((e) => {
        catCounts[e.category] = (catCounts[e.category] || 0) + 1;
        zoneCounts[e.venueZone] = (zoneCounts[e.venueZone] || 0) + 1;
      });
      const maxCat = Math.max(1, ...Object.values(catCounts));
      const maxZone = Math.max(1, ...Object.values(zoneCounts));

      return (
        <>
          <div className="vendor-banner">
            <div>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>University Analytics &amp; Reports</h2>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                Aggregate metrics computed live from registered events, vendors, students, and certificates.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="button" id="adm-export-csv" className="btn btn-gold btn-sm" onClick={downloadCsvReport}>
                <Icon name="Download" size={14} />
                <span>Export CSV / Excel</span>
              </button>
              <button type="button" id="adm-print-report" className="btn btn-outline btn-sm" onClick={() => window.print()}>
                <Icon name="Printer" size={14} />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>

          {adminKpis}

          <div className="split-12">
            <div className="card-surface col-span-6">
              <h2
                style={{
                  fontSize: '1.0625rem',
                  fontWeight: 600,
                  paddingBottom: '0.75rem',
                  borderBottom: '1px solid var(--hairline)',
                }}
              >
                Events by Category
              </h2>
              <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {Object.entries(catCounts).map(([cat, cnt]) => (
                  <div key={cat}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                      <span>{cat}</span>
                      <span className="mono text-gold">{cnt}</span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${Math.round((cnt / maxCat) * 100)}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-surface col-span-6">
              <h2
                style={{
                  fontSize: '1.0625rem',
                  fontWeight: 600,
                  paddingBottom: '0.75rem',
                  borderBottom: '1px solid var(--hairline)',
                }}
              >
                Venue Utilization Frequency
              </h2>
              <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {Object.entries(zoneCounts).map(([zone, cnt]) => (
                  <div key={zone}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                      <span>{zone}</span>
                      <span className="mono text-gold">{cnt} events</span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${Math.round((cnt / maxZone) * 100)}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <section className="table-card">
            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--hairline)' }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>
                Immutable Audit Trail ({(state.governanceLogs || []).length})
              </h2>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                Administrative records cannot be deleted and track actor, record, and timestamp.
              </p>
            </div>
            <div style={{ maxHeight: '24rem', overflowY: 'auto' }}>
              {(state.governanceLogs || []).map((l) => (
                <div key={l.id} style={{ padding: '0.875rem 1.5rem', borderBottom: '1px solid var(--hairline)', fontSize: '0.875rem' }}>
                  <p>{l.action}</p>
                  <p className="mono text-muted" style={{ marginTop: '0.2rem', fontSize: '0.8125rem' }}>
                    Actor: {l.actor} · {l.timestamp}
                    {l.prevValue ? ` · ${l.prevValue} → ${l.nextValue}` : ''}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      );
    }

    return (
      <div className="split-12">
        <div className="table-card col-span-7">
          <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--hairline)' }}>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>
              Complaints &amp; Reported Issues ({(state.complaints || []).length})
            </h2>
            <p className="text-muted" style={{ fontSize: '0.875rem' }}>
              Restricted to authorized Student Affairs administrators.
            </p>
          </div>
          <div>
            {(state.complaints || []).map((c) => (
              <div key={c.id} style={{ padding: '1.125rem 1.5rem', borderBottom: '1px solid var(--hairline)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <AdminStatusPill status={c.status} />
                    <span className="how-preview-pill">{c.type}</span>
                  </div>
                  <span className="mono text-muted" style={{ fontSize: '0.875rem' }}>
                    {c.submittedAt}
                  </span>
                </div>
                <h3 style={{ marginTop: '0.375rem', fontSize: '0.9375rem', fontWeight: 600 }}>{c.subject}</h3>
                <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.8125rem' }}>
                  {c.details}
                </p>
                <p className="text-subtle" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                  Reporter: {c.reporter} · Event: {c.relatedEvent}
                </p>
                {c.resolution ? (
                  <p className="status-box success" style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem' }}>
                    Resolution: {c.resolution}
                  </p>
                ) : null}
                {c.status !== 'resolved' ? (
                  <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-gold btn-xs"
                      onClick={() => {
                        adminUpdateComplaint(c.id, {
                          status: 'resolved',
                          resolution: `Reviewed and resolved by ${user.name} (${new Date().toISOString().slice(0, 10)}).`,
                        });
                        setStatusTone('success');
                        setStatusFlash('Complaint resolved and recorded.');
                      }}
                    >
                      Mark Resolved
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface col-span-5">
          <h2
            style={{
              fontSize: '1.0625rem',
              fontWeight: 600,
              paddingBottom: '0.75rem',
              borderBottom: '1px solid var(--hairline)',
            }}
          >
            Recent Student Event Feedback
          </h2>
          <div style={{ marginTop: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {(state.studentFeedback || []).slice(0, 5).map((f) => (
              <div key={f.id} className="card-obsidian">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem' }}>
                  <strong>{f.eventTitle}</strong>
                  <span className="mono text-gold">{f.rating}/5 ★</span>
                </div>
                <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                  {f.comment}
                </p>
                <p className="text-subtle" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                  {f.studentName} · {f.submittedAt}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <DashboardLayout
      portalTitle="Super Admin"
      portalArea="admin"
      portalIcon="Shield"
      navItems={ADMIN_NAV.map((n) => ({ ...n, active: n.section === navActiveKey }))}
      onSectionChange={goSection}
      onSearch={(q) => {
        setActiveSection('students');
        setStudentSearch(q);
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div className="section-header-row">
          <div>
            <p className="kicker" style={{ margin: 0, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              ADMIN CONTROL
            </p>
            <h1 className="dash-page-title">Platform Overview</h1>
            <p className="dash-page-sub">
              Monitor campus registrations, vendor approvals, governance alerts, and venue activity across Debre Birhan University.
            </p>
          </div>
        </div>

        {showGovTabs ? (
          <div className="dash-pill-tabs" role="tablist" aria-label="Governance modules">
            {[
              { id: 'overview', label: 'Overview', icon: 'LayoutDashboard' },
              { id: 'certificates', label: 'Certificates', icon: 'Award' },
              { id: 'announcements', label: 'Announcements', icon: 'Megaphone' },
              { id: 'complaints', label: 'Complaints', icon: 'AlertTriangle' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`dash-pill-tab ${activeSection === tab.id ? 'active' : ''}`}
                onClick={() => goSection(tab.id)}
              >
                <Icon name={tab.icon} size={15} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        ) : null}

        {statusFlash ? (
          <div role="status" className={`status-box ${statusTone}`} style={{ marginTop: 0 }}>
            {statusFlash}
          </div>
        ) : null}

        {renderSection()}
      </div>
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

