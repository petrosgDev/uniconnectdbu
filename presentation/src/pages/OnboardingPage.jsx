import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ROUTES, routeForRole } from '../config/routes.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import EventHubData from '../data/eventHubData.js';
import { UNIVERSITY_ORGANIZATION_GROUPS } from '../data/universityOrganizations.js';
import { getAllVendorProfiles, getUserInitials, normalizeImagePath, slugifyVendorName, uploadImage } from '../services/apiClient.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import BrandMark from '../components/common/BrandMark.jsx';
import Icon from '../components/common/Icon.jsx';
import './onboarding.css';

const STUDENT_STEPS = [
  { title: 'Welcome', label: 'A better campus connection' },
  { title: 'Your profile', label: 'Tell us about yourself' },
  { title: 'Academics', label: 'Your DBU community' },
  { title: 'Interests', label: 'What you care about' },
  { title: 'Event feed', label: 'Find your next experience' },
  { title: 'Organizations', label: 'Meet your campus groups' },
  { title: 'Post feed', label: 'Shape your community feed' },
  { title: 'Notifications', label: 'Stay in the loop' },
  { title: 'All set', label: 'Your campus, your way' },
];

const ORGANIZER_STEPS = [
  { title: 'Welcome', label: 'Bring your community together' },
  { title: 'Organization', label: 'Create your profile' },
  { title: 'Details', label: 'Help members find you' },
  { title: 'Notifications', label: 'Stay up to date' },
  { title: 'All set', label: 'Your profile is ready' },
];

const INTERESTS = [
  { id: 'technology-innovation', label: 'Technology and Innovation', icon: 'Cpu' },
  { id: 'programming', label: 'Programming', icon: 'Code2' },
  { id: 'artificial-intelligence', label: 'Artificial Intelligence', icon: 'Bot' },
  { id: 'entrepreneurship', label: 'Entrepreneurship', icon: 'TrendingUp' },
  { id: 'business', label: 'Business', icon: 'Briefcase' },
  { id: 'science-research', label: 'Science and Research', icon: 'FlaskConical' },
  { id: 'sports', label: 'Sports', icon: 'Trophy' },
  { id: 'arts-culture', label: 'Arts and Culture', icon: 'Music' },
  { id: 'education', label: 'Education', icon: 'BookOpen' },
  { id: 'leadership', label: 'Leadership', icon: 'Users' },
  { id: 'community-development', label: 'Community Development', icon: 'HeartHandshake' },
  { id: 'competitions', label: 'Competitions', icon: 'Award' },
];

const EVENT_PREFERENCES = [
  { id: 'academic', label: 'Academic events', icon: 'GraduationCap', detail: 'Lectures, research talks and symposiums' },
  { id: 'workshops-seminars', label: 'Workshops and seminars', icon: 'Wrench', detail: 'Practical sessions and expert conversations' },
  { id: 'conferences', label: 'Conferences', icon: 'Mic', detail: 'University and discipline-wide gatherings' },
  { id: 'competitions-hackathons', label: 'Competitions and hackathons', icon: 'Code2', detail: 'Build, compete and share your work' },
  { id: 'cultural', label: 'Cultural events', icon: 'Music', detail: 'Arts, performances and campus traditions' },
  { id: 'sports-events', label: 'Sports events', icon: 'Trophy', detail: 'Matches, tournaments and active campus life' },
  { id: 'club-activities', label: 'Club activities', icon: 'Users', detail: 'Meetups and activities led by DBU groups' },
  { id: 'career-entrepreneurship', label: 'Career and entrepreneurship', icon: 'TrendingUp', detail: 'Career development and venture opportunities' },
];

const POST_PREFERENCES = [
  { id: 'organization-announcements', label: 'Organization announcements', icon: 'Megaphone' },
  { id: 'event-highlights', label: 'Event highlights and recaps', icon: 'Calendar' },
  { id: 'academic-research', label: 'Academic and research updates', icon: 'BookOpen' },
  { id: 'student-projects', label: 'Student projects and showcases', icon: 'Lightbulb' },
  { id: 'career-opportunities', label: 'Career and volunteer opportunities', icon: 'Briefcase' },
  { id: 'campus-community', label: 'Campus community stories', icon: 'Users' },
];

const NOTIFICATIONS = [
  { id: 'event-announcements', label: 'Event announcements', detail: 'New events relevant to your interests' },
  { id: 'upcoming-event-reminders', label: 'Upcoming event reminders', detail: 'A heads-up before events you save or join' },
  { id: 'organization-updates', label: 'Organization updates', detail: 'News from groups you follow' },
  { id: 'new-posts', label: 'New posts', detail: 'Updates in your personalized community feed' },
  { id: 'registration-confirmations', label: 'Registration confirmations', detail: 'Your event registration and ticket status' },
  { id: 'certificates-ticket-updates', label: 'Certificates and ticket updates', detail: 'Changes to your passes and certificates' },
];

const CAMPUS_OPTIONS = EventHubData.CAMPUSES || [
  'Main Campus',
  'Asrat Weldeyes Campus',
  'Mehalmeda Campus',
];
const ACADEMIC_GROUPS = UNIVERSITY_ORGANIZATION_GROUPS.slice(0, 3);

const DEFAULT_NOTIFICATIONS = [
  'event-announcements',
  'upcoming-event-reminders',
  'registration-confirmations',
  'certificates-ticket-updates',
];

const ORGANIZER_CATEGORIES = [
  'Student club or society',
  'Academic department or college',
  'University organization',
  'Vendor or campus service',
];

const VENDOR_SERVICES = [
  'Event hosting',
  'Workshops and training',
  'Career and entrepreneurship',
  'Food and refreshments',
  'Equipment and materials',
  'Other campus services',
];

function initialDraft(user = {}) {
  const username = user.username || String(user.email || '')
    .split('@')[0]
    .replace(/[^a-zA-Z0-9._]/g, '')
    .slice(0, 30);
  return {
    name: user.name || '',
    username,
    bio: user.bio || '',
    phone: user.phone || '',
    gender: user.gender || '',
    avatarUrl: user.avatarUrl || '',
    college: user.college || '',
    department: user.department || '',
    campus: user.campus || '',
    yearLevel: user.yearLevel || '',
    studentIdNumber: user.studentIdNumber || '',
    interests: Array.isArray(user.interests) ? user.interests : [],
    eventPreferences: Array.isArray(user.eventPreferences) ? user.eventPreferences : [],
    followedOrganizations: Array.isArray(user.followedOrganizations) ? user.followedOrganizations : [],
    postPreferences: Array.isArray(user.postPreferences) ? user.postPreferences : [],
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
    vendorServices: Array.isArray(user.vendorServices) ? user.vendorServices : [],
  };
}

function matchesEventPreference(event, selected) {
  const category = `${event.category || ''} ${event.title || ''} ${event.description || ''}`.toLowerCase();
  const termsByPreference = {
    academic: ['academic', 'lecture', 'research', 'symposium', 'science'],
    'workshops-seminars': ['workshop', 'seminar', 'training'],
    conferences: ['conference', 'summit', 'symposium'],
    'competitions-hackathons': ['competition', 'hackathon', 'challenge', 'contest'],
    cultural: ['culture', 'cultural', 'music', 'arts', 'festival', 'theatre'],
    'sports-events': ['sport', 'football', 'tournament', 'athletics'],
    'club-activities': ['club', 'society', 'meetup', 'community'],
    'career-entrepreneurship': ['career', 'entrepreneur', 'business', 'startup', 'venture'],
  };
  return (termsByPreference[selected] || []).some((term) => category.includes(term));
}

function ChoiceCard({ item, selected, onToggle, compact = false }) {
  return (
    <button
      type="button"
      className={`onboarding-choice ${compact ? 'onboarding-choice-compact' : ''} ${selected ? 'is-selected' : ''}`}
      aria-pressed={selected}
      onClick={onToggle}
    >
      <span className="onboarding-choice-icon"><Icon name={item.icon || 'Check'} size={18} /></span>
      <span className="onboarding-choice-copy">
        <span className="onboarding-choice-title">{item.label}</span>
        {item.detail ? <span className="onboarding-choice-detail">{item.detail}</span> : null}
      </span>
      <span className="onboarding-choice-check" aria-hidden="true">
        <Icon name="Check" size={14} />
      </span>
    </button>
  );
}

export default function OnboardingPage() {
  useDocumentTitle('Welcome to UniConnect DBU — Personalize your experience');
  const {
    state,
    currentUser,
    loadOnboardingProfile,
    saveOnboardingProgress,
  } = useEventHub();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editMode = searchParams.get('edit') === '1';
  const nextPath = searchParams.get('next') || '';
  const safeNextPath = nextPath.startsWith('/') && !nextPath.startsWith('//') && !/^\/onboarding(?:[/?]|$)/.test(nextPath)
    ? nextPath
    : '';
  const isOrganizer = currentUser?.role === 'organizer' || currentUser?.role === 'vendor';
  const steps = isOrganizer ? ORGANIZER_STEPS : STUDENT_STEPS;
  const [draft, setDraft] = useState(() => initialDraft(currentUser || {}));
  const [stepIndex, setStepIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [organizationSearch, setOrganizationSearch] = useState('');
  const [showAllOrganizations, setShowAllOrganizations] = useState(false);

  const academicUnits = useMemo(
    () => ACADEMIC_GROUPS.flatMap((group) => group.organizations.map((item) => ({ ...item, campus: group.campus }))),
    []
  );
  const departmentOptions = useMemo(
    () =>
      [...new Set([
        ...(EventHubData.DEFAULT_USERS || []).map((user) => user.department),
        ...(state.events || []).map((event) => event.organizerDepartment),
      ])].filter(Boolean).sort((a, b) => a.localeCompare(b)),
    [state.events]
  );

  const organizations = useMemo(() => {
    const profiles = getAllVendorProfiles(state)
      .filter((profile) => ['verified', 'approved'].includes(String(profile.verificationStatus || '').toLowerCase()))
      .map((profile) => ({
        ...profile,
        id: profile.slug || slugifyVendorName(profile.organizationName),
        description: profile.description || profile.tagline || `${profile.organizationName} at Debre Birhan University.`,
      }));
    const map = new Map(profiles.map((profile) => [profile.id, profile]));
    (EventHubData.STUDENT_ORGANIZATIONS || []).forEach((organization) => {
      const id = slugifyVendorName(organization.name);
      if (!map.has(id)) {
        map.set(id, {
          ...organization,
          id,
          slug: id,
          organizationName: organization.name,
          college: organization.college,
          description: organization.description,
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
    return organizations.filter((organization) =>
      [organization.organizationName, organization.college, organization.campus, organization.description]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [organizations, organizationSearch]);

  const visibleOrganizations = useMemo(() => {
    if (organizationSearch.trim() || showAllOrganizations) return filteredOrganizations;
    const followed = filteredOrganizations.filter((organization) =>
      draft.followedOrganizations.includes(organization.id || organization.slug)
    );
    const suggestions = filteredOrganizations
      .filter((organization) => !draft.followedOrganizations.includes(organization.id || organization.slug))
      .slice(0, 4);
    return [...followed, ...suggestions];
  }, [draft.followedOrganizations, filteredOrganizations, organizationSearch, showAllOrganizations]);

  const recommendedEvents = useMemo(() => {
    const approved = (state.events || [])
      .filter((event) => event.status === 'approved')
      .slice()
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    const matches = draft.eventPreferences.length
      ? approved.filter((event) => draft.eventPreferences.some((preference) => matchesEventPreference(event, preference)))
      : approved;
    return (matches.length ? matches : approved).slice(0, 3);
  }, [draft.eventPreferences, state.events]);

  useEffect(() => {
    let active = true;
    loadOnboardingProfile()
      .then((profile) => {
        if (!active) return;
        if (profile.onboardingCompleted && !editMode) {
          navigate(routeForRole(profile.role), { replace: true });
          return;
        }
        setDraft(initialDraft(profile));
        if (editMode) {
          setStepIndex(1);
        } else {
          const maxStart = (profile.role === 'organizer' ? ORGANIZER_STEPS : STUDENT_STEPS).length - 1;
          setStepIndex(Math.max(0, Math.min(Number(profile.onboardingStep) || 0, maxStart - 1)));
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Could not load your onboarding profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editMode, loadOnboardingProfile, navigate]);

  const updateDraft = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError('');
  };

  const toggleSelection = (key, id) => {
    setDraft((current) => {
      const selected = new Set(current[key] || []);
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      return { ...current, [key]: Array.from(selected) };
    });
    setError('');
  };

  const profilePayload = () => {
    if (isOrganizer) {
      return {
        organizationName: draft.organizationName,
        organizationLogoUrl: draft.organizationLogoUrl,
        organizationDescription: draft.organizationDescription,
        organizationCategory: draft.organizationCategory,
        contactEmail: draft.contactEmail,
        contactPhone: draft.contactPhone,
        vendorSubtype: draft.vendorSubtype,
        vendorServices: draft.vendorServices,
        notificationPreferences: draft.notificationPreferences,
      };
    }
    return {
      name: draft.name,
      username: draft.username,
      bio: draft.bio,
      phone: draft.phone,
      gender: draft.gender,
      avatarUrl: draft.avatarUrl,
      college: draft.college,
      department: draft.department,
      campus: draft.campus,
      yearLevel: draft.yearLevel,
      studentIdNumber: draft.studentIdNumber,
      interests: draft.interests,
      eventPreferences: draft.eventPreferences,
      followedOrganizations: draft.followedOrganizations,
      postPreferences: draft.postPreferences,
      notificationPreferences: draft.notificationPreferences,
    };
  };

  const validateStep = () => {
    if (isOrganizer) {
      if (stepIndex === 1) {
        if (draft.organizationName.trim().length < 2) return 'Enter your organization or business name.';
        if (!draft.organizationCategory) return 'Choose an organization category.';
      }
      if (stepIndex === 2) {
        if (draft.organizationDescription.trim().length < 20) return 'Add a short description (at least 20 characters).';
        if (draft.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.contactEmail)) return 'Enter a valid contact email.';
      }
      return '';
    }
    if (stepIndex === 1) {
      if (draft.name.trim().length < 2) return 'Enter your full name.';
      if (!/^[a-zA-Z0-9._]{3,30}$/.test(draft.username)) {
        return 'Username must be 3–30 characters using letters, numbers, periods, or underscores.';
      }
    }
    if (stepIndex === 2) {
      if (!draft.college) return 'Choose a college or school, or skip this section for now.';
      if (!draft.department.trim()) return 'Enter your department or program, or skip this section for now.';
      if (!draft.campus) return 'Choose your campus, or skip this section for now.';
    }
    return '';
  };

  const persist = async (onboardingStep, onboardingCompleted = false) => {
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
      setError(saveError.message || 'Could not save your progress. Please try again.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const continueStep = async () => {
    if (stepIndex === steps.length - 1) {
      navigate(safeNextPath || routeForRole(currentUser?.role), { replace: true });
      return;
    }
    const validationMessage = validateStep();
    if (validationMessage) {
      setError(validationMessage);
      return;
    }
    const nextIndex = stepIndex + 1;
    const saved = await persist(nextIndex, nextIndex === steps.length - 1);
    if (saved) setStepIndex(nextIndex);
  };

  const skipStep = async () => {
    const nextIndex = stepIndex + 1;
    const saved = await persist(nextIndex, nextIndex === steps.length - 1);
    if (saved) setStepIndex(nextIndex);
  };

  const saveAndExit = async () => {
    const saved = await persist(stepIndex, Boolean(currentUser?.onboardingCompleted));
    if (saved) navigate(routeForRole(currentUser?.role), { replace: true });
  };

  const handleImageUpload = async (event, field) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file to continue.');
      return;
    }
    if (file.size > 1.3 * 1024 * 1024) {
      setError('Choose an image smaller than 1.3 MB.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const result = await uploadImage(file);
      if (!result.ok || !result.url) throw new Error(result.message || 'Could not upload this image.');
      updateDraft(field, result.url);
    } catch (uploadError) {
      setError(uploadError.message || 'Could not upload this image.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const toggleOrganization = (organization) => {
    const id = organization.id || organization.slug;
    toggleSelection('followedOrganizations', id);
  };

  const studentProfileComplete = Number(currentUser?.profileCompletion || 0);
  const isLastStep = stepIndex === steps.length - 1;

  const renderWelcome = () => (
    <div className="onboarding-welcome">
      <div className="onboarding-welcome-copy">
        <span className="onboarding-eyebrow">WELCOME TO UNICONNECT</span>
        <h1>{isOrganizer ? `Let's introduce ${draft.organizationName || 'your organization'}.` : `Welcome, ${(draft.name || currentUser?.name || 'DBU member').split(' ')[0]}.`}</h1>
        <p>
          {isOrganizer
            ? 'Give DBU students a trusted place to find your organization, follow your updates and join your campus events.'
            : 'Discover events, connect with organizations and take part in the campus activities that make DBU yours.'}
        </p>
        <div className="onboarding-welcome-points">
          <span><Icon name="Calendar" size={16} /> Events worth showing up for</span>
          <span><Icon name="Users" size={16} /> Communities across DBU</span>
          <span><Icon name="Bell" size={16} /> Updates that matter to you</span>
        </div>
      </div>
      <div className="onboarding-welcome-image" role="img" aria-label="Debre Birhan University campus" />
    </div>
  );

  const renderProfileStep = () => (
    <>
      <div className="onboarding-section-intro">
        <span className="onboarding-eyebrow">YOUR PROFILE</span>
        <h2>Make it easy to recognize you.</h2>
        <p>Your profile helps classmates and campus organizations connect with you.</p>
      </div>
      <div className="onboarding-avatar-field">
        <div className="onboarding-avatar-preview">
          {draft.avatarUrl ? (
            <img src={draft.avatarUrl} alt="Your profile" />
          ) : (
            <span>{getUserInitials(draft.name || currentUser?.name)}</span>
          )}
        </div>
        <div>
          <label className="onboarding-upload-button" htmlFor="student-avatar">
            <Icon name="Camera" size={16} />
            <span>{uploading ? 'Uploading...' : 'Add a profile photo'}</span>
          </label>
          <input
            id="student-avatar"
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploading}
            onChange={(event) => handleImageUpload(event, 'avatarUrl')}
          />
          <p className="onboarding-field-hint">JPG, PNG or WebP, up to 1.3 MB. Optional.</p>
        </div>
      </div>
      <div className="onboarding-form-grid">
        <label className="onboarding-field">
          <span>Full name <b aria-hidden="true">*</b></span>
          <input value={draft.name} onChange={(event) => updateDraft('name', event.target.value)} autoComplete="name" />
        </label>
        <label className="onboarding-field">
          <span>Username <b aria-hidden="true">*</b></span>
          <div className="onboarding-input-prefix"><span>@</span><input value={draft.username} onChange={(event) => updateDraft('username', event.target.value)} autoComplete="username" /></div>
          <small>Letters, numbers, periods and underscores.</small>
        </label>
        <label className="onboarding-field onboarding-field-wide">
          <span>Short bio <em>Optional</em></span>
          <textarea maxLength={280} rows={3} value={draft.bio} onChange={(event) => updateDraft('bio', event.target.value)} placeholder="A few words about what you are studying or building..." />
          <small>{draft.bio.length}/280 characters</small>
        </label>
        <label className="onboarding-field">
          <span>Phone number <em>Optional</em></span>
          <input type="tel" value={draft.phone} onChange={(event) => updateDraft('phone', event.target.value)} autoComplete="tel" placeholder="+251 ..." />
        </label>
        <label className="onboarding-field">
          <span>Gender <em>Optional</em></span>
          <select value={draft.gender} onChange={(event) => updateDraft('gender', event.target.value)}>
            <option value="">Prefer not to say</option>
            <option value="Female">Female</option>
            <option value="Male">Male</option>
            <option value="Non-binary">Non-binary</option>
            <option value="Self-describe">Self-describe</option>
          </select>
        </label>
      </div>
    </>
  );

  const renderAcademicStep = () => (
    <>
      <div className="onboarding-section-intro">
        <span className="onboarding-eyebrow">ACADEMIC COMMUNITY</span>
        <h2>Where do you study?</h2>
        <p>Choose from DBU's campus and college structure. You can update these details later.</p>
      </div>
      <div className="onboarding-form-grid">
        <label className="onboarding-field">
          <span>College or school <b aria-hidden="true">*</b></span>
          <input
            list="onboarding-colleges"
            value={draft.college}
            onChange={(event) => {
              const unit = academicUnits.find((item) => item.name === event.target.value);
              setDraft((current) => ({
                ...current,
                college: event.target.value,
                campus: unit?.campus || current.campus,
              }));
              setError('');
            }}
            placeholder="Search colleges and schools"
          />
          <datalist id="onboarding-colleges">
            {academicUnits.map((unit) => <option key={unit.id} value={unit.name} />)}
          </datalist>
        </label>
        <label className="onboarding-field">
          <span>Department or program <b aria-hidden="true">*</b></span>
          <input list="onboarding-departments" value={draft.department} onChange={(event) => updateDraft('department', event.target.value)} placeholder="Search or enter your department" />
          <datalist id="onboarding-departments">
            {departmentOptions.map((department) => <option key={department} value={department} />)}
          </datalist>
        </label>
        <label className="onboarding-field">
          <span>Academic year <em>Optional</em></span>
          <select value={draft.yearLevel} onChange={(event) => updateDraft('yearLevel', event.target.value)}>
            <option value="">Select your year</option>
            {['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', '6th Year', 'Postgraduate', 'Other'].map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
        <label className="onboarding-field">
          <span>Campus <b aria-hidden="true">*</b></span>
          <select value={draft.campus} onChange={(event) => updateDraft('campus', event.target.value)}>
            <option value="">Select a campus</option>
            {CAMPUS_OPTIONS.map((campus) => <option key={campus} value={campus}>{campus}</option>)}
          </select>
        </label>
        <label className="onboarding-field onboarding-field-wide">
          <span>Student ID <em>Optional</em></span>
          <input value={draft.studentIdNumber} onChange={(event) => updateDraft('studentIdNumber', event.target.value)} placeholder="DBU/0000/00" />
          <small>Only add this if you are comfortable sharing it.</small>
        </label>
      </div>
      <div className="onboarding-note"><Icon name="Info" size={16} /><span>Your academic details are only used to make campus discovery more relevant.</span></div>
    </>
  );

  const renderInterestsStep = () => (
    <>
      <div className="onboarding-section-intro">
        <span className="onboarding-eyebrow">YOUR INTERESTS</span>
        <h2>What would you like to explore?</h2>
        <p>Choose any topics you enjoy. We will use them to surface relevant campus activities.</p>
      </div>
      <div className="onboarding-choice-grid">
        {INTERESTS.map((item) => (
          <ChoiceCard key={item.id} item={item} selected={draft.interests.includes(item.id)} onToggle={() => toggleSelection('interests', item.id)} compact />
        ))}
      </div>
    </>
  );

  const renderEventStep = () => (
    <>
      <div className="onboarding-section-intro">
        <span className="onboarding-eyebrow">EVENT DISCOVERY</span>
        <h2>Find the events you care about.</h2>
        <p>Select a few kinds of events and your recommendations will start in the right place.</p>
      </div>
      <div className="onboarding-choice-grid onboarding-choice-grid-wide">
        {EVENT_PREFERENCES.map((item) => (
          <ChoiceCard key={item.id} item={item} selected={draft.eventPreferences.includes(item.id)} onToggle={() => toggleSelection('eventPreferences', item.id)} />
        ))}
      </div>
    </>
  );

  const renderOrganizationsStep = () => (
    <>
      <div className="onboarding-section-intro">
        <span className="onboarding-eyebrow">DBU ORGANIZATIONS</span>
        <h2>Follow the groups that bring campus to life.</h2>
        <p>Follow colleges, university units, student societies and verified organizers. Choose as many as you like.</p>
      </div>
      <div className="onboarding-org-toolbar">
        <label className="onboarding-search">
          <Icon name="Search" size={16} />
          <input
            value={organizationSearch}
            onChange={(event) => setOrganizationSearch(event.target.value)}
            placeholder="Search organizations or campuses"
            aria-label="Search DBU organizations"
          />
        </label>
        <span className="onboarding-org-count">{draft.followedOrganizations.length} followed</span>
      </div>
      <div className="onboarding-org-grid">
        {visibleOrganizations.map((organization) => {
          const id = organization.id || organization.slug;
          const selected = draft.followedOrganizations.includes(id);
          const group = UNIVERSITY_ORGANIZATION_GROUPS.find((item) => item.name === organization.college || item.campus === organization.campus);
          const avatar = organization.avatar && !organization.avatar.includes('dbu-campus-portico')
            ? normalizeImagePath(organization.avatar)
            : '';
          return (
            <article key={id} className={`onboarding-org-card ${selected ? 'is-followed' : ''}`}>
              <div className="onboarding-org-identity">
                <div className="onboarding-org-logo">
                  {avatar ? <img src={avatar} alt="" /> : <Icon name={group?.icon || 'Landmark'} size={20} />}
                </div>
                <div className="onboarding-org-text">
                  <h3>{organization.organizationName}</h3>
                  <p>{organization.campus || organization.college || 'Debre Birhan University'}</p>
                </div>
              </div>
              <p className="onboarding-org-description">{organization.description}</p>
              <button type="button" className={`onboarding-follow-button ${selected ? 'is-followed' : ''}`} aria-pressed={selected} onClick={() => toggleOrganization(organization)}>
                <Icon name={selected ? 'Check' : 'Plus'} size={14} />
                <span>{selected ? 'Following' : 'Follow'}</span>
              </button>
            </article>
          );
        })}
        {!visibleOrganizations.length ? <p className="onboarding-empty">No organizations match your search.</p> : null}
      </div>
      {!organizationSearch.trim() && organizations.length > 4 ? (
        <button
          type="button"
          className="onboarding-show-organizations"
          onClick={() => setShowAllOrganizations((shown) => !shown)}
          aria-expanded={showAllOrganizations}
        >
          {showAllOrganizations ? 'Show fewer organizations' : 'See all organizations'}
          <Icon name={showAllOrganizations ? 'ChevronUp' : 'ChevronDown'} size={15} />
        </button>
      ) : null}
    </>
  );

  const renderPostStep = () => (
    <>
      <div className="onboarding-section-intro">
        <span className="onboarding-eyebrow">YOUR COMMUNITY FEED</span>
        <h2>Choose what you want to see.</h2>
        <p>Set the tone of your post feed. You can change these preferences at any time.</p>
      </div>
      <div className="onboarding-choice-grid onboarding-choice-grid-wide">
        {POST_PREFERENCES.map((item) => (
          <ChoiceCard key={item.id} item={item} selected={draft.postPreferences.includes(item.id)} onToggle={() => toggleSelection('postPreferences', item.id)} />
        ))}
      </div>
      <div className="onboarding-note"><Icon name="Info" size={16} /><span>You do not need to publish anything to finish setup.</span></div>
    </>
  );

  const renderNotificationsStep = () => (
    <>
      <div className="onboarding-section-intro">
        <span className="onboarding-eyebrow">NOTIFICATION PREFERENCES</span>
        <h2>Only the updates you want.</h2>
        <p>Choose which campus updates should reach you. You can adjust these settings later.</p>
      </div>
      <div className="onboarding-notification-list">
        {NOTIFICATIONS.map((item) => {
          const enabled = draft.notificationPreferences.includes(item.id);
          return (
            <label key={item.id} className="onboarding-notification-row">
              <span className="onboarding-notification-copy">
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={() => toggleSelection('notificationPreferences', item.id)}
                aria-label={item.label}
              />
            </label>
          );
        })}
      </div>
    </>
  );

  const renderOrganizerProfileStep = () => (
    <>
      <div className="onboarding-section-intro">
        <span className="onboarding-eyebrow">ORGANIZATION PROFILE</span>
        <h2>Give your community a home.</h2>
        <p>Create a clear profile so students can recognize your organization and the work you do.</p>
      </div>
      <div className="onboarding-avatar-field">
        <div className="onboarding-avatar-preview onboarding-org-avatar-preview">
          {draft.organizationLogoUrl ? <img src={draft.organizationLogoUrl} alt="Organization logo" /> : <Icon name="Building2" size={26} />}
        </div>
        <div>
          <label className="onboarding-upload-button" htmlFor="organization-logo">
            <Icon name="Upload" size={16} />
            <span>{uploading ? 'Uploading...' : 'Add organization logo'}</span>
          </label>
          <input
            id="organization-logo"
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploading}
            onChange={(event) => handleImageUpload(event, 'organizationLogoUrl')}
          />
          <p className="onboarding-field-hint">JPG, PNG or WebP, up to 1.3 MB. Optional.</p>
        </div>
      </div>
      <div className="onboarding-form-grid">
        <label className="onboarding-field">
          <span>Organization or business name <b aria-hidden="true">*</b></span>
          <input value={draft.organizationName} onChange={(event) => updateDraft('organizationName', event.target.value)} />
        </label>
        <label className="onboarding-field">
          <span>Organization type <b aria-hidden="true">*</b></span>
          <select value={draft.organizationCategory} onChange={(event) => updateDraft('organizationCategory', event.target.value)}>
            <option value="">Choose a category</option>
            {ORGANIZER_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <fieldset className="onboarding-field onboarding-field-wide onboarding-subtype">
          <legend>Account type</legend>
          <div className="onboarding-subtype-options">
            <label><input type="radio" name="vendor-subtype" value="club" checked={draft.vendorSubtype === 'club'} onChange={() => updateDraft('vendorSubtype', 'club')} /> Student club or society</label>
            <label><input type="radio" name="vendor-subtype" value="vendor" checked={draft.vendorSubtype === 'vendor'} onChange={() => updateDraft('vendorSubtype', 'vendor')} /> Vendor or service provider</label>
          </div>
        </fieldset>
      </div>
    </>
  );

  const renderOrganizerDetailsStep = () => (
    <>
      <div className="onboarding-section-intro">
        <span className="onboarding-eyebrow">ORGANIZATION DETAILS</span>
        <h2>Help students understand what you offer.</h2>
        <p>Share a short introduction and the best way to reach your organization.</p>
      </div>
      <div className="onboarding-form-grid">
        <label className="onboarding-field onboarding-field-wide">
          <span>Description <b aria-hidden="true">*</b></span>
          <textarea rows={4} maxLength={500} value={draft.organizationDescription} onChange={(event) => updateDraft('organizationDescription', event.target.value)} placeholder="What does your organization do for the DBU community?" />
          <small>{draft.organizationDescription.length}/500 characters</small>
        </label>
        <label className="onboarding-field">
          <span>Contact email <em>Optional</em></span>
          <input type="email" autoComplete="email" value={draft.contactEmail} onChange={(event) => updateDraft('contactEmail', event.target.value)} />
        </label>
        <label className="onboarding-field">
          <span>Contact phone <em>Optional</em></span>
          <input type="tel" autoComplete="tel" value={draft.contactPhone} onChange={(event) => updateDraft('contactPhone', event.target.value)} placeholder="+251 ..." />
        </label>
        {draft.vendorSubtype === 'vendor' ? (
          <fieldset className="onboarding-field onboarding-field-wide onboarding-subtype">
            <legend>Services offered <em>Optional</em></legend>
            <div className="onboarding-service-options">
              {VENDOR_SERVICES.map((service) => (
                <label key={service}>
                  <input type="checkbox" checked={draft.vendorServices.includes(service)} onChange={() => toggleSelection('vendorServices', service)} />
                  <span>{service}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
      </div>
      {draft.vendorSubtype === 'vendor' ? (
        <div className="onboarding-approval-note">
          <Icon name="ShieldCheck" size={18} />
          <p><strong>Administrator approval required.</strong> Your vendor profile stays pending until the DBU administration reviews it.</p>
        </div>
      ) : null}
    </>
  );

  const renderCompletion = () => {
    const followedNames = draft.followedOrganizations
      .map((id) => organizations.find((organization) => (organization.id || organization.slug) === id)?.organizationName)
      .filter(Boolean);
    const percent = Number(currentUser?.profileCompletion ?? (isOrganizer ? 0 : studentProfileComplete));
    const avatar = isOrganizer ? draft.organizationLogoUrl : draft.avatarUrl;
    return (
      <div className="onboarding-completion">
        <div className="onboarding-completion-mark"><Icon name="Check" size={26} /></div>
        <span className="onboarding-eyebrow">YOU'RE IN</span>
        <h2>{isOrganizer ? `Welcome, ${draft.organizationName || 'DBU organization'}.` : `Welcome to your DBU community, ${(draft.name || 'friend').split(' ')[0]}.`}</h2>
        <p className="onboarding-completion-lede">
          {isOrganizer
            ? 'Your organization profile is ready to be discovered by the DBU community.'
            : 'Your campus experience is ready. Here is a first look at what you chose.'}
        </p>
        {isOrganizer && currentUser?.verificationStatus === 'pending' ? (
          <div className="onboarding-approval-note onboarding-approval-note-centered">
            <Icon name="Clock" size={18} />
            <p><strong>Profile pending administrator approval.</strong> You can still update your organization details while the review is in progress.</p>
          </div>
        ) : null}
        <div className="onboarding-summary-card">
          <div className="onboarding-summary-profile">
            <div className={`onboarding-avatar-preview ${isOrganizer ? 'onboarding-org-avatar-preview' : ''}`}>
              {avatar ? <img src={avatar} alt="" /> : <span>{getUserInitials(isOrganizer ? draft.organizationName : draft.name)}</span>}
            </div>
            <div>
              <strong>{isOrganizer ? draft.organizationName : draft.name}</strong>
              <span>{isOrganizer ? draft.organizationCategory || 'DBU organization' : `@${draft.username}`}</span>
            </div>
            <div className="onboarding-profile-score">
              <strong>{percent}%</strong>
              <span>profile complete</span>
            </div>
          </div>
          <div className="onboarding-profile-progress"><span style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} /></div>
          {!isOrganizer ? (
            <div className="onboarding-summary-section">
              <div className="onboarding-summary-heading"><strong>Your interests</strong><span>{draft.interests.length} selected</span></div>
              <div className="onboarding-summary-tags">
                {draft.interests.length
                  ? draft.interests.map((id) => <span key={id}>{INTERESTS.find((item) => item.id === id)?.label || id}</span>)
                  : <span className="onboarding-summary-empty">You can add interests from your profile.</span>}
              </div>
            </div>
          ) : null}
          {!isOrganizer ? (
            <div className="onboarding-summary-section">
              <div className="onboarding-summary-heading"><strong>Organizations you follow</strong><span>{followedNames.length} selected</span></div>
              <div className="onboarding-summary-tags">
                {followedNames.length
                  ? followedNames.slice(0, 5).map((name) => <span key={name}>{name}</span>)
                  : <span className="onboarding-summary-empty">You can follow groups from your dashboard.</span>}
              </div>
            </div>
          ) : null}
          {!isOrganizer ? (
            <div className="onboarding-summary-section">
              <div className="onboarding-summary-heading"><strong>Recommended for you</strong><Link to={ROUTES.events}>Explore all <Icon name="ArrowRight" size={13} /></Link></div>
              {recommendedEvents.length ? (
                <div className="onboarding-recommended-list">
                  {recommendedEvents.map((event) => (
                    <Link key={event.id} to={ROUTES.eventDetails(event.id)} className="onboarding-recommended-event">
                      <span className="onboarding-event-date"><Icon name="Calendar" size={15} /></span>
                      <span><strong>{event.title}</strong><small>{event.category} · {event.date}</small></span>
                      <Icon name="ArrowRight" size={15} />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="onboarding-summary-empty">New DBU events will appear here as they are published.</p>
              )}
            </div>
          ) : null}
        </div>
        {!isOrganizer && percent < 100 ? (
          <p className="onboarding-completion-hint">You can finish optional profile details later from your dashboard.</p>
        ) : null}
      </div>
    );
  };

  const renderStep = () => {
    if (stepIndex === 0) return renderWelcome();
    if (isOrganizer) {
      if (stepIndex === 1) return renderOrganizerProfileStep();
      if (stepIndex === 2) return renderOrganizerDetailsStep();
      if (stepIndex === 3) return renderNotificationsStep();
      return renderCompletion();
    }
    if (stepIndex === 1) return renderProfileStep();
    if (stepIndex === 2) return renderAcademicStep();
    if (stepIndex === 3) return renderInterestsStep();
    if (stepIndex === 4) return renderEventStep();
    if (stepIndex === 5) return renderOrganizationsStep();
    if (stepIndex === 6) return renderPostStep();
    if (stepIndex === 7) return renderNotificationsStep();
    return renderCompletion();
  };

  const isSkippable = isOrganizer
    ? [2, 3].includes(stepIndex)
    : [2, 3, 4, 5, 6, 7].includes(stepIndex);

  if (loading) {
    return <main className="onboarding-loading" aria-live="polite"><span className="onboarding-spinner" />Loading your profile...</main>;
  }

  return (
    <main className="onboarding-shell">
      <header className="onboarding-topbar">
        <Link to={routeForRole(currentUser?.role)} className="onboarding-brand" aria-label="UniConnect dashboard">
          <BrandMark />
        </Link>
        <div className="onboarding-topbar-meta">
          <span>DBU COMMUNITY</span>
          <span aria-hidden="true">·</span>
          <span>{isOrganizer ? 'ORGANIZATION SETUP' : 'PERSONAL SETUP'}</span>
        </div>
        <button type="button" className="onboarding-save-exit" onClick={saveAndExit} disabled={saving}>
          Save and finish later
        </button>
      </header>

      <div className="onboarding-layout">
        <aside className="onboarding-steps" aria-label="Onboarding progress">
          <div className="onboarding-step-summary">
            <span>SETUP</span>
            <strong>{stepIndex === steps.length - 1 ? 'Complete' : `Step ${Math.min(stepIndex + 1, steps.length)} of ${steps.length}`}</strong>
          </div>
          <div className="onboarding-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length - 1} aria-valuenow={stepIndex} aria-label="Onboarding progress">
            <span style={{ width: `${(stepIndex / (steps.length - 1)) * 100}%` }} />
          </div>
          <nav className="onboarding-step-list" aria-label="Setup steps">
            {steps.map((step, index) => (
              <div key={step.title} className={`onboarding-step-item ${index === stepIndex ? 'is-active' : ''} ${index < stepIndex ? 'is-done' : ''}`}>
                <span className="onboarding-step-number">{index < stepIndex ? <Icon name="Check" size={13} /> : index + 1}</span>
                <span className="onboarding-step-label"><strong>{step.title}</strong><small>{step.label}</small></span>
              </div>
            ))}
          </nav>
          <div className="onboarding-sidebar-note">
            <Icon name="ShieldCheck" size={17} />
            <p>Your information stays connected to your account and can be edited later.</p>
          </div>
        </aside>

        <section className="onboarding-main" aria-labelledby="onboarding-step-title">
          <div className="onboarding-mobile-progress">
            <span>STEP {Math.min(stepIndex + 1, steps.length)} OF {steps.length}</span>
            <div className="onboarding-progress-track"><span style={{ width: `${(stepIndex / (steps.length - 1)) * 100}%` }} /></div>
          </div>
          <div className={`onboarding-panel ${stepIndex === 0 || isLastStep ? 'onboarding-panel-feature' : ''}`}>
            <div className="onboarding-step-context">
              <span>{steps[stepIndex].title}</span>
              {stepIndex > 0 && stepIndex < steps.length - 1 ? <span>•</span> : null}
              {stepIndex > 0 && stepIndex < steps.length - 1 ? <span>{steps[stepIndex].label}</span> : null}
            </div>
            <div id="onboarding-step-title" className="onboarding-step-content" aria-live="polite">
              {renderStep()}
            </div>
            {error ? <div className="onboarding-error" role="alert"><Icon name="AlertTriangle" size={16} />{error}</div> : null}
            <div className="onboarding-actions">
              {stepIndex > 0 ? (
                <button type="button" className="onboarding-back-button" onClick={() => { setError(''); setStepIndex((index) => Math.max(0, index - 1)); }} disabled={saving}>
                  <Icon name="ArrowLeft" size={16} />Back
                </button>
              ) : <span />}
              <div className="onboarding-action-right">
                {isSkippable ? <button type="button" className="onboarding-skip-button" onClick={skipStep} disabled={saving}>{saving ? 'Saving...' : 'Skip for now'}</button> : null}
                <button type="button" className="onboarding-continue-button" onClick={continueStep} disabled={saving || uploading}>
                  <span>{saving ? 'Saving...' : stepIndex === 0 ? 'Get started' : isLastStep ? 'Enter your dashboard' : 'Continue'}</span>
                  {saving ? <span className="onboarding-button-spinner" /> : <Icon name={isLastStep ? 'LayoutDashboard' : 'ArrowRight'} size={16} />}
                </button>
              </div>
            </div>
          </div>
          <p className="onboarding-footer-note"><Icon name="CheckCircle2" size={14} /> Your progress saves as you move through setup.</p>
        </section>
      </div>
    </main>
  );
}
