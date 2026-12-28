import { useEffect, useMemo, useRef, useState } from 'react';
import { IAction, Model, PanelModel, Question, QuestionFilterModel, QuestionMatrixDropdownModel } from 'survey-core';
import { Survey } from 'survey-react-ui';
// Loads the shadcn adapter, the Lucide icons, and the checkbox icon fix.
import '../survey/SurveyRenderer';
import { demoTools } from '../theme/demoTools';
import { cx } from '../ui/components';
import { formatDate } from '../ui/format';

export interface RecordAction {
  id: string;
  /** Visible label. */
  title: string;
  /** Accessible name when it must be longer than the visible label. */
  ariaLabel?: string;
  run: () => void;
}

export interface FilterFieldConfig {
  name: string;
  title?: string;
  showInQuickFilters?: boolean;
}

export interface MatrixRecord {
  id: string;
  cells: Record<string, unknown>;
}

export interface PanelRecord {
  id: string;
  panel: Record<string, unknown>;
}

type SchemaElement = Record<string, unknown>;

/** Read-only matrix column. A choices list makes it a dropdown, so the filter offers those values. */
export function recordColumn(name: string, title: string, extra: SchemaElement = {}): SchemaElement {
  return { name, title, cellType: extra.choices ? 'dropdown' : 'text', readOnly: true, ...extra };
}

/** Read-only Dynamic Panel question. A choices list makes it a dropdown. */
export function recordField(name: string, title: string, extra: SchemaElement = {}): SchemaElement {
  return { type: extra.choices ? 'dropdown' : 'text', name, title, readOnly: true, ...extra };
}

/** Distinct non-empty values, for a dropdown column whose options come from the records. */
export function recordChoices(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

interface RecordBrowserProps {
  kind: 'matrix' | 'panel';
  records: MatrixRecord[] | PanelRecord[];
  columns?: SchemaElement[];
  panelElements?: SchemaElement[];
  templateTitle?: string;
  searchFields?: string[];
  filterFields?: FilterFieldConfig[];
  searchPlaceholder?: string;
  pageSize?: number;
  /** Defaults to true. Short lists turn sorting off. */
  allowSort?: boolean;
  /** DOM id. Also prefixes SurveyJS element ids. */
  hostId: string;
  className?: string;
  noEntriesText?: string;
  getRowActions?: (id: string) => RecordAction[];
  getPanelActions?: (id: string) => RecordAction[];
}

function sameJson(left: unknown, right: unknown): boolean {
  return JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
}

function applyRecords(question: Question, kind: 'matrix' | 'panel', records: MatrixRecord[] | PanelRecord[]): void {
  if (kind === 'panel') {
    const value = (records as PanelRecord[]).map((record) => record.panel);
    if (!sameJson(question.value, value)) question.value = value;
    return;
  }
  const matrix = question as Question & { rows: unknown };
  const rowIds = (records as MatrixRecord[]).map((record) => record.id);
  const currentIds = (Array.isArray(matrix.rows) ? matrix.rows : []).map((row: unknown) =>
    typeof row === 'string' ? row : (row as { value?: string }).value,
  );
  if (!sameJson(currentIds, rowIds)) matrix.rows = rowIds;
  const value: Record<string, unknown> = {};
  (records as MatrixRecord[]).forEach((record) => {
    value[record.id] = record.cells;
  });
  if (!sameJson(question.value, value)) question.value = value;
}

function buildSchema(props: Omit<RecordBrowserProps, 'records' | 'hostId'>): object {
  const record =
    props.kind === 'panel'
      ? {
          type: 'paneldynamic',
          name: 'records',
          titleLocation: 'hidden',
          allowAddPanel: false,
          allowRemovePanel: false,
          allowSort: props.allowSort ?? true,
          panelsState: 'collapsed',
          pageSize: props.pageSize,
          templateTitle: props.templateTitle,
          noEntriesText: props.noEntriesText ?? 'No records match these filters.',
          noEntriesReadonlyText: props.noEntriesText ?? 'No records match these filters.',
          templateElements: [{ type: 'text', name: 'id', title: 'Id', visible: false }, ...(props.panelElements ?? [])],
        }
      : {
          type: 'matrixdropdown',
          name: 'records',
          titleLocation: 'hidden',
          cellType: 'text',
          readOnly: true,
          readOnlyMode: 'view',
          allowSort: props.allowSort ?? true,
          pageSize: props.pageSize,
          noRowsText: props.noEntriesText ?? 'No records match these filters.',
          columns: props.columns,
        };
  const filter = props.searchFields?.length
    ? [
        {
          type: 'filter',
          name: 'recordFilter',
          titleLocation: 'hidden',
          targetQuestion: 'records',
          showPresets: false,
          showSearchBar: true,
          showQuickFilters: true,
          showAllFiltersButton: true,
          searchFields: props.searchFields,
          searchPlaceholder: props.searchPlaceholder,
          ...(props.filterFields ? { fields: props.filterFields } : {}),
        },
      ]
    : [];
  return {
    showTitle: false,
    showNavigationButtons: 'none',
    pages: [{ name: 'recordsPage', elements: [...filter, record] }],
  };
}

/** Multi-Select Matrix or Dynamic Panel with a Filter. The model is created once so paging and filters survive parent renders. */
export function RecordBrowser({
  kind,
  records,
  columns,
  panelElements,
  templateTitle,
  searchFields,
  filterFields,
  searchPlaceholder,
  pageSize = 5,
  allowSort,
  hostId,
  className,
  noEntriesText,
  getRowActions,
  getPanelActions,
}: RecordBrowserProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rowActionsRef = useRef(getRowActions);
  const panelActionsRef = useRef(getPanelActions);
  const [matrixEmpty, setMatrixEmpty] = useState(kind === 'matrix' && records.length === 0);
  rowActionsRef.current = getRowActions;
  panelActionsRef.current = getPanelActions;

  const schemaKey = JSON.stringify(
    buildSchema({ kind, columns, panelElements, templateTitle, searchFields, filterFields, searchPlaceholder, pageSize, allowSort, noEntriesText }),
  );

  const survey = useMemo(() => {
    const model = new Model({
      ...JSON.parse(schemaKey),
      questionErrorLocation: 'bottom',
      showQuestionNumbers: 'off',
      showCompletePage: false,
      widthMode: 'responsive',
    });
    model.elementIdPrefix = hostId + '-';
    model.autoFocusFirstQuestion = false;
    model.showCompleteButton = false;
    model.onCompleting.add((_, options) => {
      options.allow = false;
    });
    const pushActions = (target: IAction[], planned: RecordAction[], invoke: (id: string) => void) => {
      if (planned.some((item) => target.some((existing) => existing.id === item.id))) return;
      planned.forEach((item) => {
        target.push({
          id: item.id,
          title: item.title,
          ariaLabel: item.ariaLabel,
          location: 'end',
          showTitle: true,
          disableShrink: true,
          disableHide: true,
          appearance: { style: 'brand', mode: 'tertiary', size: 'small' },
          action: () => invoke(item.id),
        });
      });
    };
    // Cells keep ISO dates for sorting and filtering, and show the campus date format.
    model.onGetQuestionDisplayValue.add((_, options) => {
      const question = options.question as Question & { inputType?: string };
      if ((question.inputType === 'date' || question.inputType === 'datetime-local') && question.value) {
        options.displayValue = formatDate(String(question.value));
      }
    });
    model.onGetMatrixRowActions.add((_, options) => {
      if (options.question.name !== 'records') return;
      const rowName = options.row.rowName;
      const planned = rowActionsRef.current?.(rowName) ?? [];
      pushActions(options.actions, planned, (id) => {
        rowActionsRef.current?.(rowName)?.find((item) => item.id === id)?.run();
      });
    });
    model.onGetPanelFooterActions.add((_, options) => {
      if (options.question?.name !== 'records') return;
      const panel = options.panel as PanelModel;
      const recordId = String(panel.getQuestionByName('id')?.value ?? '');
      const planned = panelActionsRef.current?.(recordId) ?? [];
      pushActions(options.actions, planned, (id) => {
        panelActionsRef.current?.(recordId)?.find((item) => item.id === id)?.run();
      });
    });
    const filter = model.getQuestionByName('recordFilter') as QuestionFilterModel | null;
    if (filter && filterFields) {
      // The Filter control only searches its own fields. Let searchFields also name target fields
      // left out of filterFields, so a search-only field stays out of the All Filters dialog.
      const searchOnly = (searchFields ?? []).filter((name) => !filterFields.some((field) => field.name === name));
      if (searchOnly.length) {
        const getSearchFields = filter.getSearchFields.bind(filter);
        filter.getSearchFields = () => [
          ...getSearchFields(),
          ...searchOnly.map((name) => filter.findTargetFilterField(name)).filter(Boolean),
        ];
      }
    }
    const question = model.getQuestionByName('records');
    if (question) {
      // Leaving panels stay in the DOM until a height animation ends. Without this,
      // a filter can show the new rows and the previous ones together.
      question.blockAnimations();
      applyRecords(question, kind, records);
    }
    return model;
    // The schema key is the schema. Records are applied again in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schemaKey, hostId]);

  useEffect(() => {
    const question = survey.getQuestionByName('records');
    if (question) applyRecords(question, kind, records);
  }, [survey, kind, records]);

  useEffect(() => {
    if (kind !== 'matrix') return;
    const question = survey.getQuestionByName('records') as QuestionMatrixDropdownModel | null;
    if (!question) return;
    const update = () => setMatrixEmpty(question.visibleRows.length === 0);
    question.visibleRowsChangedCallback = update;
    update();
    return () => {
      question.visibleRowsChangedCallback = () => undefined;
    };
  }, [survey, kind, records]);

  useEffect(() => {
    if (hostRef.current) demoTools.mark(hostRef.current);
  }, []);

  return (
    <div
      id={hostId}
      ref={hostRef}
      className={cx('native-survey', kind === 'matrix' ? 'record-matrix' : 'record-panels', matrixEmpty && 'record-matrix--empty', className)}
    >
      <Survey model={survey} />
      {kind === 'matrix' && matrixEmpty && (
        <p className="px-4 py-4 text-sm text-muted-foreground">{noEntriesText ?? 'No records match these filters.'}</p>
      )}
    </div>
  );
}
