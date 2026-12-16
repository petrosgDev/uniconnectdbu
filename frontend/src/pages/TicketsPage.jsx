import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '../config/routes.js';
import { formatEventDate, normalizeImagePath } from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import CustomSelect from '../components/common/CustomSelect.jsx';
import Icon from '../components/common/Icon.jsx';
import QrCodeSvg from '../components/common/QrCodeSvg.jsx';
import PassInspectorModal from '../components/tickets/PassInspectorModal.jsx';
import { copyTextToClipboard, downloadQrCodeSvg } from '../components/tickets/passUtils.js';
import { buildStudentNav } from './StudentDashboardPage.jsx';

const SORT_OPTIONS = [
  { value: 'soonest', label: 'Soonest Event' },
  { value: 'newest', label: 'Newest Issued' },
  { value: 'title', label: 'Event Title A–Z' },
];

export default function TicketsPage() {
  useDocumentTitle(
    'My Tickets — EventHub DBU',
    'Access your scannable EventHub DBU digital QR tickets for campus venue entry.'
  );

  const { state, currentUser } = useEventHub();
  const location = useLocation();
  const deepLinkPass = useMemo(() => new URLSearchParams(location.search || '').get('pass') || '', [location.search]);

  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('soonest');
  const [flippedQrIds, setFlippedQrIds] = useState(() => new Set());
  const [statusBanner, setStatusBanner] = useState('');
  const [inspectTicketId, setInspectTicketId] = useState(null);
  const [autoOpened, setAutoOpened] = useState(false);

  const emailLower = (currentUser?.email || '').toLowerCase();
  const allOwned = useMemo(
    () => (state.tickets || []).filter((t) => (t.studentEmail || '').toLowerCase() === emailLower),
    [state.tickets, emailLower]
  );
  const activeOwned = useMemo(() => allOwned.filter((t) => t.status !== 'cancelled'), [allOwned]);
  const confirmedCount = allOwned.filter((t) => t.status === 'valid').length;
  const checkedInCount = allOwned.filter((t) => t.status === 'checked_in').length;
  const cancelledCount = allOwned.filter((t) => t.status === 'cancelled').length;

  useEffect(() => {
    if (deepLinkPass && !autoOpened && allOwned.length) {
      const matched = allOwned.find((x) => x.id.toUpperCase() === deepLinkPass.toUpperCase());
      setAutoOpened(true);
      if (matched) setInspectTicketId(matched.id);
    }
  }, [deepLinkPass, autoOpened, allOwned]);

  const list = useMemo(() => {
    let items = filterStatus === 'all' ? activeOwned : allOwned.filter((t) => t.status === filterStatus);
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      items = items.filter((t) => {
        const evt = (state.events || []).find((e) => e.id === t.eventId);
        const hay = [t.id, t.eventTitle, t.eventCategory, t.venue, evt ? evt.organizer : '', evt ? evt.venueZone : '']
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }
    return items.slice().sort((a, b) => {
      if (sortBy === 'newest') return String(b.issuedAt || '').localeCompare(String(a.issuedAt || ''));
      if (sortBy === 'title') return String(a.eventTitle || '').localeCompare(String(b.eventTitle || ''));
      return String(a.eventDate || '').localeCompare(String(b.eventDate || ''));
    });
  }, [activeOwned, allOwned, filterStatus, searchQuery, sortBy, state.events]);

  const ownedEventIds = new Set(activeOwned.map((t) => t.eventId));
  const unreadCount =
    (state.studentNotifications || []).filter((n) => !n.read).length +
    (state.vendorAnnouncements || []).filter((a) => ownedEventIds.has(a.eventId) && !a.read).length;

  const navItems = buildStudentNav('tickets', { unreadCount }).map((item) => ({
    ...item,
    href: item.href || item.hrefFallback,
  }));

  const toggleFlip = (tid) => {
    setFlippedQrIds((prev) => {
      const next = new Set(prev);
      if (next.has(tid)) next.delete(tid);
      else next.add(tid);
      return next;
    });
  };

  return (
    <DashboardLayout
      portalTitle="Student Portal"
      portalArea="student"
      portalIcon="Compass"
      navItems={navItems}
      unreadCount={unreadCount}
      onSearch={(q) => setSearchQuery(q)}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div className="section-header-row">
          <div>
            <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              STUDENT REGISTRATIONS
            </p>
            <h1 className="dash-page-title">My Tickets &amp; Events</h1>
            <p className="dash-page-sub">
              View your digital QR passes, check event venues, and manage your registrations.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap' }}>
            <Link to={ROUTES.events} className="btn btn-gold btn-sm">
              <span>Discover More</span>
              <Icon name="ArrowRight" size={15} />
            </Link>
          </div>
        </div>

        {statusBanner ? (
          <div role="status" className="status-box success" style={{ marginTop: 0 }}>
            {statusBanner}
          </div>
        ) : null}

        <div className="pass-summary-strip" role="group" aria-label="Filter passes by status">
          {[
            { key: 'all', label: 'Active Passes', value: activeOwned.length, icon: 'Ticket' },
            { key: 'valid', label: 'Confirmed', value: confirmedCount, icon: 'CheckCircle2' },
            { key: 'checked_in', label: 'Checked In', value: checkedInCount, icon: 'QrCode' },
            { key: 'cancelled', label: 'Cancelled', value: cancelledCount, icon: 'XCircle' },
          ].map((s) => (
            <button
              key={s.key}
              type="button"
              className={`pass-summary-chip ${filterStatus === s.key ? 'is-active' : ''}`}
              onClick={() => setFilterStatus(s.key)}
            >
              <div>
                <p className="pass-summary-label">{s.label}</p>
                <p className="pass-summary-value tabular">{s.value}</p>
              </div>
              <span className="pass-summary-icon">
                <Icon name={s.icon} size={18} />
              </span>
            </button>
          ))}
        </div>

        <div className="pass-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '16rem' }}>
            <div className="search-wrap" style={{ maxWidth: '24rem', flex: 1 }}>
              <span className="search-icon">
                <Icon name="Search" size={15} />
              </span>
              <input
                id="pass-search-input"
                type="search"
                className="input input-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search event, ticket ID, club, or venue..."
                aria-label="Search QR passes"
              />
            </div>
            <CustomSelect
              id="pass-sort-select"
              value={sortBy}
              onChange={setSortBy}
              options={SORT_OPTIONS}
              ariaLabel="Sort QR passes"
              style={{ width: 'auto', minWidth: '10.5rem' }}
            />
          </div>

          <div className="segmented" id="ticket-filter-tabs">
            {[
              { value: 'all', label: `All (${activeOwned.length})` },
              { value: 'valid', label: `Confirmed (${confirmedCount})` },
              { value: 'checked_in', label: `Checked In (${checkedInCount})` },
              { value: 'cancelled', label: `Cancelled (${cancelledCount})` },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                className={`segmented-btn ${filterStatus === tab.value ? 'active' : ''}`}
                onClick={() => setFilterStatus(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {list.length ? (
          <div className="pass-gallery-grid">
            {list.map((t) => {
              const evt = (state.events || []).find((e) => e.id === t.eventId) || null;
              const imgSrc = normalizeImagePath(evt ? evt.image : 'images/dbu-campus-portico.jpg');
              const isFlipped = flippedQrIds.has(t.id);
              const statusLabel =
                t.status === 'checked_in' ? 'Checked In' : t.status === 'cancelled' ? 'Cancelled' : 'Confirmed';
              const statusPillClass =
                t.status === 'checked_in' ? 'is-checked' : t.status === 'cancelled' ? 'is-cancelled' : 'is-confirmed';
              const tierText = evt && Number(evt.priceEtb) > 0 ? `Full Pass · ${evt.priceEtb} ETB` : 'Full Pass';
              const respCount = Array.isArray(t.registrationResponses) ? t.registrationResponses.length : 0;
              const cert = (state.certificates || []).find(
                (c) =>
                  c.eventId === t.eventId &&
                  String(c.recipientName || '').toLowerCase() === String(t.studentName || '').toLowerCase()
              );

              return (
                <article key={t.id} className={`pass-card ${t.status === 'cancelled' ? 'is-cancelled' : ''}`}>
                  <div className="pass-card-media">
                    <div className="pass-card-badges">
                      <span className="pass-date-pill">{formatEventDate(t.eventDate)}</span>
                      <span className={`pass-status-pill ${statusPillClass}`}>{statusLabel}</span>
                    </div>

                    {isFlipped ? (
                      <div className="pass-qr-peek">
                        <QrCodeSvg code={t.id} size={108} />
                        <div className="pass-qr-peek-meta">
                          <span className="kicker" style={{ fontSize: '0.7rem' }}>
                            DOOR SCANNER PASS
                          </span>
                          <span className="mono text-gold-light" style={{ fontSize: '0.9375rem', fontWeight: 700 }}>
                            {t.id}
                          </span>
                          <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                            {t.studentName}
                          </span>
                          <button
                            type="button"
                            className="pass-copy-chip"
                            style={{ marginTop: '0.25rem', width: 'fit-content' }}
                            onClick={() => {
                              copyTextToClipboard(t.id, () => {
                                setStatusBanner(`Copied Ticket ID ${t.id} to clipboard.`);
                              });
                            }}
                          >
                            <Icon name="Copy" size={12} />
                            <span>Copy ID</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <img className="pass-card-img" src={imgSrc} alt={t.eventTitle} referrerPolicy="no-referrer" loading="lazy" />
                        <div className="pass-card-media-scrim" aria-hidden="true"></div>
                      </>
                    )}

                    <button
                      type="button"
                      className="pass-card-flip-btn"
                      aria-pressed={isFlipped}
                      onClick={() => toggleFlip(t.id)}
                    >
                      <Icon name={isFlipped ? 'Eye' : 'QrCode'} size={13} />
                      <span>{isFlipped ? 'Event Photo' : 'Quick QR'}</span>
                    </button>
                  </div>

                  <div className="pass-card-body">
                    <p className="pass-card-kicker">
                      {t.eventCategory}
                      {evt ? ` · ${evt.organizer}` : ''}
                    </p>
                    <h2 className="pass-card-title" title={t.eventTitle}>
                      {t.eventTitle}
                    </h2>
                    <div className="pass-card-meta">
                      <div className="pass-card-meta-row">
                        <Icon name="Clock" size={14} />
                        <span>{t.eventTime}</span>
                      </div>
                      <div className="pass-card-meta-row">
                        <Icon name="MapPin" size={14} />
                        <span title={t.venue}>{t.venue}</span>
                      </div>
                    </div>
                    <div className="pass-card-id-row">
                      <button
                        type="button"
                        className="pass-copy-chip"
                        title="Copy ticket code"
                        onClick={() => {
                          copyTextToClipboard(t.id, () => {
                            setStatusBanner(`Copied ticket code ${t.id}.`);
                          });
                        }}
                      >
                        <span>{t.id}</span>
                        <Icon name="Copy" size={12} />
                      </button>
                      {cert ? (
                        <Link
                          to={ROUTES.certificates}
                          className="text-emerald"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', fontWeight: 600 }}
                        >
                          <Icon name="Award" size={13} />
                          <span>Certificate Ready</span>
                        </Link>
                      ) : respCount > 0 ? (
                        <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                          {respCount} form {respCount === 1 ? 'entry' : 'entries'}
                        </span>
                      ) : (
                        <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                          {t.studentDepartment}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pass-card-footer">
                    <span className="pass-tier-pill">{tierText}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        title="Download QR Code"
                        aria-label={`Download QR Code for ${t.eventTitle}`}
                        onClick={() => {
                          downloadQrCodeSvg(t);
                          setStatusBanner('QR code downloaded.');
                        }}
                      >
                        <Icon name="Download" size={13} />
                        <span>Download QR</span>
                      </button>
                      <button type="button" className="btn btn-gold btn-xs" onClick={() => setInspectTicketId(t.id)}>
                        <span>View QR</span>
                        <Icon name="ArrowRight" size={13} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="card-surface" style={{ padding: '3rem', textAlign: 'center' }}>
            <div className="text-gold" style={{ display: 'flex', justifyContent: 'center' }}>
              <Icon name="Ticket" size={32} />
            </div>
            <h2 style={{ marginTop: '1rem', fontSize: '1.125rem', fontWeight: 600 }}>No matching QR passes</h2>
            <p className="text-muted" style={{ marginTop: '0.5rem', fontSize: '0.875rem' }}>
              {searchQuery
                ? 'Try clearing your search filter or switch pass status tabs.'
                : 'Explore upcoming Debre Birhan University events to generate your instant QR ticket.'}
            </p>
            <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'center', gap: '0.625rem', flexWrap: 'wrap' }}>
              {searchQuery || filterStatus !== 'all' ? (
                <button
                  type="button"
                  id="reset-pass-filters"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setFilterStatus('all');
                    setSearchQuery('');
                  }}
                >
                  Clear Filters
                </button>
              ) : null}
              <Link to={ROUTES.events} className="btn btn-gold btn-sm">
                Explore Campus Events
              </Link>
            </div>
          </div>
        )}
      </div>

      <PassInspectorModal
        ticketId={inspectTicketId}
        onClose={() => setInspectTicketId(null)}
        onUpdated={(msg) => setStatusBanner(msg || '')}
      />
    </DashboardLayout>
  );
}

