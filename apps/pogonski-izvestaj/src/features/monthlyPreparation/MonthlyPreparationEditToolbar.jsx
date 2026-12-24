import styled from "styled-components";
import Button from "@tis/ui/Button";
import { HiOutlinePencilSquare, HiOutlineCheck, HiOutlineXMark, HiOutlineLockClosed, HiOutlineArrowPath } from "react-icons/hi2";
import { PreparationAction, PreparationGuideAction } from "./PreparationAction";

const Bar = styled.div`
  flex-shrink: 0;
  display: grid;
  gap: .35rem;
  min-width: 0;
  color: var(--color-grey-800);
  font-size: 1.25rem;
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .35rem .7rem;

  button:disabled {
    opacity: .55;
    cursor: not-allowed;
  }
`;

const Status = styled.div`
  display: flex;
  gap: .35rem .7rem;
  align-items: baseline;
  min-block-size: 2lh;
  flex-wrap: wrap;
  min-width: 0;
  overflow-wrap: anywhere;
`;

const notices = {
  acquiring: "Преузимање закључавања…",
  saving: "Чување измена је у току…",
  acquire_unknown: "Исход преузимања није потврђен. Сачекајте истек могућег закључавања, па проверите стање.",
  verifying: "Закључавање је преузето. Учитавање података за измене…",
  uncertain: "Закључавање није потврђено. Измене су привремено онемогућене.",
  lost: "Закључавање више не важи. Измене су онемогућене.",
  releasing: "Ослобађање закључавања…",
  release_unconfirmed: "Ослобађање закључавања није потврђено. Можете поново покушати да завршите измене.",
};

const reviewErrors = {
  lock_occupied: "Изабрани период је заузет.",
  preparation_forbidden: "Немате право да започнете измене.",
  unauthenticated: "Пријавите се поново да бисте започели измене.",
  ambiguous_profile: "Пронађено је више профила за месечну припрему.",
  lock_busy: "Закључавање је тренутно заузето. Проверите стање периода.",
};

const EditButton = styled(PreparationAction)`
  &[data-action="save"] {
    display: inline-grid;
    font-weight: 700;
    > span { grid-area: 1 / 1; display: inline-flex; align-items: center; gap: 7px; }
    > [aria-hidden="true"] { visibility: hidden; }
  }
  &[hidden] { display: inline-flex; visibility: hidden; }
  &[data-action="start"]:enabled { background: #2563eb; color: white; }
  &[data-action="save"]:enabled { background: #166534; color: white; }
  &[data-action="finish"]:enabled { background: #b91c1c; color: white; }
  &[data-action="discard"]:enabled { background: #9a3412; color: white; }
  &:disabled { opacity: .55; }
`;

const Warning = styled.strong`
  color: var(--color-red-700);
  font-weight: 700;
  .dark-mode & { color: #fca5a5; }
`;
const ChangeCount = styled.strong`color: var(--color-yellow-700);`;
const DraftValidation = styled.div`
  display: inline-grid;
  min-width: 0;
  > span { grid-area: 1 / 1; color: var(--color-red-700); }
  .dark-mode & > span { color: #fca5a5; }
  > [aria-hidden="true"] { visibility: hidden; }
`;
const invalidDraftMessage = "Исправите неважеће вредности пре чувања.";

function describe(session) {
  if (session.canEdit) return "Режим измена – закључано";
  if (!session.online || session.code === "offline") return "Нема мрежне везе. Измене су онемогућене.";
  if (session.code === "authentication_pending") return "Провера пријаве је у току. Измене су привремено онемогућене.";
  if (session.code === "refresh_failed") return "Подаци за измене нису могли да се учитају.";
  if (session.phase === "editing") return "Измене нису доступне за тренутне податке.";
  if (notices[session.phase]) return notices[session.phase];
  if (session.status?.locked) return session.status.owner?.fullName
    ? <>Режим прегледа · <Warning>закључао: {session.status.owner.fullName}</Warning></>
    : "Режим прегледа · период је закључан";
  if (session.code) return reviewErrors[session.code] ?? "Закључавање није могло да се преузме.";
  if (session.statusError) return "Стање закључавања није доступно.";
  return session.status ? "Режим прегледа · период је слободан" : "Провера закључавања…";
}

export default function MonthlyPreparationEditToolbar({
  session, commission, dirtyCount, draftError, onDiscard, canSave, saving, onSave, onFinish, resolution, onRecovery, onRecoverLease,
}) {
  const canRecheck = session.phase === "review" || session.phase === "uncertain" ||
    session.phase === "acquire_unknown" || session.code === "refresh_failed";

  return (
    <Bar data-preparation-toolbar role="group" aria-label="Измене месечне припреме">
      <Actions>
        <EditButton data-action="start" type="button" size="small" disabled={saving || !session.canStart} onClick={session.start}>
          <HiOutlinePencilSquare aria-hidden="true" />Започни измене
        </EditButton>
        <EditButton data-action="save" type="button" size="small" disabled={!canSave || saving} onClick={onSave}>
          <span aria-hidden={saving || undefined}><HiOutlineCheck aria-hidden="true" />Сачувај измене</span>
          <span aria-hidden={!saving || undefined}><HiOutlineCheck aria-hidden="true" />Чување измена…</span>
        </EditButton>
        <EditButton hidden={!dirtyCount} data-action="discard" type="button" size="small" variation="secondary" disabled={!dirtyCount || saving || resolution?.kind === "unknown"} onClick={onDiscard}><HiOutlineXMark aria-hidden="true" />Одбаци измене</EditButton>
        <EditButton data-action="finish" type="button" size="small" variation="secondary" disabled={saving || resolution?.kind === "unknown" || !(session.canFinish ||
            (dirtyCount > 0 && ["editing", "verifying", "uncertain", "lost"].includes(session.phase)))} onClick={onFinish}>
          <HiOutlineLockClosed aria-hidden="true" />Заврши измене
        </EditButton>
        <EditButton hidden={!canRecheck || saving} data-action="recheck" type="button" size="small" variation="secondary"
          disabled={!canRecheck || saving} onClick={session.recheck}><HiOutlineArrowPath aria-hidden="true" />Провери стање</EditButton>
        {session.phase === "lost" && dirtyCount > 0 && <Button type="button" size="small" variation="secondary"
          disabled={saving || !session.online} onClick={onRecoverLease}>Поново преузми закључавање</Button>}
        {resolution && <Button type="button" size="small" variation="secondary" disabled={saving} onClick={onRecovery}>
          {resolution.kind === "unknown" ? "Провери исход чувања" : "Упореди конфликт"}
        </Button>}
        <PreparationGuideAction />
      </Actions>
      <Status>
        <span role="status">
          {commission && <>Активна комисија: <strong>{commission.naziv}</strong> · </>}
          {session.canEdit || session.phase === "lost" || session.phase === "release_unconfirmed" ? <Warning>{describe(session)}</Warning> : describe(session)}
          {session.phase !== "review" && session.status?.locked && session.status.owner?.fullName &&
            <> · <Warning>Власник закључавања: {session.status.owner.fullName}</Warning></>}
        </span>
        <span role="status">Локално измењених поља: <ChangeCount>{dirtyCount}</ChangeCount>.</span>
        <DraftValidation>
          <span aria-hidden="true">{invalidDraftMessage}</span>
          {draftError && <span role="alert">{draftError === "payload_too_large" ? "Нацрт прелази 20 MiB." : invalidDraftMessage}</span>}
        </DraftValidation>
      </Status>
    </Bar>
  );
}
