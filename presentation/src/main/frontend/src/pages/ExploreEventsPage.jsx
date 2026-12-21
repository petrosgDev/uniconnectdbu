import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { EventHubData } from '../services/catalogStore.js';
import { ROUTES } from '../config/routes.js';
import {
  filterAndSortEvents,
  filterVendorProfiles,
  getAllVendorProfiles,
  normalizeImagePath,
} from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import PublicLayout from '../components/layout/PublicLayout.jsx';
import EventCard from '../components/events/EventCard.jsx';
import CustomSelect from '../components/common/CustomSelect.jsx';
import Icon from '../components/common/Icon.jsx';

const DATE_OPTIONS = [
  { value: 'all', label: 'Any Date' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'this-week', label: 'Next 7 Days' },
  { value: 'this-month', label: 'This Month' },
];

const SORT_OPTIONS = [
  { id: 'newest', label: 'Newest' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'seats', label: 'Most Seats' },
];

export default function ExploreEventsPage() {
  useDocumentTitle(
    'Explore Events — UniConnect DBU',
    'Search and filter workshops, hackathons, cultural festivals, and academic events at Debre Birhan University.'
  );

  const { state } = useEventHub();
  const location = useLocation();
  const params = useMemo(() => new URLSearchParams(location.search || ''), [location.search]);

  const [search, setSearch] = useState(params.get('search') || params.get('q') || '');
  const [category, setCategory] = useState(params.get('category') || 'All');
  const [dateRange, setDateRange] = useState('all');
  const [venueLocation, setVenueLocation] = useState(params.get('campus') || params.get('location') || 'All');
  const [sortBy, setSortBy] = useState('newest');

  useEffect(() => {
    setSearch(params.get('search') || params.get('q') || '');
    setCategory(params.get('category') || 'All');
    setVenueLocation(params.get('campus') || params.get('location') || 'All');
  }, [params]);

  const approved = useMemo(
    () => (state.events || []).filter((e) => e.status === 'approved'),
    [state.events]
  );

  const results = useMemo(
    () =>
      filterAndSortEvents(approved, {
        search,
        category,
        dateRange,
        campus: venueLocation,
        location: venueLocation,
        sortBy,
      }),
    [approved, search, category, dateRange, venueLocation, sortBy]
  );

  const matchingVendors = useMemo(() => {
    if (!search.trim() && venueLocation === 'All') return [];
    return filterVendorProfiles(getAllVendorProfiles(state), {
      search,
      campus: venueLocation,
    });
  }, [state, search, venueLocation]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    category !== 'All' ||
    dateRange !== 'all' ||
    venueLocation !== 'All' ||
    sortBy !== 'newest';

  const resetAll = () => {
    setSearch('');
    setCategory('All');
    setDateRange('all');
    setVenueLocation('All');
    setSortBy('newest');
  };

  const categoryOptions = useMemo(
    () => [
      { value: 'All', label: 'All Categories (16)' },
      ...EventHubData.EVENT_CATEGORIES.map((c) => ({ value: c.name, label: c.name })),
    ],
    []
  );

  const locationOptions = useMemo(
    () => [
      { value: 'All', label: 'All Campus' },
      ...(EventHubData.CAMPUSES || ['Main Campus', 'Asrat Weldeyes Campus', 'Mehalmeda Campus']).map((c) => ({
        value: c,
        label: c,
      })),
    ],
    []
  );

  return (
    <PublicLayout activeKey="events">
      <section className="page-hero-band">
        <div className="container">
          <div className="section-header-row">
            <div className="section-header-copy">
              <h1 className="section-title page-title-lg">Explore Campus Events</h1>
              <p className="section-desc">
                Filter by discipline, campus venue, or date and reserve your QR pass in one click.
              </p>
            </div>
            <Link to={ROUTES.createEvent} className="btn btn-gold">
              <span>Host an Event</span>
              <Icon name="Plus" size={16} />
            </Link>
          </div>
        </div>
      </section>

      <section className="section section-obsidian" style={{ borderBottom: 'none' }}>
        <div className="container">
          <div className="directory-toolbar">
            <div className="directory-controls">
              <div className="search-wrap" style={{ maxWidth: 'none' }}>
                <span className="search-icon">
                  <Icon name="Search" size={16} />
                </span>
                <input
                  id="explore-search"
                  type="search"
                  className="input input-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title, club, or hall..."
                  aria-label="Search campus events"
                />
              </div>

              <CustomSelect
                id="filter-category"
                value={category}
                onChange={setCategory}
                options={categoryOptions}
                ariaLabel="Filter by category"
              />

              <CustomSelect
                id="filter-date"
                value={dateRange}
                onChange={setDateRange}
                options={DATE_OPTIONS}
                ariaLabel="Filter by date range"
              />

              <CustomSelect
                id="filter-location"
                value={venueLocation}
                onChange={setVenueLocation}
                options={locationOptions}
                ariaLabel="Filter by campus"
              />
            </div>

            <div className="directory-meta-row">
              <p id="explore-count" className="directory-count tabular">
                Showing <span className="text-white">{results.length}</span> of{' '}
                <span className="text-white">{approved.length}</span> campus events
              </p>

              <div className="directory-sort-actions">
                <div id="sort-group" className="segmented" role="group" aria-label="Sort events">
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`segmented-btn ${sortBy === opt.id ? 'active' : ''}`}
                      onClick={() => setSortBy(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {hasActiveFilters ? (
                  <button type="button" id="clear-filters-btn" className="btn btn-outline btn-xs" onClick={resetAll}>
                    Clear Filters
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          {matchingVendors.length ? (
            <div className="vendor-search-strip">
              <div className="vendor-search-strip-head">
                <p className="vendor-search-strip-title">
                  {venueLocation !== 'All'
                    ? `Organizers & Posters at ${venueLocation} (${matchingVendors.length})`
                    : 'Matching Organizers & Posters'}
                </p>
                <Link
                  to={venueLocation !== 'All' ? `/organizers?campus=${encodeURIComponent(venueLocation)}` : '/organizers'}
                  className="inline-gold-link"
                  style={{ fontSize: '0.875rem' }}
                >
                  <span>Browse all organizers</span>
                  <Icon name="ArrowRight" size={14} />
                </Link>
              </div>
              <div className="vendor-search-grid">
                {matchingVendors.map((v) => (
                  <Link key={v.slug} to={ROUTES.vendorProfile(v.slug)} className="vendor-mini-profile-card">
                    <img
                      src={normalizeImagePath(v.avatar)}
                      alt={v.organizationName}
                      className="vendor-mini-avatar"
                      referrerPolicy="no-referrer"
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <p className="vendor-mini-name">
                        <span>{v.organizationName}</span>
                        {v.verificationStatus === 'verified' ? (
                          <Icon name="CheckCircle2" size={13} className="vendor-verified-ico" />
                        ) : null}
                      </p>
                      <p className="vendor-mini-meta">
                        {v.handle} · {v.postsCount} {v.postsCount === 1 ? 'post' : 'posts'} · {v.campus}
                      </p>
                    </div>
                    <span className="btn btn-outline btn-xs">View Profile</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div id="explore-results" className={results.length > 0 ? 'events-grid' : ''}>
            {results.length > 0 ? (
              results.map((ev) => <EventCard key={ev.id} event={ev} />)
            ) : (
              <div className="empty-showcase-box" style={{ marginTop: '2.5rem' }}>
                <h2 className="empty-showcase-title">No events match your filters</h2>
                <p className="text-muted empty-showcase-desc">
                  Try broadening your category, venue, or date selection—or publish a new event as a DBU club organizer.
                </p>
                <div
                  style={{
                    marginTop: '1.5rem',
                    display: 'flex',
                    justifyContent: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <button type="button" id="empty-clear-btn" className="btn btn-gold" onClick={resetAll}>
                    Clear All Filters
                  </button>
                  <Link to={ROUTES.createEvent} className="btn btn-outline">
                    Create Event
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

