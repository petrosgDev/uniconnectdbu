import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { EventHubData } from '../services/catalogStore.js';
import { ROUTES } from '../config/routes.js';
import {
  filterVendorProfiles,
  findVendorProfile,
  getAllVendorProfiles,
  normalizeImagePath,
} from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import PublicLayout from '../components/layout/PublicLayout.jsx';
import EventCard from '../components/events/EventCard.jsx';
import CustomSelect from '../components/common/CustomSelect.jsx';
import SocialPostCard from '../components/social/SocialPostCard.jsx';
import Icon from '../components/common/Icon.jsx';

export default function VendorProfilePage() {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(location.search || ''), [location.search]);
  const { state, currentUser, isAuthenticated, toggleFollowVendor, toggleLikeVendorPost } = useEventHub();
  const [activeTab, setActiveTab] = useState('posts');
  const [directoryQuery, setDirectoryQuery] = useState(params.get('search') || params.get('q') || '');
  const [campusFilter, setCampusFilter] = useState(params.get('campus') || params.get('location') || 'All');
  const [copiedMsg, setCopiedMsg] = useState('');

  useEffect(() => {
    const p = new URLSearchParams(location.search || '');
    setCampusFilter(p.get('campus') || p.get('location') || 'All');
    if (p.get('search') !== null || p.get('q') !== null) {
      setDirectoryQuery(p.get('search') || p.get('q') || '');
    }
  }, [location.search]);

  const campusOptions = useMemo(
    () => [
      { value: 'All', label: 'All Campus' },
      ...(EventHubData.CAMPUSES || ['Main Campus', 'Asrat Weldeyes Campus', 'Mehalmeda Campus']).map((c) => ({
        value: c,
        label: c,
      })),
    ],
    []
  );

  const allVendors = useMemo(() => getAllVendorProfiles(state), [state]);
  const vendor = useMemo(
    () => (slug ? findVendorProfile(decodeURIComponent(slug), state) : null),
    [slug, state]
  );

  useDocumentTitle(
    vendor ? `${vendor.organizationName} — UniConnect DBU` : 'Organizers & Clubs — UniConnect DBU',
    vendor
      ? `${vendor.tagline || vendor.description}`
      : 'Search verified clubs, academic departments, and event organizers across Debre Birhan University.'
  );

  if (!slug || !vendor) {
    const filteredVendors = filterVendorProfiles(allVendors, {
      search: directoryQuery,
      campus: campusFilter,
    });

    return (
      <PublicLayout activeKey={slug ? 'organizations' : ''}>
        <section className="page-hero-band">
          <div className="container">
            <div className="section-header-row">
              <div className="section-header-copy">
                <h1 className="section-title page-title-lg">Organizers &amp; Event Posters</h1>
                <p className="section-desc">
                  Search student clubs, societies, and academic hosts by name or campus to view their profiles and posted events.
                </p>
              </div>
              <Link to={ROUTES.events} className="btn btn-outline">
                All Events
              </Link>
            </div>
            <div style={{ marginTop: '1.25rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
              <div className="search-wrap" style={{ flex: 1, minWidth: '15rem', maxWidth: '30rem' }}>
                <span className="search-icon">
                  <Icon name="Search" size={16} />
                </span>
                <input
                  type="search"
                  className="input input-search"
                  value={directoryQuery}
                  onChange={(e) => setDirectoryQuery(e.target.value)}
                  placeholder="Search organizer, club name, or @handle..."
                  aria-label="Search organizers"
                />
              </div>
              <CustomSelect
                id="organizers-campus-filter"
                value={campusFilter}
                onChange={setCampusFilter}
                options={campusOptions}
                ariaLabel="Filter organizers by campus"
                style={{ width: 'auto', minWidth: '13rem' }}
              />
            </div>
          </div>
        </section>

        <section className="section section-obsidian" style={{ borderBottom: 'none' }}>
          <div className="container">
            {slug && !vendor ? (
              <div className="status-box" style={{ marginBottom: '1.5rem' }}>
                Organizer "{decodeURIComponent(slug)}" was not found. Browse verified DBU organizers below.
              </div>
            ) : null}

            <div className="vendor-dir-toolbar">
              <p className="vendor-dir-count">
                Showing <strong>{filteredVendors.length}</strong> of {allVendors.length} verified organizers &amp; campus hosts
              </p>
              {(directoryQuery || campusFilter !== 'All') ? (
                <button
                  type="button"
                  className="inline-gold-link"
                  onClick={() => {
                    setDirectoryQuery('');
                    setCampusFilter('All');
                  }}
                >
                  <span>Clear filters</span>
                </button>
              ) : null}
            </div>

            {filteredVendors.length > 0 ? (
              <div className="vendor-directory-grid">
                {filteredVendors.map((v) => (
                  <Link key={v.slug} to={ROUTES.vendorProfile(v.slug)} className="vendor-dir-card">
                    <div className="vendor-dir-body">
                      <div className="vendor-dir-top-row">
                        <img
                          src={normalizeImagePath(v.avatar)}
                          alt={v.organizationName}
                          className="vendor-dir-avatar"
                          referrerPolicy="no-referrer"
                          loading="lazy"
                        />
                        {v.college ? <span className="vendor-dir-college">{v.college}</span> : null}
                      </div>

                      <div className="vendor-dir-title-block">
                        <h2 className="vendor-dir-name">
                          <span>{v.organizationName}</span>
                          {v.verificationStatus === 'verified' ? (
                            <Icon name="CheckCircle2" size={15} className="vendor-verified-ico" />
                          ) : null}
                        </h2>
                        <p className="vendor-dir-handle">{v.handle}</p>
                      </div>

                      <p className="vendor-dir-bio">{v.tagline || v.description}</p>

                      <div className="vendor-dir-footer">
                        <div className="vendor-dir-stats">
                          <span className="vendor-dir-stat">
                            <strong>{v.postsCount}</strong> {v.postsCount === 1 ? 'event' : 'events'}
                          </span>
                          <span className="vendor-dir-stat">
                            <strong>{v.followersDisplay}</strong> followers
                          </span>
                          <span className="vendor-dir-stat">
                            <strong>{v.socialPostsCount || 0}</strong> updates
                          </span>
                        </div>
                        <span className="vendor-dir-cta">
                          <span>View</span>
                          <Icon name="ArrowRight" size={14} />
                        </span>
                      </div>
                    </div>

                    <div className="vendor-dir-cover">
                      <img src={normalizeImagePath(v.coverImage)} alt={v.organizationName} referrerPolicy="no-referrer" loading="lazy" />
                      <div className="vendor-dir-cover-scrim" aria-hidden="true"></div>
                      <span className="vendor-dir-campus-badge">{v.campus || 'Main Campus'}</span>
                      {v.ratingAvg ? (
                        <span className="vendor-dir-rating-badge">
                          <Icon name="Star" size={12} className="testimonial-star" />
                          <span>{v.ratingAvg}</span>
                        </span>
                      ) : null}
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="empty-showcase-box">
                <p className="font-display empty-showcase-title">No matching organizers found</p>
                <p className="text-muted empty-showcase-desc">
                  Try clearing your search or selecting another campus location.
                </p>
                <button
                  type="button"
                  className="btn btn-gold"
                  style={{ marginTop: '1.25rem' }}
                  onClick={() => {
                    setDirectoryQuery('');
                    setCampusFilter('All');
                  }}
                >
                  Show All Organizers
                </button>
              </div>
            )}
          </div>
        </section>
      </PublicLayout>
    );
  }

  const vendorAnnouncements = (state.vendorAnnouncements || []).filter(
    (a) =>
      (a.organizer || '').toLowerCase() === vendor.organizationName.toLowerCase() ||
      vendor.publicEvents.some((e) => e.id === a.eventId)
  );
  const socialPosts = Array.isArray(vendor.socialPosts) ? vendor.socialPosts : [];
  const isOwner =
    Boolean(currentUser) &&
    ((currentUser.role === 'organizer' || currentUser.role === 'vendor') &&
      ((currentUser.organizationName || '').toLowerCase() === vendor.organizationName.toLowerCase() ||
        (currentUser.email || '').toLowerCase() === (vendor.contactEmail || '').toLowerCase()));

  return (
    <PublicLayout activeKey="organizations">
      <section className="section section-surface vendor-profile-page">
        <div className="container vendor-profile-container">
          <div className="vendor-profile-card">
            <div className="vendor-cover-banner">
              <img
                src={normalizeImagePath(vendor.coverImage)}
                alt={`${vendor.organizationName} cover`}
                referrerPolicy="no-referrer"
              />
              <div className="vendor-cover-scrim" aria-hidden="true"></div>
            </div>

            <div className="vendor-profile-header">
              <div className="vendor-profile-top-row">
                <div className="vendor-avatar-shell">
                  <img
                    src={normalizeImagePath(vendor.avatar)}
                    alt={vendor.organizationName}
                    className="vendor-profile-avatar"
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="vendor-profile-actions">
                  <button
                    type="button"
                    id="follow-vendor-btn"
                    className={`btn btn-sm ${isAuthenticated && vendor.isFollowed ? 'btn-outline' : 'btn-gold'}`}
                    onClick={() => {
                      if (!isAuthenticated) {
                        navigate(`${ROUTES.auth}?next=${encodeURIComponent(location.pathname + (location.search || ''))}`);
                        return;
                      }
                      toggleFollowVendor(vendor.slug);
                    }}
                  >
                    <Icon name={isAuthenticated && vendor.isFollowed ? 'Check' : 'UserPlus'} size={15} />
                    <span>{isAuthenticated && vendor.isFollowed ? 'Following' : 'Follow'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      if (navigator.clipboard) {
                        navigator.clipboard.writeText(window.location.href).catch(() => {});
                      }
                      setCopiedMsg('Copied');
                      setTimeout(() => setCopiedMsg(''), 2000);
                    }}
                  >
                    <Icon name={copiedMsg ? 'Check' : 'Share2'} size={14} />
                    <span>{copiedMsg || 'Share'}</span>
                  </button>
                  {isOwner ? (
                    <Link to={`${ROUTES.organizer}?section=posts`} className="btn btn-outline btn-sm">
                      <Icon name="Edit3" size={14} />
                      <span>Create Post</span>
                    </Link>
                  ) : null}
                  <Link to={ROUTES.organizers || '/organizers'} className="btn btn-outline btn-sm">
                    All Organizers
                  </Link>
                </div>
              </div>

              <div className="vendor-identity-block">
                <h1 className="vendor-profile-name">
                  {vendor.organizationName}
                  {vendor.verificationStatus === 'verified' ? (
                    <span className="vendor-verified-check" title="Verified Host" aria-label="Verified Host">
                      <Icon name="CheckCircle2" size={19} />
                    </span>
                  ) : null}
                </h1>
                <p className="vendor-profile-handle">
                  {vendor.handle} · {vendor.college || 'Debre Birhan University'} · {vendor.campus}
                </p>
                {vendor.tagline ? <p className="vendor-profile-tagline">{vendor.tagline}</p> : null}
                <p className="vendor-profile-bio">{vendor.description}</p>

                <div className="vendor-social-links">
                  {vendor.website ? (
                    <a href={vendor.website} target="_blank" rel="noreferrer" className="vendor-social-chip">
                      <Icon name="Globe" size={14} />
                      <span>{vendor.website.replace(/^https?:\/\//, '')}</span>
                    </a>
                  ) : null}
                  {vendor.telegram ? (
                    <span className="vendor-social-chip">
                      <Icon name="Send" size={14} />
                      <span>{vendor.telegram}</span>
                    </span>
                  ) : null}
                  {vendor.instagram ? (
                    <span className="vendor-social-chip">
                      <Icon name="AtSign" size={14} />
                      <span>{vendor.instagram}</span>
                    </span>
                  ) : null}
                  {vendor.contactEmail ? (
                    <a href={`mailto:${vendor.contactEmail}`} className="vendor-social-chip">
                      <Icon name="Mail" size={14} />
                      <span>{vendor.contactEmail}</span>
                    </a>
                  ) : null}
                </div>

                <div className="vendor-stats-bar">
                  <div className="vendor-stat-item">
                    <span className="vendor-stat-val">{socialPosts.length}</span>
                    <span className="vendor-stat-lbl">Posts</span>
                  </div>
                  <div className="vendor-stat-item">
                    <span className="vendor-stat-val">{vendor.postsCount}</span>
                    <span className="vendor-stat-lbl">Events</span>
                  </div>
                  <div className="vendor-stat-item">
                    <span className="vendor-stat-val">{vendor.followersDisplay}</span>
                    <span className="vendor-stat-lbl">Followers</span>
                  </div>
                  <div className="vendor-stat-item">
                    <span className="vendor-stat-val">
                      {vendor.ratingAvg ? `${vendor.ratingAvg} ★` : '—'}
                    </span>
                    <span className="vendor-stat-lbl">
                      {vendor.ratingCount > 0 ? `${vendor.ratingCount} Review${vendor.ratingCount === 1 ? '' : 's'}` : 'Rating'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="vendor-profile-tabs" role="tablist" aria-label="Organizer profile sections">
              {[
                { id: 'posts', label: `Posts (${socialPosts.length})` },
                { id: 'events', label: `Events (${vendor.postsCount})` },
                { id: 'upcoming', label: `Upcoming (${vendor.upcomingCount})` },
                { id: 'updates', label: `Updates (${vendorAnnouncements.length})` },
                { id: 'reviews', label: `Reviews (${vendor.ratingCount})` },
                { id: 'about', label: 'About' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`vendor-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="vendor-profile-feed">
            {activeTab === 'posts' ? (
              socialPosts.length ? (
                <div className="vendor-feed-list">
                  {socialPosts.map((post) => (
                    <SocialPostCard
                      key={post.id}
                      post={post}
                      verified={vendor.verificationStatus === 'verified'}
                      onToggleLike={toggleLikeVendorPost}
                    />
                  ))}
                </div>
              ) : (
                <div className="vendor-profile-empty">
                  <h2 className="empty-showcase-title">No social posts yet</h2>
                  <p className="text-muted empty-showcase-desc">
                    {vendor.organizationName} has not shared any feed posts yet. Check their Events tab for campus listings.
                  </p>
                  {isOwner ? (
                    <Link
                      to={`${ROUTES.organizer}?section=posts`}
                      className="btn btn-gold btn-sm"
                      style={{ marginTop: '1rem' }}
                    >
                      Write Your First Post
                    </Link>
                  ) : null}
                </div>
              )
            ) : activeTab === 'events' || activeTab === 'upcoming' ? (
              (() => {
                const list = activeTab === 'upcoming' ? vendor.upcomingEvents : vendor.publicEvents;
                return list.length ? (
                  <div className="vendor-events-grid">
                    {list.map((evt) => (
                      <EventCard key={evt.id} event={evt} showPoster={false} />
                    ))}
                  </div>
                ) : (
                  <div className="vendor-profile-empty">
                    <h2 className="empty-showcase-title">No {activeTab === 'upcoming' ? 'upcoming ' : ''}events yet</h2>
                    <p className="text-muted empty-showcase-desc">
                      {vendor.organizationName} has not published any {activeTab === 'upcoming' ? 'upcoming ' : ''}events yet.
                    </p>
                  </div>
                );
              })()
            ) : activeTab === 'updates' ? (
              vendorAnnouncements.length ? (
                <div className="vendor-feed-list">
                  {vendorAnnouncements.map((a) => (
                    <article key={a.id} className="vendor-update-row">
                      <div className="vendor-update-meta">
                        <span>{a.eventTitle}</span>
                        <span>{a.publishedAt}</span>
                      </div>
                      <h3 className="vendor-update-title">{a.title}</h3>
                      <p className="vendor-update-msg">{a.message}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="vendor-profile-empty">
                  <h2 className="empty-showcase-title">No updates posted yet</h2>
                  <p className="text-muted empty-showcase-desc">
                    Check back for announcements from {vendor.organizationName}.
                  </p>
                </div>
              )
            ) : activeTab === 'reviews' ? (
              vendor.reviews.length ? (
                <div className="vendor-feed-list">
                  {vendor.reviews.map((r) => (
                    <article key={r.id} className="fb-review-item">
                      <div className="fb-review-top">
                        <h3 className="fb-review-event">{r.eventTitle}</h3>
                        <span className="fb-review-num">{r.rating} / 5 ★</span>
                      </div>
                      <p className="fb-review-comment">{r.comment}</p>
                      <div className="fb-review-footer">
                        <span>By {r.studentName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{r.submittedAt}</span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="vendor-profile-empty">
                  <h2 className="empty-showcase-title">No student reviews yet</h2>
                  <p className="text-muted empty-showcase-desc">
                    Verified reviews from checked-in attendees will appear here.
                  </p>
                </div>
              )
            ) : (
              <div className="vendor-about-card">
                <div className="vendor-about-grid">
                  <div>
                    <p className="text-muted">Organization Name</p>
                    <p className="vendor-about-val">{vendor.organizationName}</p>
                  </div>
                  <div>
                    <p className="text-muted">Campus Location</p>
                    <p className="vendor-about-val">{vendor.campus}</p>
                  </div>
                  <div>
                    <p className="text-muted">College / Department</p>
                    <p className="vendor-about-val">{vendor.college || 'Debre Birhan University'}</p>
                  </div>
                  <div>
                    <p className="text-muted">Lead Coordinator</p>
                    <p className="vendor-about-val">{vendor.contactPerson || 'Campus Host'}</p>
                  </div>
                  <div>
                    <p className="text-muted">Contact Email</p>
                    <p className="vendor-about-val">{vendor.contactEmail || 'events@dbu.edu.et'}</p>
                  </div>
                  {vendor.contactPhone ? (
                    <div>
                      <p className="text-muted">Contact Phone</p>
                      <p className="vendor-about-val">{vendor.contactPhone}</p>
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
