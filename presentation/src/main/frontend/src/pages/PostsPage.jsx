import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '../config/routes.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import PublicLayout from '../components/layout/PublicLayout.jsx';
import SocialPostCard from '../components/social/SocialPostCard.jsx';
import Icon from '../components/common/Icon.jsx';
import { getAllVendorProfiles, slugifyVendorName } from '../services/apiClient.js';

export default function PostsPage() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const campus = searchParams.get('campus') || searchParams.get('location') || 'All';
  useDocumentTitle(
    'Campus Posts — UniConnect DBU',
    'Browse announcements, updates, and event highlights from Debre Birhan University clubs and organizers.'
  );

  const { state, isAuthenticated, toggleLikeVendorPost } = useEventHub();
  const [query, setQuery] = useState('');

  const campusByVendor = useMemo(
    () => new Map(
      getAllVendorProfiles(state).map((vendor) => [
        slugifyVendorName(vendor.slug || vendor.organizationName),
        vendor.campus,
      ])
    ),
    [state]
  );
  const campusByEvent = useMemo(
    () => new Map((state.events || []).map((event) => [event.id, event.campus])),
    [state.events]
  );

  const posts = useMemo(() => {
    const all = Array.isArray(state.vendorPosts) ? state.vendorPosts : [];
    const q = query.trim().toLowerCase();
    return all.filter((p) => {
      if (campus !== 'All') {
        const postCampus = (p.eventId && campusByEvent.get(p.eventId))
          || campusByVendor.get(slugifyVendorName(p.vendorSlug || p.organizationName));
        if (postCampus !== campus) return false;
      }
      if (!q) return true;
      const hay = [p.organizationName, p.handle, p.content, p.eventTitle].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [state.vendorPosts, state.events, campusByEvent, campusByVendor, query, campus]);

  return (
    <PublicLayout activeKey="posts">
      <section className="section section-surface">
        <div className="container" style={{ maxWidth: '52rem' }}>
          <div className="section-header-row" style={{ marginBottom: '1.5rem' }}>
            <div className="section-header-copy">
              <p className="kicker">Campus Community Feed</p>
              <h1 className="section-title">Organizer Posts</h1>
              <p className="section-desc">
                Announcements, event teasers, and updates from verified Debre Birhan University clubs and departments.
              </p>
            </div>
            {!isAuthenticated ? (
              <Link to={`${ROUTES.auth}?next=${encodeURIComponent(ROUTES.posts)}`} className="btn btn-gold btn-sm">
                <span>Sign In to Interact</span>
                <Icon name="ArrowRight" size={15} />
              </Link>
            ) : null}
          </div>

          <div className="search-wrap" style={{ marginBottom: '1.5rem' }}>
            <span className="search-icon">
              <Icon name="Search" size={15} />
            </span>
            <input
              type="search"
              className="input input-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search posts by club, organizer, or topic..."
              aria-label="Search campus posts"
            />
          </div>

          {posts.length ? (
            <div className="vendor-feed-list">
              {posts.map((post) => (
                <SocialPostCard
                  key={post.id}
                  post={post}
                  onToggleLike={toggleLikeVendorPost}
                  defaultCommentsOpen={false}
                />
              ))}
            </div>
          ) : (
            <div className="card-surface" style={{ padding: '2.5rem', textAlign: 'center' }}>
              <p style={{ fontWeight: 600 }}>No matching posts</p>
              <p className="text-muted" style={{ marginTop: '0.35rem', fontSize: '0.875rem' }}>
                Try clearing your search or check back later for new organizer updates.
              </p>
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}

