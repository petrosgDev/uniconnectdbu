import { computeEventRatingStats } from '../../services/apiClient.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import Icon from '../common/Icon.jsx';

export default function EventRatingBadge({
  eventId,
  showLabel = false,
  showEmpty = true,
  className = '',
}) {
  const { state } = useEventHub();
  const stats = computeEventRatingStats(eventId, state.studentFeedback);

  if (!stats.hasRatings && !showEmpty) {
    return null;
  }

  return (
    <span
      className={`event-rating-pill ${stats.hasRatings ? 'has-rating' : ''} ${className}`.trim()}
      title={
        stats.hasRatings
          ? `Average rating ${stats.formatted} out of 5 from ${stats.count} ${stats.count === 1 ? 'review' : 'reviews'}`
          : 'No student ratings yet'
      }
    >
      <Icon name="Star" size={13} className="event-rating-star" />
      <span className="tabular">
        {stats.hasRatings
          ? showLabel
            ? `${stats.formatted} (${stats.count} ${stats.count === 1 ? 'review' : 'reviews'})`
            : `${stats.formatted} (${stats.count})`
          : showLabel
            ? 'No ratings yet'
            : 'No ratings'}
      </span>
    </span>
  );
}

