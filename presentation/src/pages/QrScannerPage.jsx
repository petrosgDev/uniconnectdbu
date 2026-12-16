import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import jsQR from 'jsqr';
import { ROUTES } from '../config/routes.js';
import { formatEventDate, getVendorEvents, normalizeImagePath } from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import Icon from '../components/common/Icon.jsx';
import { ORGANIZER_NAV_SECTIONS } from './OrganizerDashboardPage.jsx';

export default function QrScannerPage() {
  useDocumentTitle(
    'QR Ticket Scanner — UniConnect DBU',
    'Select a Debre Birhan University event first, then verify student QR tickets or registered Ticket IDs at the door.'
  );

  const { state, scanTicket } = useEventHub();
  const location = useLocation();
  const initialEventParam = useMemo(
    () => new URLSearchParams(location.search || '').get('event') || null,
    [location.search]
  );

  const vendorEvents = useMemo(() => {
    const owned = getVendorEvents(state);
    return [...owned].sort((a, b) => {
      if (a.status === 'approved' && b.status !== 'approved') return -1;
      if (b.status === 'approved' && a.status !== 'approved') return 1;
      return String(a.date || '').localeCompare(String(b.date || ''));
    });
  }, [state]);

  const [selectedEventId, setSelectedEventId] = useState(initialEventParam);
  const selectedEvent = useMemo(
    () => (selectedEventId ? vendorEvents.find((e) => e.id === selectedEventId) || null : null),
    [selectedEventId, vendorEvents]
  );

  useEffect(() => {
    if (initialEventParam && vendorEvents.some((e) => e.id === initialEventParam)) {
      setSelectedEventId(initialEventParam);
    }
  }, [initialEventParam, vendorEvents]);

  const [cameraActive, setCameraActive] = useState(true);
  const [cameraStatus, setCameraStatus] = useState('paused'); // starting | live | paused | unavailable
  const [cameraMessage, setCameraMessage] = useState('');
  const [ticketCode, setTicketCode] = useState('');
  const [lastResult, setLastResult] = useState(null);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const fileInputRef = useRef(null);
  const lastDecodedRef = useRef({ code: '', at: 0 });
  const verifyRef = useRef(null);

  const eventTickets = useMemo(() => {
    if (!selectedEvent) return [];
    return (state.tickets || []).filter((t) => t.status !== 'cancelled' && t.eventId === selectedEvent.id);
  }, [selectedEvent, state.tickets]);

  const eventScanLogs = useMemo(() => {
    if (!selectedEvent) return [];
    return (state.scanLogs || []).filter((l) => !l.eventId || l.eventId === selectedEvent.id);
  }, [selectedEvent, state.scanLogs]);

  const checkedInCount = eventTickets.filter((t) => t.status === 'checked_in').length;

  const navItems = ORGANIZER_NAV_SECTIONS.map((n) => ({
    label: n.label,
    icon: n.icon,
    href: n.href || `${ROUTES.organizer}?section=${n.section}`,
    active: n.key === 'scanner',
  }));

  const handleVerify = useCallback(
    async (rawCode) => {
      if (!selectedEvent) return;
      const cleaned = String(rawCode || '').trim();
      if (!cleaned) {
        setLastResult({
          outcome: 'not_found',
          ticketId: 'EMPTY',
          timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          message: 'Scan a valid QR code or enter a registered Ticket ID.',
        });
        return;
      }
      setTicketCode(cleaned);
      const res = await scanTicket(cleaned, selectedEvent.id);
      setLastResult(res);
    },
    [scanTicket, selectedEvent]
  );

  useEffect(() => {
    verifyRef.current = handleVerify;
  }, [handleVerify]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!selectedEvent || !cameraActive) {
      stopCamera();
      setCameraStatus('paused');
      setCameraMessage(
        selectedEvent
          ? 'Camera paused. Start camera, upload a QR image, or enter a registered Ticket ID.'
          : 'Select an event first to activate the door scanner.'
      );
      return undefined;
    }

    let cancelled = false;
    setCameraStatus('starting');
    setCameraMessage('');

    const startCamera = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setCameraStatus('unavailable');
          setCameraMessage('Live camera is unavailable in this browser. Upload a QR code image or enter Ticket ID below.');
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }
        setCameraStatus('live');

        const scanFrame = () => {
          if (cancelled) return;
          const v = videoRef.current;
          const canvas = canvasRef.current;
          if (v && canvas && v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: 'dontInvert' });
              if (decoded && decoded.data) {
                const now = Date.now();
                const code = decoded.data.trim();
                const sameRecent =
                  lastDecodedRef.current.code === code && now - lastDecodedRef.current.at < 2500;
                if (!sameRecent && verifyRef.current) {
                  lastDecodedRef.current = { code, at: now };
                  verifyRef.current(code);
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };
        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (_) {
        if (!cancelled) {
          setCameraStatus('unavailable');
          setCameraMessage('Camera access was blocked or no camera was detected. Scan from a QR image or enter Ticket ID below.');
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [cameraActive, selectedEvent, stopCamera]);

  const handleQrImageUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file || !selectedEvent) return;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const w = Math.max(400, Math.min(1200, img.naturalWidth || 600));
        const h = Math.max(400, Math.min(1200, img.naturalHeight || 600));
        const canvas = canvasRef.current || document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const decoded = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
        if (decoded && decoded.data) {
          handleVerify(decoded.data);
        } else {
          setLastResult({
            outcome: 'not_found',
            ticketId: file.name,
            timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            message: 'No valid QR code could be read from that image.',
          });
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setLastResult({
        outcome: 'not_found',
        ticketId: file.name,
        timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        message: 'Unable to open the selected image file.',
      });
    };
    img.src = objectUrl;
    e.target.value = '';
  };

  return (
    <DashboardLayout portalTitle="Organizer Studio" portalArea="organizer" portalIcon="Building2" navItems={navItems}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
        <div className="section-header-row">
          <div>
            <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              VENUE DOOR VERIFICATION
            </p>
            <h1 className="dash-page-title">QR Ticket Scanner</h1>
            <p className="dash-page-sub">
              {selectedEvent
                ? 'Scan registered student QR codes or enter Ticket IDs for the selected event.'
                : 'Select an event first before scanning QR codes or checking in attendees.'}
            </p>
          </div>
          {selectedEvent ? (
            <button
              type="button"
              id="scanner-change-event-btn"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setSelectedEventId(null);
                setLastResult(null);
                setTicketCode('');
              }}
            >
              <Icon name="ArrowLeft" size={14} />
              <span>Change Event</span>
            </button>
          ) : null}
        </div>

        {!selectedEvent ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {vendorEvents.length ? (
              <div className="scanner-event-grid">
                {vendorEvents.map((evt) => {
                  const evtTickets = (state.tickets || []).filter(
                    (t) => t.status !== 'cancelled' && t.eventId === evt.id
                  );
                  const evtChecked = evtTickets.filter((t) => t.status === 'checked_in').length;
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      className="scanner-event-option"
                      onClick={() => {
                        setSelectedEventId(evt.id);
                        setLastResult(null);
                        setTicketCode('');
                        setCameraActive(true);
                      }}
                    >
                      <div className="scanner-event-media">
                        <img src={normalizeImagePath(evt.image)} alt={evt.title} referrerPolicy="no-referrer" />
                      </div>
                      <div className="scanner-event-body">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span className="text-gold" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                            {evt.category}
                          </span>
                          <span className="status-badge is-registered" style={{ fontSize: '0.75rem' }}>
                            {evt.status === 'approved' ? 'Live' : evt.status}
                          </span>
                        </div>
                        <h2 className="scanner-event-title">{evt.title}</h2>
                        <p className="text-muted" style={{ fontSize: '0.8125rem' }}>
                          {formatEventDate(evt.date)} · {evt.location}
                        </p>
                        <div className="scanner-event-foot">
                          <span style={{ fontSize: '0.8125rem', color: 'var(--ink-soft)', fontWeight: 500 }}>
                            {evtChecked} / {evtTickets.length} checked in
                          </span>
                          <span className="inline-gold-link" style={{ fontSize: '0.8125rem' }}>
                            <span>Select &amp; Scan</span>
                            <Icon name="ArrowRight" size={14} />
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="card-surface" style={{ padding: '2.5rem', textAlign: 'center' }}>
                <p className="text-muted">No events found under your organizer profile yet.</p>
                <Link to={`${ROUTES.organizer}?section=create-event`} className="btn btn-gold btn-sm" style={{ marginTop: '1rem' }}>
                  Create Your First Event
                </Link>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="scanner-selected-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', minWidth: 0 }}>
                <img
                  src={normalizeImagePath(selectedEvent.image)}
                  alt={selectedEvent.title}
                  className="event-manage-thumb"
                  referrerPolicy="no-referrer"
                />
                <div style={{ minWidth: 0 }}>
                  <p className="kicker" style={{ margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    ACTIVE DOOR CHECK-IN EVENT
                  </p>
                  <h2 style={{ marginTop: '0.15rem', fontSize: '1.125rem', fontWeight: 600, color: 'var(--ink)' }}>
                    {selectedEvent.title}
                  </h2>
                  <p className="text-muted" style={{ fontSize: '0.8125rem' }}>
                    {formatEventDate(selectedEvent.date)} · {selectedEvent.time} · {selectedEvent.location}
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flexWrap: 'wrap' }}>
                <span className="status-badge is-verified">
                  <Icon name="CheckCircle2" size={14} />
                  <span>
                    {checkedInCount} / {eventTickets.length} Checked In
                  </span>
                </span>
              </div>
            </div>

            <div className="split-12">
              <div className="card-surface col-span-7">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9375rem', fontWeight: 600 }}>
                    <span className="text-gold">
                      <Icon name="Camera" size={16} />
                    </span>
                    <span>Door Check-In Scanner</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <input
                      ref={fileInputRef}
                      id="scanner-qr-upload"
                      type="file"
                      accept="image/*,.svg"
                      style={{ display: 'none' }}
                      onChange={handleQrImageUpload}
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Icon name="Upload" size={13} />
                      <span>Scan QR Image</span>
                    </button>
                    <button
                      type="button"
                      id="toggle-camera-btn"
                      className="btn btn-outline btn-xs"
                      onClick={() => setCameraActive((prev) => !prev)}
                    >
                      {cameraActive ? 'Pause Camera' : 'Start Camera'}
                    </button>
                  </div>
                </div>

                <div className="scanner-box">
                  <video
                    ref={videoRef}
                    className="scanner-video"
                    playsInline
                    muted
                    style={{ opacity: cameraStatus === 'live' ? 1 : 0 }}
                  />
                  <canvas ref={canvasRef} style={{ display: 'none' }} aria-hidden="true" />
                  <div className="scanner-overlay">
                    <div className="scanner-reticle">
                      <span className="reticle-corner reticle-tl"></span>
                      <span className="reticle-corner reticle-tr"></span>
                      <span className="reticle-corner reticle-bl"></span>
                      <span className="reticle-corner reticle-br"></span>
                      {cameraStatus !== 'live' ? (
                        <span style={{ color: 'var(--hairline-strong)' }}>
                          <Icon name="QrCode" size={64} />
                        </span>
                      ) : null}
                      {cameraStatus === 'live' ? <div className="scanner-beam" aria-hidden="true"></div> : null}
                    </div>
                    <p className="text-muted" style={{ marginTop: '0.875rem', fontSize: '0.875rem', textAlign: 'center', maxWidth: '24rem', padding: '0 1rem' }}>
                      {cameraStatus === 'live'
                        ? `Point camera at a registered pass for ${selectedEvent.title}`
                        : cameraStatus === 'starting'
                          ? 'Starting camera...'
                          : cameraMessage}
                    </p>
                  </div>
                </div>

                <form
                  id="scanner-form"
                  style={{ marginTop: '1.25rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleVerify(ticketCode);
                  }}
                >
                  <label htmlFor="scanner-ticket-id" className="sr-only">
                    Ticket ID
                  </label>
                  <input
                    id="scanner-ticket-id"
                    type="text"
                    className="input"
                    style={{ flex: 1, minWidth: 'min(100%, 14rem)' }}
                    value={ticketCode}
                    onChange={(e) => setTicketCode(e.target.value)}
                    placeholder="Enter registered Ticket ID (e.g., DBU-2026-4819)"
                  />
                  <button type="submit" className="btn btn-gold">
                    <Icon name="ScanLine" size={16} />
                    <span>Verify &amp; Check In</span>
                  </button>
                </form>

                {lastResult ? (
                  <div
                    role="status"
                    className={`status-box ${
                      lastResult.outcome === 'valid'
                        ? 'success'
                        : lastResult.outcome === 'not_found' || lastResult.outcome === 'wrong_event'
                          ? 'error'
                          : ''
                    }`}
                  >
                    <p style={{ fontWeight: 500, fontSize: '0.875rem' }}>{lastResult.message}</p>
                    <p style={{ marginTop: '0.25rem', fontSize: '0.875rem', opacity: 0.85 }}>
                      Ticket: {lastResult.ticketId} · Checked at {lastResult.timestamp}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="col-span-5" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div className="card-surface">
                  <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                    Event Attendees ({eventTickets.length})
                  </h2>
                  <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                    Registered passes for {selectedEvent.title}.
                  </p>
                  <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                    {eventTickets.length ? (
                      eventTickets.slice(0, 8).map((p) => (
                        <div key={p.id} className="dash-tool-row" style={{ justifyContent: 'space-between' }}>
                          <div style={{ minWidth: 0 }}>
                            <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--ink)' }}>{p.id}</p>
                            <p style={{ fontSize: '0.875rem', color: 'var(--ink-soft)', fontWeight: 500 }}>
                              {p.studentName}
                            </p>
                            <p className="text-muted" style={{ fontSize: '0.8125rem' }}>
                              {p.studentDepartment}
                            </p>
                          </div>
                          <span className={`status-badge ${p.status === 'checked_in' ? 'is-verified' : 'is-registered'}`}>
                            {p.status === 'checked_in' ? 'Checked In' : 'Registered'}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                        No attendees registered for this event yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="card-surface">
                  <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>Session Check-In History</h2>
                  {eventScanLogs.length ? (
                    <div style={{ marginTop: '1rem' }}>
                      {eventScanLogs.slice(0, 6).map((l) => (
                        <div
                          key={l.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.625rem 0',
                            borderBottom: '1px solid var(--hairline)',
                            fontSize: '0.875rem',
                          }}
                        >
                          <div>
                            <p style={{ fontWeight: 600 }}>{l.ticketId}</p>
                            <p className="text-muted">{l.studentName}</p>
                          </div>
                          <span
                            className={
                              l.outcome === 'valid'
                                ? 'text-white'
                                : l.outcome === 'already_used'
                                  ? 'text-gold'
                                  : 'text-crimson'
                            }
                            style={{ fontWeight: 600 }}
                          >
                            {l.outcome === 'valid'
                              ? 'Verified'
                              : l.outcome === 'already_used'
                                ? 'Duplicate'
                                : l.outcome === 'wrong_event'
                                  ? 'Wrong Event'
                                  : 'Invalid'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted" style={{ marginTop: '1rem', fontSize: '0.875rem' }}>
                      No tickets scanned for this event in this session yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
