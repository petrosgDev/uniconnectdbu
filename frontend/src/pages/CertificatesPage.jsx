import { useState } from 'react';
import { buildCertificateSvg, formatEventDate } from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import Modal from '../components/common/Modal.jsx';
import Icon from '../components/common/Icon.jsx';
import { buildStudentNav } from './StudentDashboardPage.jsx';

export default function CertificatesPage() {
  useDocumentTitle(
    'Certificates — UniConnect DBU',
    'Preview, verify, and download official Debre Birhan University digital participation certificates.'
  );

  const { state, currentUser } = useEventHub();
  const [downloadNote, setDownloadNote] = useState('');
  const [previewCert, setPreviewCert] = useState(null);

  const emailLower = (currentUser?.email || '').toLowerCase();
  const ownedTickets = (state.tickets || []).filter(
    (t) => (t.studentEmail || '').toLowerCase() === emailLower && t.status !== 'cancelled'
  );
  const ownedEventIds = new Set(ownedTickets.map((t) => t.eventId));
  const unreadCount =
    (state.studentNotifications || []).filter((n) => !n.read).length +
    (state.vendorAnnouncements || []).filter((a) => ownedEventIds.has(a.eventId) && !a.read).length;

  const navItems = buildStudentNav('certificates', { unreadCount }).map((item) => ({
    ...item,
    href: item.href || item.hrefFallback,
  }));

  const downloadCert = (cert) => {
    const svg = buildCertificateSvg(cert);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cert.certificateCode}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadNote(`Certificate downloaded (${cert.certificateCode}).`);
  };

  return (
    <DashboardLayout
      portalTitle="Student Portal"
      portalArea="student"
      portalIcon="Compass"
      navItems={navItems}
      unreadCount={unreadCount}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        <div className="section-header-row">
          <div>
            <p className="kicker">Verified Participation Record</p>
            <h1 style={{ marginTop: '0.25rem', fontSize: '1.875rem', fontWeight: 600 }}>My Certificates</h1>
            <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
              Digital certificates issued automatically upon verified QR check-in at DBU events.
            </p>
          </div>
          {downloadNote ? (
            <p role="status" className="text-gold-light" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
              {downloadNote}
            </p>
          ) : null}
        </div>

        <div className="grid-2">
          {(state.certificates || []).map((c) => (
            <article
              key={c.id}
              className="card-box"
              style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '1.5rem' }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div
                    className="icon-box"
                    style={{ borderColor: 'var(--hairline-strong)', background: 'var(--surface)' }}
                  >
                    <Icon name="Award" size={20} />
                  </div>
                  <span
                    className="text-emerald"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.875rem', fontWeight: 500 }}
                  >
                    <Icon name="ShieldCheck" size={14} />
                    <span>{c.verificationStatus === 'verified' ? 'Verified Credential' : 'Pending'}</span>
                  </span>
                </div>
                <h2 style={{ marginTop: '1.25rem', fontSize: '1.25rem', fontWeight: 600 }}>{c.title}</h2>
                <p className="text-gold-light" style={{ marginTop: '0.25rem', fontSize: '0.875rem', fontWeight: 500 }}>
                  {c.eventName}
                </p>
                <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                  {c.issuer}
                </p>
                <div
                  className="grid-2"
                  style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--hairline)', fontSize: '0.875rem' }}
                >
                  <div>
                    <p className="text-muted">Issue Date</p>
                    <p className="mono" style={{ marginTop: '0.25rem' }}>
                      {formatEventDate(c.issueDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted">Verification Code</p>
                    <p className="mono text-gold" style={{ marginTop: '0.25rem' }}>
                      {c.certificateCode}
                    </p>
                  </div>
                </div>
              </div>
              <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => downloadCert(c)}
                >
                  <Icon name="Download" size={14} />
                  <span>Download Certificate</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setPreviewCert(c)}
                >
                  <Icon name="Eye" size={14} />
                  <span>Preview</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      <Modal
        isOpen={Boolean(previewCert)}
        onClose={() => setPreviewCert(null)}
        ariaLabel="Certificate Preview"
        panelClassName="modal-panel modal-panel-lg"
        panelStyle={{ background: 'var(--surface)', borderColor: 'var(--border-active)' }}
      >
        {previewCert ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <p className="mono text-gold" style={{ fontSize: '0.875rem', letterSpacing: '0.18em' }}>
                DEBRE BIRHAN UNIVERSITY · OFFICIAL CREDENTIAL
              </p>
              <button
                type="button"
                id="close-cert-modal"
                aria-label="Close certificate preview"
                style={{ background: 'none', border: 'none', color: 'var(--muted)' }}
                onClick={() => setPreviewCert(null)}
              >
                <Icon name="X" size={20} />
              </button>
            </div>
            <div className="card-obsidian" style={{ marginTop: '1.5rem', padding: '2.5rem 1.5rem', textAlign: 'center' }}>
              <h3 style={{ fontSize: '1.75rem', fontWeight: 600 }}>{previewCert.title}</h3>
              <p className="text-muted" style={{ marginTop: '1rem', fontSize: '0.875rem' }}>
                Awarded to
              </p>
              <p className="font-display text-gold-light" style={{ marginTop: '0.25rem', fontSize: '1.875rem', fontWeight: 600 }}>
                {previewCert.recipientName}
              </p>
              <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                {previewCert.recipientDepartment}
              </p>
              <p className="text-muted" style={{ marginTop: '1.5rem', fontSize: '0.875rem' }}>
                For verified attendance and active participation in
              </p>
              <p className="font-display" style={{ marginTop: '0.375rem', fontSize: '1.125rem', fontWeight: 500 }}>
                {previewCert.eventName}
              </p>
              <div
                style={{
                  marginTop: '2rem',
                  paddingTop: '1.25rem',
                  borderTop: '1px solid var(--hairline)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  fontSize: '0.875rem',
                  color: 'var(--muted)',
                }}
              >
                <span>Issued: {formatEventDate(previewCert.issueDate)}</span>
                <span className="mono text-gold">{previewCert.certificateCode}</span>
                <span>{previewCert.hoursCompleted} Credited Hours</span>
              </div>
            </div>
            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" id="close-cert-btn" className="btn btn-card btn-sm" onClick={() => setPreviewCert(null)}>
                Close
              </button>
              <button
                type="button"
                id="dl-cert-modal-btn"
                className="btn btn-gold btn-sm"
                onClick={() => downloadCert(previewCert)}
              >
                <Icon name="Download" size={14} />
                <span>Download SVG</span>
              </button>
            </div>
          </>
        ) : null}
      </Modal>
    </DashboardLayout>
  );
}

