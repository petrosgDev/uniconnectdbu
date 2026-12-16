import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../config/routes.js';
import { getUserInitials } from '../../services/apiClient.js';
import { mountUserButton } from '../../services/clerkAuth.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import BrandMark from '../common/BrandMark.jsx';
import Icon from '../common/Icon.jsx';

function shortBottomLabel(label) {
  const map = {
    'Event Studio': 'Studio',
    'Create Event': 'Create',
    'Manage Events': 'Manage',
    'QR Scanner': 'Scanner',
    'Home Feed': 'Home',
    'My QR Passes': 'QR Pass',
    'My Tickets': 'Tickets',
    'Discover Events': 'Discover',
    'Explore Events': 'Explore',
    'My Profile': 'Profile',
    'Organization Profile': 'Profile',
    Notifications: 'Alerts',
    'All Events': 'Events',
  };
  if (map[label]) return map[label];
  const words = String(label || '').trim().split(/\s+/);
  return words[0] === 'My' && words[1] ? words[1] : words[0] || label;
}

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
  const activeRailRef = useRef(null);
  const desktopClerkRef = useRef(null);
  const mobileClerkRef = useRef(null);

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
    if (activeRailRef.current && typeof activeRailRef.current.scrollIntoView === 'function') {
      requestAnimationFrame(() => {
        activeRailRef.current?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
      });
    }
  }, [navItems]);

  useEffect(() => {
    if (clerkState.enabled && clerkState.user) {
      if (desktopClerkRef.current) mountUserButton(desktopClerkRef.current);
      if (mobileClerkRef.current) mountUserButton(mobileClerkRef.current);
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
          <button
            type="button"
            className="dash-account-user-btn"
            onClick={() => handleOpenProfile(isMobile)}
            title="Open My Profile"
          >
            <span className="dash-user-avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="dash-account-meta">
              <span className="dash-account-name">{user.name}</span>
              <span className="dash-account-dept">{displayEmail}</span>
            </span>
          </button>
          <span className="dash-clerk-btn" ref={isMobile ? mobileClerkRef : desktopClerkRef}></span>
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
                <Icon name="PanelLeft" size={18} />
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
              <button
                type="button"
                className="dash-top-profile-btn"
                aria-label={`Profile (${user.name})`}
                title="My Profile"
                onClick={() => handleOpenProfile(false)}
              >
                <span className="mob-top-avatar">{initials}</span>
              </button>
              {headerAction}
            </div>
          </header>

          <main className="dash-content">
            <div className="dash-inner">{children}</div>
          </main>

          <nav aria-label={`${portalTitle} mobile navigation`} className="dash-mobile-top-rail">
            <div className="dash-mobile-top-track">
              {navItems.map((item) => {
                const shortLbl = shortBottomLabel(item.label);
                const showBadge =
                  item.badge !== undefined &&
                  item.badge !== null &&
                  item.badge !== '' &&
                  Number(item.badge) > 0;
                const cls = `dash-rail-pill ${item.active ? 'active' : ''}`;
                const inner = (
                  <>
                    <Icon name={item.icon} size={18} />
                    <span className="dash-rail-lbl">{shortLbl}</span>
                    {showBadge ? <span className="dash-rail-badge">{String(item.badge)}</span> : null}
                  </>
                );
                if (item.href) {
                  return (
                    <Link
                      key={item.label}
                      ref={item.active ? activeRailRef : undefined}
                      to={item.href}
                      className={cls}
                      aria-label={item.label}
                      aria-current={item.active ? 'page' : undefined}
                    >
                      {inner}
                    </Link>
                  );
                }
                return (
                  <button
                    key={item.section || item.label}
                    ref={item.active ? activeRailRef : undefined}
                    type="button"
                    data-nav-section={item.section}
                    className={cls}
                    aria-label={item.label}
                    aria-current={item.active ? 'page' : undefined}
                    onClick={() => handleNavClick(item, false)}
                  >
                    {inner}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}

