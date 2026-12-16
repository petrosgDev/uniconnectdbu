import { useState } from 'react';
import { uploadFile } from '../../services/apiClient.js';

export default function UploadThingEvidenceBox({
  idPrefix,
  title = 'Approval Evidence / Supporting Document',
  method = 'upload_document',
  fileName = '',
  fileUrl = '',
  message = '',
  notePlaceholder = 'Leave a message for Student Affairs (e.g., club permit details or preferred in-person meeting day/time at Student Affairs Office)...',
  onChange,
}) {
  const [uploadStatus, setUploadStatus] = useState({
    tone: fileUrl ? 'text-muted' : 'text-muted',
    text: fileUrl ? `Attached: ${fileName || 'Supporting File'}` : 'PDF, DOC, DOCX, TXT, CSV, or Images up to 10 MB',
  });

  const resolvedMethod = method === 'meet_in_person' ? 'meet_in_person' : 'upload_document';

  const emit = (patch) => {
    if (onChange) {
      onChange({
        method: resolvedMethod,
        fileName,
        fileUrl,
        message,
        ...patch,
      });
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setUploadStatus({ tone: 'text-gold', text: `Uploading "${file.name}"...` });
    const res = await uploadFile(file);
    if (res.ok && res.url) {
      const nextName = res.fileName || file.name;
      setUploadStatus({
        tone: 'text-emerald',
        text: `Uploaded "${nextName}".`,
      });
      emit({ fileName: nextName, fileUrl: res.url });
    } else {
      setUploadStatus({ tone: 'text-crimson', text: res.message || 'File upload failed.' });
    }
  };

  return (
    <div className="reg-builder-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
      <div>
        <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--ink)' }}>{title}</p>
        <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
          Upload a supporting document or request to meet Student Affairs in person, and attach an optional note.
        </p>
      </div>

      <div className="grid-2">
        <label className="resource-check-item" style={{ cursor: 'pointer' }}>
          <input
            type="radio"
            name={`${idPrefix}-method`}
            value="upload_document"
            checked={resolvedMethod === 'upload_document'}
            onChange={() => emit({ method: 'upload_document' })}
          />
          <span>Upload Evidence / File</span>
        </label>
        <label className="resource-check-item" style={{ cursor: 'pointer' }}>
          <input
            type="radio"
            name={`${idPrefix}-method`}
            value="meet_in_person"
            checked={resolvedMethod === 'meet_in_person'}
            onChange={() => emit({ method: 'meet_in_person' })}
          />
          <span>Meet Student Affairs in Person</span>
        </label>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <label className="auth-field-label" htmlFor={`${idPrefix}-doc`} style={{ margin: 0 }}>
          Supporting File Name / Reference
        </label>
        <input
          id={`${idPrefix}-doc`}
          className="input mono"
          value={fileName}
          placeholder="Upload below or enter document reference (e.g., DBU-Club-Permit-2026.pdf)"
          onChange={(e) => emit({ fileName: e.target.value })}
        />
        <div
          style={{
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
          <label htmlFor={`${idPrefix}-file-upload`} className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
            <span>Upload Evidence File</span>
          </label>
          <input
            id={`${idPrefix}-file-upload`}
            type="file"
            accept=".pdf,.doc,.docx,.txt,.csv,image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            onChange={handleFileChange}
          />
          <span id={`${idPrefix}-upload-status`} className={uploadStatus.tone} style={{ fontSize: '0.875rem' }}>
            {uploadStatus.text}
          </span>
          {fileUrl ? (
            <a
              id={`${idPrefix}-file-link`}
              href={fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-xs"
              style={{ marginLeft: 'auto' }}
            >
              View File
            </a>
          ) : null}
        </div>
      </div>

      <div>
        <label className="auth-field-label" htmlFor={`${idPrefix}-note`}>
          Approval / Meet-in-Person Message
        </label>
        <textarea
          id={`${idPrefix}-note`}
          rows={2}
          className="textarea"
          placeholder={notePlaceholder}
          value={message}
          onChange={(e) => emit({ message: e.target.value })}
        />
      </div>
    </div>
  );
}

