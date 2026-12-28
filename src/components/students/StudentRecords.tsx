import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { RecordBrowser, recordColumn, recordField } from '../RecordBrowser';
import { AdvisingMeeting, CourseRegistration, EventRegistration, HallPlace, SupportRequest } from '../../types/campus';
import { formatDate } from '../../ui/format';

const Empty = ({ children }: { children: string }) => <p className="px-4 py-4 text-sm text-muted-foreground">{children}</p>;

const COURSE_COLUMNS = [
  recordColumn('courseCode', 'Code'),
  recordColumn('courseName', 'Course'),
  recordColumn('semester', 'Semester'),
  recordColumn('enrollmentType', 'Enrollment type'),
  recordColumn('registrationDate', 'Registered', { inputType: 'date' }),
  recordColumn('status', 'Status'),
];

export function CourseRegistrationList({ courses, onCancel }: { courses: CourseRegistration[]; onCancel?: (course: CourseRegistration) => void }) {
  const navigate = useNavigate();
  const records = useMemo(
    () =>
      courses.map((course) => ({
        id: course.id,
        cells: {
          courseCode: course.courseCode,
          courseName: course.courseName,
          semester: course.semester,
          enrollmentType: course.enrollmentType,
          registrationDate: course.registrationDate.slice(0, 10),
          status: course.status,
        },
      })),
    [courses],
  );
  if (!courses.length) return <Empty>No course registrations yet.</Empty>;
  return (
    <RecordBrowser
      kind="matrix"
      hostId="records-student-courses"
      records={records}
      columns={COURSE_COLUMNS}
      getRowActions={(id) => {
        const course = courses.find((item) => item.id === id);
        if (!course) return [];
        const actions = [
          {
            id: 'open-course',
            title: 'Details',
            ariaLabel: `Open Course: ${course.courseCode} ${course.courseName}`,
            run: () => navigate(`/courses/${course.courseId}`),
          },
        ];
        if (onCancel) {
          actions.push({
            id: 'cancel-course',
            title: 'Cancel',
            ariaLabel: `Cancel registration: ${course.courseCode}`,
            run: () => onCancel(course),
          });
        }
        return actions;
      }}
    />
  );
}

const HALL_COLUMNS = [
  recordColumn('residenceName', 'Hall'),
  recordColumn('category', 'Hall type'),
  recordColumn('roomType', 'Room type'),
  recordColumn('contract', 'Contract'),
  recordColumn('status', 'Status'),
];

export function HallPlaceList({ places, onCancel }: { places: HallPlace[]; onCancel?: (place: HallPlace) => void }) {
  const navigate = useNavigate();
  const records = useMemo(
    () =>
      places.map((place) => ({
        id: place.id,
        cells: {
          residenceName: place.residenceName,
          category: place.category,
          roomType: place.roomType,
          contract: place.contract,
          status: place.status,
        },
      })),
    [places],
  );
  if (!places.length) return <Empty>No hall place yet.</Empty>;
  return (
    <RecordBrowser
      kind="matrix"
      hostId="records-student-halls"
      records={records}
      columns={HALL_COLUMNS}
      getRowActions={(id) => {
        const place = places.find((item) => item.id === id);
        if (!place) return [];
        const actions = [
          {
            id: 'open-hall',
            title: 'Details',
            ariaLabel: `Open Hall: ${place.residenceName}`,
            run: () => navigate(`/accommodation/${place.residenceId}`),
          },
        ];
        if (onCancel) {
          actions.push({
            id: 'cancel-hall',
            title: 'Cancel',
            ariaLabel: `Cancel hall place: ${place.residenceName}`,
            run: () => onCancel(place),
          });
        }
        return actions;
      }}
    />
  );
}

const ADVISING_FIELDS = [
  recordField('title', 'Title', { visible: false }),
  recordField('meetingDate', 'Meeting date', { inputType: 'date' }),
  recordField('advisorName', 'Advisor', { startWithNewLine: false }),
  recordField('followUpDate', 'Follow-up date'),
  recordField('notes', 'Notes', { type: 'comment', autoGrow: true }),
];

export function AdvisingList({ meetings, onEdit }: { meetings: AdvisingMeeting[]; onEdit?: (meeting: AdvisingMeeting) => void }) {
  const records = useMemo(
    () =>
      meetings.map((meeting) => ({
        id: meeting.id,
        panel: {
          id: meeting.id,
          title: `${meeting.topic} · ${formatDate(meeting.meetingDate)}`,
          meetingDate: meeting.meetingDate,
          advisorName: meeting.advisorName,
          followUpDate: formatDate(meeting.followUpDate),
          notes: meeting.notes,
        },
      })),
    [meetings],
  );
  if (!meetings.length) return <Empty>No advising meetings yet.</Empty>;
  return (
    <RecordBrowser
      kind="panel"
      hostId="records-advising"
      records={records}
      panelElements={ADVISING_FIELDS}
      templateTitle="{panel.title}"
      allowSort={false}
      pageSize={20}
      getPanelActions={(id) => {
        const meeting = meetings.find((item) => item.id === id);
        if (!meeting || !onEdit) return [];
        return [{ id: 'edit-advising', title: 'Edit', ariaLabel: `Edit Advising Meeting: ${meeting.topic}`, run: () => onEdit(meeting) }];
      }}
    />
  );
}

const EVENT_COLUMNS = [
  recordColumn('eventName', 'Event'),
  recordColumn('eventDate', 'When', { inputType: 'datetime-local' }),
  recordColumn('location', 'Where'),
  recordColumn('areaOfInterest', 'Area of interest'),
  recordColumn('status', 'Status'),
];

export function EventRegistrationList({ events, onCancel }: { events: EventRegistration[]; onCancel?: (event: EventRegistration) => void }) {
  const navigate = useNavigate();
  const records = useMemo(
    () =>
      events.map((event) => ({
        id: event.id,
        cells: {
          eventName: event.eventName,
          eventDate: event.eventDate,
          location: event.location,
          areaOfInterest: event.areaOfInterest || 'No area recorded',
          status: event.status,
        },
      })),
    [events],
  );
  if (!events.length) return <Empty>No event registrations yet.</Empty>;
  return (
    <RecordBrowser
      kind="matrix"
      hostId="records-student-events"
      records={records}
      columns={EVENT_COLUMNS}
      getRowActions={(id) => {
        const event = events.find((item) => item.id === id);
        if (!event) return [];
        const actions = [
          {
            id: 'open-event',
            title: 'Details',
            ariaLabel: `Open Event: ${event.eventName}`,
            run: () => navigate(`/events/${event.eventId}`),
          },
        ];
        if (onCancel) {
          actions.push({
            id: 'cancel-event',
            title: 'Cancel',
            ariaLabel: `Cancel registration: ${event.eventName}`,
            run: () => onCancel(event),
          });
        }
        return actions;
      }}
    />
  );
}

const SUPPORT_FIELDS = [
  recordField('requestType', 'Request type', {
    choices: ['Academic Support', 'Accessibility Support', 'Financial Support', 'Personal Support', 'Technical Support'],
  }),
  recordField('status', 'Status', { choices: ['Open', 'In Progress', 'Resolved', 'Closed'], startWithNewLine: false }),
  recordField('priority', 'Priority', { choices: ['Low', 'Normal', 'High', 'Urgent'] }),
  recordField('assignedTo', 'Assigned to', { startWithNewLine: false }),
  recordField('createdAt', 'Created'),
  recordField('description', 'Description', { type: 'comment', autoGrow: true }),
  recordField('hasSupportingInformation', 'Has supporting information', { visible: false }),
  recordField('hasHistory', 'Has history', { visible: false }),
  recordField('supportingInformation', 'Supporting information', {
    type: 'comment',
    autoGrow: true,
    visibleIf: '{panel.hasSupportingInformation} notempty',
  }),
  recordField('history', 'History', { type: 'comment', autoGrow: true, visibleIf: '{panel.hasHistory} notempty' }),
];
export function SupportRequestList({
  requests,
  onUpdate,
}: {
  requests: SupportRequest[];
  onUpdate?: (request: SupportRequest) => void;
}) {
  const records = useMemo(
    () =>
      requests.map((request) => ({
        id: request.id,
        panel: {
          id: request.id,
          requestType: request.requestType,
          status: request.status,
          priority: request.priority,
          assignedTo: request.assignedToName || 'Unassigned',
          createdAt: formatDate(request.createdAt),
          description: request.description,
          ...(request.supportingInformation
            ? { hasSupportingInformation: 'yes', supportingInformation: request.supportingInformation }
            : {}),
          ...(request.history.length > 1
            ? {
                hasHistory: 'yes',
                history: request.history
                  .map((event) => [formatDate(event.createdAt), event.status, event.assignedToName].filter(Boolean).join(' · '))
                  .join('\n'),
              }
            : {}),
        },
      })),
    [requests],
  );
  if (!requests.length) return <Empty>No support requests yet.</Empty>;
  return (
    <RecordBrowser
      kind="panel"
      hostId="records-support"
      records={records}
      panelElements={SUPPORT_FIELDS}
      templateTitle="{panel.requestType} · {panel.status}"
      allowSort={false}
      pageSize={20}
      getPanelActions={(id) => {
        const request = requests.find((item) => item.id === id);
        if (!request || !onUpdate) return [];
        return [
          {
            id: 'update-support',
            title: 'Update Status',
            ariaLabel: `Update Status: ${request.requestType}`,
            run: () => onUpdate(request),
          },
        ];
      }}
    />
  );
}
