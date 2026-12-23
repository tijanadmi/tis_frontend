import { preparationAccess } from "../services/preparationAccess";
import { coordinator } from "../navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import styled, { createGlobalStyle } from "styled-components";
import Heading from "@tis/ui/Heading";
import Button from "@tis/ui/Button";
import Spinner from "@tis/ui/Spinner";
import SpinnerMini from "@tis/ui/SpinnerMini";
import MonthlyPreparationControls, {
  MonthlyPreparationPagination,
} from "../features/monthlyPreparation/MonthlyPreparationControls";
import toast from "react-hot-toast";
import MonthlyPreparationTable from "../features/monthlyPreparation/MonthlyPreparationTable";
import MonthlyPreparationEditToolbar from "../features/monthlyPreparation/MonthlyPreparationEditToolbar";
import MonthlyPreparationHistory, { HistoryIcon, PreparationHistoryAction } from "../features/monthlyPreparation/MonthlyPreparationHistory";
import MonthlyPreparationConflictDialog, { MonthlyPreparationDiscardDialog, MonthlyPreparationLeaveDialog, ReleaseWarning } from "../features/monthlyPreparation/MonthlyPreparationConflictDialog";
import { getMonthlyPreparation } from "../services/apiMMPreparation";
import { usePreparationEditSession } from "../features/monthlyPreparation/usePreparationEditSession";
import MonthlyPreparationDetails, { MonthlyPreparationCommissionDecisions } from "../features/monthlyPreparation/MonthlyPreparationDetails";
import {
  useMonthlyPreparation,

  usePreparationEventTypes,
} from "../features/monthlyPreparation/useMonthlyPreparation";

import { eventTime, preparationItemValues, reportDate } from "../features/monthlyPreparation/preparationDisplay";
import {
  createPreparationDraft,
  dropPreparationDraftChange,
  findPreparationDraftConflict,
  preparationDraftFingerprint,
  firstPreparationDraftConflict,
  rebasePreparationDraft,
  rebasePreparationDraftChange,
  validatePreparationDraft,
  matchesPreparationDraft,
  preparationGroupKey,
  projectPreparationDraft,
  setPreparationDraftValue,
} from "../features/monthlyPreparation/preparationDraft";
import { canEditPreparationField } from "../features/monthlyPreparation/preparationEditRules";

const PreparationLayout = createGlobalStyle`
  main:has(> div > [data-monthly-preparation]) {
    min-width: 0;
    min-height: 0;
    padding: .75rem clamp(.75rem, 2vw, 2rem);
  }

  @media (min-width: 900px) and (min-height: 650px) {
    main:has(> div > [data-monthly-preparation]) > div {
      height: 100%;
      min-height: 0;
    }
  }
`;

const Page = styled.section`
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: .35rem;

  @media (min-width: 900px) and (min-height: 650px) {
    flex: 1;
  }
`;

const Toolbar = styled.div`
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: .35rem 1rem;
`;

const Title = styled(Heading)`
  font-size: clamp(1.5rem, 1.6vw, 2rem);
  line-height: 1.2;
  font-weight: 600;
  text-align: left;
`;

const Results = styled.div`
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: .15rem;

  @media (min-width: 900px) and (min-height: 650px) {
    flex: 1;
  }
`;

const SplitArea = styled.div`
  display: grid;
  min-width: 0;
  height: max(30rem, 72dvh);
  grid-template-rows: minmax(10rem, var(--table-share)) auto minmax(6rem, var(--details-share));

  @media (min-width: 900px) and (min-height: 650px) {
    flex: 1 1 0;
    height: auto;
    min-height: 17rem;
  }
`;

const TablePane = styled.div`
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: .25rem;
`;

const Splitter = styled.div`
  display: grid;
  place-items: center;
  height: 1.2rem;
  cursor: row-resize;
  touch-action: none;

  &::before {
    content: "";
    width: 100%;
    border-top: 1px solid var(--color-grey-500);
  }

  &:hover::before, &:focus-visible::before {
    border-color: var(--color-grey-800);
  }
`;

const Summary = styled.div`
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: .25rem 1rem;
  font-size: 1.25rem;
`;

const Counts = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .25rem 1.35rem;
`;

const Notice = styled.div`
  display: flex;
  gap: .8rem;
  align-items: center;
  flex-wrap: wrap;
  font-size: 1.35rem;
`;

const points = [1, 2, 3, 4];

function initialPeriod() {
  const now = new Date();
  const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return { year: String(previousMonth.getFullYear()), month: previousMonth.getMonth() + 1, tipd: 1 };
}

function matchesEvent(event, filter, tipd, commissionCode) {
  const matches = (value) => value?.toLocaleLowerCase("sr").includes(filter);
  const { datizv, id1 } = event.kljuc;
  if ([id1, datizv, reportDate(datizv), event.mrc, event.tekst, event.opist4].some(matches)) return true;

  return event.stavke.some((item) => {
    const original = item.original;
    const { eventType, duration, note } = preparationItemValues(item, tipd, commissionCode);
    return [
      item.id2, item.opis, original.ob_sif, original.nazob, original.polje_trafo, original.polje,
      original.nazvrpd, eventType, original.vrem_usl, original.gruzr1, original.gruzr2,
      original.uzrok1, original.razlog, original.grraz, note, original.trajanje, duration,
      original.vrepoc, original.vrezav, reportDate(original.vrepoc), reportDate(original.vrezav),
      eventTime(original.vrepoc, tipd === 3), eventTime(original.vrezav, tipd === 3),
    ].some(matches);
  });
}

function eventKey(event) {
  return preparationGroupKey(event.kljuc);
}

const minTableShare = 15;
const maxTableShare = 85;

function PreparationSplitter({ tableShare, onResize }) {
  const dragOffset = useRef(0);

  function resize(value) {
    onResize(Math.max(minTableShare, Math.min(maxTableShare, value)));
  }

  return (
    <Splitter
      role="separator"
      aria-label="Висина табеле"
      aria-orientation="horizontal"
      aria-valuemin={minTableShare}
      aria-valuemax={maxTableShare}
      aria-valuenow={Math.round(tableShare)}
      tabIndex={0}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        dragOffset.current = event.clientY - event.currentTarget.getBoundingClientRect().top;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const handle = event.currentTarget;
        if (!handle.hasPointerCapture(event.pointerId)) return;
        const area = handle.parentElement.getBoundingClientRect();
        resize(100 * (event.clientY - area.top - dragOffset.current) / (area.height - handle.offsetHeight));
      }}
      onKeyDown={(event) => {
        const values = {
          ArrowUp: tableShare - 5,
          ArrowDown: tableShare + 5,
          Home: minTableShare,
          End: maxTableShare,
        };
        if (!Object.hasOwn(values, event.key)) return;
        event.preventDefault();
        resize(values[event.key]);
      }}
    />
  );
}

function PreparationResults({ data, committedEvents, access, commission, fetching, filter, pageSize, onPageSizeChange, tableShare, onResize, showEditors, canEdit, onEdit, lov }) {
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState(null);
  const [history, setHistory] = useState(null);

  const search = filter.trim().toLocaleLowerCase("sr");
  const groups = search ? data.dogadjaji.filter((event) => matchesEvent(event, search, data.tipd, commission.sifra)) : data.dogadjaji;
  const foundRows = search && data.tipd !== 4
    ? groups.reduce((count, group) => count + group.stavke.length, 0)
    : 0;
  const pageCount = Math.max(1, Math.ceil(groups.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleGroups = groups.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const matchingEvent = selection && visibleGroups.find((event) => eventKey(event) === selection.event);
  const event = matchingEvent || visibleGroups[0];
  const matchingItem = matchingEvent?.stavke.find((item) => item.id_pi_dd === selection.item);
  const selected = event ? { event, item: matchingItem ?? event.stavke[0] ?? null } : null;

  function changePage(nextPage) {
    setPage(nextPage);
    setSelection(null);
  }

  function openHistory() {
    const committed = committedEvents.find(group => eventKey(group) === eventKey(selected.event));
    const item = data.tipd === 4 ? null :
      committed?.stavke.find(row => row.id_pi_dd === selected.item?.id_pi_dd) ?? null;
    if (committed) setHistory({ event: committed, item, scope: access, commission: commission.sifra });
  }

  const rowNumber = event
    ? groups.slice(0, groups.indexOf(event)).reduce((count, group) => count + (data.tipd === 4 ? 1 : group.stavke.length), 0)
      + (selected.item?.redniBrojStavke ?? 1)
    : null;

  const tablePane = (
    <TablePane>
      {visibleGroups.length === 0 ? <Notice role="status">{data.dogadjaji.length === 0
        ? "Нема догађаја за изабрани период."
        : "Нема догађаја који одговарају критеријуму претраге."}</Notice> : (
        <MonthlyPreparationTable groups={visibleGroups} tipd={data.tipd}
          commission={commission} selected={selected} showEditors={showEditors} canEdit={canEdit} onEdit={onEdit} lov={lov}
          onSelect={(group, item) => setSelection({ event: eventKey(group), item: item?.id_pi_dd })} />
      )}
      <Summary>
        <Counts>
          <span>Догађаји: <strong>{data.totalGroups}</strong></span>
          {data.tipd !== 4 && <span>Ставке: <strong>{data.totalRows}</strong></span>}
          {rowNumber != null && <span>Ред: <strong>{rowNumber}</strong></span>}
          {search && <span>Пронађени догађаји: <strong>{groups.length}</strong></span>}
          {search && data.tipd !== 4 && <span>Пронађене ставке: <strong>{foundRows}</strong></span>}
          {fetching && <span role="status" aria-label="Освежавање података"><SpinnerMini /></span>}
          {selected && <PreparationHistoryAction onClick={openHistory}><HistoryIcon />Историја измена</PreparationHistoryAction>}
        </Counts>
        <MonthlyPreparationPagination page={currentPage} pageCount={pageCount} onPageChange={changePage}
          pageSize={pageSize} onPageSizeChange={onPageSizeChange} />
      </Summary>
    </TablePane>
  );

  return (
    <Results>
      <MonthlyPreparationCommissionDecisions event={event} commission={commission} />
      {selected ? (
        <SplitArea style={{ "--table-share": tableShare + "fr", "--details-share": (100 - tableShare) + "fr" }}>
          {tablePane}
          <PreparationSplitter tableShare={tableShare} onResize={onResize} />
          <MonthlyPreparationDetails selected={selected} commission={commission} tipd={data.tipd}
            showEditors={showEditors} canEdit={canEdit} onEdit={onEdit} lov={lov} />
        </SplitArea>
      ) : tablePane}
      {history && <MonthlyPreparationHistory {...history} onClose={() => setHistory(null)} />}
    </Results>
  );
}

const saveErrors = {
  invalid_request: "Захтев за чување није исправан.",
  invalid_field_value: "Проверите вредност измењених поља.",
  payload_too_large: "Захтев прелази 20 MiB.",
  unauthenticated: "Провера пријаве је у току. Покушајте поново након потврде закључавања.",
  preparation_forbidden: "Немате право за чување измена.",
  field_forbidden: "Немате право измене једног од поља.",
  ambiguous_profile: "Пронађено је више профила за месечну припрему.",
  lock_invalid_or_expired: "Закључавање више није важеће.",
  lock_busy: "Подаци су тренутно заузети.",
  target_not_editable: "Догађај или ставка више нису доступни за измену.",
  service_unavailable: "Сервис је привремено недоступан.",
  internal_error: "Захтев за чување није могао да се обради.",
};

function PreparationSaveNotice({ notice, onRefresh }) {
  if (notice.error) return <Notice role="alert">{saveErrors[notice.error] ?? saveErrors.internal_error}</Notice>;
  if (notice.refreshing) return <Notice role="status">Чување је потврђено. Освежавање података…</Notice>;
  const { result, refreshed } = notice;
  return (
    <Notice role="status">
      <span>{result.idOperacije ? "Измене су сачуване." : "Нема промена за упис."}{" "}
        Догађаји: {result.izmenjenoDogadjaja} · Ставке: {result.izmenjenoStavki} · Поља: {result.izmenjenoPolja}
        {!refreshed && " Освежавање података није успело."}</span>
      {!refreshed &&
        <Button type="button" size="small" variation="secondary" onClick={onRefresh}>Учитај поново</Button>}
    </Notice>
  );
}

export default function MonthlyPreparation() {
  const [period, setPeriod] = useState(initialPeriod);
  const [filter, setFilter] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [tableShare, setTableShare] = useState(76);
  const [local, setLocal] = useState({ draft: null, error: false });
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState(null);
  const intent = useSyncExternalStore(coordinator.subscribe, coordinator.current);
  const localAction = intent?.action;
  const [discardOpen, setDiscardOpen] = useState(false);
  const [checkingRecoveredDraft, setCheckingRecoveredDraft] = useState(false);
  const [resolution, setResolution] = useState(null);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryRead, setRecoveryRead] = useState(null);
  const recoveryRevision = useRef(0);
  const recoveryInterrupted = useRef(false);
  const actionInFlight = useRef(false);
  const continuationInFlight = useRef(false);
  const blockedBatches = useRef(new Set());
  const dirtyCount = local.draft?.changes.size ?? 0;
  const hasDraft = dirtyCount > 0;
  const access = useSyncExternalStore(preparationAccess.subscribe, preparationAccess.current);
  const authReady = access.status === "ready";
  const commissions = access.profile;
  const year = Number(period.year);
  const validYear = /^\d{1,4}$/.test(period.year) && year >= 1 && year <= 9999
    && !(year === 9999 && period.month === 12);
  const supportedPoints = commissions?.podrzaneTacke ?? points;
  const dataQuery = useMonthlyPreparation(
    { ...period, year },
    authReady && validYear && supportedPoints.includes(period.tipd),
  );
  const errorQuery = (validYear && dataQuery.isError ? dataQuery : null);
  const data = dataQuery.data;
  const commission = data?.aktivnaKomisija ?? commissions?.aktivnaKomisija;
  const editSession = usePreparationEditSession({
    year, month: period.month, tipd: period.tipd, commission: commission?.sifra,
    enabled: authReady && validYear && supportedPoints.includes(period.tipd) && Boolean(commission),
    hasDraft, authReady,
  });

  const context = { year, month: period.month, tipd: period.tipd, commission: commission?.sifra };
  const draftMatches = matchesPreparationDraft(local.draft, context);
  const canEdit = editSession.canEdit && dataQuery.isSuccess && Boolean(data) &&
    !saving && !resolution && !checkingRecoveredDraft && (!dirtyCount || draftMatches);
  const showEditors = canEdit || (
    editSession.phase === "uncertain" && editSession.readyPoint === period.tipd &&
    editSession.period?.year === year && editSession.period?.month === period.month &&
    editSession.commission === commission?.sifra && dataQuery.isSuccess && Boolean(data) &&
    !saving && !resolution && !checkingRecoveredDraft && (!dirtyCount || draftMatches)
  );
  const draftError = useMemo(() => hasDraft ? validatePreparationDraft(local.draft) : null, [hasDraft, local.draft]);
  const blocked = useMemo(() => hasDraft && blockedBatches.current.size > 0 && blockedBatches.current.has(preparationDraftFingerprint(local.draft)),
    [hasDraft, local.draft]);
  const canSave = canEdit && hasDraft && !draftError && !blocked;
  const canResolve = Boolean(recoveryRead?.events && recoveryRead.target === resolution &&
    editSession.canEdit && draftMatches && !saving);
  const lov = usePreparationEventTypes(period.tipd,
    (showEditors || Boolean(resolution)) && canEditPreparationField(commission?.sifra, period.tipd, "item", "vrstaDogadjaja"));
  const projectedEvents = useMemo(() => data && projectPreparationDraft(data.dogadjaji,
    draftMatches ? local.draft : null, lov.data?.vrste), [data, draftMatches, local.draft, lov.data]);

  const unknownSave = resolution?.kind === "unknown";
  const leaveAction = hasDraft && !discardOpen ? intent : null;
  const phase = editSession.phase;
  const finish = editSession.finish;

  // Remove the native warning before committing a resolved document transition.
  // New drafts immediately re-arm it, including after a canceled transition.
  useLayoutEffect(() => {
    if (!hasDraft && !saving && !unknownSave) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasDraft, saving, unknownSave]);

  useEffect(() => {
    if (!authReady || !intent || coordinator.current() !== intent || hasDraft || saving || resolution ||
        discardOpen || localAction || actionInFlight.current) return;
    if (phase === "review") coordinator.complete(intent);
    else if (["editing", "verifying", "lost"].includes(phase)) void finish(false);
  }, [authReady, intent, hasDraft, saving, resolution, discardOpen, localAction, phase, finish]);

  function stay() {
    if (actionInFlight.current) return;
    coordinator.cancel(intent);
  }

  useEffect(() => () => { recoveryRevision.current++; }, []);

  useEffect(() => {
    if (!authReady) {
      recoveryInterrupted.current = true;
      recoveryRevision.current++;
    } else if (recoveryInterrupted.current) {
      recoveryInterrupted.current = false;
      if (recoveryOpen && resolution) void readRecovery(resolution);
    }
  }, [authReady, recoveryOpen, resolution]);

  useEffect(() => {
    if (!checkingRecoveredDraft || !editSession.canEdit || !data || !draftMatches || resolution) return;
    const entry = firstPreparationDraftConflict(local.draft, data.dogadjaji);
    if (!entry) {
      setCheckingRecoveredDraft(false);
      return;
    }
    const target = { kind: "conflict", draft: local.draft, entry };
    recoveryRevision.current++;
    setResolution(target);
    setRecoveryOpen(true);
    setRecoveryRead({ target, events: data.dogadjaji });
  }, [checkingRecoveredDraft, editSession.canEdit, data, draftMatches, local.draft, resolution]);

  async function readRecovery(target) {
    const revision = ++recoveryRevision.current;
    setRecoveryRead({ target, events: null, loading: true });
    try {
      const { draft } = target;
      const fresh = await getMonthlyPreparation(draft, undefined, access);
      const freshContext = { ...fresh.period, tipd: fresh.tipd, commission: fresh.aktivnaKomisija?.sifra };
      if (!matchesPreparationDraft(draft, freshContext)) throw new Error("context_changed");
      if (revision === recoveryRevision.current) setRecoveryRead({ target, events: fresh.dogadjaji });
    } catch {
      if (revision === recoveryRevision.current) setRecoveryRead({ target, events: null, error: true });
    }
  }

  function openRecovery(target) {
    if (!target) return;
    setRecoveryOpen(true);
    void readRecovery(target);
  }

  function closeRecovery() {
    recoveryRevision.current++;
    setRecoveryOpen(false);
    setRecoveryRead(null);
  }

  function settleRecovery(rebase) {
    if (!resolution || actionInFlight.current) return;
    const unknown = resolution.kind === "unknown";
    const events = recoveryRead?.target === resolution ? recoveryRead.events : null;
    if ((unknown || rebase) && (!events || !draftMatches || !editSession.canEditNow())) return;
    try {
      let next;
      if (unknown) {
        next = rebase ? rebasePreparationDraft(resolution.draft, events) : null;
        if (rebase && blockedBatches.current.has(preparationDraftFingerprint(next))) return;
      } else {
        if (!resolution.entry) return;
        next = rebase ? rebasePreparationDraftChange(local.draft, resolution.entry, events)
          : dropPreparationDraftChange(local.draft, resolution.entry);
      }
      if (!next?.changes.size) setCheckingRecoveredDraft(false);
      setLocal({ draft: next, error: false });
      setResolution(null);
      setSaveNotice(null);
      closeRecovery();
      // Fresh data was read separately on purpose. Read again into the normal
      // query and revalidate the lease before enabling further business edits.
      editSession.refreshForEditing();
    } catch {
      setRecoveryRead({ target: resolution, events: null, error: true });
    }
  }

  function clearLocal() {
    setCheckingRecoveredDraft(false);
    setLocal({ draft: null, error: false });
    setResolution(null);
    closeRecovery();
  }

  function discardDraft() {
    if (intent || actionInFlight.current || resolution?.kind === "unknown") return;
    if (hasDraft) setDiscardOpen(true);
  }

  const canChangePeriod = editSession.canChangePeriod;
  const continueWith = useCallback(async (action) => {
    if (preparationAccess.current().status !== "ready" || continuationInFlight.current) return false;
    continuationInFlight.current = true;
    try {
      const changesPoint = action.kind === "field" && action.field === "tipd";
      if (!changesPoint && (action.kind === "finish" || !canChangePeriod())) {
        const released = await finish(false);
        if (!released) return false;
      }
      if (action.kind === "field") setPeriod((current) => ({ ...current, [action.field]: action.value }));
      return true;
    } finally {
      continuationInFlight.current = false;
    }
  }, [canChangePeriod, finish]);

  function requestAction(action) {
    if (coordinator.current() || actionInFlight.current || continuationInFlight.current || resolution?.kind === "unknown") return false;
    coordinator.requestLocal(action);
    return false;
  }

  // Keep the same reservation through SAVE, recovery and the local continuation.
  // Reset a rejected router transition instead of replaying it after the change.
  useEffect(() => {
    if (!authReady || !localAction || intent !== coordinator.current() || hasDraft || saving || resolution ||
        continuationInFlight.current || actionInFlight.current) return;
    void continueWith(localAction).finally(() => coordinator.cancel(intent));
  }, [authReady, intent, localAction, hasDraft, saving, resolution, continueWith]);

  function changePeriod(field, value) {
    if (value === period[field]) return true;
    return requestAction({ kind: "field", field, value });
  }

  function discardAndContinue() {
    if (!leaveAction || actionInFlight.current || resolution?.kind === "unknown") return;
    clearLocal();
    setSaveNotice(null);
  }

  async function saveChanges() {
    if (!canSave || !editSession.canEditNow() || actionInFlight.current || continuationInFlight.current) return;
    const submitted = local.draft;
    if (validatePreparationDraft(submitted) || blockedBatches.current.has(preparationDraftFingerprint(submitted))) return;
    actionInFlight.current = true;
    setSaving(true);
    setSaveNotice(null);
    try {
      const outcome = await editSession.save(submitted, () => {
        // The write is confirmed. Clear immediately, even if the follow-up GET hangs.
        clearLocal();
        setSaveNotice({ refreshing: true });
        toast.success("Измене су успешно сачуване.");
      });
      if (!outcome) return;
      const { result, refreshed } = outcome;
      setSaveNotice({ result, refreshed });
    } catch (error) {
      if (error?.outcomeUnknown) {
        blockedBatches.current.add(preparationDraftFingerprint(submitted));
        const target = { kind: "unknown", draft: submitted, operationId: error.operationId };
        setResolution(target);
        openRecovery(target);
      } else if (error?.code === "original_value_conflict") {
        const target = { kind: "conflict", draft: submitted,
          entry: findPreparationDraftConflict(submitted, error.conflicts?.[0]) };
        setResolution(target);
        openRecovery(target);
      } else {
        setSaveNotice({ error: error?.code ?? "internal_error" });
      }
    } finally {
      actionInFlight.current = false;
      setSaving(false);
    }
  }

  useEffect(() => {
    if (hasDraft) setSaveNotice((notice) => notice?.result ? null : notice);
  }, [hasDraft]);

  function editValue(event, itemId, field, value) {
    if (!canEdit || actionInFlight.current || !editSession.canEditNow()) return;
    const key = eventKey(event);
    const serverEvent = data.dogadjaji.find((candidate) => eventKey(candidate) === key);
    if (!serverEvent) return;
    setLocal((current) => {
      try {
        if (current.draft?.changes.size && !matchesPreparationDraft(current.draft, context)) return current;
        const draft = matchesPreparationDraft(current.draft, context) ? current.draft : createPreparationDraft(context);
        return { draft: setPreparationDraftValue(draft, { event: serverEvent, itemId, field, value }), error: false };
      } catch {
        return { ...current, error: true };
      }
    });
  }

  if (!authReady) return null;

  return (
    <Page data-monthly-preparation>
      <PreparationLayout />
      <Toolbar>
        <Title>Припрема месечног извештаја</Title>
        <MonthlyPreparationControls period={period} points={supportedPoints} filter={filter} onFilterChange={setFilter}
          onPeriodChange={changePeriod} disabled={saving || editSession.phase === "releasing" || resolution?.kind === "unknown"}
          periodLocked={["acquiring", "acquire_unknown", "releasing"].includes(editSession.phase)} />
      </Toolbar>
      {(editSession.periodLocked || dirtyCount > 0 || (validYear && commission)) &&
        <MonthlyPreparationEditToolbar session={editSession} commission={commission}
          dirtyCount={dirtyCount} draftError={hasDraft ? draftError : null} onDiscard={discardDraft} canSave={canSave} saving={saving}
          onSave={() => void saveChanges()} onFinish={() => requestAction({ kind: "finish" })}
          resolution={resolution} onRecovery={() => openRecovery(resolution)} onRecoverLease={() => {
            recoveryRevision.current++;
            setRecoveryRead(null);
            if (draftMatches && hasDraft) setCheckingRecoveredDraft(true);
          void editSession.recoverLease();
          }} />}
      {blocked && <Notice role="alert">Исти захтев са непотврђеним исходом не може поново да се пошаље.</Notice>}
      {saveNotice && !(editSession.canEdit && ["unauthenticated", "authentication_pending"].includes(saveNotice.error)) && <PreparationSaveNotice notice={saveNotice} onRefresh={async () => {
        const refreshed = await editSession.refreshForEditing();
        if (refreshed) setSaveNotice((current) => current === saveNotice ? { ...current, refreshed } : current);
      }} />}
      {discardOpen && <MonthlyPreparationDiscardDialog onStay={() => setDiscardOpen(false)} onDiscard={() => {
        clearLocal();
        setSaveNotice(null);
        setDiscardOpen(false);
      }} />}
      {intent && !localAction && !saving && !resolution && !hasDraft && phase === "release_unconfirmed" &&
        <ReleaseWarning logout={intent.kind === "logout"} onStay={stay} onCheck={editSession.checkRelease}
          onLeave={() => {
            if (coordinator.current() === intent) editSession.abandon({
              confirmed: true, hasDraft, unknownSave, saving: saving || actionInFlight.current,
            });
          }} />}
      {intent && !localAction && !resolution && !hasDraft && ["uncertain", "acquire_unknown"].includes(phase) &&
        <Notice role="status">Одлазак чека проверу закључавања.
          <Button onClick={editSession.recheck}>Провери поново</Button>
          <Button onClick={stay}>Остани</Button>
        </Notice>}
      {intent && resolution && !recoveryOpen &&
        <Notice role="status">Одлазак чека разрешење измена.
          <Button onClick={stay}>Остани</Button>
        </Notice>}
      {leaveAction && !resolution && (!saving || localAction) && <MonthlyPreparationLeaveDialog canSave={canSave} saving={saving}
        onSave={() => void saveChanges()} onDiscard={() => void discardAndContinue()}
        onStay={stay} />}
      {resolution && recoveryOpen && <MonthlyPreparationConflictDialog resolution={resolution}
        events={recoveryRead?.events} eventTypes={lov.data?.vrste ?? []} loading={recoveryRead?.loading}
        readError={recoveryRead?.error} canResolve={canResolve}
        onRead={() => {
          editSession.recheck();
          void readRecovery(resolution);
        }} onDrop={() => settleRecovery(false)}
        onRebase={() => settleRecovery(true)} onDismiss={closeRecovery} />}
      {local.error && <Notice role="alert">Локална измена није могла да се примени на изабрано поље.</Notice>}
      {!validYear && <Notice role="status">Унесите годину од 1 до 9999. Децембар 9999. није доступан.</Notice>}
      {errorQuery && (
        <Notice role="alert">
          <span>{errorQuery.error.status ? errorQuery.error.message : "Подаци нису могли да се учитају."}</span>
          <Button size="small" variation="secondary" onClick={() => errorQuery.refetch()}>Покушај поново</Button>
        </Notice>
      )}
      {!errorQuery && ((validYear && dataQuery.isLoading)) ? (
        <div role="status" aria-label="Учитавање података"><Spinner /></div>
      ) : validYear && data && (!errorQuery || hasDraft) && (
        <PreparationResults key={`${year}-${period.month}-${period.tipd}-${pageSize}-${filter}`}
          data={{ ...data, dogadjaji: projectedEvents }} committedEvents={data.dogadjaji} access={access}
          commission={commission} fetching={dataQuery.isFetching}
          showEditors={showEditors} canEdit={canEdit} onEdit={editValue} lov={lov}
          filter={filter} pageSize={pageSize} onPageSizeChange={setPageSize}
          tableShare={tableShare} onResize={setTableShare} />
      )}
    </Page>
  );
}
