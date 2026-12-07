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

function describe(session) {
  if (session.canEdit) return "Режим измена · закључано у овом језичку";
  if (!session.online || session.code === "offline") return "Нема мрежне везе. Измене су онемогућене.";
  if (session.code === "refresh_failed") return "Подаци за измене нису могли да се учитају.";
  if (session.phase === "editing") return "Измене нису доступне за тренутне податке.";
  if (notices[session.phase]) return notices[session.phase];
  if (session.status?.locked) return session.status.owner?.fullName
    ? `Режим прегледа · закључао: ${session.status.owner.fullName}`
    : "Режим прегледа · период је закључан";
  if (session.code) return reviewErrors[session.code] ?? "Закључавање није могло да се преузме.";
  if (session.statusError) return "Стање закључавања није доступно.";
  return session.status ? "Режим прегледа · период је слободан" : "Провера закључавања…";
}

export default function MonthlyPreparationEditToolbar({ session, commission, dirtyCount, onDiscard }) {
  const canRecheck = session.phase === "review" || session.phase === "uncertain" ||
    session.phase === "acquire_unknown" || session.code === "refresh_failed";

  return (
    <Bar role="group" aria-label="Измене месечне припреме">
      <span role="status">
        {commission && <>Активна комисија: <strong>{commission.naziv}</strong> · </>}
        {describe(session)}
        {session.phase !== "review" && session.status?.locked && session.status.owner?.fullName &&
          <> · Власник закључавања: {session.status.owner.fullName}</>}
      </span>
      <Button type="button" size="small" disabled={!session.canStart} onClick={session.start}>
        Започни измене
      </Button>
      <Button type="button" size="small" disabled title="Чување измена још није доступно">
        Сачувај измене
      </Button>
      {dirtyCount > 0 && <>
        <span role="status">Локално измењених поља: <strong>{dirtyCount}</strong>. За завршетак измена прво одбаците нацрт.</span>
        <Button type="button" size="small" variation="secondary" onClick={onDiscard}>Одбаци измене</Button>
      </>}
      <Button type="button" size="small" variation="secondary" disabled={!session.canFinish} onClick={session.finish}>
        Заврши измене
      </Button>
      {canRecheck && (
        <Button type="button" size="small" variation="secondary" onClick={session.recheck}>
          Провери стање
        </Button>
      )}
    </Bar>
  );
}
