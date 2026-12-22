import { useEffect, useRef, useSyncExternalStore } from "react";
import { toast } from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import { portalUrl } from "@tis/config/urls";
import Button from "@tis/ui/Button";
import { AppUtilities } from "@tis/ui/AppProviders";
import { coordinator } from "./navigation";
import { preparationAccess } from "./services/preparationAccess";

const preparationQueries = { queryKey: ["pgi", "mesecni", "priprema"] };

export default function PreparationAccessBoundary({ children }) {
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
    {locked && <main ref={message} tabIndex={-1} aria-labelledby="pgi-auth-title" style={{ padding: "4rem" }}>
      <h2 id="pgi-auth-title">{terminal ? "Сесија припреме је завршена" : "Пријава тренутно није потврђена"}</h2>
      {terminal ? <>
        <p>Сесија или права приступа више не одговарају претходној сесији. Локалне измене су уклоњене.</p>
        <Button onClick={() => window.location.replace(portalUrl("/login"))}>Иди на пријаву</Button>
      </> : <>
        <p>{access.status === "unsupported" ? "Верзије апликације и сервера за припрему нису усклађене." :
          "Рад можете наставити када се потврде идентитет и права приступа."}</p>
        {access.identity && <p>Ако сте унели локалне измене, оне остају у меморији ове картице.</p>}
        <Button disabled={access.status === "checking"} onClick={() => preparationAccess.check()}>
          {access.status === "checking" ? "Провера пријаве…" : "Провери пријаву"}
        </Button>
      </>}
    </main>}
  </>;
}
