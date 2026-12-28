import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SurveyDialog } from '../components/forms/SurveyDialog';
import { FilterFieldConfig, RecordBrowser, recordColumn } from '../components/RecordBrowser';
import { campusRepository } from '../repositories/campusRepository';
import { CampusEvent } from '../types/campus';
import { AuthUser } from '../types/auth';
import { FormId } from '../types/forms';
import { canManageCatalog, canRegisterEvents } from '../ui/access';
import { Breadcrumbs, Button, emptyPanelClass, PageHeading, panelClass, PanelHeading, Pill, useDocumentTitle } from '../ui/components';
import { formatDate } from '../ui/format';
import { demoPrefill } from '../survey/demoPrefill';

interface EventsPageProps {
  user: AuthUser;
  onOpenFormBuilder: (formId: FormId, onReturn?: () => void) => void;
  showToast: (message: string) => void;
  ownStudentNumber?: string;
}

type DialogState = { kind: 'edit'; event?: CampusEvent } | { kind: 'register'; event: CampusEvent };

const PAGE_SIZE = 10;
const COLUMNS = [
  recordColumn('name', 'Event'),
  recordColumn('category', 'Category', { choices: ['Career & Employability', 'Student Experience', 'Academic', 'Wellbeing'] }),
  recordColumn('eventDate', 'When', { inputType: 'datetime-local' }),
  recordColumn('location', 'Where'),
  recordColumn('registeredCount', 'Registered', { inputType: 'number' }),
  recordColumn('capacity', 'Capacity', { inputType: 'number' }),
  recordColumn('status', 'Status', { choices: ['Open', 'Full', 'Cancelled'] }),
];
const SEARCH_FIELDS = ['name', 'location'];
const FILTER_FIELDS: FilterFieldConfig[] = [
  { name: 'category' },
  { name: 'eventDate', showInQuickFilters: false },
  { name: 'registeredCount', showInQuickFilters: false },
  { name: 'capacity', showInQuickFilters: false },
  { name: 'status' },
];
const PARTICIPANT_COLUMNS = [
  recordColumn('studentName', 'Student'),
  recordColumn('studentNumber', 'Student ID'),
  recordColumn('areaOfInterest', 'Area of interest'),
  recordColumn('status', 'Status'),
];

export const EventsPage: React.FC<EventsPageProps> = ({ user, onOpenFormBuilder, showToast, ownStudentNumber }) => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [detail, setDetail] = useState<CampusEvent | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const openBuilder = (formId: FormId, next: DialogState) => {
    setDialog(null);
    onOpenFormBuilder(formId, () => setDialog(next));
  };
  const customize = canManageCatalog(user.role) ? openBuilder : undefined;
  useDocumentTitle(detail ? detail.name : 'Events');

  useEffect(() => {
    const load = () =>
      campusRepository
        .events()
        .then((rows) => {
          setEvents(rows);
          setError('');
        })
        .catch((loadError: Error) => setError(loadError.message))
        .finally(() => setLoading(false));
    load();
    return campusRepository.subscribe(load);
  }, []);

  useEffect(() => {
    if (!eventId) {
      setDetail(null);
      return;
    }
    campusRepository
      .event(eventId)
      .then(setDetail)
      .catch((loadError: Error) => setError(loadError.message));
    return campusRepository.subscribe(() => {
      campusRepository.event(eventId).then(setDetail).catch(() => undefined);
    });
  }, [eventId]);

  const event = detail;

  const records = useMemo(
    () =>
      events.map((item) => ({
        id: item.id,
        cells: {
          name: item.name,
          category: item.category,
          eventDate: item.eventDate,
          location: item.location,
          registeredCount: item.registeredCount,
          capacity: item.capacity,
          status: item.registrationStatus,
        },
      })),
    [events],
  );

  const participantRecords = useMemo(
    () =>
      (event?.participants ?? []).map((person) => ({
        id: person.id,
        cells: {
          studentName: person.studentName,
          studentNumber: person.studentNumber,
          areaOfInterest: person.areaOfInterest || 'No area recorded',
          status: person.status,
        },
      })),
    [event],
  );

  const cancelEvent = (current: CampusEvent) => {
    campusRepository
      .saveEvent(
        {
          name: current.name,
          category: current.category,
          description: current.description,
          event_date: current.eventDate,
          location: current.location,
          capacity: current.capacity,
          status: 'Cancelled',
        },
        current.id,
      )
      .then(() => showToast('Event cancelled.'))
      .catch((cancelError: Error) => setError(cancelError.message));
  };

  if (eventId && !loading && error && !event) {
    return (
      <section className={emptyPanelClass}>
        <h2 className="text-base font-medium">Event not found</h2>
        <Link to="/events" className="mt-3 inline-flex text-primary">
          Back to events
        </Link>
      </section>
    );
  }

  return (
    <>
      {event ? (
        <>
          <Breadcrumbs items={[{ label: 'Events', path: '/events' }, { label: event.name }]} />
          <PageHeading title={event.name} description={event.category} icon="calendar" />
          <div className="mb-5 flex flex-wrap gap-2">
            {canRegisterEvents(user.role) && event.registrationStatus === 'Open' && (
              <Button variant="primary" onClick={() => setDialog({ kind: 'register', event })}>
                {user.role === 'student' ? 'Register' : 'Register Student'}
              </Button>
            )}
            {canManageCatalog(user.role) && (
              <Button icon="edit-2" onClick={() => setDialog({ kind: 'edit', event })}>
                Edit Event
              </Button>
            )}
            {canManageCatalog(user.role) && event.status === 'open' && (
              <Button variant="danger" onClick={() => cancelEvent(event)}>
                Cancel Event
              </Button>
            )}
          </div>
          <section className={`${panelClass} mb-4`}>
            <PanelHeading title="Event Details" icon="map-pin">
              <Pill>{event.registrationStatus}</Pill>
            </PanelHeading>
            <div className="grid gap-4 px-4 py-4 text-sm md:grid-cols-2">
              <p><span className="text-muted-foreground">When · </span>{formatDate(event.eventDate)}</p>
              <p><span className="text-muted-foreground">Where · </span>{event.location}</p>
              <p><span className="text-muted-foreground">Capacity · </span>{event.capacity}</p>
              <p><span className="text-muted-foreground">Registered · </span>{event.registeredCount}</p>
              <p className="md:col-span-2">{event.description}</p>
              {event.baselineRegistrations > 0 && (
                <p className="md:col-span-2 text-sm text-muted-foreground">
                  {event.baselineRegistrations} earlier registrations are included in the count and are not listed by name.
                </p>
              )}
            </div>
          </section>
          <section className={panelClass}>
            <PanelHeading title="Registered Participants" icon="users" />
            {event.participants.length ? (
              <RecordBrowser kind="matrix" hostId="records-participants" records={participantRecords} columns={PARTICIPANT_COLUMNS} />
            ) : (
              <p className="px-4 py-4 text-sm text-muted-foreground">No named participants yet.</p>
            )}
          </section>
        </>
      ) : (
        <>
          <PageHeading
            title="Events"
            description="Campus events, capacity, and student registrations."
            icon="calendar"
            action={
              canManageCatalog(user.role) ? (
                <Button variant="primary" icon="plus" onClick={() => setDialog({ kind: 'edit' })}>
                  Create Event
                </Button>
              ) : undefined
            }
          />
          {error && <p className="mb-4 rounded-lg bg-danger/10 px-2.5 py-2 text-sm text-danger">{error}</p>}
          {loading ? (
            <p className="text-muted-foreground">Loading events…</p>
          ) : (
            <section className={panelClass}>
              <RecordBrowser
                kind="matrix"
                hostId="records-events"
                records={records}
                columns={COLUMNS}
                filterFields={FILTER_FIELDS}
                searchFields={SEARCH_FIELDS}
                searchPlaceholder="Event or location"
                pageSize={PAGE_SIZE}
                getRowActions={(id) => {
                  const item = events.find((row) => row.id === id);
                  if (!item) return [];
                  return [
                    {
                      id: 'open-event',
                      title: 'Open',
                      ariaLabel: `Open Event: ${item.name}`,
                      run: () => navigate(`/events/${item.id}`),
                    },
                  ];
                }}
              />
            </section>
          )}
        </>
      )}

      {dialog?.kind === 'edit' && (
        <SurveyDialog
          formId="event-admin"
          heading={dialog.event ? 'Edit Event' : 'Create Event'}
          data={
            dialog.event
              ? {
                  name: dialog.event.name,
                  category: dialog.event.category,
                  description: dialog.event.description,
                  event_date: dialog.event.eventDate,
                  location: dialog.event.location,
                  capacity: dialog.event.capacity,
                  status: dialog.event.status === 'cancelled' ? 'Cancelled' : 'Open',
                }
              : { status: 'Open' }
          }
          prefill={dialog.event ? undefined : demoPrefill.newEvent}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('event-admin', dialog))}
          onSave={async (data) => {
            await campusRepository.saveEvent(data, dialog.event?.id);
            showToast('Event saved.');
          }}
        />
      )}
      {dialog?.kind === 'register' && (
        <SurveyDialog
          formId="event-registration"
          heading={`Register for ${dialog.event.name}`}
          data={{ student_number: ownStudentNumber ?? '' }}
          prefill={demoPrefill.eventRegistration}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('event-registration', dialog))}
          configure={(model) => {
            if (user.role === 'student') {
              const question = model.getQuestionByName('student_number');
              if (question) question.readOnly = true;
            }
          }}
          onSave={async (data) => {
            await campusRepository.registerForEvent(dialog.event.id, data);
            showToast('Event registration saved.');
          }}
        />
      )}
    </>
  );
};
