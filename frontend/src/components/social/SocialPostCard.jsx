import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '../../config/routes.js';
import { getUserInitials, normalizeImagePath } from '../../services/apiClient.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import Icon from '../common/Icon.jsx';

export default function SocialPostCard({
  post,
  onToggleLike,
  onDelete,
  canDelete = false,
  verified = true,
  defaultCommentsOpen = true,
}) {
  const { currentUser, isAuthenticated, addPostComment, deletePostComment } = useEventHub();
  const location = useLocation();
  const [commentsOpen, setCommentsOpen] = useState(defaultCommentsOpen);
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [showAllComments, setShowAllComments] = useState(false);

  if (!post) return null;
  const profileUrl = ROUTES.vendorProfile(post.vendorSlug || post.organizationName);
  const comments = Array.isArray(post.comments) ? post.comments : [];
  const commentsCount = post.commentsCount ?? comments.length;
  const visibleComments = showAllComments ? comments : comments.slice(-3);
  const hiddenCount = Math.max(0, comments.length - visibleComments.length);
  const authNextUrl = `${ROUTES.auth}?next=${encodeURIComponent(location.pathname + (location.search || ''))}`;
  const currentEmailLower = (currentUser?.email || '').trim().toLowerCase();

  const handleCommentSubmit = (e) => {
    e.preventDefault();
    const res = addPostComment(post.id, commentText);
    if (!res.ok) {
      setCommentError(res.message || 'Could not post comment.');
      return;
    }
    setCommentText('');
    setCommentError('');
    setCommentsOpen(true);
    setShowAllComments(true);
  };

  return (
    <article className="social-post-card">
      <div className="social-post-head">
        <Link to={profileUrl} className="social-post-author">
          <img
            src={normalizeImagePath(post.avatar)}
            alt={post.organizationName}
            className="social-post-avatar"
            referrerPolicy="no-referrer"
          />
          <div style={{ minWidth: 0 }}>
            <div className="social-post-author-line">
              <span className="social-post-author-name">{post.organizationName}</span>
              {verified ? <Icon name="CheckCircle2" size={14} className="vendor-verified-ico" /> : null}
              {post.handle ? <span className="social-post-handle">{post.handle}</span> : null}
            </div>
            <p className="social-post-time">{post.createdAt}</p>
          </div>
        </Link>
        {post.tag ? <span className="social-post-tag">{post.tag}</span> : null}
      </div>

      {post.content ? <p className="social-post-body">{post.content}</p> : null}

      {post.imageUrl ? (
        <div className="social-post-media">
          <img
            src={normalizeImagePath(post.imageUrl)}
            alt={`${post.organizationName} post attachment`}
            referrerPolicy="no-referrer"
            loading="lazy"
          />
        </div>
      ) : null}

      {post.eventId && post.eventTitle ? (
        <Link to={ROUTES.eventDetails(post.eventId)} className="social-post-linked-evt">
          <span className="social-post-linked-ico">
            <Icon name="Calendar" size={15} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <p className="social-post-linked-kicker">Featured Event</p>
            <p className="social-post-linked-title">{post.eventTitle}</p>
          </div>
          <span className="inline-gold-link" style={{ fontSize: '0.8125rem' }}>
            <span>View Event</span>
            <Icon name="ArrowRight" size={13} />
          </span>
        </Link>
      ) : null}

      <div className="social-post-actions">
        <button
          type="button"
          className={`social-like-btn ${post.isLiked ? 'is-liked' : ''}`}
          aria-pressed={Boolean(post.isLiked)}
          onClick={() => onToggleLike && onToggleLike(post.id)}
        >
          <Icon name="Heart" size={15} />
          <span>{post.likesDisplay ?? post.likesCount ?? 0}</span>
        </button>

        <button
          type="button"
          className={`social-comment-btn ${commentsOpen ? 'is-active' : ''}`}
          aria-expanded={commentsOpen}
          onClick={() => setCommentsOpen((prev) => !prev)}
        >
          <Icon name="MessageSquare" size={15} />
          <span>
            {commentsCount} {commentsCount === 1 ? 'Comment' : 'Comments'}
          </span>
        </button>

        {canDelete && onDelete ? (
          <button
            type="button"
            className="btn btn-outline btn-xs"
            style={{ marginLeft: 'auto' }}
            onClick={() => onDelete(post.id)}
          >
            <Icon name="Trash2" size={13} />
            <span>Delete</span>
          </button>
        ) : null}
      </div>

      {commentsOpen ? (
        <div className="social-comments-box">
          {hiddenCount > 0 ? (
            <button
              type="button"
              className="social-comments-more-btn"
              onClick={() => setShowAllComments(true)}
            >
              View {hiddenCount} earlier {hiddenCount === 1 ? 'comment' : 'comments'}
            </button>
          ) : null}

          {visibleComments.length ? (
            <div className="social-comment-list">
              {visibleComments.map((c) => {
                const isAuthor =
                  Boolean(currentEmailLower) &&
                  String(c.authorEmail || '').trim().toLowerCase() === currentEmailLower;
                const canRemove = isAuthor || canDelete;
                return (
                  <div key={c.id} className="social-comment-item">
                    <span className="social-comment-avatar" aria-hidden="true">
                      {getUserInitials(c.authorName)}
                    </span>
                    <div className="social-comment-content">
                      <div className="social-comment-meta">
                        <span className="social-comment-author">{c.authorName}</span>
                        {c.authorDepartment ? (
                          <span className="social-comment-dept">{c.authorDepartment}</span>
                        ) : null}
                        <span className="social-comment-time">{c.createdAt}</span>
                        {canRemove ? (
                          <button
                            type="button"
                            className="social-comment-del-btn"
                            title="Delete comment"
                            aria-label="Delete comment"
                            onClick={() => deletePostComment(c.id)}
                          >
                            <Icon name="Trash2" size={12} />
                          </button>
                        ) : null}
                      </div>
                      <p className="social-comment-text">{c.content}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="social-comments-empty">No comments yet. Be the first student to share a question or reply.</p>
          )}

          {isAuthenticated && currentUser ? (
            <form className="social-comment-form" onSubmit={handleCommentSubmit}>
              <span className="social-comment-avatar social-comment-avatar--self" aria-hidden="true">
                {getUserInitials(currentUser.name)}
              </span>
              <input
                type="text"
                className="input social-comment-input"
                value={commentText}
                onChange={(e) => {
                  setCommentText(e.target.value);
                  if (commentError) setCommentError('');
                }}
                placeholder={`Write a comment as ${currentUser.name}...`}
                aria-label="Write a comment on this post"
                maxLength={500}
              />
              <button type="submit" className="btn btn-gold btn-xs social-comment-submit">
                <Icon name="Send" size={13} />
                <span>Comment</span>
              </button>
            </form>
          ) : (
            <div className="social-comment-signin-row">
              <span>Sign in as a DBU student to comment on this post.</span>
              <Link to={authNextUrl} className="inline-gold-link">
                <span>Sign In</span>
                <Icon name="ArrowRight" size={13} />
              </Link>
            </div>
          )}

          {commentError ? (
            <p className="text-crimson" style={{ fontSize: '0.8125rem', margin: 0 }}>
              {commentError}
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
