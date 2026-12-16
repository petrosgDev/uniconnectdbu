import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../config/routes.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import PublicLayout from '../components/layout/PublicLayout.jsx';
import SocialPostCard from '../components/social/SocialPostCard.jsx';
import Icon from '../components/common/Icon.jsx';

export default function PostsPage() {
  useDocumentTitle(
    'Campus Posts — UniConnect DBU',
    'Browse announcements, updates, and event highlights from Debre Birhan University clubs and organizers.'
  );

  const { state, isAuthenticated, toggleLikeVendorPost } = useEventHub();
  const [query, setQuery] = useState('');

  const posts = useMemo(() => {
    const all = Array.isArray(state.vendorPosts) ? state.vendorPosts : [];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((p) => {
      const hay = [p.organizationName, p.handle, p.content, p.eventTitle].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [state.vendorPosts, query]);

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

