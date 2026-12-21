import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BRAND_LOGO_SRC, ROUTES, routeForRole } from '../config/routes.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import { EventHubData } from '../services/catalogStore.js';
import { UNIVERSITY_ORGANIZATION_GROUPS } from '../services/catalogStore.js';
import {
  getAllVendorProfiles,
  getUserInitials,
  normalizeImagePath,
  slugifyVendorName,
  uploadImage,
} from '../services/apiClient.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import BrandMark from '../components/common/BrandMark.jsx';
import Icon from '../components/common/Icon.jsx';
import {
  sanitizePhoneInput,
  validateEmail,
  validatePhone,
  validateText,
  validateUsername,
} from '../utils/validation.js';
import './onboarding.css';

const STUDENT_STEPS = ['welcome', 'campus', 'year', 'interests', 'groups', 'profile', 'done'];
const ORGANIZER_STEPS = ['welcome', 'type', 'identity', 'details', 'done'];

const CAMPUS_ITEMS = [
  { id: 'Main Campus', label: 'Main Campus', note: 'Central quad & halls', icon: 'Landmark' },
  { id: 'Asrat Weldeyes Campus', label: 'Asrat Weldeyes', note: 'Health & medical sciences', icon: 'HeartHandshake' },
  { id: 'Mehalmeda Campus', label: 'Mehalmeda', note: 'Agriculture & applied tech', icon: 'Compass' },
];

const YEAR_ITEMS = [
  { id: '1st Year', label: '1st Year' },
  { id: '2nd Year', label: '2nd Year' },
  { id: '3rd Year', label: '3rd Year' },
  { id: '4th Year', label: '4th Year' },
  { id: '5th Year', label: '5th Year' },
  { id: 'Postgraduate', label: 'Postgrad' },
];

const INTERESTS = [
  { id: 'technology-innovation', label: 'Tech', icon: 'Cpu' },
  { id: 'programming', label: 'Coding', icon: 'Code2' },
  { id: 'artificial-intelligence', label: 'AI', icon: 'Bot' },
  { id: 'entrepreneurship', label: 'Startups', icon: 'TrendingUp' },
  { id: 'business', label: 'Business', icon: 'Briefcase' },
  { id: 'science-research', label: 'Science', icon: 'FlaskConical' },
  { id: 'sports', label: 'Sports', icon: 'Trophy' },
  { id: 'arts-culture', label: 'Culture', icon: 'Music' },
  { id: 'education', label: 'Learning', icon: 'BookOpen' },
  { id: 'leadership', label: 'Leadership', icon: 'Users' },
  { id: 'community-development', label: 'Community', icon: 'HeartHandshake' },
  { id: 'competitions', label: 'Hackathons', icon: 'Award' },
];

const ORGANIZER_TYPES = [
  { id: 'club', label: 'Club or society', note: 'Student-led group or union', icon: 'Users' },
  { id: 'vendor', label: 'Vendor or service', note: 'Campus service or sponsor', icon: 'Building2' },
];

const ORGANIZER_CATEGORIES = [
  { id: 'Student club or society', label: 'Student club', icon: 'Users' },
  { id: 'Academic department or college', label: 'Department', icon: 'GraduationCap' },
  { id: 'University organization', label: 'University unit', icon: 'Landmark' },
  { id: 'Vendor or campus service', label: 'Campus service', icon: 'Briefcase' },
];

const NOTIFICATIONS = [
  { id: 'event-announcements', label: 'New event alerts' },
  { id: 'upcoming-event-reminders', label: 'Event reminders' },
  { id: 'registration-confirmations', label: 'Ticket confirmations' },
  { id: 'certificates-ticket-updates', label: 'Certificate updates' },
];

const DEFAULT_NOTIFICATIONS = NOTIFICATIONS.map((item) => item.id);

const CONFETTI_PIECES = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  angle: `${Math.round((i / 14) * 360)}deg`,
  dist: `${68 + (i % 3) * 22}px`,
  delay: `${(i % 4) * 40}ms`,
  size: i % 2 === 0 ? 8 : 6,
  tone: i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'mid' : 'soft',
}));

const ACADEMIC_GROUPS = UNIVERSITY_ORGANIZATION_GROUPS.slice(0, 3);

function normalizeYearLevel(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (/postgrad|master|phd/i.test(value)) return 'Postgraduate';
  const match = value.match(/^([1-5])(?:st|nd|rd|th)/i);
  if (match) {
    const suffixMap = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th' };
    return `${suffixMap[match[1]]} Year`;
  }
  return value;
}

function initialDraft(user = {}) {
  const username =
    user.username ||
    String(user.email || '')
      .split('@')[0]
      .replace(/[^a-zA-Z0-9._]/g, '')
      .slice(0, 30);

  return {
    name: user.name || '',
    username,
    avatarUrl: user.avatarUrl || '',
    college: user.college || '',
    department: user.department || '',
    campus: user.campus || '',
    yearLevel: normalizeYearLevel(user.yearLevel),
    interests: Array.isArray(user.interests) ? user.interests : [],
    eventPreferences: Array.isArray(user.eventPreferences) ? user.eventPreferences : [],
    followedOrganizations: Array.isArray(user.followedOrganizations) ? user.followedOrganizations : [],
    notificationPreferences: Array.isArray(user.notificationPreferences)
      ? user.notificationPreferences
      : DEFAULT_NOTIFICATIONS,
    organizationName: user.organizationName || (user.role === 'organizer' ? user.name : ''),
    organizationLogoUrl: user.organizationLogoUrl || '',
    organizationDescription: user.organizationDescription || '',
    organizationCategory: user.organizationCategory || '',
    contactEmail: user.contactEmail || user.email || '',
    contactPhone: user.contactPhone || user.phone || '',
    vendorSubtype: user.vendorSubtype || 'club',
  };
}

function getSafeNext(raw) {
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//') && !/^\/onboarding(?:[/?]|$)/.test(raw)) {
    return raw;
  }
  return '';
}

export default function OnboardingPage() {
  useDocumentTitle('Welcome — UniConnect DBU');
  const { state, currentUser, loadOnboardingProfile, saveOnboardingProgress } = useEventHub();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editMode = searchParams.get('edit') === '1';
  const safeNextPath = getSafeNext(searchParams.get('next') || '');
  const isOrganizer = currentUser?.role === 'organizer' || currentUser?.role === 'vendor';
  const steps = isOrganizer ? ORGANIZER_STEPS : STUDENT_STEPS;

  const [draft, setDraft] = useState(() => initialDraft(currentUser || {}));
  const [stepIndex, setStepIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [organizationSearch, setOrganizationSearch] = useState('');
  const [showAllOrgs, setShowAllOrgs] = useState(false);
  const [popId, setPopId] = useState('');
  const popTimerRef = useRef(null);

  const academicUnits = useMemo(
    () => ACADEMIC_GROUPS.flatMap((group) => group.organizations.map((item) => ({ ...item, campus: group.campus }))),
    []
  );

  const departmentOptions = useMemo(
    () =>
      [
        ...new Set([
          ...(EventHubData.DEFAULT_USERS || []).map((user) => user.department),
          ...(state.events || []).map((event) => event.organizerDepartment),
        ]),
      ]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [state.events]
  );

  const organizations = useMemo(() => {
    const profiles = getAllVendorProfiles(state)
      .filter((profile) => ['verified', 'approved'].includes(String(profile.verificationStatus || '').toLowerCase()))
      .map((profile) => ({
        ...profile,
        id: profile.slug || slugifyVendorName(profile.organizationName),
      }));
    const map = new Map(profiles.map((profile) => [profile.id, profile]));
    (EventHubData.STUDENT_ORGANIZATIONS || []).forEach((org) => {
      const id = slugifyVendorName(org.name);
      if (!map.has(id)) {
        map.set(id, {
          ...org,
          id,
          slug: id,
          organizationName: org.name,
          college: org.college,
          avatar: '',
          verificationStatus: 'verified',
        });
      }
    });
    return Array.from(map.values());
  }, [state]);

  const filteredOrganizations = useMemo(() => {
    const query = organizationSearch.trim().toLowerCase();
    if (!query) return organizations;
    return organizations.filter((org) =>
      [org.organizationName, org.college, org.campus].join(' ').toLowerCase().includes(query)
    );
  }, [organizations, organizationSearch]);

  const visibleOrganizations = useMemo(() => {
    if (organizationSearch.trim() || showAllOrgs) return filteredOrganizations;
    return filteredOrganizations.slice(0, 6);
  }, [filteredOrganizations, organizationSearch, showAllOrgs]);

  useEffect(() => {
    let active = true;
    loadOnboardingProfile()
      .then((profile) => {
        if (!active) return;
        if (profile.onboardingCompleted && !editMode) {
          navigate(safeNextPath || routeForRole(profile.role), { replace: true });
          return;
        }
        setDraft(initialDraft(profile));
        if (editMode) {
          setStepIndex(0);
        } else {
          const maxStart = (profile.role === 'organizer' ? ORGANIZER_STEPS : STUDENT_STEPS).length - 1;
          setStepIndex(Math.max(0, Math.min(Number(profile.onboardingStep) || 0, maxStart - 1)));
        }
      })
      .catch(() => {
        if (active && currentUser) {
          setDraft(initialDraft(currentUser));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editMode, loadOnboardingProfile, navigate, safeNextPath]);

  useEffect(
    () => () => {
      if (popTimerRef.current) clearTimeout(popTimerRef.current);
    },
    []
  );

  const triggerPop = (id) => {
    setPopId(id);
    if (popTimerRef.current) clearTimeout(popTimerRef.current);
    popTimerRef.current = setTimeout(() => setPopId(''), 260);
  };

  const updateDraft = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError('');
  };

  const toggleSelection = (key, id) => {
    triggerPop(`${key}:${id}`);
    setDraft((current) => {
      const selected = new Set(current[key] || []);
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      return { ...current, [key]: Array.from(selected) };
    });
    setError('');
  };

  const profilePayload = useCallback(() => {
    if (isOrganizer) {
      return {
        organizationName: draft.organizationName,
        organizationLogoUrl: draft.organizationLogoUrl,
        organizationDescription: draft.organizationDescription,
        organizationCategory: draft.organizationCategory,
        contactEmail: draft.contactEmail,
        contactPhone: draft.contactPhone,
        vendorSubtype: draft.vendorSubtype,
        notificationPreferences: draft.notificationPreferences,
      };
    }
    return {
      name: draft.name,
      username: draft.username,
      avatarUrl: draft.avatarUrl,
      college: draft.college,
      department: draft.department,
      campus: draft.campus,
      yearLevel: draft.yearLevel,
      interests: draft.interests,
      followedOrganizations: draft.followedOrganizations,
      notificationPreferences: draft.notificationPreferences,
    };
  }, [draft, isOrganizer]);

  const validateStep = useCallback(() => {
    const step = steps[stepIndex];
    if (isOrganizer) {
      if (step === 'identity') {
        const orgErr = validateText(draft.organizationName, { minLength: 2, maxLength: 160, label: 'Organization name' });
        if (orgErr) return orgErr;
        if (!draft.organizationCategory) return 'Pick a category.';
      }
      if (step === 'details') {
        const introErr = validateText(draft.organizationDescription, { minLength: 10, maxLength: 500, label: 'Short intro' });
        if (introErr) return introErr;
        const emailErr = validateEmail(draft.contactEmail, { required: false, label: 'Contact email' });
        if (emailErr) return emailErr;
        const phoneErr = validatePhone(draft.contactPhone, { required: false, label: 'Contact phone' });
        if (phoneErr) return phoneErr;
      }
      return '';
    }
    if (step === 'profile') {
      const nameErr = validateText(draft.name, { minLength: 2, maxLength: 120, label: 'Full name' });
      if (nameErr) return nameErr;
      const usernameErr = validateUsername(draft.username, { required: true, label: 'Username' });
      if (usernameErr) return usernameErr;
    }
    return '';
  }, [draft, isOrganizer, stepIndex, steps]);

  const persist = useCallback(
    async (onboardingStep, onboardingCompleted = false) => {
      setSaving(true);
      setError('');
      try {
        const savedUser = await saveOnboardingProgress({
          ...profilePayload(),
          onboardingStep,
          onboardingCompleted,
        });
        setDraft((current) => ({ ...current, ...initialDraft(savedUser) }));
        return savedUser;
      } catch (saveError) {
        setError(saveError.message || 'Could not save. Try again.');
        return null;
      } finally {
        setSaving(false);
      }
    },
    [profilePayload, saveOnboardingProgress]
  );

  const isLastStep = stepIndex === steps.length - 1;
  const currentStep = steps[stepIndex];

  const handleContinue = useCallback(async () => {
    if (saving || uploading) return;
    if (isLastStep) {
      navigate(safeNextPath || routeForRole(currentUser?.role), { replace: true });
      return;
    }
    const message = validateStep();
    if (message) {
      setError(message);
      return;
    }
    const nextIndex = stepIndex + 1;
    const done = nextIndex === steps.length - 1;
    const saved = await persist(nextIndex, done);
    if (saved) setStepIndex(nextIndex);
  }, [currentUser?.role, isLastStep, navigate, persist, safeNextPath, saving, stepIndex, steps.length, uploading, validateStep]);

  const handleSkip = async () => {
    if (saving) return;
    await persist(steps.length - 1, true);
    navigate(safeNextPath || routeForRole(currentUser?.role), { replace: true });
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Enter') return;
      const tag = String(event.target?.tagName || '').toLowerCase();
      if (tag === 'textarea' || tag === 'button' || tag === 'a' || tag === 'select') return;
      event.preventDefault();
      handleContinue();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleContinue]);

  const handleImageUpload = async (event, field) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Pick a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 1.3 * 1024 * 1024) {
      setError('Image must be under 1.3 MB.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const result = await uploadImage(file);
      if (!result.ok || !result.url) throw new Error(result.message || 'Upload failed.');
      updateDraft(field, result.url);
    } catch (uploadError) {
      setError(uploadError.message || 'Upload failed.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const progressPercent = steps.length > 1 ? Math.round((stepIndex / (steps.length - 1)) * 100) : 100;

  const speechText = useMemo(() => {
    if (isOrganizer) {
      if (currentStep === 'type') {
        return draft.vendorSubtype === 'vendor'
          ? 'Ready to showcase your service.'
          : 'Great — let’s launch your club.';
      }
      if (currentStep === 'identity') {
        return draft.organizationName.trim()
          ? `${draft.organizationName.trim()} looks great!`
          : 'Name your organization.';
      }
      if (currentStep === 'details') return 'Add a quick intro.';
      return 'Your hub is live.';
    }
    if (currentStep === 'campus') {
      if (draft.campus) return `${draft.campus.replace(' Campus', '')} — great pick!`;
      return 'Hi! Let’s set up your DBU feed.';
    }
    if (currentStep === 'year') {
      return draft.yearLevel ? `${draft.yearLevel} — got it!` : 'Where are you in your studies?';
    }
    if (currentStep === 'interests') {
      const count = draft.interests.length;
      if (count >= 3) return `${count} picks — awesome mix!`;
      if (count > 0) return `${count} selected — add more or continue.`;
      return 'Tap what excites you.';
    }
    if (currentStep === 'groups') {
      const count = draft.followedOrganizations.length;
      return count > 0 ? `Following ${count} campus ${count === 1 ? 'group' : 'groups'}.` : 'Follow groups you like.';
    }
    if (currentStep === 'profile') return 'Almost there!';
    return 'Welcome aboard!';
  }, [currentStep, draft.campus, draft.followedOrganizations.length, draft.interests.length, draft.organizationName, draft.vendorSubtype, draft.yearLevel, isOrganizer]);

  const footerCue = useMemo(() => {
    if (error) return { type: 'error', text: error };
    if (isLastStep) return { type: 'ready', text: 'All set to explore' };
    if (currentStep === 'interests' && draft.interests.length > 0) {
      return { type: 'ready', text: `${draft.interests.length} selected` };
    }
    if (currentStep === 'groups' && draft.followedOrganizations.length > 0) {
      return { type: 'ready', text: `${draft.followedOrganizations.length} followed` };
    }
    if (currentStep === 'campus' && draft.campus) {
      return { type: 'ready', text: draft.campus };
    }
    if (currentStep === 'year' && draft.yearLevel) {
      return { type: 'ready', text: draft.yearLevel };
    }
    if (currentStep === 'type' && draft.vendorSubtype) {
      return {
        type: 'ready',
        text: draft.vendorSubtype === 'vendor' ? 'Vendor or service' : 'Club or society',
      };
    }
    return { type: 'hint', text: '' };
  }, [currentStep, draft.campus, draft.followedOrganizations.length, draft.interests.length, draft.vendorSubtype, draft.yearLevel, error, isLastStep]);

  const renderWelcomeStep = () => {
    const firstName = isOrganizer
      ? draft.organizationName || currentUser?.name || ''
      : (draft.name || currentUser?.name || '').split(' ')[0];
    const highlights = isOrganizer
      ? [
          { icon: 'Building2', label: 'Type' },
          { icon: 'Camera', label: 'Logo' },
          { icon: 'Bell', label: 'Alerts' },
        ]
      : [
          { icon: 'Landmark', label: 'Campus' },
          { icon: 'Cpu', label: 'Interests' },
          { icon: 'Users', label: 'Groups' },
        ];
    return (
      <div className="duo-step duo-welcome">
        <div className="duo-welcome-crest" aria-hidden="true">
          <img src={BRAND_LOGO_SRC} alt="" referrerPolicy="no-referrer" />
        </div>
        <h1>{firstName ? `Welcome, ${firstName}!` : 'Welcome to UniConnect DBU'}</h1>
        <p className="duo-welcome-sub">
          {isOrganizer
            ? 'Set up your organization page in under a minute.'
            : 'Personalize your campus feed in under a minute.'}
        </p>
        <div className="duo-welcome-highlights" aria-hidden="true">
          {highlights.map((item, idx) => (
            <span key={item.label} className="duo-welcome-item">
              {idx > 0 ? <span className="duo-welcome-sep">·</span> : null}
              <Icon name={item.icon} size={15} />
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      </div>
    );
  };

  const renderGuideBubble = () => (
    <div className="duo-guide">
      <div className="duo-guide-avatar" aria-hidden="true">
        <img src={BRAND_LOGO_SRC} alt="" referrerPolicy="no-referrer" />
      </div>
      <div key={speechText} className="duo-bubble">
        {speechText}
      </div>
    </div>
  );

  const renderCampusStep = () => (
    <div className="duo-step">
      {renderGuideBubble()}
      <h1>Which campus are you on?</h1>
      <div className="duo-card-stack">
        {CAMPUS_ITEMS.map((item) => {
          const selected = draft.campus === item.id;
          const popping = popId === `campus:${item.id}`;
          return (
            <button
              key={item.id}
              type="button"
              className={`duo-option-row ${selected ? 'is-selected' : ''} ${popping ? 'is-pop' : ''}`}
              aria-pressed={selected}
              onClick={() => {
                triggerPop(`campus:${item.id}`);
                updateDraft('campus', item.id);
              }}
            >
              <span className="duo-option-icon">
                <Icon name={item.icon} size={22} />
              </span>
              <span className="duo-option-text">
                <strong>{item.label}</strong>
                <span>{item.note}</span>
              </span>
              <span className="duo-check" aria-hidden="true">
                {selected ? <Icon name="Check" size={14} /> : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderYearStep = () => (
    <div className="duo-step">
      {renderGuideBubble()}
      <h1>What year are you in?</h1>
      <div className="duo-grid-3">
        {YEAR_ITEMS.map((item) => {
          const selected = draft.yearLevel === item.id;
          const popping = popId === `year:${item.id}`;
          return (
            <button
              key={item.id}
              type="button"
              className={`duo-year-btn ${selected ? 'is-selected' : ''} ${popping ? 'is-pop' : ''}`}
              aria-pressed={selected}
              onClick={() => {
                triggerPop(`year:${item.id}`);
                updateDraft('yearLevel', item.id);
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="duo-fields-inline">
        <label className="duo-field">
          <span>College</span>
          <input
            list="duo-colleges"
            value={draft.college}
            onChange={(e) => {
              const unit = academicUnits.find((item) => item.name === e.target.value);
              setDraft((cur) => ({
                ...cur,
                college: e.target.value,
                campus: unit?.campus || cur.campus,
              }));
              setError('');
            }}
            placeholder="Optional"
          />
          <datalist id="duo-colleges">
            {academicUnits.map((unit) => (
              <option key={unit.id} value={unit.name} />
            ))}
          </datalist>
        </label>
        <label className="duo-field">
          <span>Department</span>
          <input
            list="duo-departments"
            value={draft.department}
            onChange={(e) => updateDraft('department', e.target.value)}
            placeholder="Optional"
          />
          <datalist id="duo-departments">
            {departmentOptions.map((dept) => (
              <option key={dept} value={dept} />
            ))}
          </datalist>
        </label>
      </div>
    </div>
  );

  const renderInterestsStep = () => (
    <div className="duo-step">
      {renderGuideBubble()}
      <h1>What are you into?</h1>
      <div className="duo-tile-grid">
        {INTERESTS.map((item) => {
          const selected = draft.interests.includes(item.id);
          const popping = popId === `interests:${item.id}`;
          return (
            <button
              key={item.id}
              type="button"
              className={`duo-tile ${selected ? 'is-selected' : ''} ${popping ? 'is-pop' : ''}`}
              aria-pressed={selected}
              onClick={() => toggleSelection('interests', item.id)}
            >
              <span className="duo-tile-check" aria-hidden="true">
                {selected ? <Icon name="Check" size={12} /> : null}
              </span>
              <span className="duo-tile-icon">
                <Icon name={item.icon} size={22} />
              </span>
              <span className="duo-tile-label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderGroupsStep = () => (
    <div className="duo-step">
      {renderGuideBubble()}
      <h1>Follow campus groups</h1>

      <label className="duo-search">
        <Icon name="Search" size={16} />
        <input
          value={organizationSearch}
          onChange={(e) => setOrganizationSearch(e.target.value)}
          placeholder="Search clubs or colleges"
          aria-label="Search clubs or colleges"
        />
        {organizationSearch ? (
          <button
            type="button"
            className="duo-search-clear"
            onClick={() => setOrganizationSearch('')}
            aria-label="Clear search"
          >
            <Icon name="X" size={14} />
          </button>
        ) : null}
      </label>

      <div className="duo-org-list">
        {visibleOrganizations.map((org) => {
          const id = org.id || org.slug;
          const selected = draft.followedOrganizations.includes(id);
          const avatar = org.avatar && !org.avatar.includes('dbu-campus-portico') ? normalizeImagePath(org.avatar) : '';
          return (
            <div key={id} className={`duo-org-row ${selected ? 'is-selected' : ''}`}>
              <span className="duo-org-avatar">
                {avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" /> : <Icon name="Landmark" size={18} />}
              </span>
              <span className="duo-org-meta">
                <strong>{org.organizationName}</strong>
                <span>{org.campus || org.college || 'DBU'}</span>
              </span>
              <button
                type="button"
                className={`duo-follow-btn ${selected ? 'is-following' : ''}`}
                aria-pressed={selected}
                onClick={() => toggleSelection('followedOrganizations', id)}
              >
                <Icon name={selected ? 'Check' : 'Plus'} size={14} />
                <span>{selected ? 'Following' : 'Follow'}</span>
              </button>
            </div>
          );
        })}
        {!visibleOrganizations.length ? <p className="duo-empty">No matching groups.</p> : null}
      </div>

      {!organizationSearch.trim() && filteredOrganizations.length > 6 ? (
        <button
          type="button"
          className="duo-text-link"
          onClick={() => setShowAllOrgs((v) => !v)}
        >
          {showAllOrgs ? 'Show fewer' : `Show all ${filteredOrganizations.length}`}
        </button>
      ) : null}
    </div>
  );

  const renderProfileStep = () => (
    <div className="duo-step">
      {renderGuideBubble()}
      <h1>Add your profile</h1>

      <div className="duo-profile-card">
        <div className="duo-avatar-block">
          <label
            htmlFor="duo-student-avatar"
            className={`duo-avatar-ring ${uploading ? 'is-busy' : ''}`}
            title="Upload photo"
          >
            {draft.avatarUrl ? (
              <img src={draft.avatarUrl} alt="Profile preview" referrerPolicy="no-referrer" />
            ) : (
              <span>{getUserInitials(draft.name || currentUser?.name)}</span>
            )}
            <span className="duo-avatar-cam" aria-hidden="true">
              <Icon name="Camera" size={14} />
            </span>
          </label>
          <input
            id="duo-student-avatar"
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploading}
            onChange={(e) => handleImageUpload(e, 'avatarUrl')}
          />
          <span className="duo-avatar-caption">{uploading ? 'Uploading…' : 'Photo (optional)'}</span>
        </div>

        <div className="duo-profile-inputs">
          <label className="duo-field">
            <span>Full name</span>
            <input
              value={draft.name}
              onChange={(e) => updateDraft('name', e.target.value)}
              placeholder="Your name"
              autoComplete="name"
            />
          </label>
          <label className="duo-field">
            <span>Username</span>
            <div className="duo-prefix">
              <span aria-hidden="true">@</span>
              <input
                value={draft.username}
                onChange={(e) => updateDraft('username', e.target.value)}
                placeholder="username"
                autoComplete="username"
              />
            </div>
          </label>
        </div>
      </div>
    </div>
  );

  const renderOrganizerTypeStep = () => (
    <div className="duo-step">
      {renderGuideBubble()}
      <h1>What are you setting up?</h1>
      <div className="duo-grid-2">
        {ORGANIZER_TYPES.map((item) => {
          const selected = draft.vendorSubtype === item.id;
          const popping = popId === `type:${item.id}`;
          return (
            <button
              key={item.id}
              type="button"
              className={`duo-big-card ${selected ? 'is-selected' : ''} ${popping ? 'is-pop' : ''}`}
              aria-pressed={selected}
              onClick={() => {
                triggerPop(`type:${item.id}`);
                updateDraft('vendorSubtype', item.id);
              }}
            >
              <span className="duo-option-icon duo-option-icon-lg">
                <Icon name={item.icon} size={26} />
              </span>
              <strong>{item.label}</strong>
              <span>{item.note}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderOrganizerIdentityStep = () => (
    <div className="duo-step">
      {renderGuideBubble()}
      <h1>Name your organization</h1>

      <div className="duo-profile-card">
        <div className="duo-avatar-block">
          <label
            htmlFor="duo-org-logo"
            className={`duo-avatar-ring duo-avatar-square ${uploading ? 'is-busy' : ''}`}
            title="Upload logo"
          >
            {draft.organizationLogoUrl ? (
              <img src={draft.organizationLogoUrl} alt="Logo preview" referrerPolicy="no-referrer" />
            ) : (
              <Icon name="Building2" size={28} />
            )}
            <span className="duo-avatar-cam" aria-hidden="true">
              <Icon name="Camera" size={14} />
            </span>
          </label>
          <input
            id="duo-org-logo"
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploading}
            onChange={(e) => handleImageUpload(e, 'organizationLogoUrl')}
          />
          <span className="duo-avatar-caption">{uploading ? 'Uploading…' : 'Logo'}</span>
        </div>

        <div className="duo-profile-inputs">
          <label className="duo-field">
            <span>Organization name</span>
            <input
              value={draft.organizationName}
              onChange={(e) => updateDraft('organizationName', e.target.value)}
              placeholder="e.g. DBU Robotics Club"
            />
          </label>
        </div>
      </div>

      <div className="duo-grid-2">
        {ORGANIZER_CATEGORIES.map((item) => {
          const selected = draft.organizationCategory === item.id;
          const popping = popId === `cat:${item.id}`;
          return (
            <button
              key={item.id}
              type="button"
              className={`duo-option-row ${selected ? 'is-selected' : ''} ${popping ? 'is-pop' : ''}`}
              aria-pressed={selected}
              onClick={() => {
                triggerPop(`cat:${item.id}`);
                updateDraft('organizationCategory', item.id);
              }}
            >
              <span className="duo-option-icon">
                <Icon name={item.icon} size={18} />
              </span>
              <span className="duo-option-text">
                <strong>{item.label}</strong>
              </span>
              <span className="duo-check" aria-hidden="true">
                {selected ? <Icon name="Check" size={14} /> : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderOrganizerDetailsStep = () => (
    <div className="duo-step">
      {renderGuideBubble()}
      <h1>Tell members about you</h1>

      <div className="duo-details-stack">
        <label className="duo-field">
          <span>Short intro</span>
          <textarea
            rows={3}
            maxLength={400}
            value={draft.organizationDescription}
            onChange={(e) => updateDraft('organizationDescription', e.target.value)}
            placeholder="What events or services do you run at DBU?"
          />
        </label>

        <div className="duo-fields-inline">
          <label className="duo-field">
            <span>Email</span>
            <input
              type="email"
              value={draft.contactEmail}
              onChange={(e) => updateDraft('contactEmail', e.target.value)}
              placeholder="club@dbu.edu.et"
            />
          </label>
          <label className="duo-field">
            <span>Phone</span>
            <input
              type="tel"
              inputMode="tel"
              maxLength={25}
              value={draft.contactPhone}
              onChange={(e) => updateDraft('contactPhone', sanitizePhoneInput(e.target.value))}
              placeholder="+251 91 234 5678"
            />
          </label>
        </div>

        <div className="duo-toggle-list">
          {NOTIFICATIONS.map((item) => {
            const on = draft.notificationPreferences.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className="duo-toggle-row"
                role="switch"
                aria-checked={on}
                onClick={() => toggleSelection('notificationPreferences', item.id)}
              >
                <span>{item.label}</span>
                <span className={`duo-switch ${on ? 'is-on' : ''}`} aria-hidden="true">
                  <span />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderDoneStep = () => {
    const firstName = isOrganizer
      ? draft.organizationName || 'partner'
      : (draft.name || currentUser?.name || 'friend').split(' ')[0];
    const avatar = isOrganizer ? draft.organizationLogoUrl : draft.avatarUrl;
    const summaryMeta = isOrganizer
      ? [draft.organizationCategory || 'DBU Organization', draft.contactEmail].filter(Boolean).join(' · ')
      : [
          draft.campus ? draft.campus.replace(' Campus', '') : '',
          normalizeYearLevel(draft.yearLevel),
          draft.department || '',
        ]
          .filter(Boolean)
          .join(' · ');

    return (
      <div className="duo-step duo-done">
        <div className="duo-celebrate" aria-hidden="true">
          <div className="duo-confetti">
            {CONFETTI_PIECES.map((piece) => (
              <span
                key={piece.id}
                className={`duo-piece is-${piece.tone}`}
                style={{
                  '--angle': piece.angle,
                  '--dist': piece.dist,
                  '--delay': piece.delay,
                  width: `${piece.size}px`,
                  height: `${piece.size}px`,
                }}
              />
            ))}
          </div>
          <div className="duo-done-badge">
            <Icon name="Check" size={34} />
          </div>
        </div>

        <h1>You’re all set, {firstName}.</h1>

        <div className="duo-summary">
          <div className={`duo-summary-avatar ${isOrganizer ? 'duo-avatar-square' : ''}`}>
            {avatar ? (
              <img src={avatar} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span>{getUserInitials(isOrganizer ? draft.organizationName : draft.name)}</span>
            )}
          </div>
          <div className="duo-summary-info">
            <strong>{isOrganizer ? draft.organizationName || 'DBU Organization' : draft.name || 'DBU Member'}</strong>
            {summaryMeta ? <span>{summaryMeta}</span> : null}
          </div>
          {!isOrganizer ? (
            <div className="duo-summary-stats">
              <span>{draft.interests.length} topics</span>
              <span aria-hidden="true">·</span>
              <span>{draft.followedOrganizations.length} groups</span>
            </div>
          ) : null}
        </div>

        {!isOrganizer ? (
          <Link to={ROUTES.events} className="duo-text-link">
            Browse upcoming events
            <Icon name="ArrowRight" size={14} />
          </Link>
        ) : null}
      </div>
    );
  };

  const renderStepContent = () => {
    if (currentStep === 'welcome') return renderWelcomeStep();
    if (currentStep === 'done') return renderDoneStep();
    if (isOrganizer) {
      if (currentStep === 'type') return renderOrganizerTypeStep();
      if (currentStep === 'identity') return renderOrganizerIdentityStep();
      return renderOrganizerDetailsStep();
    }
    if (currentStep === 'campus') return renderCampusStep();
    if (currentStep === 'year') return renderYearStep();
    if (currentStep === 'interests') return renderInterestsStep();
    if (currentStep === 'groups') return renderGroupsStep();
    return renderProfileStep();
  };

  if (loading) {
    return (
      <main className="duo-shell duo-loading" aria-live="polite">
        <span className="duo-spinner" />
      </main>
    );
  }

  return (
    <main className="duo-shell">
      <header className="duo-topbar">
        <div className="duo-topbar-left">
          {stepIndex > 0 && !isLastStep ? (
            <button
              type="button"
              className="duo-icon-btn"
              onClick={() => {
                setError('');
                setStepIndex((i) => Math.max(0, i - 1));
              }}
              disabled={saving}
              aria-label="Go back"
            >
              <Icon name="ArrowLeft" size={20} />
            </button>
          ) : (
            <div className="duo-brand">
              <BrandMark />
            </div>
          )}
        </div>

        <div
          className="duo-progress-track"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Onboarding progress"
        >
          <div className="duo-progress-fill" style={{ width: `${Math.max(10, progressPercent)}%` }} />
        </div>

        <div className="duo-topbar-right">
          {!isLastStep ? (
            <button type="button" className="duo-skip-btn" onClick={handleSkip} disabled={saving}>
              Skip
            </button>
          ) : null}
        </div>
      </header>

      <section className="duo-stage">
        <div key={currentStep} className="duo-stage-inner">
          {renderStepContent()}
        </div>
      </section>

      <footer className={`duo-footer ${error ? 'has-error' : footerCue.type === 'ready' ? 'has-ready' : ''}`}>
        <div className="duo-footer-inner">
          <div className="duo-footer-cue" aria-live="polite">
            {footerCue.type === 'error' ? (
              <>
                <Icon name="AlertTriangle" size={18} />
                <span>{footerCue.text}</span>
              </>
            ) : footerCue.type === 'ready' ? (
              <>
                <Icon name="CheckCircle2" size={18} />
                <span>{footerCue.text}</span>
              </>
            ) : null}
          </div>

          <button
            type="button"
            className="duo-primary-btn"
            onClick={handleContinue}
            disabled={saving || uploading}
          >
            {saving ? (
              <span className="duo-btn-spinner" aria-hidden="true" />
            ) : isLastStep ? (
              <>
                <span>{isOrganizer ? 'Open Hub' : 'Start Exploring'}</span>
                <Icon name="ArrowRight" size={17} />
              </>
            ) : currentStep === 'welcome' ? (
              <>
                <span>Get Started</span>
                <Icon name="ArrowRight" size={17} />
              </>
            ) : (
              <span>Continue</span>
            )}
          </button>
        </div>
      </footer>
    </main>
  );
}
