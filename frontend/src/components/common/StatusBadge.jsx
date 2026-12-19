import Icon from './Icon.jsx';

export function AdminStatusPill({ status }) {
  const s = String(status || 'pending').toLowerCase();
  if (['approved', 'verified', 'published', 'resolved', 'active', 'available', 'completed'].includes(s)) {
    return <span className="vendor-pill verified">{status}</span>;
  }
  if (['rejected', 'suspended', 'inactive', 'revoked', 'cancelled', 'archived', 'open'].includes(s)) {
    return <span className="vendor-pill rejected">{status}</span>;
  }
  return <span className="vendor-pill pending">{status}</span>;
}

export function VendorStatusBadge({ status }) {
  if (status === 'approved' || status === 'verified') {
    return (
      <span className="vendor-pill verified">
        <Icon name="CheckCircle2" size={13} />
        <span>{status === 'verified' ? 'Verified' : 'Approved'}</span>
      </span>
    );
  }
  if (status === 'rejected' || status === 'suspended' || status === 'inactive') {
    const label = status === 'suspended' ? 'Suspended' : status === 'inactive' ? 'Inactive' : 'Needs Revision';
    return (
      <span className="vendor-pill rejected">
        <Icon name="XCircle" size={13} />
        <span>{label}</span>
      </span>
    );
  }
  if (status === 'under_review') {
    return (
      <span className="vendor-pill pending">
        <Icon name="Clock" size={13} />
        <span>Under Review</span>
      </span>
    );
  }
  if (status === 'completed') {
    return (
      <span className="vendor-pill verified">
        <Icon name="Award" size={13} />
        <span>Completed</span>
      </span>
    );
  }
  return (
    <span className="vendor-pill pending">
      <Icon name="Clock" size={13} />
      <span>Pending Approval</span>
    </span>
  );
}

