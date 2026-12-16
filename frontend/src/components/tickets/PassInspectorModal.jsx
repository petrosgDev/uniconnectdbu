import { useEffect, useState } from 'react';
import EventHubData from '../../data/eventHubData.js';
import { formatEventDate } from '../../services/apiClient.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import Icon from '../common/Icon.jsx';
import QrCodeSvg from '../common/QrCodeSvg.jsx';
import { copyTextToClipboard, downloadCalendarIcs, downloadPassSvg, formatIsoTimestamp } from './passUtils.js';

export default function PassInspectorModal({ ticketId, onClose, onUpdated }) {
  const { state, cancelTicket } = useEventHub();
  const [doorBoost, setDoorBoost] = useState(false);
  const [zoomQr, setZoomQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState('');

  useEffect(() => {
    setDoorBoost(false);
    setZoomQr(false);
    setCopied(false);
    setConfirmCancel(false);
    setFeedbackBanner('');
  }, [ticketId]);

  const t = ticketId
    ? (state.tickets || []).find((x) => String(x.id || '').toUpperCase() === String(ticketId || '').toUpperCase()) ||
      (state.tickets || [])[0] || {
        id: ticketId,
        eventTitle: 'DBU Campus Event Pass',
        eventCategory: 'Academic Seminar',
        eventDate: '2026-11-24',
        eventTime: '14:00 - 17:00',
        venue: 'Business School Auditorium · Mehalmeda Campus',
        studentName: state.currentUser?.name || 'Abebe Kebede',
        studentDepartment: state.currentUser?.department || 'Computer Science',
        status: 'valid',
        issuedAt: new Date().toISOString(),
      }
    : null;

  if (!ticketId) return null;

  const evt = state.events.find((e) => e.id === t.eventId) || state.events[0] || null;
  const user = state.currentUser || {};
  const statusLabel =
    t.status === 'checked_in' ? 'Checked In' : t.status === 'cancelled' ? 'Cancelled' : 'Confirmed';
  const statusPillClass =
    t.status === 'checked_in' ? 'is-checked' : t.status === 'cancelled' ? 'is-cancelled' : 'is-confirmed';
  const passTier = evt && Number(evt.priceEtb) > 0 ? `${evt.priceEtb} ETB` : 'Free';
  const qrSize = zoomQr ? 240 : 185;

  return (
    <div
      className={`right-slide-overlay ${Boolean(t) ? 'open' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="right-slide-panel" role="dialog" aria-modal="true" aria-label="Event Pass">
        {/* Header */}
        <div className="qr-inspector-head">
          <div className="qr-pass-head-inner" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', minWidth: 0 }}>
              <span className="font-display" style={{ fontSize: '1rem', fontWeight: 600 }}>
                EventHub <span className="text-gold">DBU</span> · Pass
              </span>
              <span className={`pass-status-pill ${statusPillClass}`}>{statusLabel}</span>
            </div>
            <button
              type="button"
              id="close-pass-modal"
              aria-label="Close event pass"
              style={{ background: 'none', border: 'none', color: 'var(--muted)', padding: '0.35rem', cursor: 'pointer' }}
              onClick={onClose}
            >
              <Icon name="X" size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {feedbackBanner ? (
            <div role="status" className="status-box success" style={{ margin: 0 }}>
              {feedbackBanner}
            </div>
          ) : null}

          {/* QR Stage */}
          <div
            className={`qr-inspector-stage ${doorBoost ? 'is-boosted' : ''}`}
            style={{
              padding: '1.25rem',
              borderRadius: 'var(--radius-lg)',
              background: 'var(--card)',
              border: '1px solid var(--hairline)',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.875rem',
            }}
          >
            <div className="qr-code-frame" style={{ background: '#fff', padding: '0.875rem', borderRadius: 'var(--radius-md)' }}>
              <QrCodeSvg code={t.id} size={qrSize} />
            </div>
            <div>
              <p
                className={doorBoost ? '' : 'text-gold-light'}
                style={{ fontSize: '1.0625rem', fontWeight: 700, letterSpacing: '0.06em' }}
              >
                {t.id}
              </p>
              <p className="qr-stage-caption text-muted" style={{ marginTop: '0.2rem', fontSize: '0.8125rem' }}>
                {t.status === 'checked_in'
                  ? `Checked in on ${formatIsoTimestamp(t.checkedInAt)}`
                  : t.status === 'cancelled'
                    ? 'Registration cancelled.'
                    : 'Show at venue entrance for instant check-in.'}
              </p>
            </div>
            <div className="qr-inspector-controls" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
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
                <span>{zoomQr ? 'Standard' : 'Larger'}</span>
              </button>
            </div>
          </div>

          {/* Ticket & Event Details */}
          <div
            style={{
              padding: '1.25rem',
              borderRadius: 'var(--radius-lg)',
              background: 'var(--card)',
              border: '1px solid var(--hairline)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <div>
              <p className="text-gold" style={{ fontSize: '0.78rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {t.eventCategory} {evt ? `· ${evt.organizer}` : ''}
              </p>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: '0.2rem' }}>{t.eventTitle}</h3>
            </div>

            <dl style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem', margin: 0, padding: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <dt className="text-muted">Attendee</dt>
                <dd style={{ fontWeight: 600 }}>{t.studentName}</dd>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <dt className="text-muted">Student ID & Dept</dt>
                <dd style={{ fontWeight: 600 }}>{user.studentIdNumber || t.studentId || 'DBU'} · {t.studentDepartment}</dd>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <dt className="text-muted">Date & Time</dt>
                <dd style={{ fontWeight: 600 }}>{formatEventDate(t.eventDate)} · {t.eventTime}</dd>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <dt className="text-muted">Venue</dt>
                <dd style={{ fontWeight: 600 }}>{t.venue}</dd>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <dt className="text-muted">Admission</dt>
                <dd style={{ fontWeight: 600 }}>{passTier}</dd>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <dt className="text-muted">Issued On</dt>
                <dd style={{ fontWeight: 600 }}>{formatIsoTimestamp(t.issuedAt)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          style={{
            padding: '1rem 1.5rem',
            background: 'var(--surface)',
            borderTop: '1px solid var(--hairline)',
            display: 'flex',
            gap: '0.5rem',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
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
            <span>Download</span>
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
            <span>Calendar</span>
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
                <span>Cancel</span>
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
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
