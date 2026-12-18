import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes.js';
import {
  computeAvailableSeats,
  findVendorProfile,
  formatShortDate,
  normalizeImagePath,
} from '../../services/apiClient.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import EventRatingBadge from './EventRatingBadge.jsx';
import Icon from '../common/Icon.jsx';

export default function EventCard({ event, showPoster = true, showDetails = false }) {
  const { state } = useEventHub();
  const detailUrl = ROUTES.eventDetails(event.id);
  const priceLabel = event.priceEtb === 0 ? 'Free' : `${event.priceEtb} ETB`;
  const vendor = showPoster ? findVendorProfile(event.organizer, state) : null;
  const vendorUrl = ROUTES.vendorProfile((vendor && vendor.slug) || event.organizer);
  const seats = showDetails ? computeAvailableSeats(event) : null;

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
        {showDetails ? (
          <div className="event-card-details">
            <div className="event-detail-row">
              <Icon name="Calendar" size={14} className="event-detail-ico" />
              <span>
                {formatShortDate(event.date)}
                {event.time ? ` · ${event.time}` : ''}
              </span>
            </div>
            <div className="event-detail-row">
              <Icon name="MapPin" size={14} className="event-detail-ico" />
              <span>
                {event.location}
                {event.campus ? ` · ${event.campus}` : ''}
              </span>
            </div>
            <div className="event-detail-seats">
              <div className="event-detail-row">
                <Icon name="Users" size={14} className="event-detail-ico" />
                <span>
                  {seats.status === 'Sold Out'
                    ? 'Sold Out'
                    : `${seats.availableSeats} seats left`}
                </span>
                <span className="mono event-detail-cap">
                  {event.registeredCount || 0}/{event.capacity}
                </span>
              </div>
              <div className="event-detail-bar" aria-hidden="true">
                <span style={{ width: `${seats.fillPercent}%` }}></span>
              </div>
            </div>
          </div>
        ) : null}
        <div className="event-card-footer">
          {showDetails ? (
            <>
              <EventRatingBadge eventId={event.id} />
              <Link to={detailUrl} className="event-detail-cta">
                <span>View Details</span>
                <Icon name="ArrowRight" size={14} />
              </Link>
            </>
          ) : (
            <>
              <span className="event-card-meta-text">{event.campus || event.venueZone || 'Main Campus'}</span>
              <EventRatingBadge eventId={event.id} />
            </>
          )}
        </div>
      </div>
    </article>
  );
}

