import { useEffect, useState } from 'react';
import Modal from '../common/Modal.jsx';
import CustomSelect from '../common/CustomSelect.jsx';
import Icon from '../common/Icon.jsx';
import {
  preventInvalidNumberKey,
  sanitizePhoneInput,
  validateEmail,
  validateNumber,
  validatePhone,
} from '../../utils/validation.js';

export default function RegistrationModal({ event, onClose, onSubmit }) {
  const fields = Array.isArray(event?.registrationFields)
    ? event.registrationFields.filter((f) => f && f.label)
    : [];

  const [values, setValues] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setValues({});
    setFieldErrors({});
    setFormError('');
    setSubmitting(false);
  }, [event?.id]);

  if (!event) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const responses = {};

    fields.forEach((field) => {
      const val = String(values[field.id] || '').trim();
      responses[field.id] = val;
      if (field.required && !val) {
        nextErrors[field.id] = `${field.label} is required.`;
        return;
      }
      if (val) {
        if (field.type === 'email') {
          const err = validateEmail(val, { required: field.required, label: field.label });
          if (err) nextErrors[field.id] = err;
        } else if (field.type === 'number') {
          const err = validateNumber(val, { min: 0, integer: false, required: field.required, label: field.label });
          if (err) nextErrors[field.id] = err;
        } else if (field.type === 'tel') {
          const err = validatePhone(val, { required: field.required, label: field.label });
          if (err) nextErrors[field.id] = err;
        }
      }
    });

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError('Please complete all required registration fields before confirming.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const res = await onSubmit(event.id, responses);
      if (res && !res.ok) {
        setFormError(res.message || 'Could not complete registration.');
      } else {
        if (onClose) onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(event)}
      onClose={onClose}
      ariaLabel={`Register for ${event.title}`}
      panelStyle={{ maxHeight: '88vh', overflowY: 'auto' }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '1rem',
          paddingBottom: '1rem',
          borderBottom: '1px solid var(--hairline)',
        }}
      >
        <div>
          <p className="kicker" style={{ margin: 0 }}>
            Registration Confirmation
          </p>
          <h2 style={{ marginTop: '0.25rem', fontSize: '1.25rem', fontWeight: 600 }}>{event.title}</h2>
          <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
            {fields.length > 0
              ? 'The organizer requested the following information to complete your registration.'
              : 'Please review and confirm your seat reservation below before generating your digital QR pass.'}
          </p>
        </div>
        <button
          type="button"
          id="close-reg-modal"
          className="btn btn-outline btn-xs"
          aria-label="Close registration form"
          style={{ padding: '0.45rem' }}
          onClick={onClose}
        >
          <Icon name="X" size={16} />
        </button>
      </div>

      <form
        id="event-reg-custom-form"
        noValidate
        onSubmit={handleSubmit}
        style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
      >
        {fields.length === 0 ? (
          <div style={{ padding: '1.125rem', background: 'var(--surface)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', gap: '0.625rem', fontSize: '0.9rem', border: '1px solid var(--hairline)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="text-muted">Date &amp; Time</span>
              <span style={{ fontWeight: 600 }}>{event.date} · {event.time}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="text-muted">Venue</span>
              <span style={{ fontWeight: 600 }}>{event.venue || event.venueZone || 'Main Campus'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="text-muted">Admission</span>
              <span style={{ fontWeight: 600, color: 'var(--gold)' }}>{Number(event.priceEtb) > 0 ? `${event.priceEtb} ETB` : 'Free Pass'}</span>
            </div>
          </div>
        ) : null}

        {fields.map((field, idx) => {
          const fieldId = `reg-custom-field-${idx}`;
          const val = values[field.id] || '';
          const opts = Array.isArray(field.options)
            ? field.options
            : String(field.options || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);

          return (
            <div key={field.id}>
              <label htmlFor={fieldId} className="text-soft" style={{ fontSize: '0.9375rem', fontWeight: 500 }}>
                {field.label}{' '}
                {field.required ? (
                  <span className="text-crimson">*</span>
                ) : (
                  <span className="text-muted">(Optional)</span>
                )}
              </label>

              {field.type === 'textarea' ? (
                <textarea
                  id={fieldId}
                  rows={3}
                  className="textarea"
                  style={{ marginTop: '0.375rem' }}
                  placeholder={field.placeholder || ''}
                  value={val}
                  onChange={(e) => setValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                />
              ) : field.type === 'select' ? (
                <CustomSelect
                  id={fieldId}
                  value={val}
                  onChange={(nextVal) => setValues((prev) => ({ ...prev, [field.id]: nextVal }))}
                  options={[
                    { value: '', label: `Select ${field.label}` },
                    ...opts.map((o) => ({ value: o, label: o })),
                  ]}
                  ariaLabel={field.label}
                  style={{ marginTop: '0.375rem' }}
                />
              ) : (
                <input
                  id={fieldId}
                  type={['number', 'tel', 'email'].includes(field.type) ? field.type : 'text'}
                  inputMode={field.type === 'tel' ? 'tel' : undefined}
                  min={field.type === 'number' ? 0 : undefined}
                  maxLength={field.type === 'tel' ? 25 : undefined}
                  className="input"
                  style={{ marginTop: '0.375rem' }}
                  placeholder={field.placeholder || ''}
                  value={val}
                  onKeyDown={field.type === 'number' ? (ev) => preventInvalidNumberKey(ev, { allowDecimal: true }) : undefined}
                  onChange={(e) => {
                    const next = field.type === 'tel' ? sanitizePhoneInput(e.target.value) : e.target.value;
                    setValues((prev) => ({ ...prev, [field.id]: next }));
                  }}
                />
              )}

              {fieldErrors[field.id] ? (
                <p className="text-crimson" style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>
                  {fieldErrors[field.id]}
                </p>
              ) : null}
            </div>
          );
        })}

        {formError ? (
          <div id="reg-modal-status" role="status" className="status-box error" style={{ marginTop: 0 }}>
            {formError}
          </div>
        ) : null}

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            paddingTop: '1rem',
            borderTop: '1px solid var(--hairline)',
          }}
        >
          <button type="button" id="cancel-reg-modal" className="btn btn-outline btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn btn-gold btn-sm">
            <Icon name="Ticket" size={15} />
            <span>{submitting ? 'Confirming...' : 'Confirm Registration'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
