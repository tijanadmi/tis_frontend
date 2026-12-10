import styled from "styled-components";
import Button from "@tis/ui/Button";

const Bar = styled.div`
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .35rem .75rem;
  color: var(--color-grey-800);
  font-size: 1.25rem;

  button:disabled {
    opacity: .55;
    cursor: not-allowed;
  }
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

const EditButton = styled(Button)`
  &[data-action="start"]:enabled { background: #2563eb; color: white; }
  &[data-action="save"]:enabled { background: #166534; color: white; font-weight: 700; }
  &[data-action="finish"] { border: 1px solid var(--color-red-700); }
  &[data-action="discard"] { border: 1px solid var(--color-yellow-700); }
  &:disabled { opacity: .55; }
`;

const Warning = styled.strong`
  color: var(--color-red-700);
  font-weight: 700;
  .dark-mode & { color: #fca5a5; }
`;
const ChangeCount = styled.strong`color: var(--color-yellow-700);`;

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
  session, commission, dirtyCount, onDiscard, canSave, saving, onSave, onFinish, resolution, onRecovery, onRecoverLease,
}) {
  const canRecheck = session.phase === "review" || session.phase === "uncertain" ||
    session.phase === "acquire_unknown" || session.code === "refresh_failed";

  return (
    <Bar role="group" aria-label="Измене месечне припреме">
      <span role="status">
        {commission && <>Активна комисија: <strong>{commission.naziv}</strong> · </>}
        {session.canEdit || session.phase === "lost" || session.phase === "release_unconfirmed" ? <Warning>{describe(session)}</Warning> : describe(session)}
        {session.phase !== "review" && session.status?.locked && session.status.owner?.fullName &&
          <> · <Warning>Власник закључавања: {session.status.owner.fullName}</Warning></>}
      </span>
      <EditButton data-action="start" type="button" size="small" disabled={saving || !session.canStart} onClick={session.start}>
        Започни измене
      </EditButton>
      <EditButton data-action="save" type="button" size="small" disabled={!canSave || saving} onClick={onSave}>
        {saving ? "Чување измена…" : "Сачувај измене"}
      </EditButton>
      {dirtyCount > 0 && <>
        <span role="status">Локално измењених поља: <ChangeCount>{dirtyCount}</ChangeCount>.</span>
        <EditButton data-action="discard" type="button" size="small" variation="secondary" disabled={saving || resolution?.kind === "unknown"} onClick={onDiscard}>Одбаци измене</EditButton>
      </>}
      <EditButton data-action="finish" type="button" size="small" variation="secondary" disabled={saving || resolution?.kind === "unknown" || !(session.canFinish ||
          (dirtyCount > 0 && ["editing", "verifying", "uncertain", "lost"].includes(session.phase)))} onClick={onFinish}>
        Заврши измене
      </EditButton>
      {session.phase === "lost" && dirtyCount > 0 && <Button type="button" size="small" variation="secondary"
        disabled={saving || !session.online} onClick={onRecoverLease}>Поново преузми закључавање</Button>}
      {resolution && <Button type="button" size="small" variation="secondary" disabled={saving} onClick={onRecovery}>
        {resolution.kind === "unknown" ? "Провери исход чувања" : "Упореди конфликт"}
      </Button>}
      {canRecheck && !saving && (
        <Button type="button" size="small" variation="secondary" onClick={session.recheck}>
          Провери стање
        </Button>
      )}
    </Bar>
  );
}
