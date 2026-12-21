import Icon from './Icon.jsx';

export default function KpiCard({ iconName = 'Calendar', label, value, caption = '' }) {
  return (
    <div className="kpi-card kpi-card--minimal">
      <div className="kpi-head-row">
        <p className="kpi-label">
          <span className="kpi-label-ico" aria-hidden="true">
            <Icon name={iconName} size={13} />
          </span>
          <span>{label}</span>
        </p>
        <span className="kpi-minimal-ico" aria-hidden="true">
          <Icon name="ArrowUpRight" size={15} />
        </span>
      </div>
      <p className="kpi-value">{String(value)}</p>
      {caption ? <p className="kpi-sub">{caption}</p> : null}
    </div>
  );
}

