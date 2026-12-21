import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { EventHubData } from '../../services/catalogStore.js';
import { UNIVERSITY_ORGANIZATION_GROUPS } from '../../services/catalogStore.js';
import { ROUTES } from '../../config/routes.js';
import { getUserInitials } from '../../services/apiClient.js';
import { mountUserButton } from '../../services/clerkAuth.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import BrandMark from '../common/BrandMark.jsx';
import CustomSelect from '../common/CustomSelect.jsx';
import Icon from '../common/Icon.jsx';

export default function Navbar({ activeKey = '' }) {
  const { currentUser, isAuthenticated, clerkState, signOut } = useEventHub();
  const location = useLocation();
  const navigate = useNavigate();

  const urlParams = new URLSearchParams(location.search || '');
  const [searchQuery, setSearchQuery] = useState(urlParams.get('search') || urlParams.get('q') || '');
  const [selectedCampus, setSelectedCampus] = useState(urlParams.get('campus') || urlParams.get('location') || 'All');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobilePostsOpen, setMobilePostsOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState('');
  const [searchBarOpen, setSearchBarOpen] = useState(false);

  const closeTimerRef = useRef(null);
  const clerkSlotRef = useRef(null);
  const mobileTopClerkRef = useRef(null);
  const mobileDrawerClerkRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const p = new URLSearchParams(location.search || '');
    setSearchQuery(p.get('search') || p.get('q') || '');
    setSelectedCampus(p.get('campus') || p.get('location') || 'All');
    setMobileOpen(false);
    setMobilePostsOpen(false);
    setOpenDropdown('');
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (clerkState.enabled && clerkState.user) {
      if (clerkSlotRef.current) mountUserButton(clerkSlotRef.current);
      if (mobileTopClerkRef.current) mountUserButton(mobileTopClerkRef.current);
      if (mobileDrawerClerkRef.current) mountUserButton(mobileDrawerClerkRef.current);
    }
  }, [clerkState.enabled, clerkState.user]);

  useEffect(() => {
    if (searchBarOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchBarOpen]);

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  const categories = Array.isArray(EventHubData.EVENT_CATEGORIES) ? EventHubData.EVENT_CATEGORIES : [];
  const campuses = Array.isArray(EventHubData.CAMPUSES)
    ? EventHubData.CAMPUSES
    : ['Main Campus', 'Asrat Weldeyes Campus', 'Mehalmeda Campus'];

  const portalHref = !currentUser
    ? ROUTES.auth
    : currentUser.role === 'admin'
      ? ROUTES.admin
      : currentUser.role === 'organizer' || currentUser.role === 'vendor'
        ? ROUTES.organizer
        : ROUTES.student;

  const createHref = isAuthenticated
    ? ROUTES.createEvent
    : `${ROUTES.auth}?next=${encodeURIComponent(ROUTES.createEvent)}`;

  const ticketsHref = isAuthenticated
    ? ROUTES.tickets
    : `${ROUTES.auth}?next=${encodeURIComponent(ROUTES.tickets)}`;

  const initials = currentUser ? getUserInitials(currentUser.name) : '';

  const campusOptions = [
    { value: 'All', label: 'All Campus' },
    ...campuses.map((c) => ({ value: c, label: c })),
  ];

  const submitNavSearch = (query, campus) => {
    const qs = new URLSearchParams();
    if (query.trim()) qs.set('search', query.trim());
    if (campus && campus !== 'All') qs.set('campus', campus);
    const qStr = qs.toString();
    navigate(qStr ? `${ROUTES.events}?${qStr}` : ROUTES.events);
    setSearchBarOpen(false);
  };

  const handleNavCampusChange = (campus) => {
    setSelectedCampus(campus);
    const qs = new URLSearchParams(location.search || '');
    qs.delete('location');
    if (campus && campus !== 'All') qs.set('campus', campus);
    else qs.delete('campus');
    const qStr = qs.toString();
    const onFilterablePage =
      location.pathname === '/' ||
      location.pathname === ROUTES.events ||
      location.pathname === ROUTES.posts ||
      location.pathname === '/organizers' ||
      location.pathname === '/organizer';
    const targetPath = onFilterablePage ? location.pathname : ROUTES.events;
    navigate(qStr ? `${targetPath}?${qStr}` : targetPath);
  };

  const showDropdown = (dropdown) => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpenDropdown(dropdown);
  };

  const scheduleCloseDropdown = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setOpenDropdown('');
    }, 120);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate(ROUTES.auth);
  };

  return (
    <header className="navbar navbar-unicef">
      {/* Tier 1: Top slim utility bar (Campus selector, right-aligned) */}
      <div className="unicef-utility-bar">
        <div className="navbar-org-inner unicef-utility-inner">
          <div className="unicef-utility-campus">
            <Icon name="Globe" size={14} />
            <CustomSelect
              id="nav-location-select"
              value={selectedCampus}
              onChange={handleNavCampusChange}
              options={campusOptions}
              ariaLabel="Campus filter"
              isNavLocation
            />
          </div>
        </div>
      </div>

      {/* Tier 2: Vibrant UNICEF Blue identity band */}
      <div className="unicef-brand-band">
        <div className="navbar-org-inner unicef-brand-inner">
          <div className="unicef-brand-cluster">
            <BrandMark extraClass="unicef-brand-mark" />
          </div>

          <div className="unicef-brand-actions">
            <Link to="/organizers" className="unicef-top-btn-outline unicef-desktop-only">
              Organizers
            </Link>
            <Link to={createHref} className="unicef-top-btn-white unicef-desktop-only">
              Create Events
            </Link>

            {clerkState.enabled && clerkState.user ? (
              <span className="mob-top-clerk-btn unicef-mobile-profile-btn" ref={mobileTopClerkRef} />
            ) : isAuthenticated && currentUser ? (
              <Link
                to={portalHref}
                className="mob-top-profile-btn unicef-mobile-profile-btn"
                aria-label={`Open account (${currentUser.name})`}
                title={currentUser.name}
              >
                <span className="mob-top-avatar">{initials}</span>
              </Link>
            ) : null}

            <button
              type="button"
              id="mobile-menu-toggle"
              className="mobile-menu-btn unicef-mobile-menu-btn"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              <Icon name={mobileOpen ? 'X' : 'Menu'} size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Tier 3: Clean white main navigation row */}
      <div className="unicef-nav-band">
        <div className="navbar-org-inner unicef-nav-inner">
          <nav aria-label="Main organizational navigation" className="unicef-nav-links">
            <div
              className={`nav-dropdown-wrap nav-find-wrap ${openDropdown === 'events' ? 'is-open' : ''}`}
              id="nav-find-wrap"
              onMouseEnter={() => showDropdown('events')}
              onMouseLeave={scheduleCloseDropdown}
              onFocus={() => showDropdown('events')}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) scheduleCloseDropdown();
              }}
            >
              <Link
                to={ROUTES.events}
                id="nav-find-trigger"
                className={`unicef-nav-link nav-find-trigger ${activeKey === 'events' || activeKey === 'categories' ? 'active' : ''}`}
                aria-haspopup="true"
                aria-expanded={openDropdown === 'events'}
              >
                <span>Find Events</span>
                <span className="nav-org-chev" aria-hidden="true">
                  <Icon name="ChevronDown" size={14} />
                </span>
              </Link>
              <div className="nav-cat-dropdown" id="nav-cat-dropdown" role="region" aria-label="Campus event categories">
                <div className="nav-cat-grid">
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`${ROUTES.events}?category=${encodeURIComponent(cat.name)}`}
                      className="nav-cat-item"
                      onClick={() => setOpenDropdown('')}
                    >
                      <span className="nav-cat-ico" aria-hidden="true">
                        <Icon name={cat.icon || 'Compass'} size={16} />
                      </span>
                      <span className="nav-cat-label">{cat.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={`nav-dropdown-wrap nav-posts-wrap ${openDropdown === 'posts' ? 'is-open' : ''}`}
              id="nav-posts-wrap"
              onMouseEnter={() => showDropdown('posts')}
              onMouseLeave={scheduleCloseDropdown}
              onFocus={() => showDropdown('posts')}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) scheduleCloseDropdown();
              }}
            >
              <Link
                to={ROUTES.posts}
                id="nav-posts-trigger"
                className={`unicef-nav-link nav-posts-trigger ${activeKey === 'posts' ? 'active' : ''}`}
                aria-haspopup="true"
                aria-expanded={openDropdown === 'posts'}
              >
                <span>Posts</span>
                <span className="nav-org-chev" aria-hidden="true">
                  <Icon name="ChevronDown" size={14} />
                </span>
              </Link>
              <div
                className="nav-posts-dropdown"
                id="nav-posts-dropdown"
                role="region"
                aria-label="Posts by organization"
              >
                <div className="nav-posts-dropdown-scroll">
                  <div className="nav-organizations-groups">
                    <Link
                      to={ROUTES.posts}
                      className="nav-organizations-item nav-posts-all-item"
                      onClick={() => setOpenDropdown('')}
                    >
                      All Posts
                    </Link>
                    {UNIVERSITY_ORGANIZATION_GROUPS.map((group) => (
                      <section key={group.id} className="nav-organizations-group" aria-label={group.name}>
                        <h2 className="nav-organizations-heading">{group.name}</h2>
                        {group.organizations.map((organization) => (
                          <Link
                            key={organization.id}
                            to={ROUTES.vendorProfile(organization.name)}
                            className="nav-organizations-item"
                            onClick={() => setOpenDropdown('')}
                          >
                            <span className="nav-organizations-label">{organization.name}</span>
                          </Link>
                        ))}
                      </section>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <Link to={ticketsHref} className={`unicef-nav-link ${activeKey === 'tickets' ? 'active' : ''}`}>
              Find my tickets
            </Link>

            <Link to={`${ROUTES.home}#why-eventhub`} className={`unicef-nav-link ${activeKey === 'about' ? 'active' : ''}`}>
              About
            </Link>

            <Link to={`${ROUTES.home}#testimonials`} className={`unicef-nav-link ${activeKey === 'testimonials' ? 'active' : ''}`}>
              Testimonials
            </Link>

            <span id="nav-clerk-slot" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              {clerkState.enabled && clerkState.user ? (
                <>
                  <Link to={portalHref} className="unicef-nav-cta">
                    Dashboard
                  </Link>
                  <span className="nav-clerk-user-btn" ref={clerkSlotRef}></span>
                </>
              ) : isAuthenticated ? (
                <>
                  <Link to={portalHref} className="unicef-nav-cta">
                    Dashboard
                  </Link>
                  <button type="button" id="nav-signout-btn" className="unicef-nav-link" onClick={handleSignOut}>
                    Sign Out
                  </button>
                </>
              ) : (
                <Link to={ROUTES.auth} className={`unicef-nav-cta ${activeKey === 'auth' ? 'active' : ''}`}>
                  Sign In
                </Link>
              )}
            </span>

            <button
              type="button"
              id="unicef-search-toggle"
              className={`unicef-nav-search-btn ${searchBarOpen ? 'is-open' : ''}`}
              aria-label={searchBarOpen ? 'Close search bar' : 'Search campus events'}
              aria-expanded={searchBarOpen}
              onClick={() => setSearchBarOpen((prev) => !prev)}
            >
              <Icon name={searchBarOpen ? 'X' : 'Search'} size={17} />
            </button>
          </nav>
        </div>
      </div>

      {/* Expandable Search Bar Row */}
      {searchBarOpen ? (
        <div className="unicef-search-drawer">
          <div className="navbar-org-inner">
            <form
              id="nav-search-form"
              className="unicef-search-form"
              role="search"
              aria-label="Search campus events and campuses"
              onSubmit={(e) => {
                e.preventDefault();
                submitNavSearch(searchQuery, selectedCampus);
              }}
            >
              <div className="search-wrap" style={{ maxWidth: 'none', flex: 1 }}>
                <span className="search-icon">
                  <Icon name="Search" size={16} />
                </span>
                <input
                  ref={searchInputRef}
                  id="nav-search-input"
                  type="search"
                  className="input input-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events, clubs, or DBU halls..."
                  aria-label="Search events"
                />
              </div>
              <button type="submit" className="btn btn-gold btn-sm">
                Search
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Mobile Drawer */}
      <div id="mobile-drawer" className={`mobile-drawer ${mobileOpen ? 'open' : ''}`}>
        <form
          id="mobile-nav-search-form"
          className="mobile-nav-search-form"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            submitNavSearch(searchQuery, selectedCampus);
            setMobileOpen(false);
          }}
        >
          <input
            id="mobile-nav-search-input"
            type="search"
            className="input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search campus events..."
            aria-label="Search campus events"
          />
          <button type="submit" className="btn btn-gold btn-sm">
            Search
          </button>
        </form>

        <nav aria-label="Mobile navigation" className="mobile-drawer-nav">
          {isAuthenticated && currentUser ? (
            <div className="mob-drawer-user-card">
              {clerkState.enabled && clerkState.user ? (
                <span className="mob-drawer-clerk-btn" ref={mobileDrawerClerkRef} />
              ) : (
                <span className="dash-user-avatar" aria-hidden="true">
                  {initials}
                </span>
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <p
                  style={{
                    fontSize: '0.9375rem',
                    fontWeight: 600,
                    color: 'var(--ink)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {currentUser.name}
                </p>
                <p
                  className="text-muted"
                  style={{
                    fontSize: '0.75rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {currentUser.email}
                </p>
              </div>
            </div>
          ) : null}

          <Link to={ROUTES.home} className="mobile-drawer-link">
            Home
          </Link>
          <Link to={ROUTES.events} className="mobile-drawer-link">
            Find Events
          </Link>
          <button
            type="button"
            className="mobile-drawer-link mobile-organization-toggle"
            aria-expanded={mobilePostsOpen}
            onClick={() => setMobilePostsOpen((open) => !open)}
          >
            <span>Posts</span>
            <Icon name="ChevronDown" size={15} />
          </button>
          {mobilePostsOpen ? (
            <div className="mobile-organization-groups">
              <Link
                to={ROUTES.posts}
                className="mobile-organization-item mobile-posts-all-item"
                onClick={() => {
                  setMobilePostsOpen(false);
                  setMobileOpen(false);
                }}
              >
                All Posts
              </Link>
              {UNIVERSITY_ORGANIZATION_GROUPS.map((group) => (
                <section key={group.id} className="mobile-organization-group" aria-label={group.name}>
                  <h2>{group.name}</h2>
                  {group.organizations.map((organization) => (
                    <Link
                      key={organization.id}
                      to={ROUTES.vendorProfile(organization.name)}
                      className="mobile-organization-item"
                      onClick={() => {
                        setMobilePostsOpen(false);
                        setMobileOpen(false);
                      }}
                    >
                      {organization.name}
                    </Link>
                  ))}
                </section>
              ))}
            </div>
          ) : null}
          <Link to="/organizers" className="mobile-drawer-link">
            Organizers
          </Link>
          <Link to={createHref} className="mobile-drawer-link">
            Create Events
          </Link>
          <Link to={ticketsHref} className="mobile-drawer-link">
            Find my tickets
          </Link>
          <Link to={`${ROUTES.home}#why-eventhub`} className="mobile-drawer-link">
            About
          </Link>
          <Link to={`${ROUTES.home}#testimonials`} className="mobile-drawer-link">
            Testimonials
          </Link>
          <Link to={`${ROUTES.home}#categories`} className="mobile-drawer-link">
            Browse Categories
          </Link>
          <div className="mobile-drawer-divider"></div>

          {isAuthenticated && currentUser ? (
            <>
              {currentUser.role === 'admin' ? (
                <>
                  <Link to={ROUTES.admin} className="mobile-drawer-link">
                    Admin Governance
                  </Link>
                  <Link to={ROUTES.organizer} className="mobile-drawer-link">
                    Vendor Portal
                  </Link>
                  <Link to={ROUTES.student} className="mobile-drawer-link">
                    Student Portal
                  </Link>
                </>
              ) : currentUser.role === 'organizer' || currentUser.role === 'vendor' ? (
                <>
                  <Link to={ROUTES.organizer} className="mobile-drawer-link">
                    Vendor Dashboard
                  </Link>
                  <Link to={ROUTES.createEvent} className="mobile-drawer-link">
                    Create Event
                  </Link>
                  <Link to={ROUTES.scanner} className="mobile-drawer-link">
                    QR Door Scanner
                  </Link>
                </>
              ) : (
                <>
                  <Link to={ROUTES.student} className="mobile-drawer-link">
                    Student Dashboard
                  </Link>
                  <Link to={ROUTES.tickets} className="mobile-drawer-link">
                    My QR Tickets
                  </Link>
                  <Link to={ROUTES.certificates} className="mobile-drawer-link">
                    My Certificates
                  </Link>
                </>
              )}
              {!(clerkState.enabled && clerkState.user) ? (
                <div style={{ paddingTop: '0.75rem' }}>
                  <button
                    type="button"
                    id="mobile-drawer-signout"
                    className="btn btn-outline btn-full"
                    onClick={handleSignOut}
                  >
                    Sign Out
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div style={{ paddingTop: '0.75rem' }}>
              <Link to={ROUTES.auth} className="btn btn-gold btn-full">
                Sign In
              </Link>
            </div>
          )}

        </nav>
      </div>
    </header>
  );
}
