import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SurveyDialog } from '../components/forms/SurveyDialog';
import { FilterFieldConfig, RecordBrowser, recordChoices, recordColumn } from '../components/RecordBrowser';
import { campusRepository } from '../repositories/campusRepository';
import { Course } from '../types/campus';
import { AuthUser } from '../types/auth';
import { FormId } from '../types/forms';
import { canManageCatalog, canRegisterCourses } from '../ui/access';
import { Breadcrumbs, Button, emptyPanelClass, PageHeading, panelClass, PanelHeading, Pill, useDocumentTitle } from '../ui/components';
import { placesLabel } from '../ui/format';
import { demoPrefill } from '../survey/demoPrefill';

interface CoursesPageProps {
  user: AuthUser;
  onOpenFormBuilder: (formId: FormId, onReturn?: () => void) => void;
  showToast: (message: string) => void;
  ownStudentNumber?: string;
}

type DialogState = { kind: 'edit'; course?: Course } | { kind: 'register'; course: Course };

const PAGE_SIZE = 10;
const SEARCH_FIELDS = ['courseCode', 'name', 'instructor'];
const FILTER_FIELDS: FilterFieldConfig[] = [
  { name: 'department', showInQuickFilters: false },
  { name: 'semester' },
  { name: 'credits', showInQuickFilters: false },
  { name: 'availablePlaces', showInQuickFilters: false },
  { name: 'status' },
];

export const CoursesPage: React.FC<CoursesPageProps> = ({ user, onOpenFormBuilder, showToast, ownStudentNumber }) => {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<Course[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const openBuilder = (formId: FormId, next: DialogState) => {
    setDialog(null);
    onOpenFormBuilder(formId, () => setDialog(next));
  };
  const customize = canManageCatalog(user.role) ? openBuilder : undefined;
  const course = courses.find((item) => item.id === courseId);
  useDocumentTitle(course ? course.courseCode : 'Courses');

  useEffect(() => {
    const load = () =>
      campusRepository
        .courses()
        .then((rows) => {
          setCourses(rows);
          setError('');
        })
        .catch((loadError: Error) => setError(loadError.message))
        .finally(() => setLoading(false));
    load();
    return campusRepository.subscribe(load);
  }, []);

  const columns = useMemo(
    () => [
      recordColumn('courseCode', 'Code'),
      recordColumn('name', 'Course'),
      recordColumn('department', 'Department', {
        choices: recordChoices(courses.map((item) => item.departmentName)),
        visible: false,
      }),
      recordColumn('semester', 'Semester', { choices: ['Semester 1', 'Semester 2'] }),
      recordColumn('credits', 'Credits', { inputType: 'number' }),
      recordColumn('instructor', 'Instructor'),
      recordColumn('availablePlaces', 'Open places', { inputType: 'number' }),
      recordColumn('status', 'Status', { choices: ['Active', 'Inactive'] }),
    ],
    [courses],
  );

  const records = useMemo(
    () =>
      courses.map((item) => ({
        id: item.id,
        cells: {
          courseCode: item.courseCode,
          name: item.name,
          department: item.departmentName,
          semester: item.semester,
          credits: item.credits,
          instructor: item.instructor,
          availablePlaces: item.availablePlaces,
          status: item.status === 'active' ? 'Active' : 'Inactive',
        },
      })),
    [courses],
  );

  if (courseId && !loading && !course) {
    return (
      <section className={emptyPanelClass}>
        <h2 className="text-base font-medium">Course not found</h2>
        <Link to="/courses" className="mt-3 inline-flex text-primary">
          Back to courses
        </Link>
      </section>
    );
  }

  return (
    <>
      {course ? (
        <>
          <Breadcrumbs items={[{ label: 'Courses', path: '/courses' }, { label: course.courseCode }]} />
          <PageHeading title={`${course.courseCode} · ${course.name}`} description={course.departmentName} icon="book" />
          <div className="mb-5 flex flex-wrap gap-2">
            {canRegisterCourses(user.role) && course.status === 'active' && (
              <Button variant="primary" onClick={() => setDialog({ kind: 'register', course })}>
                Register Student
              </Button>
            )}
            {canManageCatalog(user.role) && (
              <Button icon="edit-2" onClick={() => setDialog({ kind: 'edit', course })}>
                Edit Course
              </Button>
            )}
          </div>
          <section className={panelClass}>
            <PanelHeading title="Course Details" icon="book">
              <Pill tone={course.status === 'active' ? 'brand' : 'neutral'}>{course.status === 'active' ? 'Active' : 'Inactive'}</Pill>
            </PanelHeading>
            <div className="grid gap-4 px-4 py-4 text-sm md:grid-cols-2">
              <p><span className="text-muted-foreground">Semester · </span>{course.semester}</p>
              <p><span className="text-muted-foreground">Credits · </span>{course.credits}</p>
              <p><span className="text-muted-foreground">Instructor · </span>{course.instructor}</p>
              <p><span className="text-muted-foreground">Places · </span>{placesLabel(course.availablePlaces, course.capacity)}</p>
              <p className="md:col-span-2">{course.description}</p>
              <p className="md:col-span-2">
                <span className="text-muted-foreground">Prerequisites · </span>
                {course.prerequisites.length ? course.prerequisites.map((item) => `${item.courseCode} ${item.name}`).join(', ') : 'None'}
              </p>
            </div>
          </section>
        </>
      ) : (
        <>
          <PageHeading
            title="Courses"
            description="Open a course to see its places, prerequisites, and registrations."
            icon="book"
            action={
              canManageCatalog(user.role) ? (
                <Button variant="primary" icon="plus" onClick={() => setDialog({ kind: 'edit' })}>
                  Create Course
                </Button>
              ) : undefined
            }
          />
          {error && <p className="mb-4 rounded-lg bg-danger/10 px-2.5 py-2 text-sm text-danger">{error}</p>}
          {loading ? (
            <p className="text-muted-foreground">Loading courses…</p>
          ) : (
            <section className={panelClass}>
              <RecordBrowser
                kind="matrix"
                hostId="records-courses"
                records={records}
                columns={columns}
                filterFields={FILTER_FIELDS}
                searchFields={SEARCH_FIELDS}
                searchPlaceholder="Course code, name, or instructor"
                pageSize={PAGE_SIZE}
                getRowActions={(id) => {
                  const item = courses.find((row) => row.id === id);
                  if (!item) return [];
                  return [
                    {
                      id: 'open-course',
                      title: 'Open',
                      ariaLabel: `Open Course: ${item.courseCode} ${item.name}`,
                      run: () => navigate(`/courses/${item.id}`),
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
          formId="course-admin"
          heading={dialog.course ? 'Edit Course' : 'Create Course'}
          data={
            dialog.course
              ? {
                  course_code: dialog.course.courseCode,
                  name: dialog.course.name,
                  department_id: dialog.course.departmentId,
                  semester: dialog.course.semester,
                  credits: dialog.course.credits,
                  capacity: dialog.course.capacity,
                  instructor: dialog.course.instructor,
                  status: dialog.course.status === 'inactive' ? 'Inactive' : 'Active',
                  description: dialog.course.description,
                  prerequisites: dialog.course.prerequisites.map((item) => item.courseCode),
                }
              : { status: 'Active' }
          }
          prefill={dialog.course ? undefined : demoPrefill.newCourse}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('course-admin', dialog))}
          onSave={async (data) => {
            await campusRepository.saveCourse(data, dialog.course?.id);
            showToast('Course saved.');
          }}
          configure={(model) => {
            if (dialog.course) {
              const question = model.getQuestionByName('course_code');
              if (question) question.readOnly = true;
            }
          }}
        />
      )}
      {dialog?.kind === 'register' && (
        <SurveyDialog
          formId="course-registration"
          heading={`Register for ${dialog.course.courseCode}`}
          description={placesLabel(dialog.course.availablePlaces, dialog.course.capacity)}
          data={{ course_code: dialog.course.courseCode, student_number: ownStudentNumber ?? '' }}
          prefill={demoPrefill.courseRegistration}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('course-registration', dialog))}
          configure={(model) => {
            const question = model.getQuestionByName('course_code');
            if (question) question.readOnly = true;
          }}
          onSave={async (data) => {
            await campusRepository.registerForCourse(dialog.course.id, data);
            showToast('Course registration saved.');
          }}
        />
      )}
    </>
  );
};
