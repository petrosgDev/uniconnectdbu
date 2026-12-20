import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES, slugifyVendor } from '../../config/routes.js';
import { getUserInitials, normalizeImagePath } from '../../services/apiClient.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import Icon from '../common/Icon.jsx';
import ConfirmModal from '../common/ConfirmModal.jsx';

export default function SocialPostCard({
  post,
  onToggleLike,
  onDelete,
  canDelete = false,
  verified = true,
  defaultCommentsOpen = true,
  hideActions = false,
}) {
  const {
    currentUser,
    isAuthenticated,
    addPostComment,
    deletePostComment,
    toggleFavorite,
    toggleFollowVendor,
    toggleLikeVendorPost,
    state,
  } = useEventHub();
  const navigate = useNavigate();
  const location = useLocation();
  const vendorSlug = post ? post.vendorSlug || slugifyVendor(post.organizationName) : '';
  const isFavPost = isAuthenticated && (state.favorites?.posts || []).includes(post?.id);
  const isFollowing =
    isAuthenticated && Boolean(vendorSlug) && Array.isArray(state.followedVendors) && state.followedVendors.includes(vendorSlug);
  const likedIds = Array.isArray(state.likedPostIds) ? state.likedPostIds : [];
  const isLiked = isAuthenticated && (Boolean(post?.isLiked) || likedIds.includes(post?.id));
  const [commentsOpen, setCommentsOpen] = useState(defaultCommentsOpen);
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [showAllComments, setShowAllComments] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  if (!post) return null;
  const profileUrl = ROUTES.vendorProfile(vendorSlug || post.organizationName);
  const comments = Array.isArray(post.comments) ? post.comments : [];
  const commentsCount = post.commentsCount ?? comments.length;
  const visibleComments = showAllComments ? comments : comments.slice(-3);
  const hiddenCount = Math.max(0, comments.length - visibleComments.length);
  const authNextUrl = `${ROUTES.auth}?next=${encodeURIComponent(location.pathname + (location.search || ''))}`;
  const currentEmailLower = (currentUser?.email || '').trim().toLowerCase();

  const requireAuth = () => {
    if (!isAuthenticated) {
      navigate(authNextUrl);
      return false;
    }
    return true;
  };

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

  const baseLikes = Number(post.likesCount ?? 0);
  const likesTotal = post.likesDisplay ?? baseLikes + (isLiked ? 1 : 0);
  const repostsTotal = post.repostsCount || 6;

  return (
    <article className="social-post-card" style={{ background: 'var(--card)', borderRadius: 'var(--radius-lg)', padding: '1rem 1rem 0.5rem 1rem', marginBottom: '1rem' }}>
      {/* LinkedIn Style Header */}
      <div className="social-post-head" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
        <Link to={profileUrl} className="social-post-author" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', textDecoration: 'none', minWidth: 0, flex: 1 }}>
          <img
            src={normalizeImagePath(post.avatar)}
            alt={post.organizationName}
            className="social-post-avatar"
            style={{ width: '3rem', height: '3rem', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
            referrerPolicy="no-referrer"
          />
          <div style={{ minWidth: 0 }}>
            <div className="social-post-author-line" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
              <span className="social-post-author-name" style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--ink)' }}>
                {post.organizationName}
              </span>
              {verified ? <Icon name="CheckCircle2" size={14} className="text-blue" /> : null}
              <span className="text-muted" style={{ fontSize: '0.8rem' }}>· 3rd+</span>
            </div>
            <p className="text-muted" style={{ fontSize: '0.8125rem', margin: '0.1rem 0 0 0', lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {post.handle ? `${post.handle} · ` : ''}Debre Birhan University Campus
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.15rem' }}>
              <span className="social-post-time" style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{post.createdAt}</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>·</span>
              <Icon name="Globe" size={12} className="text-muted" />
            </div>
          </div>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            style={{ borderRadius: '9999px', fontWeight: 600, padding: '0.3rem 0.8rem', fontSize: '0.8125rem' }}
            onClick={() => {
              if (!requireAuth()) return;
              if (vendorSlug) toggleFollowVendor(vendorSlug);
            }}
          >
            {isFollowing ? 'Following' : '+ Follow'}
          </button>
        </div>
      </div>

      {/* Body */}
      {post.content ? (
        <p className="social-post-body" style={{ fontSize: '0.9375rem', lineHeight: 1.55, color: 'var(--ink)', marginBottom: '0.875rem' }}>
          {post.content}
        </p>
      ) : null}

      {/* Media Attachment */}
      {post.imageUrl ? (
        <div className="social-post-media" style={{ margin: '0 -1rem 0.875rem -1rem', overflow: 'hidden', background: '#000' }}>
          <img
            src={normalizeImagePath(post.imageUrl)}
            alt={`${post.organizationName} post attachment`}
            style={{ width: '100%', maxHeight: '32rem', objectFit: 'cover', display: 'block' }}
            referrerPolicy="no-referrer"
            loading="lazy"
          />
        </div>
      ) : null}

      {/* Linked Event Card */}
      {post.eventId && post.eventTitle ? (
        <Link to={ROUTES.eventDetails(post.eventId)} className="social-post-linked-evt" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--surface)', textDecoration: 'none', marginBottom: '0.875rem', border: '1px solid var(--hairline)' }}>
          <span className="social-post-linked-ico" style={{ width: '2.5rem', height: '2.5rem', borderRadius: 'var(--radius-sm)', background: 'var(--card)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--gold)' }}>
            <Icon name="Calendar" size={18} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <p className="social-post-linked-kicker" style={{ fontSize: '0.75rem', color: 'var(--gold)', fontWeight: 600 }}>Featured Event</p>
            <p className="social-post-linked-title" style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{post.eventTitle}</p>
          </div>
          <span className="inline-gold-link" style={{ fontSize: '0.8125rem', fontWeight: 600 }}>
            <span>View</span>
            <Icon name="ArrowRight" size={13} />
          </span>
        </Link>
      ) : null}

      {/* LinkedIn Reactions & Counts Summary Bar + Action Buttons */}
      {!hideActions ? (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.35rem 0.25rem 0.5rem 0.25rem', fontSize: '0.8125rem', color: 'var(--muted)', borderBottom: '1px solid var(--hairline)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ display: 'inline-flex', fontSize: '0.85rem' }}>👍 👏 ❤️</span>
              <span style={{ fontWeight: 600, color: 'var(--ink-soft)' }}>{likesTotal}</span>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <span>{commentsCount} comments</span>
              <span>{repostsTotal} reposts</span>
            </div>
          </div>

          <div className="social-post-actions" style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', padding: '0.25rem 0' }}>
            <button
              type="button"
              className={`social-like-btn ${isLiked ? 'is-liked' : ''}`}
              aria-pressed={isLiked}
              onClick={() => {
                if (!requireAuth()) return;
                if (onToggleLike) onToggleLike(post.id);
                else toggleLikeVendorPost(post.id);
              }}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem 0.75rem', fontWeight: 600, fontSize: '0.875rem', color: isLiked ? 'var(--gold)' : 'var(--muted)', borderRadius: 'var(--radius-sm)' }}
            >
              <Icon name="ThumbsUp" size={17} />
              <span>Like</span>
            </button>

            <button
              type="button"
              className={`social-comment-btn ${commentsOpen ? 'is-active' : ''}`}
              aria-expanded={commentsOpen}
              onClick={() => {
                if (!requireAuth()) return;
                setCommentsOpen((prev) => !prev);
              }}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem 0.75rem', fontWeight: 600, fontSize: '0.875rem', color: 'var(--muted)', borderRadius: 'var(--radius-sm)' }}
            >
              <Icon name="MessageSquare" size={17} />
              <span>Comment</span>
            </button>

            <button
              type="button"
              className="social-send-btn"
              onClick={() => {
                if (!requireAuth()) return;
                alert('Post link copied to clipboard!');
              }}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem 0.75rem', fontWeight: 600, fontSize: '0.875rem', color: 'var(--muted)', borderRadius: 'var(--radius-sm)' }}
            >
              <Icon name="Send" size={17} />
              <span>Send</span>
            </button>

            <button
              type="button"
              className="social-fav-btn"
              onClick={() => {
                if (!requireAuth()) return;
                toggleFavorite('posts', post.id);
              }}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem 0.75rem', fontWeight: 600, fontSize: '0.875rem', color: isFavPost ? 'var(--gold)' : 'var(--muted)', borderRadius: 'var(--radius-sm)' }}
              title={isFavPost ? 'Remove from favorites' : 'Save to favorites'}
            >
              <Icon name="Heart" size={17} fill={isFavPost ? 'currentColor' : 'none'} />
              <span>{isFavPost ? 'Saved' : 'Favorite'}</span>
            </button>

            {canDelete && onDelete ? (
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() =>
                  setConfirmAction({
                    title: 'Delete Post',
                    message: 'Are you sure you want to delete this post from your feed?',
                    confirmLabel: 'Delete Post',
                    onConfirm: async () => {
                      await onDelete(post.id);
                    },
                  })
                }
                style={{ borderRadius: 'var(--radius-sm)' }}
              >
                <Icon name="Trash2" size={13} />
                <span>Delete</span>
              </button>
            ) : null}
          </div>
        </>
      ) : null}

      {/* Comments Section */}
      {!hideActions && commentsOpen ? (
        <div className="social-comments-box" style={{ marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid var(--hairline)' }}>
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
                            onClick={() =>
                              setConfirmAction({
                                title: 'Delete Comment',
                                message: 'Are you sure you want to delete this comment?',
                                confirmLabel: 'Delete Comment',
                                onConfirm: async () => {
                                  await deletePostComment(c.id);
                                },
                              })
                            }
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
            <form className="social-comment-form" onSubmit={handleCommentSubmit} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.75rem' }}>
              <span className="social-comment-avatar social-comment-avatar--self" aria-hidden="true" style={{ flexShrink: 0 }}>
                {getUserInitials(currentUser.name)}
              </span>
              <input
                type="text"
                className="input social-comment-input"
                style={{ flex: 1 }}
                value={commentText}
                onChange={(e) => {
                  setCommentText(e.target.value);
                  if (commentError) setCommentError('');
                }}
                placeholder={`Add a comment as ${currentUser.name}...`}
                aria-label="Write a comment on this post"
                maxLength={500}
              />
              {commentText.trim() ? (
                <button type="submit" className="btn btn-gold btn-xs social-comment-submit" style={{ flexShrink: 0 }}>
                  <Icon name="Send" size={13} />
                  <span>Post</span>
                </button>
              ) : null}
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
            <p className="text-crimson" style={{ fontSize: '0.8125rem', margin: '0.5rem 0 0 0' }}>
              {commentError}
            </p>
          ) : null}
        </div>
      ) : null}

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (confirmAction?.onConfirm) await confirmAction.onConfirm();
          setConfirmAction(null);
        }}
      />
    </article>
  );
}
