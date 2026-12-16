import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EventHubData from '../../data/eventHubData.js';
import { ROUTES } from '../../config/routes.js';
import { computeAvailableSeats, formatEventDate, normalizeImagePath } from '../../services/apiClient.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import Modal from '../common/Modal.jsx';
import Icon from '../common/Icon.jsx';
import QrCodeSvg from '../common/QrCodeSvg.jsx';
import { copyTextToClipboard, downloadCalendarIcs, downloadPassSvg, formatIsoTimestamp } from './passUtils.js';

export default function PassInspectorModal({ ticketId, initialTab = 'pass', onClose, onUpdated }) {
  const { state, cancelTicket } = useEventHub();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [doorBoost, setDoorBoost] = useState(false);
  const [zoomQr, setZoomQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
    setDoorBoost(false);
    setZoomQr(false);
    setCopied(false);
    setConfirmCancel(false);
    setFeedbackBanner('');
  }, [ticketId, initialTab]);

  const t = ticketId ? state.tickets.find((x) => x.id === ticketId) : null;
  if (!ticketId || !t) return null;

  const evt = state.events.find((e) => e.id === t.eventId) || null;
  const user = state.currentUser || {};
  const venueInfo = evt ? (EventHubData.CAMPUS_VENUES || []).find((v) => v.zone === evt.venueZone) || null : null;
  const cert = (state.certificates || []).find(
    (c) =>
      c.eventId === t.eventId &&
      String(c.recipientName || '').toLowerCase() === String(t.studentName || '').toLowerCase()
  );
  const eventAnnouncements = [
    ...(state.vendorAnnouncements || []).filter((a) => a.eventId === t.eventId),
    ...(state.studentNotifications || []).filter((n) => n.eventId === t.eventId),
  ];
  const seats = evt ? computeAvailableSeats(evt) : null;
  const statusLabel =
    t.status === 'checked_in' ? 'Checked In' : t.status === 'cancelled' ? 'Cancelled' : 'Confirmed';
  const statusPillClass =
    t.status === 'checked_in' ? 'is-checked' : t.status === 'cancelled' ? 'is-cancelled' : 'is-confirmed';
  const passTier = evt && Number(evt.priceEtb) > 0 ? `${evt.priceEtb} ETB` : 'Free';
  const qrSize = zoomQr ? 260 : 204;
  const responses = Array.isArray(t.registrationResponses) ? t.registrationResponses : [];

  return (
    <Modal isOpen={Boolean(t)} onClose={onClose} ariaLabel="Event Pass" panelClassName="modal-panel qr-inspector-modal">
      <div className="qr-inspector-head">
        <div className="qr-pass-head-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
            <button
              type="button"
              id="close-pass-back"
              className="btn btn-outline btn-xs"
              onClick={onClose}
              aria-label="Back to previous page"
            >
              <Icon name="ArrowLeft" size={14} />
              <span>Back</span>
            </button>
            <span className="font-display" style={{ fontSize: '1rem', fontWeight: 600 }}>
              EventHub <span className="text-gold">DBU</span> · Event Pass
            </span>
            <span className={`pass-status-pill ${statusPillClass}`}>{statusLabel}</span>
          </div>
          <button
            type="button"
            id="close-pass-modal"
            aria-label="Close event pass"
            style={{ background: 'none', border: 'none', color: 'var(--muted)', padding: '0.35rem' }}
            onClick={onClose}
          >
            <Icon name="X" size={18} />
          </button>
        </div>
      </div>

      <div className="qr-inspector-tabs" role="tablist" aria-label="Pass sections">
        <div className="qr-inspector-tabs-inner">
          {[
            { id: 'pass', label: 'QR Pass', icon: 'QrCode' },
            { id: 'event', label: 'Event Details', icon: 'MapPin' },
            { id: 'registration', label: 'Updates & Info', icon: 'ClipboardCheck' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`dash-pill-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => {
                setActiveTab(tab.id);
                setConfirmCancel(false);
              }}
            >
              <Icon name={tab.icon} size={14} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="qr-inspector-body">
        <div className="qr-pass-shell">
          {feedbackBanner ? (
            <div role="status" className="status-box success" style={{ marginTop: 0 }}>
              {feedbackBanner}
            </div>
          ) : null}

          {activeTab === 'pass' ? (
            <div className="qr-pass-layout">
              <div className="qr-pass-info">
                <div className="qr-pass-event-head">
                  <p className="qr-pass-kicker">
                    {t.eventCategory}
                    {evt ? ` · ${evt.organizer}` : ''}
                  </p>
                  <h3 className="qr-pass-title">{t.eventTitle}</h3>
                </div>

                <dl className="qr-pass-meta">
                  <div className="qr-pass-meta-item">
                    <dt>Attendee</dt>
                    <dd>{t.studentName}</dd>
                  </div>
                  <div className="qr-pass-meta-item">
                    <dt>Student ID &amp; Department</dt>
                    <dd>
                      {user.studentIdNumber || t.studentId || 'DBU'} · {t.studentDepartment}
                    </dd>
                  </div>
                  <div className="qr-pass-meta-item">
                    <dt>Date &amp; Time</dt>
                    <dd>
                      {formatEventDate(t.eventDate)} · {t.eventTime}
                    </dd>
                  </div>
                  <div className="qr-pass-meta-item">
                    <dt>Venue</dt>
                    <dd>
                      {t.venue}
                      {evt && evt.campus ? ` · ${evt.campus}` : evt && evt.venueZone ? ` · ${evt.venueZone}` : ''}
                    </dd>
                  </div>
                  <div className="qr-pass-meta-item">
                    <dt>Admission</dt>
                    <dd>{passTier}</dd>
                  </div>
                  <div className="qr-pass-meta-item">
                    <dt>Issued On</dt>
                    <dd>{formatIsoTimestamp(t.issuedAt)}</dd>
                  </div>
                </dl>
              </div>

              <div className={`qr-inspector-stage ${doorBoost ? 'is-boosted' : ''}`}>
                <div className="qr-code-frame">
                  <QrCodeSvg code={t.id} size={qrSize} />
                </div>
                <div style={{ textAlign: 'center' }}>
                  <p
                    className={doorBoost ? '' : 'text-gold-light'}
                    style={{ fontSize: '1.0625rem', fontWeight: 700, letterSpacing: '0.06em' }}
                  >
                    {t.id}
                  </p>
                  <p className="qr-stage-caption text-muted" style={{ marginTop: '0.25rem', fontSize: '0.8125rem', lineHeight: 1.45 }}>
                    {t.status === 'checked_in'
                      ? `Checked in on ${formatIsoTimestamp(t.checkedInAt)}`
                      : t.status === 'cancelled'
                        ? 'Registration cancelled.'
                        : 'Show this QR code at the entrance.'}
                  </p>
                </div>
                <div className="qr-inspector-controls">
                  <button
                    type="button"
                    id="modal-copy-id-btn"
                    className="btn btn-outline btn-xs"
                    onClick={() => {
                      copyTextToClipboard(t.id, () => {
                        setCopied(true);
                        setFeedbackBanner(`Copied ticket code ${t.id}.`);
                        setTimeout(() => setCopied(false), 1800);
                      });
                    }}
                  >
                    <Icon name={copied ? 'Check' : 'Copy'} size={13} />
                    <span>{copied ? 'Copied!' : 'Copy Code'}</span>
                  </button>
                  <button
                    type="button"
                    id="modal-boost-btn"
                    className={`btn ${doorBoost ? 'btn-gold' : 'btn-outline'} btn-xs`}
                    onClick={() => setDoorBoost((prev) => !prev)}
                  >
                    <Icon name="Sun" size={13} />
                    <span>{doorBoost ? 'Brightness On' : 'Brighten QR'}</span>
                  </button>
                  <button
                    type="button"
                    id="modal-zoom-btn"
                    className="btn btn-outline btn-xs"
                    onClick={() => setZoomQr((prev) => !prev)}
                  >
                    <Icon name={zoomQr ? 'Minimize2' : 'Maximize2'} size={13} />
                    <span>{zoomQr ? 'Standard Size' : 'Larger QR'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : activeTab === 'event' ? (
            evt ? (
              <div className="card-surface" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div
                  style={{
                    borderRadius: 'var(--radius-md)',
                    overflow: 'hidden',
                    height: '13rem',
                    position: 'relative',
                  }}
                >
                  <img
                    src={normalizeImagePath(evt.image)}
                    alt={evt.title}
                    referrerPolicy="no-referrer"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
                <div>
                  <p className="text-gold" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                    {evt.category} · {evt.organizer}
                  </p>
                  <h3 style={{ marginTop: '0.25rem', fontSize: '1.375rem', fontWeight: 600 }}>{evt.title}</h3>
                  <p className="text-muted" style={{ marginTop: '0.5rem', fontSize: '0.9375rem', lineHeight: 1.6 }}>
                    {evt.longDescription || evt.description}
                  </p>
                </div>
                {seats ? (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                      <span className="text-muted">Seats Remaining</span>
                      <span className="text-gold" style={{ fontWeight: 600 }}>
                        {evt.registeredCount} / {evt.capacity} ({seats.availableSeats} left)
                      </span>
                    </div>
                    <div className="progress-track" style={{ marginTop: '0.4rem' }}>
                      <div className="progress-fill" style={{ width: `${seats.fillPercent}%` }}></div>
                    </div>
                  </div>
                ) : null}
                <dl className="qr-pass-meta" style={{ paddingTop: '0.75rem', borderTop: '1px solid var(--hairline)' }}>
                  <div className="qr-pass-meta-item">
                    <dt>Organizer</dt>
                    <dd>
                      {evt.organizer} ({evt.organizerDepartment || 'DBU'})
                    </dd>
                  </div>
                  <div className="qr-pass-meta-item">
                    <dt>Contact Email</dt>
                    <dd>{evt.organizerEmail || 'events@dbu.edu.et'}</dd>
                  </div>
                  <div className="qr-pass-meta-item">
                    <dt>Open To</dt>
                    <dd>{evt.targetAudience || 'All DBU Students'}</dd>
                  </div>
                  <div className="qr-pass-meta-item">
                    <dt>Certificate</dt>
                    <dd>{evt.certificateAvailable !== false ? 'Included after attendance check-in' : 'Attendance pass only'}</dd>
                  </div>
                  {venueInfo ? (
                    <div className="qr-pass-meta-item">
                      <dt>Building &amp; Directions</dt>
                      <dd>
                        {venueInfo.name} · {venueInfo.walkTime}
                      </dd>
                    </div>
                  ) : null}
                </dl>
                {Array.isArray(evt.highlights) && evt.highlights.length ? (
                  <div style={{ paddingTop: '0.75rem', borderTop: '1px solid var(--hairline)' }}>
                    <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--ink)' }}>What to Expect</p>
                    <ul
                      style={{
                        margin: '0.5rem 0 0 1.25rem',
                        padding: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.35rem',
                        fontSize: '0.875rem',
                        color: 'var(--ink-soft)',
                      }}
                    >
                      {evt.highlights.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <div>
                  <Link to={ROUTES.eventDetails(evt.id)} className="btn btn-outline btn-sm" onClick={onClose}>
                    <Icon name="ExternalLink" size={14} />
                    <span>View Event Page</span>
                  </Link>
                </div>
              </div>
            ) : (
              <p className="text-muted">Event details are no longer available.</p>
            )
          ) : (
            <div className="card-surface" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div>
                <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--ink)' }}>Your Registration Info</p>
                {responses.length ? (
                  <div style={{ marginTop: '0.625rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {responses.map((r) => (
                      <div
                        key={r.id || r.label}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          paddingBottom: '0.45rem',
                          borderBottom: '1px solid var(--hairline)',
                          fontSize: '0.875rem',
                        }}
                      >
                        <span className="text-muted">{r.label}</span>
                        <span style={{ fontWeight: 600, textAlign: 'right', wordBreak: 'break-word' }}>{r.value}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.875rem' }}>
                    Standard registration — no extra questions required.
                  </p>
                )}
              </div>

              <div style={{ paddingTop: '0.875rem', borderTop: '1px solid var(--hairline)' }}>
                <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--ink)' }}>Check-In &amp; Certificate</p>
                {cert ? (
                  <div
                    style={{
                      marginTop: '0.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <p style={{ fontSize: '0.9375rem', fontWeight: 600 }} className="text-emerald">
                        {cert.title}
                      </p>
                      <p className="text-gold" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                        {cert.certificateCode} · {cert.hoursCompleted} hrs
                      </p>
                    </div>
                    <Link to={ROUTES.certificates} className="btn btn-gold btn-xs" onClick={onClose}>
                      <Icon name="Award" size={13} />
                      <span>View Certificates</span>
                    </Link>
                  </div>
                ) : (
                  <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.875rem' }}>
                    {t.status === 'checked_in'
                      ? 'Checked in! Your certificate will appear in My Certificates once issued.'
                      : 'Check in at the entrance with your QR pass to earn a certificate.'}
                  </p>
                )}
              </div>

              <div style={{ paddingTop: '0.875rem', borderTop: '1px solid var(--hairline)' }}>
                <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--ink)' }}>
                  Event Updates ({eventAnnouncements.length})
                </p>
                {eventAnnouncements.length ? (
                  <div style={{ marginTop: '0.625rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                    {eventAnnouncements.map((a) => (
                      <div
                        key={a.id}
                        style={{
                          padding: '0.75rem 0.875rem',
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--surface)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', fontSize: '0.8125rem' }}>
                          <span className="text-gold" style={{ fontWeight: 600 }}>
                            {a.organizer || 'Campus Update'}
                          </span>
                          <span className="text-muted">{a.publishedAt || a.timestamp || ''}</span>
                        </div>
                        <p style={{ marginTop: '0.2rem', fontSize: '0.875rem', fontWeight: 600 }}>{a.title}</p>
                        <p className="text-muted" style={{ marginTop: '0.2rem', fontSize: '0.875rem' }}>
                          {a.message}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.875rem' }}>
                    No updates posted for this event yet.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="qr-inspector-actions">
            <button
              type="button"
              id="dl-pass-svg-btn"
              className="btn btn-gold btn-sm"
              onClick={() => {
                downloadPassSvg(t, evt, user);
                setFeedbackBanner('Event pass downloaded.');
              }}
            >
              <Icon name="Download" size={14} />
              <span>Download Pass</span>
            </button>
            <button
              type="button"
              id="dl-pass-ics-btn"
              className="btn btn-outline btn-sm"
              onClick={() => {
                downloadCalendarIcs(t, evt);
                setFeedbackBanner('Calendar invite downloaded.');
              }}
            >
              <Icon name="Calendar" size={14} />
              <span>Add to Calendar</span>
            </button>
            <button type="button" id="print-pass-btn" className="btn btn-outline btn-sm" onClick={() => window.print()}>
              <Icon name="Printer" size={14} />
              <span>Print</span>
            </button>

            {t.status === 'valid' ? (
              confirmCancel ? (
                <button
                  type="button"
                  id="confirm-cancel-pass-btn"
                  className="btn btn-danger-outline btn-sm"
                  style={{ marginLeft: 'auto' }}
                  onClick={async () => {
                    await cancelTicket(t.id);
                    if (onClose) onClose();
                    if (onUpdated) onUpdated(`Cancelled registration for "${t.eventTitle}".`);
                  }}
                >
                  <Icon name="AlertTriangle" size={14} />
                  <span>Confirm Cancel?</span>
                </button>
              ) : (
                <button
                  type="button"
                  id="ask-cancel-pass-btn"
                  className="btn btn-danger-outline btn-sm"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => setConfirmCancel(true)}
                >
                  <Icon name="Trash2" size={14} />
                  <span>Cancel Registration</span>
                </button>
              )
            ) : (
              <button
                type="button"
                id="done-pass-btn"
                className="btn btn-outline btn-sm"
                style={{ marginLeft: 'auto' }}
                onClick={onClose}
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

