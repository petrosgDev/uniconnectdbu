import { useEffect, useMemo, useState } from 'react';
import { uploadImage } from '../../services/apiClient.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import CustomSelect from '../common/CustomSelect.jsx';
import Icon from '../common/Icon.jsx';
import { preventInvalidNumberKey, validateNumber } from '../../utils/validation.js';
import CertificatePreviewCard from './CertificatePreviewCard.jsx';
import {
  CERTIFICATE_TEMPLATES,
  PARTICIPANT_DATA_FIELDS,
  downloadCertificatePdf,
} from './certificateGenerator.js';

function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export default function CertificateStudioPanel({
  events = [],
  initialEventId = '',
  organizerNameDefault = '',
  signatoryDefault = '',
  onStatus,
}) {
  const {
    state,
    getEligibleParticipantsForEvent,
    generateEventCertificates,
  } = useEventHub();

  const eligibleEvents = useMemo(
    () => events.filter((e) => e.status === 'approved' || e.status === 'completed'),
    [events]
  );

  const [selectedEventId, setSelectedEventId] = useState(
    initialEventId || (eligibleEvents[0] && eligibleEvents[0].id) || ''
  );
  const [certTitle, setCertTitle] = useState('Certificate of Completion');
  const [eventName, setEventName] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [completionDate, setCompletionDate] = useState('');
  const [organizerName, setOrganizerName] = useState(organizerNameDefault || '');
  const [signatoryName, setSignatoryName] = useState(signatoryDefault || '');
  const [signatoryTitle, setSignatoryTitle] = useState('Event Organizer · Debre Birhan University');
  const [hoursCompleted, setHoursCompleted] = useState(4);
  const [templateId, setTemplateId] = useState('classic-crest');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoFileName, setLogoFileName] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');
  const [signatureFileName, setSignatureFileName] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingSig, setUploadingSig] = useState(false);

  const [includedFields, setIncludedFields] = useState(['fullName', 'universityId', 'department']);
  const [eligibility, setEligibility] = useState({
    loading: false,
    totalRegisteredCount: 0,
    eligibleCount: 0,
    alreadyIssuedCount: 0,
    pendingIssueCount: 0,
    participants: [],
  });
  const [generating, setGenerating] = useState(false);
  const [downloadingBatch, setDownloadingBatch] = useState(false);
  const [showParticipantsTable, setShowParticipantsTable] = useState(true);
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [lastBatch, setLastBatch] = useState([]);

  useEffect(() => {
    if (initialEventId) {
      setSelectedEventId(initialEventId);
    } else if (!selectedEventId && eligibleEvents.length) {
      setSelectedEventId(eligibleEvents[0].id);
    }
  }, [initialEventId, eligibleEvents, selectedEventId]);

  const activeEvent = useMemo(
    () => eligibleEvents.find((e) => e.id === selectedEventId) || eligibleEvents[0] || null,
    [eligibleEvents, selectedEventId]
  );

  useEffect(() => {
    if (!activeEvent) return;
    setEventName(activeEvent.title || '');
    setEventDescription(activeEvent.description || '');
    setEventDate(activeEvent.date || '');
    setCompletionDate(activeEvent.date || '');
    setOrganizerName(activeEvent.organizer || organizerNameDefault || '');
    setSignatoryName((prev) => prev || signatoryDefault || activeEvent.organizer || '');
    setSignatoryTitle(
      activeEvent.organizerDepartment
        ? `${activeEvent.organizer} · ${activeEvent.organizerDepartment}`
        : 'Debre Birhan University'
    );
  }, [activeEvent?.id, organizerNameDefault, signatoryDefault]);

  useEffect(() => {
    let cancelled = false;
    async function loadEligibility() {
      if (!activeEvent) {
        setEligibility({
          loading: false,
          totalRegisteredCount: 0,
          eligibleCount: 0,
          alreadyIssuedCount: 0,
          pendingIssueCount: 0,
          participants: [],
        });
        return;
      }
      setEligibility((prev) => ({ ...prev, loading: true }));
      const res = await getEligibleParticipantsForEvent(activeEvent.id);
      if (cancelled) return;
      setEligibility({
        loading: false,
        totalRegisteredCount: Number(res.totalRegisteredCount || 0),
        eligibleCount: Number(res.eligibleCount || 0),
        alreadyIssuedCount: Number(res.alreadyIssuedCount || 0),
        pendingIssueCount: Number(res.pendingIssueCount || 0),
        participants: Array.isArray(res.participants) ? res.participants : [],
      });
    }
    loadEligibility();
    return () => {
      cancelled = true;
    };
  }, [activeEvent?.id, state.tickets, state.certificates]);

  const issuedForEvent = useMemo(() => {
    if (!activeEvent) return [];
    return (state.certificates || []).filter((c) => c.eventId === activeEvent.id);
  }, [state.certificates, activeEvent]);

  const toggleField = (key) => {
    if (key === 'fullName') return;
    setIncludedFields((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleAssetUpload = async (file, kind) => {
    if (!file) return;
    if (kind === 'logo') setUploadingLogo(true);
    else setUploadingSig(true);

    let url = '';
    try {
      const res = await uploadImage(file);
      if (res && res.ok && res.url) url = res.url;
    } catch (_) {}

    if (!url) {
      url = await readFileAsDataUrl(file);
    }

    if (kind === 'logo') {
      setUploadingLogo(false);
      if (url) {
        setLogoUrl(url);
        setLogoFileName(file.name);
      }
    } else {
      setUploadingSig(false);
      if (url) {
        setSignatureUrl(url);
        setSignatureFileName(file.name);
      }
    }
  };

  const sampleParticipant = eligibility.participants[0] || {
    fullName: 'Abebe Kebede',
    universityId: 'DBU/1408/16',
    department: 'Computer Science',
    email: 'abebe.kebede@dbu.edu.et',
    ticketId: 'DBU-2026-4819',
  };

  const previewCertificate = {
    id: 'cert-preview',
    certificateCode: 'CERT-DBU-2026-PREVIEW',
    title: certTitle || 'Certificate of Completion',
    eventId: activeEvent ? activeEvent.id : '',
    eventName: eventName || (activeEvent && activeEvent.title) || 'DBU Campus Event',
    eventDescription,
    eventDate,
    completionDate,
    recipientName: sampleParticipant.fullName,
    recipientUniversityId: sampleParticipant.universityId,
    recipientDepartment: sampleParticipant.department,
    recipientEmail: sampleParticipant.email,
    ticketId: sampleParticipant.ticketId,
    organizerName: organizerName || (activeEvent && activeEvent.organizer) || 'DBU Event Organizer',
    signatoryName: signatoryName || organizerName || 'Authorized Signatory',
    signatoryTitle,
    templateId,
    logoUrl,
    signatureUrl,
    includedFields: includedFields.join(','),
    issueDate: new Date().toISOString().slice(0, 10),
    hoursCompleted: Number(hoursCompleted || 4),
    verificationStatus: 'verified',
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!activeEvent) return;
    setGenerating(true);
    const res = await generateEventCertificates({
      eventId: activeEvent.id,
      certificateTitle: certTitle,
      eventName,
      eventDescription,
      eventDate,
      completionDate,
      organizerName,
      signatoryName,
      signatoryTitle,
      templateId,
      logoUrl,
      signatureUrl,
      hoursCompleted,
      includedFields,
    });
    setGenerating(false);
    if (res && res.ok) {
      setLastBatch(Array.isArray(res.certificates) ? res.certificates : []);
      if (onStatus) onStatus('success', res.message || 'Certificates generated successfully.');
    } else if (onStatus) {
      onStatus('error', (res && res.message) || 'Could not generate certificates.');
    }
  };

  const handleDownloadAll = async (certs) => {
    if (!certs.length) return;
    setDownloadingBatch(true);
    try {
      for (const cert of certs) {
        await downloadCertificatePdf(cert);
      }
      if (onStatus) onStatus('success', `Downloaded ${certs.length} PDF certificates.`);
    } finally {
      setDownloadingBatch(false);
    }
  };

  if (!eligibleEvents.length) {
    return (
      <div className="card-surface" style={{ padding: '2rem', textAlign: 'center' }}>
        <div className="text-gold" style={{ display: 'flex', justifyContent: 'center' }}>
          <Icon name="Award" size={32} />
        </div>
        <h2 style={{ marginTop: '0.875rem', fontSize: '1.125rem', fontWeight: 600 }}>
          No Approved Events Ready for Certificates
        </h2>
        <p className="text-muted" style={{ marginTop: '0.4rem', fontSize: '0.875rem' }}>
          Automated certificate generation unlocks once an event is approved and attendees verify QR check-in at the venue.
        </p>
      </div>
    );
  }

  return (
    <div className="cert-studio-stack">
      {/* Eligibility & Event Selection Banner */}
      <div className="card-surface cert-studio-eligibility-card">
        <div className="cert-studio-top-row">
          <div style={{ flex: '1 1 16rem', minWidth: 0 }}>
            <label className="auth-field-label" htmlFor="cert-studio-event-select">
              1. Select Event You Organize
            </label>
            <CustomSelect
              id="cert-studio-event-select"
              value={activeEvent ? activeEvent.id : ''}
              onChange={setSelectedEventId}
              options={eligibleEvents.map((ev) => ({
                value: ev.id,
                label: `${ev.title} (${ev.date})`,
              }))}
              ariaLabel="Select event for certificate generation"
            />
          </div>

          <div className="cert-elig-stats-row">
            <div className="cert-elig-stat">
              <span className="cert-elig-stat-label">Registered</span>
              <strong className="cert-elig-stat-val tabular">{eligibility.totalRegisteredCount}</strong>
            </div>
            <div className="cert-elig-stat is-eligible">
              <span className="cert-elig-stat-label">Eligible (Checked In)</span>
              <strong className="cert-elig-stat-val tabular">{eligibility.eligibleCount}</strong>
            </div>
            <div className="cert-elig-stat">
              <span className="cert-elig-stat-label">Pending Issue</span>
              <strong className="cert-elig-stat-val tabular">{eligibility.pendingIssueCount}</strong>
            </div>
            <div className="cert-elig-stat">
              <span className="cert-elig-stat-label">Already Issued</span>
              <strong className="cert-elig-stat-val tabular">{issuedForEvent.length}</strong>
            </div>
          </div>
        </div>

        <div className="cert-elig-note-row">
          <p className="text-muted" style={{ fontSize: '0.8125rem', margin: 0 }}>
            <Icon name="ShieldCheck" size={14} style={{ verticalAlign: '-2px', marginRight: '0.35rem' }} />
            Participant records are retrieved automatically from verified database attendance (<strong>checked_in</strong> only — registrations without check-in are excluded).
          </p>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={() => setShowParticipantsTable((prev) => !prev)}
          >
            {showParticipantsTable ? 'Hide Eligible List' : `View Eligible (${eligibility.eligibleCount})`}
          </button>
        </div>

        {showParticipantsTable ? (
          eligibility.participants.length ? (
            <div className="table-scroll" style={{ marginTop: '0.875rem', border: '1px solid var(--hairline)', borderRadius: '0.625rem' }}>
              <table className="data-table" style={{ fontSize: '0.8125rem' }}>
                <thead>
                  <tr>
                    <th>Participant Name</th>
                    {includedFields.includes('universityId') ? <th>University ID</th> : null}
                    {includedFields.includes('department') ? <th>Department</th> : null}
                    {includedFields.includes('email') ? <th>Email</th> : null}
                    {includedFields.includes('ticketId') ? <th>Pass ID</th> : null}
                    <th>Attendance</th>
                    <th>Certificate</th>
                  </tr>
                </thead>
                <tbody>
                  {eligibility.participants.map((p) => (
                    <tr key={p.ticketId}>
                      <td style={{ fontWeight: 600 }}>{p.fullName}</td>
                      {includedFields.includes('universityId') ? <td className="mono">{p.universityId}</td> : null}
                      {includedFields.includes('department') ? <td>{p.department}</td> : null}
                      {includedFields.includes('email') ? <td className="text-muted">{p.email}</td> : null}
                      {includedFields.includes('ticketId') ? <td className="mono">{p.ticketId}</td> : null}
                      <td>
                        <span className="status-badge is-verified">Verified Check-In</span>
                      </td>
                      <td>
                        {p.alreadyIssued ? (
                          <span className="text-emerald" style={{ fontWeight: 600 }}>Issued</span>
                        ) : (
                          <span className="text-gold" style={{ fontWeight: 600 }}>Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="status-box" style={{ marginTop: '0.875rem' }}>
              No checked-in participants found for this event yet. Scan attendee QR tickets at the door to unlock eligibility.
            </div>
          )
        ) : null}
      </div>

      {/* Main Studio Grid: Configuration Form + Live Certificate Preview */}
      <div className="cert-studio-grid">
        <form className="card-surface cert-studio-form" onSubmit={handleGenerate}>
          <div>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>2. Certificate Details &amp; Data Fields</h2>
            <p className="text-muted" style={{ fontSize: '0.8125rem', marginTop: '0.2rem' }}>
              Customize wording, branding, and choose which database fields appear on each generated certificate.
            </p>
          </div>

          {/* Selective Participant Data Retrieval Control */}
          <div className="cert-fields-box">
            <label className="auth-field-label" style={{ marginBottom: '0.35rem' }}>
              Participant Database Fields to Include
            </label>
            <p className="text-muted" style={{ fontSize: '0.78rem', marginBottom: '0.625rem' }}>
              Choose only the participant details you want printed (e.g., Name only, or Name + University ID + Department).
            </p>
            <div className="cert-field-chips">
              {PARTICIPANT_DATA_FIELDS.map((field) => {
                const active = includedFields.includes(field.key);
                return (
                  <button
                    key={field.key}
                    type="button"
                    className={`cert-field-chip ${active ? 'is-active' : ''}`}
                    disabled={field.required}
                    onClick={() => toggleField(field.key)}
                    title={field.hint}
                  >
                    <Icon name={active ? 'CheckCircle2' : 'PlusCircle'} size={14} />
                    <span>{field.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="auth-field-label" htmlFor="cs-title">
                Certificate Title
              </label>
              <input
                id="cs-title"
                className="input"
                value={certTitle}
                onChange={(e) => setCertTitle(e.target.value)}
                placeholder="Certificate of Completion"
                required
              />
            </div>
            <div>
              <label className="auth-field-label" htmlFor="cs-hours">
                Credited Hours
              </label>
              <input
                id="cs-hours"
                type="number"
                className="input mono"
                min={1}
                max={200}
                step={1}
                value={hoursCompleted}
                onKeyDown={(e) => preventInvalidNumberKey(e)}
                onChange={(e) => setHoursCompleted(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="auth-field-label" htmlFor="cs-event-name">
              Event Name
            </label>
            <input
              id="cs-event-name"
              className="input"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="auth-field-label" htmlFor="cs-event-desc">
              Event Description
            </label>
            <textarea
              id="cs-event-desc"
              rows={2}
              className="textarea"
              value={eventDescription}
              onChange={(e) => setEventDescription(e.target.value)}
              placeholder="Brief recognition description shown on the certificate..."
            />
          </div>

          <div className="grid-2">
            <div>
              <label className="auth-field-label" htmlFor="cs-event-date">
                Event Date
              </label>
              <input
                id="cs-event-date"
                type="date"
                className="input mono"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="auth-field-label" htmlFor="cs-completion-date">
                Completion Date
              </label>
              <input
                id="cs-completion-date"
                type="date"
                className="input mono"
                value={completionDate}
                onChange={(e) => setCompletionDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="auth-field-label" htmlFor="cs-org-name">
                Organizer Name
              </label>
              <input
                id="cs-org-name"
                className="input"
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="auth-field-label" htmlFor="cs-signatory">
                Authorized Signatory
              </label>
              <input
                id="cs-signatory"
                className="input"
                value={signatoryName}
                onChange={(e) => setSignatoryName(e.target.value)}
                placeholder="e.g., Dr. Dawit Tesfaye"
                required
              />
            </div>
          </div>

          <div>
            <label className="auth-field-label" htmlFor="cs-signatory-title">
              Signatory Title / Role
            </label>
            <input
              id="cs-signatory-title"
              className="input"
              value={signatoryTitle}
              onChange={(e) => setSignatoryTitle(e.target.value)}
              placeholder="e.g., Dean of Student Affairs · DBU"
            />
          </div>

          {/* Template Picker */}
          <div>
            <label className="auth-field-label">Certificate Template</label>
            <div className="cert-template-grid">
              {CERTIFICATE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className={`cert-template-option ${templateId === tpl.id ? 'is-active' : ''}`}
                  onClick={() => setTemplateId(tpl.id)}
                >
                  <span
                    className="cert-template-swatch"
                    style={{
                      background: tpl.surface,
                      borderColor: tpl.primary,
                      boxShadow: `inset 0 0 0 2px ${tpl.accent}`,
                    }}
                  />
                  <span className="cert-template-meta">
                    <strong>{tpl.name}</strong>
                    <small>{tpl.description}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Logo & Signature Uploads */}
          <div className="grid-2">
            <div className="cert-upload-box">
              <label className="auth-field-label">Organization Logo (Optional)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <label htmlFor="cs-logo-upload" className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
                  <Icon name="Camera" size={13} />
                  <span>{uploadingLogo ? 'Uploading...' : 'Upload Logo'}</span>
                </label>
                <input
                  id="cs-logo-upload"
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => handleAssetUpload(e.target.files?.[0], 'logo')}
                />
                {logoUrl ? (
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => {
                      setLogoUrl('');
                      setLogoFileName('');
                    }}
                  >
                    Clear
                  </button>
                ) : null}
              </div>
              <p className="text-muted" style={{ fontSize: '0.75rem', marginTop: '0.35rem' }}>
                {logoFileName || (logoUrl ? 'Logo attached' : 'PNG/JPG club or department emblem')}
              </p>
            </div>

            <div className="cert-upload-box">
              <label className="auth-field-label">Authorized Signature (Optional)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <label htmlFor="cs-sig-upload" className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
                  <Icon name="Edit3" size={13} />
                  <span>{uploadingSig ? 'Uploading...' : 'Upload Signature'}</span>
                </label>
                <input
                  id="cs-sig-upload"
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => handleAssetUpload(e.target.files?.[0], 'signature')}
                />
                {signatureUrl ? (
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => {
                      setSignatureUrl('');
                      setSignatureFileName('');
                    }}
                  >
                    Clear
                  </button>
                ) : null}
              </div>
              <p className="text-muted" style={{ fontSize: '0.75rem', marginTop: '0.35rem' }}>
                {signatureFileName || (signatureUrl ? 'Signature attached' : 'Transparent PNG signature recommended')}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', paddingTop: '0.25rem' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowLivePreview((prev) => !prev)}
            >
              <Icon name="Eye" size={14} />
              <span>{showLivePreview ? 'Hide Live Preview' : 'Preview Certificate'}</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => downloadCertificatePdf(previewCertificate)}
            >
              <Icon name="Download" size={14} />
              <span>Sample PDF</span>
            </button>
            <button
              type="submit"
              className="btn btn-gold btn-sm"
              style={{ flex: 1, minWidth: '13rem', justifyContent: 'center' }}
              disabled={generating || eligibility.eligibleCount === 0}
            >
              <Icon name="Award" size={15} />
              <span>
                {generating
                  ? 'Generating PDFs...'
                  : eligibility.pendingIssueCount > 0
                    ? `Generate ${eligibility.pendingIssueCount} Certificates`
                    : `Generate Certificates (${eligibility.eligibleCount} Eligible)`}
              </span>
            </button>
          </div>
        </form>

        {/* Live Certificate Preview Column */}
        {showLivePreview ? (
          <div className="card-surface cert-studio-preview-pane">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>3. Live Certificate Preview</h2>
                <p className="text-muted" style={{ fontSize: '0.8rem', marginTop: '0.15rem' }}>
                  Previewing with {eligibility.participants.length ? 'first eligible attendee' : 'sample participant'} &amp; selected fields.
                </p>
              </div>
              <span className="vendor-pill verified">{CERTIFICATE_TEMPLATES.find((t) => t.id === templateId)?.name}</span>
            </div>

            <CertificatePreviewCard certificate={previewCertificate} compact />

            {issuedForEvent.length ? (
              <div className="cert-issued-list-box">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                    Issued Event Certificates ({issuedForEvent.length})
                  </h3>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    disabled={downloadingBatch}
                    onClick={() => handleDownloadAll(lastBatch.length ? lastBatch : issuedForEvent)}
                  >
                    <Icon name="Download" size={13} />
                    <span>{downloadingBatch ? 'Preparing PDFs...' : 'Download All PDFs'}</span>
                  </button>
                </div>
                <div className="cert-issued-items">
                  {issuedForEvent.map((c) => (
                    <div key={c.id} className="cert-issued-row">
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontWeight: 600, fontSize: '0.875rem' }}>{c.recipientName}</p>
                        <p className="mono text-muted" style={{ fontSize: '0.75rem' }}>
                          {c.certificateCode}
                          {c.recipientUniversityId ? ` · ${c.recipientUniversityId}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-gold btn-xs"
                        onClick={() => downloadCertificatePdf(c)}
                      >
                        <Icon name="Download" size={12} />
                        <span>PDF</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

