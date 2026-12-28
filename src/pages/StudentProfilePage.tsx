import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../components/common/Dialog';
import { SurveyDialog } from '../components/forms/SurveyDialog';
import {
  AdvisingList,
  CourseRegistrationList,
  EventRegistrationList,
  HallPlaceList,
  SupportRequestList,
} from '../components/students/StudentRecords';
import { campusRepository } from '../repositories/campusRepository';
import { AdvisingMeeting, CourseRegistration, EventRegistration, HallPlace, StudentProfile, SupportRequest } from '../types/campus';
import { AuthUser } from '../types/auth';
import { FormId } from '../types/forms';
import {
  canAdvise,
  canAllocateHousing,
  canEditStudents,
  canManageCatalog,
  canRegisterCourses,
  canRegisterEvents,
  canUpdateSupport,
} from '../ui/access';
import { demoPrefill } from '../survey/demoPrefill';
import { SurveyRenderer } from '../survey/SurveyRenderer';
import { Breadcrumbs, Button, emptyPanelClass, PageHeading, panelClass, PanelHeading, useDocumentTitle } from '../ui/components';
import { formatDate, fullName } from '../ui/format';
import { studentToSurvey } from '../repositories/surveyMapping';

interface StudentProfilePageProps {
  studentId: string;
  user: AuthUser;
  onOpenFormBuilder: (formId: FormId, onReturn?: () => void) => void;
  showToast: (message: string) => void;
  portal?: boolean;
}

type DialogState =
  | { kind: 'edit' }
  | { kind: 'advising'; meeting?: AdvisingMeeting }
  | { kind: 'support' }
  | { kind: 'support-status'; request: SupportRequest }
  | { kind: 'course' }
  | { kind: 'hall' }
  | { kind: 'delete' }
  | { kind: 'cancel-course'; course: CourseRegistration }
  | { kind: 'cancel-event'; event: EventRegistration }
  | { kind: 'cancel-hall'; place: HallPlace };

const BASIC_DETAILS = {
  showTitle: false,
  showNavigationButtons: false,
  readOnly: true,
  readOnlyMode: 'view',
  pages: [
    {
      name: 'basic',
      elements: [
        { type: 'text', name: 'studentNumber', title: 'Student ID' },
        { type: 'text', name: 'fullName', title: 'Full name', startWithNewLine: false },
        { type: 'text', name: 'dateOfBirth', title: 'Date of birth' },
        { type: 'text', name: 'programme', title: 'Programme', startWithNewLine: false },
        { type: 'text', name: 'department', title: 'Department' },
        { type: 'text', name: 'academicYear', title: 'Academic year', startWithNewLine: false },
        { type: 'text', name: 'status', title: 'Enrollment status' },
      ],
    },
  ],
};

const CONTACT_DETAILS = {
  showTitle: false,
  showNavigationButtons: false,
  readOnly: true,
  readOnlyMode: 'view',
  pages: [
    {
      name: 'contact',
      elements: [
        { type: 'text', name: 'phone', title: 'Phone' },
        { type: 'text', name: 'email', title: 'Email', startWithNewLine: false },
        { type: 'text', name: 'address', title: 'Address' },
      ],
    },
  ],
};

function displayValue(value: string): string {
  return value || '—';
}

export const StudentProfilePage: React.FC<StudentProfilePageProps> = ({
  studentId,
  user,
  onOpenFormBuilder,
  showToast,
  portal = false,
}) => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  useDocumentTitle(profile ? fullName(profile.firstName, profile.lastName) : 'Student');

  const load = () => {
    setLoading(true);
    campusRepository
      .student(studentId)
      .then((next) => {
        setProfile(next);
        setError('');
      })
      .catch((loadError: Error) => setError(loadError.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    return campusRepository.subscribe(load);
    // Reload when the open student changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  if (loading && !profile) return <p className="text-muted-foreground">Loading student record…</p>;
  if (error || !profile) {
    return (
      <section className={emptyPanelClass}>
        <h2 className="text-base font-medium">Student record unavailable</h2>
        <p className="mt-2 text-sm text-muted-foreground">{error || 'This student was not found.'}</p>
      </section>
    );
  }

  const name = fullName(profile.firstName, profile.lastName);
  const basicDetails = {
    studentNumber: displayValue(profile.studentNumber),
    fullName: displayValue(name),
    dateOfBirth: formatDate(profile.dateOfBirth),
    programme: displayValue(profile.programmeName),
    department: displayValue(profile.departmentName),
    academicYear: displayValue(profile.academicYear),
    status: displayValue(profile.status),
  };
  const contactDetails = {
    phone: displayValue(profile.phone),
    email: displayValue(profile.email),
    address: displayValue(profile.address),
  };
  const openBuilder = (formId: FormId, next: DialogState) => {
    setDialog(null);
    onOpenFormBuilder(formId, () => setDialog(next));
  };
  const customize = canManageCatalog(user.role) ? openBuilder : undefined;

  return (
    <>
      {!portal && <Breadcrumbs items={[{ label: 'Manage Students', path: '/manage' }, { label: name }]} />}
      <PageHeading title={name} description={`${profile.studentNumber} · ${profile.programmeName}`} icon="user" />
      <div className="mb-5 flex flex-wrap gap-2">
        {canEditStudents(user.role) && (
          <Button icon="edit-2" onClick={() => setDialog({ kind: 'edit' })}>
            Edit Student
          </Button>
        )}
        {canAdvise(user.role) && (
          <Button icon="calendar" onClick={() => setDialog({ kind: 'advising' })}>
            Add Advising Meeting
          </Button>
        )}
        <Button icon="file-plus" onClick={() => setDialog({ kind: 'support' })}>
          Create Support Request
        </Button>
        {canRegisterCourses(user.role) && (
          <Button icon="book" onClick={() => setDialog({ kind: 'course' })}>
            Register for Another Course
          </Button>
        )}
        {canAllocateHousing(user.role) && !profile.accommodation.some((place) => place.status === 'Allocated') && (
          <Button icon="home" onClick={() => setDialog({ kind: 'hall' })}>
            Request a Hall Place
          </Button>
        )}
        {canEditStudents(user.role) && (
          <Button variant="danger" onClick={() => setDialog({ kind: 'delete' })}>
            Remove Student
          </Button>
        )}
      </div>

      <section className={`${panelClass} mb-4`}>
        <PanelHeading title="Basic Details" icon="user" />
        <SurveyRenderer
          id="student-basic-details"
          schema={BASIC_DETAILS}
          data={basicDetails}
          readOnly
          hideTitle
          showNavigation={false}
        />
      </section>

      <section className={`${panelClass} mb-4`}>
        <PanelHeading title="Contact Details" icon="file-text" />
        <SurveyRenderer
          id="student-contact-details"
          schema={CONTACT_DETAILS}
          data={contactDetails}
          readOnly
          hideTitle
          showNavigation={false}
        />
      </section>

      <section className={`${panelClass} mb-4`}>
        <PanelHeading title="Course Registrations" icon="book" />
        <CourseRegistrationList
          courses={profile.courses}
          onCancel={
            canRegisterCourses(user.role) || user.studentId === profile.id
              ? (course) => setDialog({ kind: 'cancel-course', course })
              : undefined
          }
        />
      </section>

      <section className={`${panelClass} mb-4`}>
        <PanelHeading title="Event Registrations" icon="calendar" />
        <EventRegistrationList
          events={profile.events}
          onCancel={canRegisterEvents(user.role) ? (event) => setDialog({ kind: 'cancel-event', event }) : undefined}
        />
      </section>

      <section className={`${panelClass} mb-4`}>
        <PanelHeading title="Accommodation" icon="home" />
        <HallPlaceList
          places={profile.accommodation}
          onCancel={canAllocateHousing(user.role) ? (place) => setDialog({ kind: 'cancel-hall', place }) : undefined}
        />
      </section>

      <section className={`${panelClass} mb-4`}>
        <PanelHeading title="Academic Advising" icon="calendar" />
        <AdvisingList
          meetings={profile.advising}
          onEdit={canAdvise(user.role) ? (meeting) => setDialog({ kind: 'advising', meeting }) : undefined}
        />
      </section>

      <section className={panelClass}>
        <PanelHeading title="Support Requests" icon="clipboard" />
        <SupportRequestList
          requests={profile.supportRequests}
          onUpdate={canUpdateSupport(user.role) ? (request) => setDialog({ kind: 'support-status', request }) : undefined}
        />
      </section>

      {dialog?.kind === 'edit' && (
        <SurveyDialog
          formId="edit-student"
          heading="Edit Student"
          data={studentToSurvey(profile)}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('edit-student', dialog))}
          onSave={async (data) => {
            await campusRepository.updateStudent(profile.id, data);
            showToast('Student updated.');
          }}
        />
      )}
      {dialog?.kind === 'advising' && (
        <SurveyDialog
          formId="advising"
          heading={dialog.meeting ? 'Edit Advising Meeting' : 'Add Advising Meeting'}
          data={
            dialog.meeting
              ? {
                  meeting_date: dialog.meeting.meetingDate,
                  advisor_id: dialog.meeting.advisorId,
                  topic: dialog.meeting.topic,
                  notes: dialog.meeting.notes,
                  follow_up_date: dialog.meeting.followUpDate,
                }
              : undefined
          }
          onClose={() => setDialog(null)}
          prefill={dialog.meeting ? undefined : demoPrefill.advising}
          onCustomize={customize && (() => customize('advising', dialog))}
          onSave={async (data) => {
            await campusRepository.saveAdvising(profile.id, data, dialog.meeting?.id);
            showToast('Advising meeting saved.');
          }}
        />
      )}
      {dialog?.kind === 'support' && (
        <SurveyDialog
          formId="support-request"
          heading="Create Support Request"
          prefill={demoPrefill.supportRequest}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('support-request', dialog))}
          onSave={async (data) => {
            await campusRepository.saveSupport(profile.id, data);
            showToast('Support request created.');
          }}
        />
      )}
      {dialog?.kind === 'support-status' && (
        <SurveyDialog
          formId="support-status"
          heading="Update Support Request"
          data={{ status: dialog.request.status, assigned_to: dialog.request.assignedTo }}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('support-status', dialog))}
          onSave={async (data) => {
            await campusRepository.updateSupport(dialog.request.id, data);
            showToast('Support request updated.');
          }}
        />
      )}
      {dialog?.kind === 'course' && (
        <SurveyDialog
          formId="course-registration"
          heading="Register for a Course"
          data={{ student_number: profile.studentNumber }}
          prefill={{
            ...demoPrefill.courseRegistration,
            student_number: profile.studentNumber,
            course_code: profile.courses.some((course) => course.courseCode === demoPrefill.courseRegistration.course_code)
              ? ''
              : demoPrefill.courseRegistration.course_code,
            notes: `${name} asked to join this course.`,
          }}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('course-registration', dialog))}
          configure={(model) => {
            const question = model.getQuestionByName('student_number');
            if (question) question.readOnly = true;
            let courses: { courseCode: string; prerequisites: unknown[] }[] = [];
            const sync = () => {
              const course = courses.find((item) => item.courseCode === model.getValue('course_code'));
              const confirmation = model.getQuestionByName('prerequisite_confirmation');
              if (!confirmation) return;
              const needed = !!course?.prerequisites.length;
              confirmation.visible = needed || !course;
              confirmation.isRequired = needed;
              if (course && !needed) model.setValue('prerequisite_confirmation', true);
            };
            void campusRepository.courses().then((rows) => {
              courses = rows;
              sync();
            });
            model.onValueChanged.add((_, options) => {
              if (options.name === 'course_code') sync();
            });
          }}
          onSave={async (data) => {
            const code = String(data.course_code ?? '');
            const course = (await campusRepository.courses()).find((item) => item.courseCode === code);
            if (!course) throw new Error('Select a course.');
            await campusRepository.registerForCourse(course.id, {
              ...data,
              prerequisite_confirmation: course.prerequisites.length ? data.prerequisite_confirmation : true,
            });
            showToast('Course registration saved.');
          }}
        />
      )}
      {dialog?.kind === 'hall' && (
        <SurveyDialog
          formId="accommodation-application"
          heading="Request a Hall Place"
          data={{ student_number: profile.studentNumber }}
          prefill={{
            ...demoPrefill.hallApplication,
            student_number: profile.studentNumber,
            notes: `${name} asked for a hall place.`,
          }}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('accommodation-application', dialog))}
          configure={(model) => {
            const question = model.getQuestionByName('student_number');
            if (question) question.readOnly = true;
          }}
          onSave={async (data) => {
            const id = String(data.residence_id ?? '');
            if (!id) throw new Error('Select a hall.');
            await campusRepository.allocateResidence(id, data);
            showToast('Hall place saved.');
          }}
        />
      )}
      {dialog?.kind === 'delete' && (
        <Modal
          heading="Remove student"
          description="This deletes the student record and the related registrations, meetings, and requests."
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button onClick={() => setDialog(null)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={() => {
                  campusRepository
                    .deleteStudent(profile.id)
                    .then(() => {
                      showToast('Student removed.');
                      navigate('/manage');
                    })
                    .catch((deleteError: Error) => setError(deleteError.message));
                }}
              >
                Remove Student
              </Button>
            </>
          }
        >
          <p>Remove {name} ({profile.studentNumber}) from the campus records?</p>
        </Modal>
      )}
      {dialog?.kind === 'cancel-course' && (
        <Modal
          heading="Cancel registration"
          description="The place opens again for another student."
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button onClick={() => setDialog(null)}>Keep Registration</Button>
              <Button
                variant="danger"
                onClick={() => {
                  campusRepository
                    .cancelCourseRegistration(dialog.course.courseId, dialog.course.id)
                    .then(() => {
                      setDialog(null);
                      showToast('Course registration cancelled.');
                    })
                    .catch((cancelError: Error) => setError(cancelError.message));
                }}
              >
                Cancel Registration
              </Button>
            </>
          }
        >
          <p>
            Cancel the registration for {dialog.course.courseCode} {dialog.course.courseName}?
          </p>
        </Modal>
      )}
      {dialog?.kind === 'cancel-event' && (
        <Modal
          heading="Cancel registration"
          description="The place opens again for another student."
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button onClick={() => setDialog(null)}>Keep Registration</Button>
              <Button
                variant="danger"
                onClick={() => {
                  campusRepository
                    .cancelEventRegistration(dialog.event.eventId, dialog.event.id)
                    .then(() => {
                      setDialog(null);
                      showToast('Event registration cancelled.');
                    })
                    .catch((cancelError: Error) => setError(cancelError.message));
                }}
              >
                Cancel Registration
              </Button>
            </>
          }
        >
          <p>Cancel the registration for {dialog.event.eventName}?</p>
        </Modal>
      )}
      {dialog?.kind === 'cancel-hall' && (
        <Modal
          heading="Cancel hall place"
          description="The place opens again for another student."
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button onClick={() => setDialog(null)}>Keep Hall Place</Button>
              <Button
                variant="danger"
                onClick={() => {
                  campusRepository
                    .cancelHallPlace(dialog.place.residenceId, dialog.place.id)
                    .then(() => {
                      setDialog(null);
                      showToast('Hall place cancelled.');
                    })
                    .catch((cancelError: Error) => setError(cancelError.message));
                }}
              >
                Cancel Hall Place
              </Button>
            </>
          }
        >
          <p>Cancel the place in {dialog.place.residenceName}?</p>
        </Modal>
      )}
    </>
  );
};
