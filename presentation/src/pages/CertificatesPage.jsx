import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { formatEventDate } from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import Modal from '../components/common/Modal.jsx';
import Icon from '../components/common/Icon.jsx';
import CertificatePreviewCard from '../components/certificates/CertificatePreviewCard.jsx';
import {
  buildRichCertificateSvg,
  downloadCertificatePdf,
} from '../components/certificates/certificateGenerator.js';
import { buildStudentNav } from './StudentDashboardPage.jsx';

export default function CertificatesPage() {
  useDocumentTitle(
    'Certificates — UniConnect DBU',
    'Preview, verify, and download official Debre Birhan University digital participation certificates.'
  );

  const { state, currentUser, verifyCertificateByCode } = useEventHub();
  const location = useLocation();
  const deepVerifyCode = useMemo(
    () => new URLSearchParams(location.search || '').get('verify') || '',
    [location.search]
  );

  const [downloadNote, setDownloadNote] = useState('');
  const [previewCert, setPreviewCert] = useState(null);
  const [verifyInput, setVerifyInput] = useState(deepVerifyCode);
  const [verifyResult, setVerifyResult] = useState(null);

  const emailLower = (currentUser?.email || '').toLowerCase();
  const nameLower = (currentUser?.name || '').toLowerCase();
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

  const myCertificates = useMemo(() => {
    const all = Array.isArray(state.certificates) ? state.certificates : [];
    const mine = all.filter((c) => {
      const cEmail = String(c.recipientEmail || '').toLowerCase();
      const cName = String(c.recipientName || '').toLowerCase();
      return (emailLower && cEmail === emailLower) || (nameLower && cName === nameLower);
    });
    return mine.length ? mine : all;
  }, [state.certificates, emailLower, nameLower]);

  useEffect(() => {
    if (!deepVerifyCode) return;
    verifyCertificateByCode(deepVerifyCode).then((res) => {
      setVerifyResult(res);
      if (res && res.certificate) {
        setPreviewCert(res.certificate);
      }
    });
  }, [deepVerifyCode]);

  const handleDownloadPdf = async (cert) => {
    await downloadCertificatePdf(cert);
    setDownloadNote(`Downloaded PDF certificate (${cert.certificateCode}).`);
  };

  const handleDownloadSvg = (cert) => {
    const svg = buildRichCertificateSvg(cert);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cert.certificateCode}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadNote(`Downloaded SVG certificate (${cert.certificateCode}).`);
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    const res = await verifyCertificateByCode(verifyInput);
    setVerifyResult(res);
    if (res && res.certificate) {
      setPreviewCert(res.certificate);
    }
  };

  return (
    <DashboardLayout
      portalTitle="Student Portal"
      portalArea="student"
      portalIcon="Compass"
      navItems={navItems}
      unreadCount={unreadCount}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
        <div className="section-header-row">
          <div>
            <p className="kicker">Verified Participation Record</p>
            <h1 style={{ marginTop: '0.25rem', fontSize: '1.875rem', fontWeight: 600 }}>My Certificates</h1>
            <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
              Official DBU PDF certificates issued automatically upon verified attendance.
            </p>
          </div>
          {downloadNote ? (
            <p role="status" className="text-gold-light" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
              {downloadNote}
            </p>
          ) : null}
        </div>

        {/* Certificate QR / Code Verification Bar */}
        <form className="card-surface cert-verify-bar" onSubmit={handleVerifySubmit}>
          <div className="search-wrap" style={{ flex: '1 1 16rem', minWidth: 0 }}>
            <span className="search-icon">
              <Icon name="ShieldCheck" size={15} />
            </span>
            <input
              type="text"
              className="input input-search mono"
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
              placeholder="Verify a certificate ID (e.g., CERT-DBU-2026-0914)..."
              aria-label="Verify certificate ID"
            />
          </div>
          <button type="submit" className="btn btn-outline btn-sm">
            <Icon name="Search" size={14} />
            <span>Verify Credential</span>
          </button>
        </form>

        {verifyResult ? (
          <div
            role="status"
            className={`status-box ${verifyResult.valid ? 'success' : 'error'}`}
            style={{ marginTop: 0 }}
          >
            {verifyResult.valid && verifyResult.certificate
              ? `Verified credential ${verifyResult.certificate.certificateCode} — awarded to ${verifyResult.certificate.recipientName} for "${verifyResult.certificate.eventName}".`
              : verifyResult.message || 'Certificate is not verified or was revoked.'}
          </div>
        ) : null}

        {myCertificates.length ? (
          <div className="grid-2">
            {myCertificates.map((c) => (
              <article
                key={c.id}
                className="card-box"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '1.5rem' }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div
                      className="icon-box"
                      style={{ borderColor: 'var(--hairline-strong)', background: 'var(--surface)' }}
                    >
                      <Icon name="Award" size={20} />
                    </div>
                    <span
                      className={c.verificationStatus === 'verified' ? 'text-emerald' : 'text-crimson'}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.875rem', fontWeight: 500 }}
                    >
                      <Icon name={c.verificationStatus === 'verified' ? 'ShieldCheck' : 'XCircle'} size={14} />
                      <span>{c.verificationStatus === 'verified' ? 'Verified Credential' : c.verificationStatus}</span>
                    </span>
                  </div>
                  <h2 style={{ marginTop: '1.125rem', fontSize: '1.2rem', fontWeight: 600 }}>{c.title}</h2>
                  <p className="text-gold-light" style={{ marginTop: '0.25rem', fontSize: '0.875rem', fontWeight: 500 }}>
                    {c.eventName}
                  </p>
                  <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.8125rem' }}>
                    {c.issuer}
                  </p>
                  <div
                    className="grid-2"
                    style={{ marginTop: '1.125rem', paddingTop: '1rem', borderTop: '1px solid var(--hairline)', fontSize: '0.8125rem', gap: '0.75rem' }}
                  >
                    <div>
                      <p className="text-muted">Recipient</p>
                      <p style={{ marginTop: '0.2rem', fontWeight: 600 }}>{c.recipientName}</p>
                      {c.recipientUniversityId ? (
                        <p className="mono text-muted" style={{ fontSize: '0.75rem' }}>{c.recipientUniversityId}</p>
                      ) : null}
                    </div>
                    <div>
                      <p className="text-muted">Verification Code</p>
                      <p className="mono text-gold" style={{ marginTop: '0.2rem', fontWeight: 600 }}>
                        {c.certificateCode}
                      </p>
                      <p className="text-muted" style={{ fontSize: '0.75rem' }}>Issued {formatEventDate(c.issueDate)}</p>
                    </div>
                  </div>
                </div>
                <div style={{ marginTop: '1.375rem', display: 'flex', gap: '0.625rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => handleDownloadPdf(c)}
                  >
                    <Icon name="Download" size={14} />
                    <span>Download PDF</span>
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
        ) : (
          <div className="card-surface" style={{ padding: '2.5rem', textAlign: 'center' }}>
            <div className="text-gold" style={{ display: 'flex', justifyContent: 'center' }}>
              <Icon name="Award" size={32} />
            </div>
            <h2 style={{ marginTop: '0.875rem', fontSize: '1.125rem', fontWeight: 600 }}>No certificates issued yet</h2>
            <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.875rem' }}>
              Verified attendance at approved DBU events unlocks downloadable PDF credentials here.
            </p>
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(previewCert)}
        onClose={() => setPreviewCert(null)}
        ariaLabel="Certificate Preview"
        panelClassName="modal-panel modal-panel-lg"
        panelStyle={{ background: 'var(--surface)', borderColor: 'var(--border-active)', maxWidth: '58rem' }}
      >
        {previewCert ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <p className="mono text-gold" style={{ fontSize: '0.8125rem', letterSpacing: '0.14em' }}>
                DEBRE BIRHAN UNIVERSITY · OFFICIAL CREDENTIAL
              </p>
              <button
                type="button"
                id="close-cert-modal"
                aria-label="Close certificate preview"
                style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer' }}
                onClick={() => setPreviewCert(null)}
              >
                <Icon name="X" size={20} />
              </button>
            </div>

            <CertificatePreviewCard certificate={previewCert} />

            <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.625rem', flexWrap: 'wrap' }}>
              <button type="button" id="close-cert-btn" className="btn btn-card btn-sm" onClick={() => setPreviewCert(null)}>
                Close
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleDownloadSvg(previewCert)}
              >
                <Icon name="Download" size={14} />
                <span>Download SVG</span>
              </button>
              <button
                type="button"
                id="dl-cert-modal-btn"
                className="btn btn-gold btn-sm"
                onClick={() => handleDownloadPdf(previewCert)}
              >
                <Icon name="Download" size={14} />
                <span>Download PDF</span>
              </button>
            </div>
          </>
        ) : null}
      </Modal>
    </DashboardLayout>
  );
}
