import { useEffect, useId, useRef, useState } from "react";
import styled from "styled-components";
import Button from "@tis/ui/Button";
import { reportDate } from "./preparationDisplay";
import { HistoryContext } from "./MonthlyPreparationHistory";
import { findPreparationDraftTarget, preparationLeaveChoices } from "./preparationDraft";

const Window = styled.dialog`
  h3[data-conflict] {
    color: var(--color-red-700);
    font-weight: 700;
    .dark-mode & { color: #fca5a5; }
  }
  position: fixed;
  inset: 0;
  margin: auto;
  width: min(64rem, 94vw);
  max-height: 85vh;
  overflow: auto;
  padding: clamp(1.6rem, 4vw, 2.6rem);
  color: var(--color-grey-800);
  background: var(--color-grey-0);
  border: 1px solid var(--color-grey-300);
  border-radius: var(--border-radius-lg);
  box-shadow: var(--shadow-lg);

  &[data-conflict-window][open] { width: min(78rem, 94vw); max-height: 88dvh; display: flex; flex-direction: column; overflow: hidden; }
  &::backdrop { background: var(--backdrop-color); }
  h3 { margin-block-end: 1rem; font-size: 2rem; line-height: 1.3; }
  p { margin-block: .65rem; line-height: 1.5; }
  dt { margin-top: .35rem; font-weight: 600; }
  dd { white-space: pre-wrap; overflow-wrap: anywhere; max-height: 10rem; overflow: auto; }
  article + article { border-top: 1px solid var(--color-grey-300); margin-top: 1.2rem; padding-top: 1rem; }
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: .8rem;
  margin-top: 1.6rem;
  padding-top: 1.2rem;
  border-top: 1px solid var(--color-grey-300);

  button {
    min-height: 4.2rem;
    padding: .8rem 1.2rem;
    white-space: normal;
    border: 1px solid transparent;
  }
  button[data-tone="neutral"] {
    color: var(--color-grey-800);
    background: var(--color-grey-0);
    border-color: var(--color-grey-400);
  }
  button[data-tone="neutral"]:enabled:hover { background: var(--color-grey-100); }
  button[data-tone="discard"] { color: #9a3412; background: #fff7ed; border-color: #c2410c; }
  button[data-tone="discard"]:enabled:hover { background: #ffedd5; }
  .dark-mode & button[data-tone="discard"] { color: #fed7aa; background: #431407; border-color: #fb923c; }
  .dark-mode & button[data-tone="discard"]:enabled:hover { background: #652507; }
  button[data-tone="read"] { color: white; background: #1d4ed8; border-color: #1d4ed8; }
  button[data-tone="read"]:enabled:hover { background: #1e40af; }
  button[data-tone="save"] { color: #fff; background: #166534; border-color: #15803d; }
  button[data-tone="save"]:enabled:hover { background: #14532d; }
  button[data-tone="save"]:disabled { background: var(--color-grey-100); color: var(--color-grey-600); border-color: var(--color-grey-300); }
  button:focus-visible { outline: 2px solid #60a5fa; outline-offset: 2px; }
  button:disabled { opacity: .55; cursor: not-allowed; }
`;

const Content = styled.div`
  min-height: 0; overflow: auto; flex: 1 1 auto;
  dl { font-size: 1.2rem; }
  dt { padding: .4rem .6rem; }
  dd { padding: .6rem; background: var(--color-grey-100); border: 1px solid var(--color-grey-300); border-radius: 4px; }
  article > dl > dd:nth-of-type(2) { border-color: #b91c1c; }
  article > dl > dd:nth-of-type(3) { border-color: #15803d; }
`;

function Dialog({ title, onDismiss, children, conflict = false }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <Window ref={ref} data-conflict-window={conflict ? "" : undefined} aria-labelledby={titleId} onCancel={(event) => {
      event.preventDefault();
      onDismiss();
    }}>
      <h3 id={titleId} data-conflict={conflict ? "" : undefined}>{title}</h3>
      {children}
    </Window>
  );
}

const fieldNames = {
  izborKomisije: "Избор комисије",
  tekst: "Текст догађаја",
  opisT4: "Опис Т4",
  opis: "Опис ставке",
  napomena: "Напомена",
  vrstaDogadjaja: "Врста догађаја",
  trajanje: "Трајање",
};

function describeValue(value, field, eventTypes) {
  if (value === null) return "Празно (NULL)";
  if (value === "") return "Празан текст";
  if (value === " ") return "Један размак";
  if (field === "izborKomisije" && value === "1") return "1 — изабран";
  if (field === "izborKomisije" && value === "0") return "0 — разматран, није изабран";
  if (field === "vrstaDogadjaja") {
    const choice = eventTypes.find(({ id }) => id === value);
    if (choice) return `${choice.sifra} — ${choice.naziv}`;
    return `Врста са ID ${value}`;
  }
  return value;
}

function Comparison({ entry, current, eventTypes, commission }) {
  return (
    <article>
      <strong>{fieldNames[entry.field]}</strong>
      {current?.event ? <HistoryContext event={current.event} item={current.event.stavke?.find(item => item.id_pi_dd === entry.itemId) ?? current.event.stavke?.[0]} commission={commission} />
        : <p>Датум извештаја: {reportDate(entry.key.datizv)} · Т{entry.key.id_s_tipd}</p>}
      <dl>
        <dt>Првобитна вредност</dt><dd>{describeValue(entry.original, entry.field, eventTypes)}</dd>
        <dt>Тренутна вредност у бази</dt><dd>{current
          ? describeValue(current.value, entry.field, eventTypes)
          : "Није потврђена или запис више није доступан."}</dd>
        <dt>Ваша измена</dt><dd>{describeValue(entry.value, entry.field, eventTypes)}</dd>
      </dl>
    </article>
  );
}

export default function MonthlyPreparationConflictDialog({
  resolution, events, eventTypes, loading, readError, canResolve, onRead, onDrop, onRebase, onDismiss,
}) {
  const readHelp = useId();
  const continueHelp = useId();
  const unknown = resolution.kind === "unknown";
  const entries = unknown ? [...resolution.draft.changes.values()] : (resolution.entry ? [resolution.entry] : []);
  const targets = entries.map((entry) => findPreparationDraftTarget(resolution.draft, entry, events));
  const requiresChangedBatch = unknown && targets.every((target, index) => target?.value === entries[index].original);

  return (
    <Dialog conflict title={unknown ? "Исход чувања није потврђен" : "Подаци су у међувремену измењени"} onDismiss={onDismiss}>
      <Content>
        {unknown && <>
          <p>Поновно слање истог захтева је блокирано. Поклапање вредности не потврђује исход чувања.</p>
          {resolution.operationId && <p>ID операције: {resolution.operationId}</p>}
          {events && requiresChangedBatch &&
            <p>Вредности су исте као првобитне. Исти захтев не може поново да се припреми.</p>}
        </>}
        {!unknown && <p>Задржана измена се припрема на основу вредности из базе. За упис поново изаберите „САЧУВАЈ ИЗМЕНЕ“.</p>}
        {!unknown && entries.length === 0 && <p>Конфликтно поље није могло да се идентификује.</p>}
        {loading && <p role="status">Учитавање тренутних података…</p>}
        {readError && <p role="alert">Тренутни подаци нису могли да се потврде.</p>}
        {entries.map((entry, index) => (
          <Comparison key={JSON.stringify([entry.key, entry.itemId, entry.field])}
            entry={entry} current={targets[index]} eventTypes={eventTypes} commission={resolution.draft.commission} />
        ))}
        <p id={readHelp}>Поново учитава тренутне податке из базе без одбацивања локалних измена.</p>
        {unknown && <p id={continueHelp}>Омогућава наставак рада на основу тренутних података из базе, без поновног слања претходног захтева за чување.</p>}
      </Content>
      <Actions style={{ flexShrink: 0 }}>
        <Button data-tone="read" type="button" size="small" disabled={loading} onClick={onRead} aria-describedby={readHelp}>ОСВЕЖИ ПОДАТКЕ ИЗ БАЗЕ</Button>
        <Button type="button" size="small" variation="secondary"
          data-tone="discard" disabled={loading || (unknown ? !canResolve : entries.length === 0)} onClick={onDrop}>
          {unknown ? "Одбаци нацрт и прихвати тренутне податке" : (events && !targets[0] ? "ОДБАЦИ НЕДОСТУПНУ ИЗМЕНУ" : "ПРИХВАТИ ВРЕДНОСТ ИЗ БАЗЕ")}
        </Button>
        <Button type="button" size="small" variation="secondary"
          data-tone="save" disabled={loading || !canResolve || !entries.length || targets.some((target) => !target) || requiresChangedBatch}
          onClick={onRebase} aria-describedby={unknown ? continueHelp : undefined}>
          {unknown ? "НАСТАВИ СА ИЗМЕНАМА" : "ЗАДРЖИ МОЈУ ИЗМЕНУ"}
        </Button>
        <Button type="button" size="small" variation="secondary" data-tone="neutral" onClick={onDismiss}>Затвори</Button>
      </Actions>
    </Dialog>
  );
}

export function MonthlyPreparationDiscardDialog({ onDiscard, onStay }) {
  return <Dialog title="Одбаци локалне измене" onDismiss={onStay}>
    <p>Локалне измене које још нису сачуване биће одбачене.</p>
    <Actions>
      <Button type="button" size="small" variation="secondary" onClick={onStay}>Настави рад</Button>
      <Button type="button" size="small" variation="danger" onClick={onDiscard}>Одбаци измене</Button>
    </Actions>
  </Dialog>;
}

export function MonthlyPreparationLeaveDialog({ canSave, saving, onSave, onDiscard, onStay }) {
  const choices = preparationLeaveChoices({ dirty: true, canSave, saving });
  return (
    <Dialog title="Имате несачуване измене" onDismiss={onStay}>
      <p>Изаберите шта желите да урадите пре наставка.</p>
      <Actions>
        <Button type="button" size="small" data-tone="save" disabled={!choices.includes("save")} onClick={onSave}>Сачувај и настави</Button>
        <Button type="button" size="small" variation="secondary" data-tone="discard" disabled={!choices.includes("discard")}
          onClick={onDiscard}>Одбаци измене и настави</Button>
        <Button type="button" size="small" variation="secondary" data-tone="neutral" disabled={!choices.includes("stay")} onClick={onStay}>Остани</Button>
      </Actions>
    </Dialog>
  );
}

export function ReleaseWarning({ logout, onStay, onCheck, onLeave }) {
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(false);
  async function check() {
    setChecking(true);
    await onCheck();
    setChecking(false);
    setChecked(true);
  }
  return <Dialog title="Ослобађање закључавања није потврђено" onDismiss={onStay}>
    <p>Ако напустите страницу, закључавање може остати активно до истека и привремено спречити друге кориснике исте комисије да започну измену.</p>
    {checked && !checking && <p role="status">Провера није потврдила да је период слободан.</p>}
    <Actions>
      <Button type="button" size="small" variation="secondary" onClick={onStay}>Остани</Button>
      <Button type="button" size="small" disabled={checking} onClick={check}>{checking ? "Провера…" : "Провери поново"}</Button>
      <Button type="button" size="small" variation="danger" onClick={onLeave}>
        {logout ? "Настави одјаву" : "Напусти страницу"}
      </Button>
    </Actions>
  </Dialog>;
}
