import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../config/routes.js';
import { getUserInitials } from '../../services/apiClient.js';
import { mountUserButton } from '../../services/clerkAuth.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import BrandMark from '../common/BrandMark.jsx';
import Icon from '../common/Icon.jsx';

export default function DashboardLayout({
  portalTitle,
  portalArea,
  portalIcon,
  navItems = [],
  onSectionChange,
  unreadCount,
  headerAction = null,
  children,
}) {
  const { state, currentUser, clerkState } = useEventHub();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const desktopClerkRef = useRef(null);
  const mobileClerkRef = useRef(null);
  const topbarClerkRef = useRef(null);

  const user = currentUser || { name: 'DBU User', email: '', role: 'student' };
  const resolvedPortalIcon =
    portalIcon ||
    (portalArea === 'admin' ? 'Shield' : portalArea === 'organizer' ? 'Building2' : 'Compass');

  const computedUnread =
    typeof unreadCount === 'number'
      ? unreadCount
      : (state.studentNotifications || []).filter((n) => !n.read).length +
        (state.vendorAnnouncements || []).filter((a) => !a.read).length;

  const profileHref =
    portalArea === 'admin'
      ? `${ROUTES.admin}?section=profile`
      : portalArea === 'organizer'
        ? `${ROUTES.organizer}?section=profile`
        : ROUTES.studentSection('profile');

  const bellHref =
    portalArea === 'student'
      ? ROUTES.studentSection('notifications')
      : portalArea === 'admin'
        ? `${ROUTES.admin}?section=events`
        : `${ROUTES.organizer}?section=manage-events`;

  const initials = getUserInitials(user.name);
  const displayEmail = user.email || `${portalArea}@dbu.edu.et`;

  useEffect(() => {
    if (clerkState.enabled && clerkState.user) {
      if (desktopClerkRef.current) mountUserButton(desktopClerkRef.current);
      if (mobileClerkRef.current) mountUserButton(mobileClerkRef.current);
      if (topbarClerkRef.current) mountUserButton(topbarClerkRef.current);
    }
  }, [clerkState.enabled, clerkState.user]);

  const handleNavClick = (item, closeDrawer = false) => {
    if (closeDrawer) setMobileOpen(false);
    if (item.section && onSectionChange) {
      onSectionChange(item.section);
    }
  };

  const handleOpenProfile = (closeDrawer = false) => {
    if (closeDrawer) setMobileOpen(false);
    if (typeof onSectionChange === 'function') {
      onSectionChange('profile');
    } else {
      navigate(profileHref);
    }
  };

  const renderSidebarInner = (isMobile) => (
    <>
      <div className="dash-sidebar-top">
        <div className="dash-brand-bar">
          <BrandMark extraClass="dash-brand" />
          {isMobile ? (
            <button
              type="button"
              className="dash-close-btn"
              aria-label="Close sidebar"
              onClick={() => setMobileOpen(false)}
            >
              <Icon name="X" size={20} />
            </button>
          ) : null}
        </div>
        <div className="dash-nav-group">
          <p className="dash-nav-label">
            <span className="dash-nav-label-icon" aria-hidden="true">
              <Icon name={resolvedPortalIcon} size={14} />
            </span>
            <span>{portalTitle}</span>
          </p>
          <nav aria-label={`${portalTitle} navigation`} className="dash-nav-list">
            {navItems.map((item) => {
              const showBadge =
                item.badge !== undefined &&
                item.badge !== null &&
                item.badge !== '' &&
                Number(item.badge) > 0;
              const itemCls = `dash-nav-item ${item.active ? 'active' : ''}`;
              const rightMeta = showBadge ? <span className="dash-nav-badge">{String(item.badge)}</span> : null;

              const content = (
                <>
                  <span className="dash-nav-item-main">
                    <Icon name={item.icon} size={17} />
                    <span>{item.label}</span>
                  </span>
                  {rightMeta}
                </>
              );

              if (item.href) {
                return (
                  <Link
                    key={item.label}
                    to={item.href}
                    className={itemCls}
                    onClick={() => isMobile && setMobileOpen(false)}
                  >
                    {content}
                  </Link>
                );
              }
              return (
                <button
                  key={item.section || item.label}
                  type="button"
                  data-nav-section={item.section}
                  className={itemCls}
                  onClick={() => handleNavClick(item, isMobile)}
                >
                  {content}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="dash-account-footer">
        <div className="dash-account-user-wrap">
          {clerkState.enabled && clerkState.user ? (
            <span className="dash-clerk-btn" ref={isMobile ? mobileClerkRef : desktopClerkRef}></span>
          ) : null}
          <button
            type="button"
            className="dash-account-user-btn"
            onClick={() => handleOpenProfile(isMobile)}
            title="Open My Profile"
          >
            {!(clerkState.enabled && clerkState.user) ? (
              <span className="dash-user-avatar" aria-hidden="true">
                {initials}
              </span>
            ) : null}
            <span className="dash-account-meta">
              <span className="dash-account-name">{user.name}</span>
              <span className="dash-account-dept">{displayEmail}</span>
            </span>
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div id="dashboard-root">
      <div className="dash-layout">
        <aside className="dash-sidebar">
          <div className="dash-sidebar-sticky">{renderSidebarInner(false)}</div>
        </aside>

        <div id="dash-mobile-overlay" className={`dash-sidebar-mobile ${mobileOpen ? 'open' : ''}`}>
          <div className="dash-backdrop" onClick={() => setMobileOpen(false)}></div>
          <aside className="dash-drawer-panel">{renderSidebarInner(true)}</aside>
        </div>

        <div className="dash-main-col">
          <header className="dash-topbar">
            <div className="dash-topbar-left">
              <button
                type="button"
                id="dash-menu-btn"
                className="mobile-menu-btn dash-menu-trigger"
                aria-label="Open menu"
                title="Open menu"
                onClick={() => setMobileOpen(true)}
              >
                <Icon name="SquareMenu" size={20} />
              </button>
              <span className="dash-mobile-portal-title">{portalTitle}</span>
            </div>

            <div className="dash-topbar-right">
              <Link
                to={bellHref}
                className="dash-bell-btn"
                aria-label={`Notifications${portalArea === 'student' && computedUnread > 0 ? ` (${computedUnread} unread)` : ''}`}
                title="Notifications"
              >
                <Icon name="Bell" size={16} />
                {portalArea === 'student' && computedUnread > 0 ? (
                  <span className="dash-bell-count">{computedUnread}</span>
                ) : null}
              </Link>
              {clerkState.enabled && clerkState.user ? (
                <span className="dash-topbar-clerk-btn" ref={topbarClerkRef}></span>
              ) : (
                <button
                  type="button"
                  className="dash-top-profile-btn"
                  aria-label={`Profile (${user.name})`}
                  title="My Profile"
                  onClick={() => handleOpenProfile(false)}
                >
                  <span className="mob-top-avatar">{initials}</span>
                </button>
              )}
              {headerAction}
            </div>
          </header>

          <main className="dash-content">
            <div className="dash-inner">{children}</div>
          </main>

          {navItems.length > 0 ? (
            <nav aria-label={`${portalTitle} mobile navigation`} className="dash-bottom-nav">
              <div className="dash-bottom-nav-track">
                {navItems.map((item) => {
                  const showBadge =
                    item.badge !== undefined &&
                    item.badge !== null &&
                    item.badge !== '' &&
                    Number(item.badge) > 0;
                  const itemCls = `dash-bottom-nav-item ${item.active ? 'active' : ''}`;
                  const inner = (
                    <>
                      <span className="dash-bottom-nav-icon">
                        <Icon name={item.icon} size={20} />
                        {showBadge ? (
                          <span className="dash-bottom-nav-badge">{Number(item.badge) > 99 ? '99+' : String(item.badge)}</span>
                        ) : null}
                      </span>
                      <span className="dash-bottom-nav-label">{item.shortLabel || item.label}</span>
                    </>
                  );

                  if (item.href) {
                    return (
                      <Link key={item.label} to={item.href} className={itemCls}>
                        {inner}
                      </Link>
                    );
                  }
                  return (
                    <button
                      key={item.section || item.label}
                      type="button"
                      data-bottom-nav-section={item.section}
                      className={itemCls}
                      onClick={() => handleNavClick(item, false)}
                    >
                      {inner}
                    </button>
                  );
                })}
              </div>
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  );
}
