import { useEffect, useRef, useSyncExternalStore } from "react";
import { toast } from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import { HiOutlineLockClosed, HiOutlineShieldExclamation } from "react-icons/hi2";
import styled from "styled-components";
import { portalUrl } from "@tis/config/urls";
import MonthlyReportBack from "./features/monthlyReport/MonthlyReportBack";
import Button from "@tis/ui/Button";
import { AppUtilities } from "@tis/ui/AppProviders";
import { coordinator } from "./navigation";
import { preparationAccess } from "./services/preparationAccess";

const preparationQueries = { queryKey: ["pgi", "mesecni", "priprema"] };

const AccessScreen = styled.main`
  display: grid;
  place-items: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: clamp(1.6rem, 5vw, 4rem);
  background: var(--color-grey-50);
`;

const AccessPanel = styled.section`
  width: min(100%, 54rem);
  display: grid;
  justify-items: center;
  gap: 1.4rem;
  padding: clamp(2rem, 5vw, 4rem);
  text-align: center;
  color: var(--color-grey-800);
  background: var(--color-grey-0);
  border: 1px solid var(--color-grey-300);
  border-radius: var(--border-radius-lg);
  box-shadow: var(--shadow-lg);

  h2 { font-size: clamp(2.1rem, 4vw, 2.8rem); line-height: 1.25; }
  p { max-width: 42ch; line-height: 1.55; }
`;

const AccessIcon = styled.span`
  display: grid;
  place-items: center;
  width: 5.6rem;
  height: 5.6rem;
  border-radius: 50%;
  background: #dbeafe;
  color: #1e40af;
  &[data-terminal] { color: #991b1b; background: #fee2e2; }
  .dark-mode & { color: #bfdbfe; background: #1e3a5f; }
  .dark-mode &[data-terminal] { color: #fecaca; background: #581c24; }
  svg { width: 2.8rem; height: 2.8rem; }
`;

const AccessButton = styled(Button)`
  min-height: 4.8rem;
  min-width: min(100%, 18rem);
  margin-top: .8rem;
  color: #fff;
  background: #1d4ed8;
  font-weight: 700;
  &:enabled:hover { background: #1e40af; }
  &:focus-visible { outline: 2px solid #60a5fa; outline-offset: 3px; }
  &:disabled { opacity: .65; cursor: not-allowed; }
`;

export default function PreparationAccessBoundary({ children, report = false }) {
  const access = useSyncExternalStore(preparationAccess.subscribe, preparationAccess.current);
  const client = useQueryClient();
  const message = useRef(null);
  const terminal = ["forbidden", "signedOut", "changed"].includes(access.status);
  const locked = access.status !== "ready";
  useEffect(() => {
    preparationAccess.start();
    return () => {
      preparationAccess.stop();
      void client.cancelQueries(preparationQueries);
      client.removeQueries(preparationQueries);
    };
  }, [client]);
  useEffect(() => {
    if (!locked) return;
    toast.remove();
    void client.cancelQueries(preparationQueries);
    if (terminal) {
      coordinator.cancel(coordinator.current());
      client.clear();
    }
    message.current?.focus({ preventScroll: true });
  }, [client, locked, terminal]);

  return <>
    {!locked && <AppUtilities />}
    {!terminal && access.account && <div hidden={locked} inert={locked}>{children(access.account)}</div>}
    {locked && <AccessScreen ref={message} tabIndex={-1} aria-labelledby="pgi-auth-title">
      <AccessPanel>
      {report && <MonthlyReportBack />}
      <AccessIcon aria-hidden="true" data-terminal={terminal ? "" : undefined}>
        {terminal ? <HiOutlineShieldExclamation /> : <HiOutlineLockClosed />}
      </AccessIcon>
      <h2 id="pgi-auth-title">{terminal ? (report ? "Историја измена није доступна" : "Сесија припреме је завршена") : "Пријава тренутно није потврђена"}</h2>
      {terminal ? <>
        {report ? <p>Проверите пријаву и права приступа месечној припреми.</p> : <p>Сесија или права приступа више не одговарају претходној сесији. Локалне измене су уклоњене.</p>}
        <AccessButton type="button" onClick={() => window.location.replace(portalUrl("/login"))}>Иди на пријаву</AccessButton>
      </> : <>
        <p>{access.status === "unsupported" ? "Верзије апликације и сервера за припрему нису усклађене." :
          "Рад можете наставити када се потврде идентитет и права приступа."}</p>
        {!report && access.identity && <p>Ако сте унели локалне измене, оне остају у меморији ове картице.</p>}
        <AccessButton type="button" disabled={access.status === "checking"} onClick={() => preparationAccess.check()}>
          {access.status === "checking" ? "Провера пријаве…" : "Провери пријаву"}
        </AccessButton>
      </>}
      </AccessPanel>
    </AccessScreen>}
  </>;
}
