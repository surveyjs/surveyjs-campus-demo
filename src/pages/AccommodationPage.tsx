import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { SurveyDialog } from '../components/forms/SurveyDialog';
import { FilterFieldConfig, RecordBrowser, recordColumn } from '../components/RecordBrowser';
import { campusRepository } from '../repositories/campusRepository';
import { Residence } from '../types/campus';
import { AuthUser } from '../types/auth';
import { FormId } from '../types/forms';
import { canAllocateHousing, canManageCatalog } from '../ui/access';
import { Modal } from '../components/common/Dialog';
import { Breadcrumbs, Button, emptyPanelClass, PageHeading, panelClass, PanelHeading, Pill, useDocumentTitle } from '../ui/components';
import { demoPrefill } from '../survey/demoPrefill';

interface AccommodationPageProps {
  user: AuthUser;
  onOpenFormBuilder: (formId: FormId, onReturn?: () => void) => void;
  showToast: (message: string) => void;
  ownStudentNumber?: string;
}

type DialogState = { kind: 'edit'; residence?: Residence } | { kind: 'allocate'; residence?: Residence };

const PAGE_SIZE = 10;
const COLUMNS = [
  recordColumn('name', 'Hall'),
  recordColumn('category', 'Hall type', { choices: ['Catered', 'Self-catered', 'Accessible'] }),
  recordColumn('location', 'Location'),
  recordColumn('weeklyRate', 'Weekly rate (£)', { inputType: 'number' }),
  recordColumn('occupied', 'Occupied', { inputType: 'number' }),
  recordColumn('capacity', 'Capacity', { inputType: 'number' }),
  recordColumn('status', 'Status', { choices: ['Open', 'Full', 'Closed'] }),
];
const SEARCH_FIELDS = ['name', 'location'];
const FILTER_FIELDS: FilterFieldConfig[] = [
  { name: 'category' },
  { name: 'weeklyRate', showInQuickFilters: false },
  { name: 'occupied', showInQuickFilters: false },
  { name: 'capacity', showInQuickFilters: false },
  { name: 'status' },
];
const RESIDENT_COLUMNS = [
  recordColumn('studentName', 'Student'),
  recordColumn('studentNumber', 'Student ID'),
  recordColumn('roomType', 'Room type'),
  recordColumn('contract', 'Contract'),
  recordColumn('status', 'Status'),
];

export const AccommodationPage: React.FC<AccommodationPageProps> = ({ user, onOpenFormBuilder, showToast, ownStudentNumber }) => {
  const { residenceId } = useParams();
  const navigate = useNavigate();
  const [residences, setResidences] = useState<Residence[]>([]);
  const [detail, setDetail] = useState<Residence | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [pendingCancel, setPendingCancel] = useState<Residence['residents'][number] | null>(null);
  const openBuilder = (formId: FormId, next: DialogState) => {
    setDialog(null);
    onOpenFormBuilder(formId, () => setDialog(next));
  };
  const customize = canManageCatalog(user.role) ? openBuilder : undefined;
  useDocumentTitle(detail ? detail.name : 'Accommodation');

  useEffect(() => {
    const load = () =>
      campusRepository
        .residences()
        .then((rows) => {
          setResidences(rows);
          setError('');
        })
        .catch((loadError: Error) => setError(loadError.message))
        .finally(() => setLoading(false));
    load();
    return campusRepository.subscribe(load);
  }, []);

  useEffect(() => {
    if (!residenceId) {
      setDetail(null);
      return;
    }
    campusRepository
      .residence(residenceId)
      .then(setDetail)
      .catch((loadError: Error) => setError(loadError.message));
    return campusRepository.subscribe(() => {
      campusRepository.residence(residenceId).then(setDetail).catch(() => undefined);
    });
  }, [residenceId]);

  const residence = detail;
  const ownPlace = user.role === 'student' ? residence?.residents.find((person) => person.studentId === user.studentId) : undefined;

  const records = useMemo(
    () =>
      residences.map((item) => ({
        id: item.id,
        cells: {
          name: item.name,
          category: item.category,
          location: item.location,
          weeklyRate: item.weeklyRate,
          occupied: item.occupied,
          capacity: item.capacity,
          status: item.occupancyStatus,
        },
      })),
    [residences],
  );

  const residentRecords = useMemo(
    () =>
      (residence?.residents ?? []).map((person) => ({
        id: person.id,
        cells: {
          studentName: person.studentName,
          studentNumber: person.studentNumber,
          roomType: person.roomType,
          contract: person.contract,
          status: person.status,
        },
      })),
    [residence],
  );

  if (residenceId && !loading && error && !residence) {
    return (
      <section className={emptyPanelClass}>
        <h2 className="text-base font-medium">Hall not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
      </section>
    );
  }

  return (
    <>
      {residence ? (
        <>
          <Breadcrumbs items={[{ label: 'Accommodation', path: '/accommodation' }, { label: residence.name }]} />
          <PageHeading title={residence.name} description={residence.category} icon="home" />
          <div className="mb-5 flex flex-wrap gap-2">
            {canAllocateHousing(user.role) && residence.occupancyStatus === 'Open' && !ownPlace && (
              <Button variant="primary" onClick={() => setDialog({ kind: 'allocate', residence })}>
                Request a Hall Place
              </Button>
            )}
            {ownPlace && (
              <Button variant="danger" onClick={() => setPendingCancel(ownPlace)}>
                Cancel Hall Place
              </Button>
            )}
            {canManageCatalog(user.role) && (
              <Button icon="edit-2" onClick={() => setDialog({ kind: 'edit', residence })}>
                Edit Hall
              </Button>
            )}
          </div>
          <section className={`${panelClass} mb-4`}>
            <PanelHeading title="Hall Details" icon="home">
              <Pill>{residence.occupancyStatus}</Pill>
            </PanelHeading>
            <div className="grid gap-4 px-4 py-4 text-sm md:grid-cols-2">
              <p><span className="text-muted-foreground">Location · </span>{residence.location}</p>
              <p><span className="text-muted-foreground">Weekly rate · </span>£{residence.weeklyRate}</p>
              <p><span className="text-muted-foreground">Capacity · </span>{residence.capacity}</p>
              <p><span className="text-muted-foreground">Occupied · </span>{residence.occupied}</p>
              <p className="md:col-span-2">{residence.description}</p>
              {residence.baselineOccupancy > 0 && (
                <p className="text-sm text-muted-foreground md:col-span-2">
                  {residence.baselineOccupancy} earlier residents are included in the count and are not listed by name.
                </p>
              )}
            </div>
          </section>
          <section className={panelClass}>
            <PanelHeading title="Named Residents" icon="users" />
            {residence.residents.length ? (
              <RecordBrowser
                kind="matrix"
                hostId="records-residents"
                records={residentRecords}
                columns={RESIDENT_COLUMNS}
                getRowActions={(id) => {
                  const person = residence.residents.find((item) => item.id === id);
                  if (!person || (user.role === 'student' && person.studentId !== user.studentId)) return [];
                  const actions = [
                    {
                      id: 'open-profile',
                      title: 'Open Profile',
                      ariaLabel: `Open Profile: ${person.studentName}`,
                      run: () => navigate(`/students/${person.studentId}`),
                    },
                  ];
                  if (canAllocateHousing(user.role) && user.role !== 'student') {
                    actions.push({
                      id: 'cancel-place',
                      title: 'Cancel',
                      ariaLabel: `Cancel hall place: ${person.studentName}`,
                      run: () => setPendingCancel(person),
                    });
                  }
                  return actions;
                }}
              />
            ) : (
              <p className="px-4 py-4 text-sm text-muted-foreground">
                {user.role === 'student' ? 'You do not have a place in this hall.' : 'No named residents yet.'}
              </p>
            )}
          </section>
        </>
      ) : (
        <>
          <PageHeading
            title="Accommodation"
            description="Halls of residence, weekly rates, and student places."
            icon="home"
            action={
              canManageCatalog(user.role) ? (
                <Button variant="primary" icon="plus" onClick={() => setDialog({ kind: 'edit' })}>
                  Add Hall
                </Button>
              ) : undefined
            }
          />
          {error && <p className="mb-4 rounded-lg bg-danger/10 px-2.5 py-2 text-sm text-danger">{error}</p>}
          {loading ? (
            <p className="text-muted-foreground">Loading halls…</p>
          ) : (
            <section className={panelClass}>
              <RecordBrowser
                kind="matrix"
                hostId="records-halls"
                records={records}
                columns={COLUMNS}
                filterFields={FILTER_FIELDS}
                searchFields={SEARCH_FIELDS}
                searchPlaceholder="Hall or location"
                pageSize={PAGE_SIZE}
                noEntriesText="No halls match these filters."
                getRowActions={(id) => {
                  const item = residences.find((row) => row.id === id);
                  if (!item) return [];
                  return [
                    {
                      id: 'open-hall',
                      title: 'Details',
                      ariaLabel: `Open Hall: ${item.name}`,
                      run: () => navigate(`/accommodation/${item.id}`),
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
          formId="accommodation-admin"
          heading={dialog.residence ? 'Edit Hall' : 'Add Hall'}
          data={
            dialog.residence
              ? {
                  name: dialog.residence.name,
                  category: dialog.residence.category,
                  description: dialog.residence.description,
                  location: dialog.residence.location,
                  weekly_rate: dialog.residence.weeklyRate,
                  capacity: dialog.residence.capacity,
                  status: dialog.residence.status === 'closed' ? 'Closed' : 'Open',
                }
              : { status: 'Open' }
          }
          prefill={dialog.residence ? undefined : demoPrefill.newHall}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('accommodation-admin', dialog))}
          onSave={async (data) => {
            await campusRepository.saveResidence(data, dialog.residence?.id);
            showToast('Hall saved.');
          }}
        />
      )}
      {dialog?.kind === 'allocate' && (
        <SurveyDialog
          formId="accommodation-application"
          heading={dialog.residence ? `Request a place in ${dialog.residence.name}` : 'Request a Hall Place'}
          data={{ student_number: ownStudentNumber ?? '', residence_id: dialog.residence?.id ?? '' }}
          prefill={{
            ...demoPrefill.hallApplication,
            student_number:
              user.role === 'student'
                ? ownStudentNumber ?? ''
                : dialog.residence?.residents.some((person) => person.studentNumber === demoPrefill.hallApplication.student_number)
                  ? ''
                  : demoPrefill.hallApplication.student_number,
            residence_id: dialog.residence?.id ?? demoPrefill.hallApplication.residence_id,
            notes: dialog.residence ? `Requesting a place in ${dialog.residence.name}.` : demoPrefill.hallApplication.notes,
          }}
          onClose={() => setDialog(null)}
          onCustomize={customize && (() => customize('accommodation-application', dialog))}
          configure={(model) => {
            if (user.role === 'student') {
              const student = model.getQuestionByName('student_number');
              if (student) student.readOnly = true;
            }
            if (dialog.residence) {
              const hall = model.getQuestionByName('residence_id');
              if (hall) hall.readOnly = true;
            }
          }}
          onSave={async (data) => {
            const id = String(data.residence_id ?? dialog.residence?.id ?? '');
            if (!id) throw new Error('Select a hall.');
            await campusRepository.allocateResidence(id, data);
            showToast('Hall place saved.');
          }}
        />
      )}
      {pendingCancel && residence && (
        <Modal
          heading="Cancel hall place"
          description="The place opens again for another student."
          onClose={() => setPendingCancel(null)}
          footer={
            <>
              <Button onClick={() => setPendingCancel(null)}>Keep Hall Place</Button>
              <Button
                variant="danger"
                onClick={() => {
                  campusRepository
                    .cancelHallPlace(residence.id, pendingCancel.id)
                    .then(() => {
                      setPendingCancel(null);
                      showToast('Hall place cancelled.');
                    })
                    .catch((cancelError: Error) => {
                      setPendingCancel(null);
                      setError(cancelError.message);
                    });
                }}
              >
                Cancel Hall Place
              </Button>
            </>
          }
        >
          <p>
            Cancel the hall place of {pendingCancel.studentName} in {residence.name}?
          </p>
        </Modal>
      )}
    </>
  );
};
