import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ROUTES } from '../config/routes.js';
import {
  computeAvailableSeats,
  computeEventRatingStats,
  findVendorProfile,
  formatEventDate,
  normalizeImagePath,
} from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import PublicLayout from '../components/layout/PublicLayout.jsx';
import EventCard from '../components/events/EventCard.jsx';
import EventRatingBadge from '../components/events/EventRatingBadge.jsx';
import RegistrationModal from '../components/events/RegistrationModal.jsx';
import Icon from '../components/common/Icon.jsx';

export default function EventDetailsPage() {
  const { state, currentUser, isAuthenticated, registerForEvent, submitStudentFeedback } = useEventHub();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();

  const searchParams = new URLSearchParams(location.search || '');
  const eventId = searchParams.get('id') || (params.id ? decodeURIComponent(params.id) : '');

  const event = (state.events || []).find((e) => e.id === eventId) || null;
  const [feedback, setFeedback] = useState(null);
  const [regModalEvent, setRegModalEvent] = useState(null);
  const [detailRating, setDetailRating] = useState(5);
  const [detailComment, setDetailComment] = useState('');
  const [detailAnon, setDetailAnon] = useState(false);
  const [detailReviewStatus, setDetailReviewStatus] = useState(null);

  useDocumentTitle(
    event ? `${event.title} — EventHub DBU` : 'Event Details — EventHub DBU',
    'View event schedule, seat availability, organizer details, and register for a QR ticket at Debre Birhan University.'
  );

  const authNextUrl = `${ROUTES.auth}?next=${encodeURIComponent(location.pathname + (location.search || ''))}`;

  const handleRegisterClick = async () => {
    if (!isAuthenticated || !currentUser) {
      navigate(authNextUrl);
      return;
    }
    const fields = Array.isArray(event.registrationFields)
      ? event.registrationFields.filter((f) => f && f.label)
      : [];
    if (fields.length > 0) {
      setRegModalEvent(event);
      return;
    }
    const res = await registerForEvent(event.id, {});
    if (res && res.requireAuth) {
      navigate(authNextUrl);
      return;
    }
    setFeedback({ type: res.ok ? 'success' : 'error', text: res.message });
  };

  if (!event) {
    return (
      <PublicLayout activeKey="events" mainId="event-detail-root">
        <div className="container" style={{ padding: '6rem 1.25rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 600, letterSpacing: '-0.02em' }}>Event not found</h1>
          <p className="text-muted" style={{ marginTop: '0.75rem', fontSize: '0.9375rem' }}>
            The campus event you are looking for may have been archived or removed.
          </p>
          <Link to={ROUTES.events} className="btn btn-gold" style={{ marginTop: '1.75rem' }}>
            <Icon name="ArrowLeft" size={16} />
            <span>Back to Explore Events</span>
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const seats = computeAvailableSeats(event);
  const existingTicket = currentUser
    ? (state.tickets || []).find(
        (t) =>
          t.eventId === event.id &&
          (t.studentEmail || '').toLowerCase() === (currentUser.email || '').toLowerCase() &&
          t.status !== 'cancelled'
      )
    : null;
  const hasAttended = Boolean(existingTicket && existingTicket.status === 'checked_in');
  const eventReviews = (state.studentFeedback || []).filter((f) => f.eventId === event.id);
  const ratingStats = computeEventRatingStats(event.id, state.studentFeedback);
  const existingMyReview = currentUser
    ? eventReviews.find(
        (f) => (f.studentEmail || '').toLowerCase() === (currentUser.email || '').toLowerCase()
      )
    : null;

  const related = (state.events || [])
    .filter((e) => e.id !== event.id && e.status === 'approved')
    .sort((a, b) => (a.category === event.category ? -1 : b.category === event.category ? 1 : 0))
    .slice(0, 3);

  return (
    <PublicLayout activeKey="events" mainId="event-detail-root">
      <div className="detail-breadcrumb-bar">
        <div className="container detail-breadcrumb-inner">
          <Link to={ROUTES.events} className="inline-back-link">
            <Icon name="ArrowLeft" size={15} />
            <span>All Campus Events</span>
          </Link>
          <span className="text-muted">{event.category}</span>
        </div>
      </div>

      <section className="container detail-section">
        <div className="split-12" style={{ gap: '2.5rem' }}>
          <div className="col-span-8">
            <div className="detail-hero-media">
              <img src={normalizeImagePath(event.image)} alt={event.title} referrerPolicy="no-referrer" />
            </div>

            <div className="detail-body">
              <p className="event-meta-line">
                <span className="event-meta-cat">{event.category}</span>
                <span aria-hidden="true">·</span>
                <span>{event.campus || event.venueZone}</span>
                <span aria-hidden="true">·</span>
                <EventRatingBadge eventId={event.id} showLabel />
              </p>
              <h1 className="detail-title">{event.title}</h1>
              <p className="detail-lead">{event.longDescription || event.description}</p>

              {event.highlights && event.highlights.length ? (
                <div className="detail-block">
                  <h2 className="detail-block-title">What to Expect</h2>
                  <ul className="detail-highlights">
                    {event.highlights.map((h) => (
                      <li key={h}>
                        <span className="text-gold">
                          <Icon name="Check" size={16} />
                        </span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {(() => {
                const hostProfile = findVendorProfile(event.organizer, state);
                const hostUrl = ROUTES.vendorProfile((hostProfile && hostProfile.slug) || event.organizer);
                return (
                  <div className="detail-host-card detail-host-social">
                    <Link to={hostUrl} className="detail-host-identity">
                      <img
                        src={normalizeImagePath((hostProfile && hostProfile.avatar) || event.image)}
                        alt={event.organizer}
                        className="detail-host-avatar"
                        referrerPolicy="no-referrer"
                      />
                      <div style={{ minWidth: 0 }}>
                        <p className="detail-host-label">Posted by</p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h3 className="detail-host-name">{event.organizer}</h3>
                          {hostProfile && hostProfile.verificationStatus === 'verified' ? (
                            <Icon name="CheckCircle2" size={15} className="vendor-verified-ico" />
                          ) : null}
                        </div>
                        <p className="text-muted" style={{ marginTop: '0.2rem', fontSize: '0.875rem' }}>
                          {(hostProfile && hostProfile.handle) || ''} · {event.organizerDepartment} ·{' '}
                          {hostProfile ? `${hostProfile.postsCount} posts` : 'Debre Birhan University'}
                        </p>
                      </div>
                    </Link>
                    <Link to={hostUrl} className="btn btn-outline btn-sm">
                      <span>View Profile &amp; Posts</span>
                      <Icon name="ArrowRight" size={14} />
                    </Link>
                  </div>
                );
              })()}

              <div className="detail-reviews-card">
                <div className="fb-card-head fb-card-head--row">
                  <div>
                    <h2 className="detail-block-title" style={{ margin: 0 }}>
                      Student Ratings &amp; Feedback
                    </h2>
                    <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                      Verified 5-star evaluations from checked-in attendees (1 review per attendee).
                    </p>
                  </div>
                  <div className="detail-rating-summary">
                    <span className="mono detail-rating-avg">
                      {ratingStats.hasRatings ? `${ratingStats.formatted} / 5` : '—'}
                    </span>
                    <EventRatingBadge eventId={event.id} showLabel />
                  </div>
                </div>

                {hasAttended && !existingMyReview ? (
                  <form
                    className="detail-rating-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const res = submitStudentFeedback({
                        eventId: event.id,
                        rating: detailRating,
                        orgRating: detailRating,
                        venueRating: detailRating,
                        comment: detailComment,
                        anonymous: detailAnon,
                      });
                      setDetailReviewStatus({ type: res.ok ? 'success' : 'error', text: res.message });
                      if (res.ok) setDetailComment('');
                    }}
                  >
                    <div className="fb-rating-head" style={{ marginBottom: '0.35rem' }}>
                      <span className="fb-rating-label">Rate your attended experience</span>
                      <span className="mono fb-rating-score">{detailRating} / 5</span>
                    </div>
                    <div className="fb-star-row" role="radiogroup" aria-label="Rate this event">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`fb-star-btn ${n <= detailRating ? 'is-filled' : ''}`}
                          aria-label={`${n} out of 5 stars`}
                          aria-checked={n === detailRating}
                          role="radio"
                          onClick={() => setDetailRating(n)}
                        >
                          <Icon name="Star" size={18} />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={3}
                      className="textarea"
                      value={detailComment}
                      onChange={(e) => setDetailComment(e.target.value)}
                      placeholder="Share highlights or suggestions from this session..."
                      required
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                      <label className="resource-check-item" style={{ margin: 0, fontSize: '0.875rem' }}>
                        <input
                          type="checkbox"
                          checked={detailAnon}
                          onChange={(e) => setDetailAnon(e.target.checked)}
                        />
                        <span>Submit anonymously</span>
                      </label>
                      <button type="submit" className="btn btn-gold btn-sm">
                        <Icon name="Star" size={14} />
                        <span>Submit 5-Star Feedback</span>
                      </button>
                    </div>
                  </form>
                ) : existingMyReview ? (
                  <div className="status-box success" style={{ marginTop: 0 }}>
                    You rated this event {existingMyReview.rating}/5 stars on {existingMyReview.submittedAt}.
                  </div>
                ) : (
                  <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                    Only checked-in attendees can rate and submit feedback for this event.
                  </p>
                )}

                {detailReviewStatus ? (
                  <div role="status" className={`status-box ${detailReviewStatus.type}`} style={{ marginTop: 0 }}>
                    {detailReviewStatus.text}
                  </div>
                ) : null}

                {eventReviews.length ? (
                  <div className="fb-review-list">
                    {eventReviews.map((f) => (
                      <article key={f.id} className="fb-review-item">
                        <div className="fb-review-top">
                          <span className="fb-review-event">{f.studentName}</span>
                          <div className="fb-review-score-box">
                            <span className="fb-static-stars" aria-label={`${f.rating} out of 5 stars`}>
                              {[1, 2, 3, 4, 5].map((i) => (
                                <span key={i} className={`fb-static-star ${i <= f.rating ? 'is-filled' : ''}`}>
                                  <Icon name="Star" size={14} />
                                </span>
                              ))}
                            </span>
                            <span className="mono fb-review-num">{f.rating}/5</span>
                          </div>
                        </div>
                        <p className="fb-review-comment">{f.comment}</p>
                        <div className="fb-review-footer">
                          <span className="mono">{f.submittedAt}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                    No attendee reviews posted yet.
                  </p>
                )}
              </div>
            </div>
          </div>

          <aside className="col-span-4">
            <div className="detail-sidebar-card">
              <div className="detail-price-row">
                <div>
                  <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                    Admission
                  </p>
                  <p className="font-display tabular detail-price-val">
                    {event.priceEtb === 0 ? 'Free' : `${event.priceEtb} ETB`}
                  </p>
                </div>
                <span className="text-gold detail-seat-status">{seats.status}</span>
              </div>

              <dl className="detail-facts">
                <div>
                  <dt>Date</dt>
                  <dd>{formatEventDate(event.date)}</dd>
                </div>
                <div>
                  <dt>Time</dt>
                  <dd>{event.time}</dd>
                </div>
                <div>
                  <dt>Campus Venue</dt>
                  <dd>
                    {event.location}
                    {event.campus ? ` (${event.campus})` : ''}
                  </dd>
                </div>
                <div>
                  <dt>Average Rating</dt>
                  <dd>
                    <EventRatingBadge eventId={event.id} showLabel />
                  </dd>
                </div>
                <div>
                  <dt>Availability</dt>
                  <dd>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                      <span>{seats.availableSeats} seats remaining</span>
                      <span className="mono text-muted">
                        {event.registeredCount} / {event.capacity}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${seats.fillPercent}%` }}></div>
                    </div>
                  </dd>
                </div>
              </dl>

              <div className="detail-action-wrap">
                {!existingTicket && Array.isArray(event.registrationFields) && event.registrationFields.length ? (
                  <div
                    style={{
                      marginBottom: '0.875rem',
                      padding: '0.75rem 0.875rem',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--surface)',
                    }}
                  >
                    <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--ink)' }}>
                      Registration requires additional details:
                    </p>
                    <p className="text-muted" style={{ marginTop: '0.25rem', fontSize: '0.875rem' }}>
                      {event.registrationFields
                        .map((f) => `${f.label}${f.required ? ' (Required)' : ' (Optional)'}`)
                        .join(' · ')}
                    </p>
                  </div>
                ) : null}

                {existingTicket ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                    <div className="detail-registered-box">
                      <p
                        className="text-gold-light"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9375rem', fontWeight: 600 }}
                      >
                        <Icon name="CheckCircle2" size={16} />
                        <span>You are registered</span>
                      </p>
                      <p className="mono text-muted" style={{ marginTop: '0.375rem', fontSize: '0.875rem' }}>
                        Ticket ID: <span className="text-white">{existingTicket.id}</span>
                      </p>
                    </div>
                    <Link
                      to={`${ROUTES.tickets}?pass=${encodeURIComponent(existingTicket.id)}`}
                      className="btn btn-gold btn-full"
                    >
                      <Icon name="QrCode" size={16} />
                      <span>View My QR Ticket</span>
                    </Link>
                  </div>
                ) : (
                  <button
                    type="button"
                    id="register-event-btn"
                    disabled={seats.status === 'Sold Out'}
                    className="btn btn-gold btn-full btn-lg"
                    onClick={handleRegisterClick}
                  >
                    <Icon name="Ticket" size={16} />
                    <span>
                      {seats.status === 'Sold Out'
                        ? 'Event Sold Out'
                        : isAuthenticated
                          ? 'Register for Event'
                          : 'Sign In to Register'}
                    </span>
                  </button>
                )}

                {feedback ? (
                  <div role="status" className={`status-box ${feedback.type}`}>
                    {feedback.text}
                  </div>
                ) : null}

                <p className="text-muted" style={{ marginTop: '1rem', textAlign: 'center', fontSize: '0.875rem' }}>
                  {isAuthenticated && currentUser ? (
                    <>
                      Registering as <span className="text-white">{currentUser.name}</span>
                    </>
                  ) : (
                    <>
                      Sign in required ·{' '}
                      <Link to={authNextUrl} className="inline-gold-link">
                        Sign in to continue
                      </Link>
                    </>
                  )}
                </p>
              </div>
            </div>
          </aside>
        </div>

        {related.length ? (
          <div className="detail-related">
            <div className="section-header-row" style={{ marginBottom: '2rem' }}>
              <h2 className="section-title" style={{ fontSize: '1.75rem' }}>
                Related Campus Events
              </h2>
              <Link to={ROUTES.events} className="inline-gold-link">
                <span>View all events</span>
                <Icon name="ArrowRight" size={15} />
              </Link>
            </div>
            <div className="events-grid">
              {related.map((ev) => (
                <EventCard key={ev.id} event={ev} />
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <RegistrationModal
        event={regModalEvent}
        onClose={() => setRegModalEvent(null)}
        onSubmit={async (evtId, responses) => {
          const res = await registerForEvent(evtId, responses);
          if (res && res.requireAuth) {
            setRegModalEvent(null);
            navigate(authNextUrl);
            return res;
          }
          if (res.ok) {
            setRegModalEvent(null);
            setFeedback({ type: 'success', text: res.message });
          }
          return res;
        }}
      />
    </PublicLayout>
  );
}

