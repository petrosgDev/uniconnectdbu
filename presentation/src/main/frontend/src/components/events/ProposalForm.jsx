import { useEffect, useState } from 'react';
import { EventHubData } from '../../services/catalogStore.js';
import { normalizeImagePath, uploadImage, validateEventForm } from '../../services/apiClient.js';
import CustomSelect from '../common/CustomSelect.jsx';
import Icon from '../common/Icon.jsx';
import ConfirmModal from '../common/ConfirmModal.jsx';
import { preventInvalidNumberKey } from '../../utils/validation.js';
import UploadThingEvidenceBox from '../organizer/UploadThingEvidenceBox.jsx';

const REG_FIELD_PRESETS = [
  { label: 'Student ID', type: 'text', required: true, placeholder: 'e.g., DBU/1408/16' },
  { label: 'Phone Number', type: 'tel', required: true, placeholder: '+251 91 ...' },
  { label: 'Team Name', type: 'text', required: true, placeholder: 'e.g., Highland Builders' },
  { label: 'T-Shirt Size', type: 'select', required: true, options: ['S', 'M', 'L', 'XL'] },
  { label: 'GitHub / Portfolio', type: 'text', required: false, placeholder: 'https://github.com/...' },
];

const AUDIENCE_OPTIONS = [
  'All DBU Students',
  'College of Computing & Engineering',
  'Business, Economics & Innovation',
  'Final Year & Graduating Class',
  'Selected Club Members & Guests',
];

const INPUT_TYPE_OPTIONS = [
  { value: 'text', label: 'Short Text' },
  { value: 'textarea', label: 'Long Text' },
  { value: 'number', label: 'Number' },
  { value: 'tel', label: 'Phone' },
  { value: 'select', label: 'Dropdown' },
];

export default function ProposalForm({
  initialForm,
  existing = null,
  isInline = false,
  onSave,
}) {
  const [form, setForm] = useState(() => ({
    ...initialForm,
    registrationFields: Array.isArray(initialForm?.registrationFields)
      ? JSON.parse(JSON.stringify(initialForm.registrationFields))
      : [],
  }));
  const [confirmRemoveFieldIdx, setConfirmRemoveFieldIdx] = useState(null);
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [uploadImgStatus, setUploadImgStatus] = useState({
    tone: 'text-muted',
    text: 'JPG, PNG, WebP, or GIF up to 10 MB',
  });

  useEffect(() => {
    setForm({
      ...initialForm,
      registrationFields: Array.isArray(initialForm?.registrationFields)
        ? JSON.parse(JSON.stringify(initialForm.registrationFields))
        : [],
    });
    setErrors({});
    setStatusMessage('');
  }, [initialForm]);

  const selectedResources = new Set(
    String(form.requiredResources || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const subtypeMeta =
    (EventHubData.VENDOR_SUBTYPES || []).find((s) => s.id === (form.vendorSubtype || 'club')) ||
    EventHubData.VENDOR_SUBTYPES[0];

  const toggleResource = (resName) => {
    const next = new Set(selectedResources);
    if (next.has(resName)) next.delete(resName);
    else next.add(resName);
    setForm((prev) => ({ ...prev, requiredResources: Array.from(next).join(', ') }));
  };

  const addCustomField = (preset = null) => {
    setForm((prev) => ({
      ...prev,
      registrationFields: [
        ...(prev.registrationFields || []),
        preset
          ? {
              id: `rf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              label: preset.label,
              type: preset.type,
              required: Boolean(preset.required),
              placeholder: preset.placeholder || '',
              ...(preset.options ? { options: preset.options.slice() } : {}),
            }
          : {
              id: `rf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              label: '',
              type: 'text',
              required: true,
              placeholder: '',
            },
      ],
    }));
  };

  const updateRegField = (idx, patch) => {
    setForm((prev) => {
      const next = (prev.registrationFields || []).map((f, i) => {
        if (i !== idx) return f;
        const merged = { ...f, ...patch };
        if (patch.type === 'select' && !merged.options) {
          merged.options = ['Option 1', 'Option 2'];
        }
        return merged;
      });
      return { ...prev, registrationFields: next };
    });
  };

  const removeRegField = (idx) => {
    setForm((prev) => ({
      ...prev,
      registrationFields: (prev.registrationFields || []).filter((_, i) => i !== idx),
    }));
  };

  const handlePosterUpload = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setUploadImgStatus({ tone: 'text-gold', text: `Uploading "${file.name}"...` });
    const res = await uploadImage(file);
    if (res.ok && res.url) {
      setForm((prev) => ({ ...prev, image: res.url }));
      setUploadImgStatus({ tone: 'text-emerald', text: `Uploaded "${file.name}" cleanly.` });
    } else {
      setUploadImgStatus({ tone: 'text-crimson', text: res.message || 'Image upload failed.' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const check = validateEventForm(form);
    setErrors(check.errors);
    if (!check.valid) return;

    const msg = await onSave(form, existing);
    if (msg) setStatusMessage(msg);
  };

  const fields = form.registrationFields || [];

  return (
    <form
      id="create-event-form"
      noValidate
      onSubmit={handleSubmit}
      className={`card-surface ${isInline ? '' : 'col-span-8'}`}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
    >
      <div className="vendor-banner" style={{ background: 'var(--surface)' }}>
        <div>
          <p className="kicker" style={{ margin: 0 }}>
            Student Affairs Workflow
          </p>
          <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>
            Proposals submitted by {subtypeMeta.label} accounts enter Student Affairs review before publishing.
          </p>
        </div>
        <span className="vendor-pill pending">
          <Icon name="Clock" size={13} />
          <span>Requires Approval</span>
        </span>
      </div>

      <div>
        <label htmlFor="evt-title" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
          Event Title *
        </label>
        <input
          id="evt-title"
          className="input"
          style={{ marginTop: '0.375rem' }}
          value={form.title || ''}
          onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
          placeholder="e.g., Campus ICT Innovation & Robotics Demo"
        />
        {errors.title ? (
          <p id="err-title" className="text-crimson" style={{ fontSize: '0.875rem', marginTop: '0.375rem' }}>
            {errors.title}
          </p>
        ) : null}
      </div>

      <div className="grid-2">
        <div>
          <label htmlFor="evt-category" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Event Category *
          </label>
          <CustomSelect
            id="evt-category"
            value={form.category || 'Technology & AI'}
            onChange={(val) => setForm((p) => ({ ...p, category: val }))}
            options={EventHubData.EVENT_CATEGORIES.map((c) => ({ value: c.name, label: c.name }))}
            ariaLabel="Event Category"
            style={{ marginTop: '0.375rem' }}
          />
        </div>
        <div>
          <label htmlFor="evt-organizer" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Club / Organization *
          </label>
          <input
            id="evt-organizer"
            className="input"
            style={{ marginTop: '0.375rem' }}
            value={form.organizer || ''}
            onChange={(e) => setForm((p) => ({ ...p, organizer: e.target.value }))}
          />
          {errors.organizer ? (
            <p id="err-organizer" className="text-crimson" style={{ fontSize: '0.875rem', marginTop: '0.375rem' }}>
              {errors.organizer}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <label htmlFor="evt-summary" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
          Event Description / Summary *
        </label>
        <textarea
          id="evt-summary"
          rows={2}
          className="textarea"
          style={{ marginTop: '0.375rem' }}
          placeholder="Purpose and concise summary displayed on event listings."
          value={form.description || ''}
          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
        />
        {errors.description ? (
          <p id="err-description" className="text-crimson" style={{ fontSize: '0.875rem', marginTop: '0.375rem' }}>
            {errors.description}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="evt-long-desc" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
          Full Agenda &amp; Program Details
        </label>
        <textarea
          id="evt-long-desc"
          rows={3}
          className="textarea"
          style={{ marginTop: '0.375rem' }}
          placeholder="Outline schedule, speakers, safety notes, and expected outcomes."
          value={form.longDescription || ''}
          onChange={(e) => setForm((p) => ({ ...p, longDescription: e.target.value }))}
        />
      </div>

      <div className="grid-2">
        <div>
          <label htmlFor="evt-date" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Proposed Event Date *
          </label>
          <input
            id="evt-date"
            type="date"
            className="input"
            style={{ marginTop: '0.375rem' }}
            value={form.date || ''}
            onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
          />
          {errors.date ? (
            <p id="err-date" className="text-crimson" style={{ fontSize: '0.875rem', marginTop: '0.375rem' }}>
              {errors.date}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor="evt-time" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Start / End Time *
          </label>
          <input
            id="evt-time"
            className="input"
            style={{ marginTop: '0.375rem' }}
            value={form.time || ''}
            onChange={(e) => setForm((p) => ({ ...p, time: e.target.value }))}
            placeholder="e.g., 10:00 – 15:00"
          />
          {errors.time ? (
            <p id="err-time" className="text-crimson" style={{ fontSize: '0.875rem', marginTop: '0.375rem' }}>
              {errors.time}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor="evt-campus" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Campus *
          </label>
          <CustomSelect
            id="evt-campus"
            value={form.campus || (EventHubData.CAMPUSES && EventHubData.CAMPUSES[0]) || 'Main Campus'}
            onChange={(val) => setForm((p) => ({ ...p, campus: val }))}
            options={(EventHubData.CAMPUSES || ['Main Campus', 'Asrat Weldeyes Campus', 'Mehalmeda Campus']).map((c) => ({
              value: c,
              label: c,
            }))}
            ariaLabel="Campus"
            style={{ marginTop: '0.375rem' }}
          />
        </div>
        <div>
          <label htmlFor="evt-zone" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Preferred Campus Zone *
          </label>
          <CustomSelect
            id="evt-zone"
            value={form.venueZone || EventHubData.VENUE_ZONES[0]}
            onChange={(val) => setForm((p) => ({ ...p, venueZone: val }))}
            options={EventHubData.VENUE_ZONES.map((z) => ({ value: z, label: z }))}
            ariaLabel="Preferred Campus Zone"
            style={{ marginTop: '0.375rem' }}
          />
        </div>
        <div>
          <label htmlFor="evt-location" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Preferred Room / Hall *
          </label>
          <input
            id="evt-location"
            className="input"
            style={{ marginTop: '0.375rem' }}
            value={form.location || ''}
            onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
            placeholder="Business School Auditorium"
          />
          {errors.location ? (
            <p id="err-location" className="text-crimson" style={{ fontSize: '0.875rem', marginTop: '0.375rem' }}>
              {errors.location}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor="evt-capacity" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Expected Attendees *
          </label>
          <input
            id="evt-capacity"
            type="number"
            min={5}
            max={5000}
            step={1}
            className="input mono"
            style={{ marginTop: '0.375rem' }}
            value={form.capacity ?? 120}
            onKeyDown={(e) => preventInvalidNumberKey(e)}
            onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value === '' ? '' : Number(e.target.value) }))}
          />
          {errors.capacity ? (
            <p id="err-capacity" className="text-crimson" style={{ fontSize: '0.875rem', marginTop: '0.375rem' }}>
              {errors.capacity}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor="evt-price" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Ticket Fee (ETB — 0 for Free)
          </label>
          <input
            id="evt-price"
            type="number"
            min={0}
            max={50000}
            step={1}
            className="input mono"
            style={{ marginTop: '0.375rem' }}
            value={form.priceEtb ?? 0}
            onKeyDown={(e) => preventInvalidNumberKey(e)}
            onChange={(e) => setForm((p) => ({ ...p, priceEtb: e.target.value === '' ? '' : Number(e.target.value) }))}
          />
          {errors.priceEtb ? (
            <p id="err-priceEtb" className="text-crimson" style={{ fontSize: '0.875rem', marginTop: '0.375rem' }}>
              {errors.priceEtb}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor="evt-audience" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Target Audience
          </label>
          <CustomSelect
            id="evt-audience"
            value={form.targetAudience || 'All DBU Students'}
            onChange={(val) => setForm((p) => ({ ...p, targetAudience: val }))}
            options={AUDIENCE_OPTIONS.map((o) => ({ value: o, label: o }))}
            ariaLabel="Target Audience"
            style={{ marginTop: '0.375rem' }}
          />
        </div>
        <div>
          <label htmlFor="evt-deadline" className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Registration Deadline
          </label>
          <input
            id="evt-deadline"
            type="date"
            className="input"
            style={{ marginTop: '0.375rem' }}
            value={form.registrationDeadline || form.date || ''}
            onChange={(e) => setForm((p) => ({ ...p, registrationDeadline: e.target.value }))}
          />
        </div>
      </div>

      <div>
        <p className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.5rem' }}>
          Required Resources &amp; Equipment
        </p>
        <div className="resource-check-grid">
          {(EventHubData.VENDOR_RESOURCE_OPTIONS || []).map((resName) => (
            <label key={resName} className="resource-check-item">
              <input
                type="checkbox"
                name="evt-resource"
                value={resName}
                checked={selectedResources.has(resName)}
                onChange={() => toggleResource(resName)}
              />
              <span>{resName}</span>
            </label>
          ))}
        </div>
      </div>

      <label className="resource-check-item" style={{ justifyContent: 'space-between' }}>
        <div>
          <span style={{ fontWeight: 500 }}>Offer Digital Participation Certificates</span>
          <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.125rem' }}>
            Checked-in attendees become eligible for certificates subject to Student Affairs approval.
          </p>
        </div>
        <input
          id="evt-cert-avail"
          type="checkbox"
          checked={form.certificateAvailable !== false}
          onChange={(e) => setForm((p) => ({ ...p, certificateAvailable: Boolean(e.target.checked) }))}
        />
      </label>

      <div className="reg-builder-card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div>
            <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--ink)' }}>
              Registration Form Fields (Optional)
            </p>
            <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
              Add required or optional values students must fill in when registering for this event.
            </p>
          </div>
          <button
            type="button"
            id="add-custom-reg-field"
            className="btn btn-outline btn-xs"
            onClick={() => addCustomField(null)}
          >
            <Icon name="PlusCircle" size={14} />
            <span>Add Custom Field</span>
          </button>
        </div>
        <div className="reg-preset-bar">
          {REG_FIELD_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => addCustomField(p)}
            >
              + {p.label}
            </button>
          ))}
        </div>
        <div id="reg-fields-list" className="reg-fields-list">
          {!fields.length ? (
            <p className="text-muted" style={{ fontSize: '0.875rem' }}>
              No extra fields added yet. Students register in one click using their DBU profile unless you add required or optional fields above.
            </p>
          ) : (
            fields.map((f, idx) => {
              const isSelect = f.type === 'select';
              const extraVal = isSelect
                ? Array.isArray(f.options)
                  ? f.options.join(', ')
                  : String(f.options || '')
                : String(f.placeholder || '');
              return (
                <div key={f.id || idx} className="reg-field-row">
                  <div className="reg-field-grid">
                    <div>
                      <label className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                        Field Label *
                      </label>
                      <input
                        type="text"
                        className="input"
                        style={{ marginTop: '0.25rem' }}
                        value={f.label || ''}
                        placeholder="e.g., Team Name or Laptop Model"
                        onChange={(e) => updateRegField(idx, { label: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                        Input Type
                      </label>
                      <CustomSelect
                        value={f.type || 'text'}
                        onChange={(val) => updateRegField(idx, { type: val })}
                        options={INPUT_TYPE_OPTIONS}
                        ariaLabel="Input Type"
                        style={{ marginTop: '0.25rem' }}
                      />
                    </div>
                    <div>
                      <label className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                        {isSelect ? 'Options (comma-separated)' : 'Placeholder (optional)'}
                      </label>
                      <input
                        type="text"
                        className="input"
                        style={{ marginTop: '0.25rem' }}
                        value={extraVal}
                        placeholder={isSelect ? 'S, M, L, XL' : 'Hint shown to students'}
                        onChange={(e) => {
                          if (isSelect) {
                            updateRegField(idx, {
                              options: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            });
                          } else {
                            updateRegField(idx, { placeholder: e.target.value });
                          }
                        }}
                      />
                    </div>
                  </div>
                  <div className="reg-field-footer">
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        fontSize: '0.875rem',
                        fontWeight: 500,
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(f.required)}
                        onChange={(e) => updateRegField(idx, { required: Boolean(e.target.checked) })}
                      />
                      <span>Required for registration</span>
                    </label>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-xs"
                      onClick={() => setConfirmRemoveFieldIdx(idx)}
                    >
                      <Icon name="Trash2" size={14} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <UploadThingEvidenceBox
        idPrefix="evt-ev"
        title="Approval Evidence or In-Person Review"
        method={form.approvalMethod || 'upload_document'}
        fileName={form.evidenceFileName || ''}
        fileUrl={form.evidenceFileUrl || ''}
        message={form.approvalMessage || ''}
        notePlaceholder="Optional message for Student Affairs (e.g., attached authorization letter, safety plan, or preferred time to meet in person)..."
        onChange={(ev) =>
          setForm((p) => ({
            ...p,
            approvalMethod: ev.method,
            evidenceFileName: ev.fileName,
            evidenceFileUrl: ev.fileUrl,
            approvalMessage: ev.message,
          }))
        }
      />

      <div>
        <p className="text-muted" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
          Event Poster Artwork
        </p>
        <div
          style={{
            marginTop: '0.5rem',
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
          <label htmlFor="evt-image-upload" className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
            <span>Upload Poster</span>
          </label>
          <input
            id="evt-image-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            onChange={handlePosterUpload}
          />
          <span id="upload-image-status" className={uploadImgStatus.tone} style={{ fontSize: '0.875rem' }}>
            {uploadImgStatus.text}
          </span>
        </div>
        <div id="cover-picker" className="cover-picker-grid" style={{ marginTop: '0.625rem' }}>
          {EventHubData.EVENT_COVER_OPTIONS.map((opt) => {
            const isActive =
              normalizeImagePath(opt.path) === normalizeImagePath(form.image) || opt.path === form.image;
            return (
              <button
                key={opt.path}
                type="button"
                className={`cover-option ${isActive ? 'active' : ''}`}
                onClick={() => setForm((p) => ({ ...p, image: opt.path }))}
              >
                <img src={normalizeImagePath(opt.path)} alt={opt.label} referrerPolicy="no-referrer" />
                <p
                  className="text-muted"
                  style={{
                    padding: '0.375rem 0.5rem',
                    fontSize: '0.875rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {opt.label}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {statusMessage ? (
        <div id="create-status" role="status" className="status-box success">
          {statusMessage}
        </div>
      ) : null}

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.75rem',
          paddingTop: '1.25rem',
          borderTop: '1px solid var(--hairline)',
        }}
      >
        <button type="submit" className="btn btn-gold">
          <Icon name="Save" size={16} />
          <span>{form.id ? 'Save Event Changes' : 'Submit Event Proposal'}</span>
        </button>
      </div>

      <ConfirmModal
        isOpen={confirmRemoveFieldIdx !== null}
        title="Remove Registration Field"
        message="Are you sure you want to remove this custom registration field?"
        confirmLabel="Remove Field"
        onCancel={() => setConfirmRemoveFieldIdx(null)}
        onConfirm={() => {
          if (confirmRemoveFieldIdx !== null) {
            removeRegField(confirmRemoveFieldIdx);
          }
          setConfirmRemoveFieldIdx(null);
        }}
      />
    </form>
  );
}

