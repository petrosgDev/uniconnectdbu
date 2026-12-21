import { useState } from 'react';
import Modal from './Modal.jsx';
import Icon from './Icon.jsx';

export default function ConfirmModal({
  isOpen,
  title = 'Confirm Delete',
  message = 'Are you sure you want to delete this item? This action cannot be undone.',
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onCancel,
  onConfirm,
}) {
  const [pending, setPending] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (pending) return;
    setPending(true);
    try {
      await onConfirm();
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={pending ? undefined : onCancel}
      ariaLabel={title}
      panelStyle={{ maxWidth: '28rem' }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.875rem' }}>
        <span
          style={{
            width: '2.5rem',
            height: '2.5rem',
            borderRadius: '9999px',
            background: 'rgba(185, 28, 28, 0.1)',
            color: 'var(--crimson)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon name="AlertTriangle" size={18} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--ink)' }}>{title}</h2>
          <p className="text-muted" style={{ marginTop: '0.375rem', fontSize: '0.9rem', lineHeight: 1.5 }}>
            {message}
          </p>
        </div>
      </div>

      <div
        style={{
          marginTop: '1.5rem',
          paddingTop: '1rem',
          borderTop: '1px solid var(--hairline)',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.625rem',
        }}
      >
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={pending}
          onClick={onCancel}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className="btn btn-danger-outline btn-sm"
          disabled={pending}
          onClick={handleConfirm}
        >
          <Icon name="Trash2" size={14} />
          <span>{pending ? 'Deleting...' : confirmLabel}</span>
        </button>
      </div>
    </Modal>
  );
}

