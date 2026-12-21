import { useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { EventHubData } from '../services/catalogStore.js';
import { ROUTES } from '../config/routes.js';
import { getActiveVendorProfile } from '../services/apiClient.js';
import { useEventHub } from '../context/EventHubContext.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import ProposalForm from '../components/events/ProposalForm.jsx';
import { ORGANIZER_NAV_SECTIONS } from './OrganizerDashboardPage.jsx';

export default function CreateEventPage() {
  useDocumentTitle(
    'Create Event — UniConnect DBU',
    'Publish and preview a new campus event at Debre Birhan University.'
  );

  const { state, currentUser, createEvent, updateEvent } = useEventHub();
  const location = useLocation();
  const navigate = useNavigate();

  const editId = useMemo(() => new URLSearchParams(location.search || '').get('edit'), [location.search]);
  const existing = useMemo(
    () => (editId ? (state.events || []).find((e) => e.id === editId) || null : null),
    [editId, state.events]
  );

  const profile = useMemo(() => getActiveVendorProfile(state), [state]);

  const initialForm = useMemo(
    () =>
      existing
        ? {
            ...existing,
            registrationFields: Array.isArray(existing.registrationFields)
              ? JSON.parse(JSON.stringify(existing.registrationFields))
              : [],
          }
        : {
            title: '',
            category: 'Technology & AI',
            description: '',
            longDescription: '',
            date: '2027-01-15',
            time: '10:00 – 15:00',
            location: '',
            venueZone: EventHubData.VENUE_ZONES[0],
            organizer: profile.organizationName || 'DBU Founders & Venture Hub',
            organizerDepartment: profile.college || currentUser?.department || 'College of Computing',
            capacity: 120,
            priceEtb: 0,
            image: EventHubData.EVENT_COVER_OPTIONS[0].path,
            targetAudience: 'All DBU Students',
            requiredResources: 'Projector & Screen, Tables & Chairs',
            registrationDeadline: '2027-01-13',
            certificateAvailable: true,
            vendorSubtype: profile.subtype || 'club',
            registrationFields: [],
          },
    [currentUser?.department, existing, profile.college, profile.organizationName, profile.subtype]
  );

  const navItems = ORGANIZER_NAV_SECTIONS.map((n) => ({
    label: n.label,
    icon: n.icon,
    href: n.href || (n.section === 'create-event' ? ROUTES.createEvent : `${ROUTES.organizer}?section=${n.section}`),
    active: n.section === 'create-event',
  }));

  return (
    <DashboardLayout portalTitle="Organizer Studio" portalArea="organizer" portalIcon="Building2" navItems={navItems}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
        <div>
          <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            ORGANIZER STUDIO
          </p>
          <h1 className="dash-page-title">{existing ? 'Edit & Resubmit Proposal' : 'Create Event Proposal'}</h1>
          <p className="dash-page-sub">
            Submit schedule, venue resources, poster, and optional custom registration fields for Student Affairs approval.
          </p>
        </div>

        <div className="split-12" style={{ gap: '1.5rem' }}>
          <ProposalForm
            initialForm={initialForm}
            existing={existing}
            isInline={false}
            onSave={async (formData, existingEvt) => {
              let msg = '';
              if (existingEvt) {
                const shouldResubmit = existingEvt.status === 'rejected' || existingEvt.status === 'pending';
                await updateEvent(existingEvt.id, { ...formData, resubmit: shouldResubmit });
                msg = shouldResubmit
                  ? `Updated "${formData.title}" and submitted to Student Affairs for review.`
                  : `Updated event details for "${formData.title}".`;
              } else {
                const created = await createEvent(formData);
                msg = `Submitted "${created.title}" — status: Pending Student Affairs Approval.`;
              }
              setTimeout(() => {
                navigate(`${ROUTES.organizer}?section=manage-events`);
              }, 900);
              return msg;
            }}
          />

          <aside className="col-span-4">
            <div className="card-surface" style={{ position: 'sticky', top: '5.5rem' }}>
              <p className="kicker" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Approval Workflow
              </p>
              <p className="text-muted" style={{ marginTop: '0.5rem', fontSize: '0.875rem', lineHeight: 1.6 }}>
                Every vendor proposal starts as <strong>Pending Approval</strong>. Once Student Affairs approves your proposal, registration and QR ticketing go live for DBU students.
              </p>
              <Link
                to={`${ROUTES.organizer}?section=manage-events`}
                className="btn btn-outline btn-sm"
                style={{ marginTop: '1.125rem', width: '100%' }}
              >
                Go to Manage Events
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
}

