import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FilterFieldConfig, RecordBrowser, recordChoices, recordColumn } from '../components/RecordBrowser';
import { campusRepository } from '../repositories/campusRepository';
import { Student } from '../types/campus';
import { PageHeading, panelClass, useDocumentTitle } from '../ui/components';
import { fullName } from '../ui/format';

const PAGE_SIZE = 10;
const STATUSES = ['Enrolled', 'On Leave', 'Graduated', 'Withdrawn'];
const SEARCH_FIELDS = ['name', 'studentNumber'];

const FILTER_FIELDS: FilterFieldConfig[] = [
  { name: 'dateOfBirth' },
  { name: 'programme' },
  { name: 'department', showInQuickFilters: false },
  { name: 'academicYear', showInQuickFilters: false },
  { name: 'status' },
];

export const ManageStudentsPage: React.FC = () => {
  useDocumentTitle('Manage Students');
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = () =>
      campusRepository
        .students()
        .then((rows) => {
          setStudents(rows);
          setError('');
        })
        .catch((loadError: Error) => setError(loadError.message))
        .finally(() => setLoading(false));
    load();
    return campusRepository.subscribe(load);
  }, []);

  const columns = useMemo(
    () => [
      recordColumn('name', 'Name'),
      recordColumn('studentNumber', 'Student ID'),
      recordColumn('programme', 'Programme', { choices: recordChoices(students.map((student) => student.programmeName)) }),
      recordColumn('department', 'Department', {
        choices: recordChoices(students.map((student) => student.departmentName)),
        visible: false,
      }),
      recordColumn('academicYear', 'Academic year', {
        choices: recordChoices(students.map((student) => student.academicYear)),
        visible: false,
      }),
      recordColumn('dateOfBirth', 'Date of birth', { inputType: 'date', visible: false }),
      recordColumn('status', 'Status', { choices: STATUSES }),
    ],
    [students],
  );

  const records = useMemo(
    () =>
      students.map((student) => ({
        id: student.id,
        cells: {
          name: fullName(student.firstName, student.lastName),
          studentNumber: student.studentNumber,
          programme: student.programmeName,
          department: student.departmentName,
          academicYear: student.academicYear,
          dateOfBirth: student.dateOfBirth,
          status: student.status,
        },
      })),
    [students],
  );

  return (
    <>
      <PageHeading
        title="Manage Students"
        description="Search by name or student ID. Open a student to see their details and profile."
        icon="users"
      />
      {error && <p className="mb-4 rounded-lg bg-danger/10 px-2.5 py-2 text-sm text-danger">{error}</p>}
      {loading ? (
        <p className="text-muted-foreground">Loading students…</p>
      ) : (
        <section className={panelClass}>
          <RecordBrowser
            kind="matrix"
            hostId="records-students"
            records={records}
            columns={columns}
            filterFields={FILTER_FIELDS}
            searchFields={SEARCH_FIELDS}
            searchPlaceholder="Name or student ID"
            pageSize={PAGE_SIZE}
            noEntriesText="No students matched your search."
            getRowActions={(id) => {
              const student = students.find((item) => item.id === id);
              if (!student) return [];
              return [
                {
                  id: 'open-profile',
                  title: 'Open Profile',
                  ariaLabel: `Open Profile: ${fullName(student.firstName, student.lastName)}`,
                  run: () => navigate(`/students/${student.id}`),
                },
              ];
            }}
          />
        </section>
      )}
    </>
  );
};
