import QrCodeSvg from '../common/QrCodeSvg.jsx';
import {
  buildParticipantMetaItems,
  buildVerificationUrl,
  templatePalette,
} from './certificateGenerator.js';

export default function CertificatePreviewCard({ certificate, compact = false }) {
  if (!certificate) return null;
  const palette = templatePalette(certificate.templateId);
  const metaItems = buildParticipantMetaItems(certificate);
  const isModernBlue = palette.id === 'modern-blue';

  return (
    <div
      className={`cert-preview-sheet cert-template-${palette.id} ${compact ? 'is-compact' : ''}`}
      style={{
        background: palette.bgHex,
        color: palette.inkHex,
        borderColor: palette.primaryHex,
      }}
    >
      <div className="cert-preview-inner" style={{ borderColor: palette.accentHex }}>
        {isModernBlue ? (
          <div className="cert-modern-header" style={{ background: palette.primaryHex }}>
            <img
              src="/assets/aistudio/image_abd70453.png"
              alt="Debre Birhan University Crest"
              className="cert-crest-img"
              referrerPolicy="no-referrer"
            />
            <span className="cert-uni-banner">DEBRE BIRHAN UNIVERSITY · UNICONNECT OFFICIAL CREDENTIAL</span>
            {certificate.logoUrl ? (
              <img
                src={certificate.logoUrl}
                alt="Organizer Logo"
                className="cert-org-logo"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="cert-crest-spacer" />
            )}
          </div>
        ) : (
          <div className="cert-classic-header">
            <div className="cert-classic-logos">
              <img
                src="/assets/aistudio/image_abd70453.png"
                alt="Debre Birhan University Crest"
                className="cert-crest-img"
                referrerPolicy="no-referrer"
              />
              {certificate.logoUrl ? (
                <img
                  src={certificate.logoUrl}
                  alt="Organizer Logo"
                  className="cert-org-logo cert-org-logo--corner"
                  referrerPolicy="no-referrer"
                />
              ) : null}
            </div>
            <p className="cert-uni-kicker" style={{ color: palette.primaryHex }}>
              DEBRE BIRHAN UNIVERSITY · OFFICE OF STUDENT AFFAIRS &amp; EVENTS
            </p>
          </div>
        )}

        <div className="cert-preview-body">
          <h3 className="cert-preview-title" style={{ color: palette.inkHex }}>
            {certificate.title || 'Certificate of Completion'}
          </h3>
          <div className="cert-title-rule" style={{ background: palette.accentHex }} />

          <p className="cert-presented-to" style={{ color: palette.mutedHex }}>
            This certificate is proudly presented to
          </p>

          <p className="cert-recipient-name" style={{ color: palette.primaryHex, borderBottomColor: palette.hairlineHex }}>
            {certificate.recipientName || 'Verified Participant'}
          </p>

          {metaItems.length ? (
            <div className="cert-meta-pill-row" style={{ color: palette.mutedHex }}>
              {metaItems.map((m) => (
                <span key={m.key} className="cert-meta-pill-item">
                  <strong>{m.label}:</strong> {m.value}
                </span>
              ))}
            </div>
          ) : null}

          <p className="cert-completion-copy" style={{ color: palette.mutedHex }}>
            for verified attendance and successful completion of
          </p>

          <p className="cert-event-heading" style={{ color: palette.inkHex }}>
            {certificate.eventName || 'DBU Campus Event'}
          </p>

          {certificate.eventDescription ? (
            <p className="cert-event-desc" style={{ color: palette.mutedHex }}>
              {certificate.eventDescription}
            </p>
          ) : null}

          {certificate.eventDate || certificate.completionDate ? (
            <p className="cert-dates-row" style={{ color: palette.mutedHex }}>
              {certificate.eventDate ? <span>Event Date: {certificate.eventDate}</span> : null}
              {certificate.eventDate && certificate.completionDate ? <span> · </span> : null}
              {certificate.completionDate ? <span>Completion Date: {certificate.completionDate}</span> : null}
            </p>
          ) : null}
        </div>

        <div className="cert-preview-footer">
          <div className="cert-sig-block">
            {certificate.signatureUrl ? (
              <img
                src={certificate.signatureUrl}
                alt="Authorized Signature"
                className="cert-sig-img"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="cert-sig-placeholder" style={{ color: palette.primaryHex }}>
                {certificate.signatoryName || certificate.organizerName || 'Authorized Signature'}
              </div>
            )}
            <div className="cert-sig-line" style={{ borderTopColor: palette.hairlineHex }}>
              <p className="cert-sig-name" style={{ color: palette.inkHex }}>
                {certificate.signatoryName || certificate.organizerName || 'Authorized Signatory'}
              </p>
              <p className="cert-sig-role" style={{ color: palette.mutedHex }}>
                {certificate.signatoryTitle || 'Debre Birhan University'}
              </p>
            </div>
          </div>

          <div className="cert-center-meta">
            <p className="cert-code-label mono" style={{ color: palette.primaryHex }}>
              {certificate.certificateCode || 'CERT-DBU-2026-PREVIEW'}
            </p>
            <p className="cert-issue-sub" style={{ color: palette.mutedHex }}>
              Issued: {certificate.issueDate || new Date().toISOString().slice(0, 10)}
              {Number(certificate.hoursCompleted) > 0 ? ` · ${certificate.hoursCompleted} hrs` : ''}
            </p>
            <p className="cert-org-sub" style={{ color: palette.mutedHex }}>
              {certificate.organizerName || certificate.issuer || 'UniConnect DBU'}
            </p>
          </div>

          <div className="cert-qr-block">
            <div className="cert-qr-box">
              <QrCodeSvg code={buildVerificationUrl(certificate.certificateCode || 'CERT-DBU-PREVIEW')} size={compact ? 58 : 70} />
            </div>
            <span className="cert-qr-caption" style={{ color: palette.mutedHex }}>
              SCAN TO VERIFY
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

