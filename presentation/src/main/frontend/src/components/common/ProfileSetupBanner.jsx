import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';

export default function ProfileSetupBanner({ iconName, title, subtitle, to }) {
  return (
    <div className="card-surface profile-setup-banner">
      <div className="profile-setup-banner-main">
        <span className="profile-setup-banner-icon" aria-hidden="true">
          <Icon name={iconName} size={18} />
        </span>
        <div className="profile-setup-banner-copy">
          <p className="profile-setup-banner-title">{title}</p>
          <p className="text-muted profile-setup-banner-sub">{subtitle}</p>
        </div>
      </div>
      <Link to={to} className="btn btn-outline btn-sm profile-setup-banner-cta">
        <span>Continue setup</span>
        <Icon name="ArrowRight" size={14} />
      </Link>
    </div>
  );
}
