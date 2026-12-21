import { useEffect, useMemo, useRef, useState } from 'react';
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
import SocialPostCard from '../components/social/SocialPostCard.jsx';
import CustomSelect from '../components/common/CustomSelect.jsx';
import Icon from '../components/common/Icon.jsx';

const HERO_SLIDES = [
  { src: '/images/dbu-campus-portico.jpg', alt: 'Debre Birhan University main campus building and portico' },
  { src: '/images/dbu-workshop-411.jpg', alt: 'Debre Birhan University research workshop gathering' },
  { src: '/images/dbu-auditorium.jpg', alt: 'Debre Birhan University Main Auditorium conference' },
  { src: '/images/dbu-awards-stage.jpg', alt: 'Debre Birhan University official recognition ceremony' },
  { src: '/images/dbu-it-park.jpg', alt: 'Debre Birhan University technology collaboration session' },
];

const USER_EXPERIENCES = [
  {
    id: 'students',
    eyebrow: 'Student Experience',
    title: 'For Students',
    icon: 'GraduationCap',
    description:
      'Discover workshops, hackathons, research talks, and cultural nights across all three DBU campuses and manage every pass in one place.',
    points: [
      'Browse 16 academic, tech, entrepreneurship, and cultural categories',
      'Reserve seats in seconds and get an instant digital QR ticket',
      'Receive real-time venue reminders and organizer schedule updates',
      'Collect verified DBU participation certificates after door check-in',
    ],
    primaryLabel: 'Explore Events',
    primaryTarget: ROUTES.events,
    primaryRequiresAuth: false,
    secondaryLabel: 'Student Dashboard',
    secondaryTarget: ROUTES.student,
    secondaryRequiresAuth: true,
    role: 'student',
  },
  {
    id: 'organizers',
    eyebrow: 'Organizer Experience',
    title: 'For Organizers',
    icon: 'Building2',
    description:
      'Purpose-built for student clubs, academic departments, and campus societies to publish events, coordinate halls, and verify attendance effortlessly.',
    points: [
      'Submit event proposals and request campus auditoriums or lab gear',
      'Scan student QR passes at the door with live ticket validation',
      'Monitor registration turnout, seat capacity, and attendee feedback',
      'Issue official digital certificates directly to checked-in participants',
    ],
    primaryLabel: 'Host an Event',
    primaryTarget: ROUTES.createEvent,
    primaryRequiresAuth: true,
    secondaryLabel: 'Organizer Studio',
    secondaryTarget: ROUTES.organizer,
    secondaryRequiresAuth: true,
    role: 'organizer',
  },
];

function TestimonialCard({ item }) {
  const starCount = Math.max(1, Math.min(5, Number(item.rating || 5)));
  return (
    <article className="testimonial-card">
      <div className="testimonial-person">
        <div className="testimonial-person-top">
          <img
            src={normalizeImagePath(item.avatar)}
            alt={item.name}
            className="testimonial-avatar"
            referrerPolicy="no-referrer"
            loading="lazy"
          />
          <div className="testimonial-person-info">
            <p className="testimonial-name">{item.name}</p>
            <p className="testimonial-meta">{item.meta}</p>
          </div>
        </div>
        <div className="testimonial-stars" aria-label={`${starCount} out of 5 stars`}>
          {Array.from({ length: starCount }, (_, i) => (
            <Icon key={i} name="Star" size={13} className="testimonial-star" />
          ))}
        </div>
      </div>
      <div className="testimonial-quote-col">
        <blockquote className="testimonial-quote">{item.quote}</blockquote>
      </div>
    </article>
  );
}

function AnimatedCounter({ target, suffix = '', start = true }) {
  const numericTarget = Math.max(0, Math.round(Number(target) || 0));
  const [displayValue, setDisplayValue] = useState(0);
  const currentRef = useRef(0);

  useEffect(() => {
    if (!start) return undefined;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      currentRef.current = numericTarget;
      setDisplayValue(numericTarget);
      return undefined;
    }

    const from = currentRef.current;
    if (from === numericTarget) return undefined;
    const duration = 1100;
    let rafId = 0;
    let startTime = null;

    const tick = (now) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (numericTarget - from) * eased);
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [numericTarget, start]);

  return (
    <>
      {displayValue.toLocaleString('en-US')}
      {suffix}
    </>
  );
}

export default function HomePage() {
  useDocumentTitle(
    'UniConnect DBU — Debre Birhan University Campus Event Platform',
    'Discover workshops, seminars, hackathons, cultural festivals, QR ticketing, and digital certificates at Debre Birhan University.'
  );

  const { state, isAuthenticated, toggleLikeVendorPost } = useEventHub();
  const location = useLocation();
  const urlParams = useMemo(() => new URLSearchParams(location.search || ''), [location.search]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState(urlParams.get('search') || urlParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(urlParams.get('category') || 'All');
  const [selectedCampus, setSelectedCampus] = useState(urlParams.get('campus') || urlParams.get('location') || 'All');
  const [openWhyId, setOpenWhyId] = useState(EventHubData.PLATFORM_FEATURES[0]?.number || '01');
  const [openFaqId, setOpenFaqId] = useState(EventHubData.FAQ_ITEMS[0]?.id || '');
  const [showAllTestimonials, setShowAllTestimonials] = useState(false);
  const [statsVisible, setStatsVisible] = useState(false);
  const statsRef = useRef(null);

  useEffect(() => {
    const el = statsRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setStatsVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStatsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const p = new URLSearchParams(location.search || '');
    const c = p.get('campus') || p.get('location') || 'All';
    setSelectedCampus(c);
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

  useEffect(() => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return undefined;

    const id = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => clearInterval(id);
  }, []);

  const approvedEvents = useMemo(
    () => (state.events || []).filter((e) => e.status === 'approved'),
    [state.events]
  );

  const visibleEvents = useMemo(
    () =>
      filterAndSortEvents(approvedEvents, {
        search: searchQuery,
        category: selectedCategory,
        dateRange: 'all',
        campus: selectedCampus,
        location: selectedCampus,
        sortBy: 'newest',
      }).slice(0, 6),
    [approvedEvents, searchQuery, selectedCategory, selectedCampus]
  );

  const matchingVendors = useMemo(() => {
    if (!searchQuery.trim() && selectedCampus === 'All') return [];
    return filterVendorProfiles(getAllVendorProfiles(state), {
      search: searchQuery,
      campus: selectedCampus,
    });
  }, [state, searchQuery, selectedCampus]);

  const allCategories = useMemo(
    () => EventHubData.EVENT_CATEGORIES || [],
    []
  );

  const quickCategoryTabs = useMemo(
    () => ['All', ...allCategories.map((cat) => cat.name)],
    [allCategories]
  );

  const gatedRegisterHref = (target, role) => {
    if (isAuthenticated) return target;
    const qs = new URLSearchParams({ mode: 'register', next: target });
    if (role) qs.set('role', role);
    return `${ROUTES.auth}?${qs.toString()}`;
  };

  const testimonials = EventHubData.CAMPUS_TESTIMONIALS || [];
  const visibleTestimonials = showAllTestimonials ? testimonials : testimonials.slice(0, 3);
  const platformFeatures = EventHubData.PLATFORM_FEATURES || [];
  const visiblePosts = useMemo(
    () => (Array.isArray(state.vendorPosts) ? state.vendorPosts.slice(0, 3) : []),
    [state.vendorPosts]
  );

  const dynamicStats = useMemo(() => {
    const dbStats = state.platformStats || {};
    const hostedEvents = (state.events || []).filter(
      (e) => e.status === 'approved' || e.status === 'completed'
    );
    const activeTicketEmails = new Set(
      (state.tickets || [])
        .filter((t) => t.status !== 'cancelled' && t.studentEmail)
        .map((t) => String(t.studentEmail).trim().toLowerCase())
    );
    const studentsCount =
      typeof dbStats.studentsCount === 'number' ? dbStats.studentsCount : activeTicketEmails.size;
    const eventsCount =
      typeof dbStats.eventsHostedCount === 'number' ? dbStats.eventsHostedCount : hostedEvents.length;
    const organizerSet = new Set(
      hostedEvents
        .map((e) => String(e.organizer || '').trim().toLowerCase())
        .filter(Boolean)
    );
    const organizersCount =
      typeof dbStats.organizersCount === 'number' ? dbStats.organizersCount : organizerSet.size;
    const feedbacks = Array.isArray(state.studentFeedback) ? state.studentFeedback : [];
    const satisfactionPct = feedbacks.length
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              (feedbacks.reduce((sum, f) => sum + (Number(f.rating) || 0), 0) /
                feedbacks.length /
                5) *
                100
            )
          )
        )
      : typeof dbStats.satisfactionPct === 'number'
        ? dbStats.satisfactionPct
        : 0;

    return [
      { label: 'Students', target: studentsCount, suffix: '' },
      { label: 'Events Hosted', target: eventsCount, suffix: '' },
      { label: 'Organizers', target: organizersCount, suffix: '' },
      { label: 'Satisfaction', target: satisfactionPct, suffix: '%' },
    ];
  }, [state]);

  return (
    <PublicLayout activeKey="home" mainId="landing-unicef">
      {/* 01 NAVIGATION rendered by PublicLayout -> Navbar */}

      {/* 02 HERO & 03 STATISTICS */}
      <section className="hero hero-unicef">
        <div className="hero-bg" aria-hidden="true">
          <div className="hero-slides" id="hero-slides">
            {HERO_SLIDES.map((slide, idx) => (
              <img
                key={slide.src}
                className={`hero-slide ${idx === heroIndex ? 'is-active' : ''}`}
                src={slide.src}
                alt={slide.alt}
                referrerPolicy="no-referrer"
                loading={idx === 0 ? undefined : 'lazy'}
              />
            ))}
          </div>
          <div className="hero-scrim-h"></div>
          <div className="hero-scrim-v"></div>
        </div>

        <div className="container hero-content">
          <div className="hero-inner">
            <p className="hero-eyebrow">Debre Birhan University</p>
            <h1 className="hero-title">
              Your Campus Events,
              <br />
              One Platform
            </h1>
            <p className="hero-subtitle">
              Discover workshops, seminars, hackathons, and cultural events at DBU. Register instantly, sign in with Microsoft university email, and never miss what matters.
            </p>
            <div className="hero-cta-row">
              <Link to={ROUTES.events} className="btn btn-gold btn-lg">
                <span>Explore Events</span>
                <Icon name="ArrowRight" size={16} />
              </Link>
              <Link to={ROUTES.register} className="btn btn-ghost-hero btn-lg">
                Join UniConnect
              </Link>
            </div>
          </div>
        </div>

        {/* 03 STATISTICS */}
        <div id="statistics" ref={statsRef} aria-label="Platform statistics" className="hero-stats-bar">
          <div className="container">
            <div id="home-stats" className="stats-grid">
              {dynamicStats.map((s) => (
                <div key={s.label} className="stat-item">
                  <p className="stat-value">
                    <AnimatedCounter target={s.target} suffix={s.suffix} start={statsVisible} />
                  </p>
                  <p className="stat-label">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 04 EXPLORE BY CATEGORY */}
      <section id="categories" className="section section-surface">
        <div className="container">
          <div className="section-header-row section-header-row--compact">
            <div className="section-header-copy">
              <h2 className="section-title">Explore by Category</h2>
            </div>
            <Link to={ROUTES.events} className="inline-gold-link">
              <span>Browse all {allCategories.length} categories</span>
              <Icon name="ArrowRight" size={16} />
            </Link>
          </div>
          <div id="home-categories" className="categories-grid">
            {allCategories.map((cat) => {
              const count = approvedEvents.filter((e) => e.category === cat.name).length;
              const countHint = count > 0 ? `${count} ${count === 1 ? 'event' : 'events'}` : 'Explore';
              return (
                <Link
                  key={cat.id}
                  to={`${ROUTES.events}?category=${encodeURIComponent(cat.name)}`}
                  className="category-circle-item"
                  title={`${cat.name} — ${countHint}`}
                >
                  <span className="category-circle-ring" aria-hidden="true">
                    <Icon name={cat.icon || 'Compass'} size={28} className="category-circle-svg" />
                  </span>
                  <span className="category-circle-label">{cat.name}</span>
                  <span className="category-circle-count">{countHint}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 05 UPCOMING EVENTS */}
      <section id="upcoming-events" className="section section-obsidian upcoming-desktop-section">
        <div className="container">
          <div className="section-header-row section-header-row--compact">
            <div className="section-header-copy">
              <h2 className="section-title">Upcoming Events</h2>
            </div>
            <Link to={ROUTES.events} className="inline-gold-link">
              <span>View all events</span>
              <Icon name="ArrowRight" size={16} />
            </Link>
          </div>

          <div className="filter-row">
            <div className="home-filter-inputs">
              <div className="search-wrap">
                <span className="search-icon">
                  <Icon name="Search" size={16} />
                </span>
                <input
                  id="home-event-search"
                  type="search"
                  className="input input-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events, organizers, clubs, or DBU halls..."
                  aria-label="Search upcoming campus events"
                />
              </div>
              <CustomSelect
                id="home-campus-filter"
                value={selectedCampus}
                onChange={setSelectedCampus}
                options={campusOptions}
                ariaLabel="Filter by campus"
                style={{ width: 'auto', minWidth: '12.5rem' }}
              />
            </div>
            <div id="home-filter-tabs" className="filter-tabs" role="group" aria-label="Filter events by category">
              {quickCategoryTabs.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={selectedCategory === cat}
                  className={`filter-tab ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {matchingVendors.length ? (
            <div className="vendor-search-strip">
              <div className="vendor-search-strip-head">
                <p className="vendor-search-strip-title">
                  {selectedCampus !== 'All'
                    ? `Organizers & Posters at ${selectedCampus} (${matchingVendors.length})`
                    : 'Matching Organizers & Posters'}
                </p>
                <Link
                  to={selectedCampus !== 'All' ? `/organizers?campus=${encodeURIComponent(selectedCampus)}` : '/organizers'}
                  className="inline-gold-link"
                  style={{ fontSize: '0.875rem' }}
                >
                  <span>All organizers</span>
                  <Icon name="ArrowRight" size={14} />
                </Link>
              </div>
              <div className="vendor-search-grid">
                {matchingVendors.slice(0, 3).map((v) => (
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

          <div id="home-events-grid" className={visibleEvents.length > 0 ? 'events-grid' : 'events-showcase'}>
            {visibleEvents.length > 0 ? (
              visibleEvents.map((ev) => <EventCard key={ev.id} event={ev} />)
            ) : (
              <div className="empty-showcase-box">
                <p className="font-display empty-showcase-title">No matching events in this filter</p>
                <p className="text-muted empty-showcase-desc">
                  Try clearing your search or selecting another campus category.
                </p>
                <button
                  type="button"
                  id="home-reset-filters"
                  className="btn btn-gold"
                  style={{ marginTop: '1.5rem' }}
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                    setSelectedCampus('All');
                  }}
                >
                  Reset Filters
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 07 WHY EVENTHUB */}
      <section id="why-eventhub" className="section section-obsidian">
        <div className="container">
          <div className="faq-split">
            <div className="faq-intro">
              <h2 className="section-title faq-heading">Why UniConnect?</h2>
              <p className="section-desc">
                Purpose-built for Debre Birhan University students, student societies, and academic departments to move from discovery to verified credentials seamlessly.
              </p>
              <Link to={ROUTES.events} className="inline-gold-link faq-signin-link">
                <span>Explore campus events</span>
                <Icon name="ArrowRight" size={16} />
              </Link>
            </div>

            <div id="home-features" className="faq-card-list">
              {platformFeatures.map((f, idx) => {
                const isOpen = openWhyId === f.number;
                const num = String(idx + 1).padStart(2, '0');
                return (
                  <div key={f.number} className={`faq-row ${isOpen ? 'open' : ''}`}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      className="faq-row-trigger"
                      onClick={() => setOpenWhyId(isOpen ? '' : f.number)}
                    >
                      <span className="faq-row-num">{num}</span>
                      <span className="faq-row-question">{f.title}</span>
                      <span className="faq-plus-btn" aria-hidden="true">
                        <Icon name="Plus" size={15} />
                      </span>
                    </button>
                    {isOpen ? <div className="faq-row-answer">{f.description}</div> : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 08 FOR STUDENTS & ORGANIZERS */}
      <section id="for-students-organizers" className="section section-surface">
        <div className="container">
          <div className="section-header-row">
            <div className="section-header-copy">
              <h2 className="section-title">For Students &amp; Organizers</h2>
              <p className="section-desc">
                Tailored workflows for DBU students discovering campus life and verified organizers hosting university events.
              </p>
            </div>
          </div>

          <div id="home-user-experiences" className="dual-exp-grid">
            {USER_EXPERIENCES.map((exp, idx) => {
              const primaryHref = exp.primaryRequiresAuth ? gatedRegisterHref(exp.primaryTarget, exp.role) : exp.primaryTarget;
              const secondaryHref = exp.secondaryRequiresAuth ? gatedRegisterHref(exp.secondaryTarget, exp.role) : exp.secondaryTarget;
              return (
                <article key={exp.id} className="dual-exp-card">
                  <div>
                    <div className="dual-exp-head">
                      <div>
                        <h3 className="dual-exp-title">{exp.title}</h3>
                      </div>
                      <span className="dual-exp-icon" aria-hidden="true">
                        <Icon name={exp.icon} size={26} />
                      </span>
                    </div>
                    <p className="dual-exp-desc">{exp.description}</p>
                    <ul className="dual-exp-list">
                      {exp.points.map((point) => (
                        <li key={point} className="dual-exp-item">
                          <span className="dual-exp-dot" aria-hidden="true">•</span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="dual-exp-actions">
                    <Link to={primaryHref} className="dual-exp-link">
                      <span>{exp.primaryLabel}</span>
                      <Icon name="ArrowRight" size={15} />
                    </Link>
                    <Link to={secondaryHref} className="dual-exp-link dual-exp-link--muted">
                      <span>{exp.secondaryLabel}</span>
                      <Icon name="ArrowRight" size={15} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 08.5 CAMPUS POSTS */}
      {visiblePosts.length ? (
        <section id="home-posts" className="section section-obsidian">
          <div className="container">
            <div className="section-header-row section-header-row--compact">
              <div className="section-header-copy">
                <h2 className="section-title">Campus Posts</h2>
              </div>
              <Link to={ROUTES.posts} className="inline-gold-link">
                <span>View all posts</span>
                <Icon name="ArrowRight" size={16} />
              </Link>
            </div>

            <div className="home-posts-grid">
              {visiblePosts.map((post) => (
                <SocialPostCard
                  key={post.id}
                  post={post}
                  onToggleLike={toggleLikeVendorPost}
                  defaultCommentsOpen={false}
                  hideActions
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 09 TESTIMONIALS */}
      <section id="testimonials" className="section section-surface">
        <div className="container">
          <div className="section-header-row">
            <div className="section-header-copy">
              <h2 className="section-title">Student &amp; Organizer Testimonies</h2>
              <p className="section-desc">
                Real experiences from Debre Birhan University students, club presidents, and academic organizers.
              </p>
            </div>
          </div>
          <div id="home-testimonials" className="testimonials-grid testimonials-grid--clean">
            {visibleTestimonials.map((item) => (
              <TestimonialCard key={item.id} item={item} />
            ))}
          </div>
          {testimonials.length > 3 ? (
            <div className="testimonials-more-row">
              <button
                type="button"
                id="testimonials-more-btn"
                aria-expanded={showAllTestimonials}
                className="btn btn-outline testimonials-more-btn"
                onClick={() => setShowAllTestimonials((prev) => !prev)}
              >
                <span>{showAllTestimonials ? 'Show less' : 'More testimonies'}</span>
                <Icon
                  name="ChevronDown"
                  size={15}
                  className={showAllTestimonials ? 'testimonials-more-icon is-open' : 'testimonials-more-icon'}
                />
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {/* 10 FAQ */}
      <section id="faq" className="section section-obsidian">
        <div className="container">
          <div className="faq-split">
            <div className="faq-intro">
              <h2 className="section-title faq-heading">Frequently Asked Questions</h2>
              <p className="section-desc">
                Answers on campus registration, QR door passes, and hosting events with student clubs.
              </p>
              <Link to={ROUTES.auth} className="inline-gold-link faq-signin-link">
                <span>Sign in with university email</span>
                <Icon name="ArrowRight" size={16} />
              </Link>
            </div>

            <div id="home-faq" className="faq-card-list">
              {EventHubData.FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqId === item.id;
                const num = String(idx + 1).padStart(2, '0');
                return (
                  <div key={item.id} className={`faq-row ${isOpen ? 'open' : ''}`}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      className="faq-row-trigger"
                      onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                    >
                      <span className="faq-row-num">{num}</span>
                      <span className="faq-row-question">{item.question}</span>
                      <span className="faq-plus-btn" aria-hidden="true">
                        <Icon name="Plus" size={15} />
                      </span>
                    </button>
                    {isOpen ? <div className="faq-row-answer">{item.answer}</div> : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 11 FINAL CTA */}
      <section className="section section-cta">
        <div className="container">
          <div className="cta-band">
            <h2 className="cta-title">Make Every Campus Moment Count.</h2>
            <p className="cta-desc">
              Register in seconds, unlock QR door tickets, and earn verified campus certificates.
            </p>
            <div className="cta-actions">
              <Link to={ROUTES.register} className="btn btn-gold btn-lg">
                <span>Get Started Free</span>
                <Icon name="ArrowRight" size={16} />
              </Link>
              <Link to={ROUTES.events} className="btn btn-outline btn-lg">
                Browse Events
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 12 FOOTER rendered by PublicLayout -> Footer */}
    </PublicLayout>
  );
}
