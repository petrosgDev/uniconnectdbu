import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes.js';
import { findVendorProfile, normalizeImagePath } from '../../services/apiClient.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import EventRatingBadge from './EventRatingBadge.jsx';
import Icon from '../common/Icon.jsx';

export default function EventCard({ event, showPoster = true }) {
  const { state } = useEventHub();
  const detailUrl = ROUTES.eventDetails(event.id);
  const priceLabel = event.priceEtb === 0 ? 'Free' : `${event.priceEtb} ETB`;
  const vendor = showPoster ? findVendorProfile(event.organizer, state) : null;
  const vendorUrl = ROUTES.vendorProfile((vendor && vendor.slug) || event.organizer);

  return (
    <article className="event-card">
      <Link to={detailUrl} className="event-card-media">
        <img
          src={normalizeImagePath(event.image)}
          alt={event.title}
          referrerPolicy="no-referrer"
          loading="lazy"
        />
        <span className="event-badge-cat">{event.category}</span>
        <span className="event-badge-price">{priceLabel}</span>
      </Link>
      <div className="event-card-body">
        {showPoster && event.organizer ? (
          <Link to={vendorUrl} className="event-poster-row" title={`View ${event.organizer} profile & posts`}>
            <img
              src={normalizeImagePath((vendor && vendor.avatar) || event.image)}
              alt={event.organizer}
              className="event-poster-avatar"
              referrerPolicy="no-referrer"
              loading="lazy"
            />
            <span className="event-poster-name">{event.organizer}</span>
            {vendor && vendor.verificationStatus === 'verified' ? (
              <Icon name="CheckCircle2" size={13} className="vendor-verified-ico" />
            ) : null}
          </Link>
        ) : null}
        <Link to={detailUrl} className="event-title-link">
          <h3 className="event-title">{event.title}</h3>
        </Link>
        <p className="event-desc">{event.description}</p>
        <div className="event-card-footer">
          <span className="event-card-meta-text">{event.campus || event.venueZone || 'Main Campus'}</span>
          <EventRatingBadge eventId={event.id} />
        </div>
      </div>
    </article>
  );
}

