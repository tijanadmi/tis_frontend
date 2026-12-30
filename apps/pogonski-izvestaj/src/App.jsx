import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { portalUrl } from "@tis/config/urls";
import { AppUtilities } from "@tis/ui/AppProviders";
import { stopRefreshForLogout } from "@tis/api-client/apiFetch";
import Button from "@tis/ui/Button";
import { createPgiLogout } from "./services/pgiLogout";
import { coordinator, portalClick } from "./navigation";
import { createBrowserRouter, createRoutesFromElements, Navigate, Route, RouterProvider, useBlocker, useMatch } from "react-router-dom";
import ProtectedRoute from "@tis/ui/ProtectedRoute";
import PreparationAccessBoundary from "./PreparationAccessBoundary";
import WorkspaceLayout from "@tis/ui/WorkspaceLayout";
import MonthlyHistoryReport from "./pages/MonthlyHistoryReport";
import Dashboard from "./pages/Dashboard";
import MonthlyPreparation from "./pages/MonthlyPreparation";
import DashboardDay from "./pages/DashboardDay";
import DashboardPI from "./pages/DashboardPI";
import MonthT1 from "./pages/MonthT1"; import MonthT2 from "./pages/MonthT2"; import MonthT3 from "./pages/MonthT3"; import MonthT4 from "./pages/MonthT4";
import DayT1 from "./pages/DayT1"; import DayT2 from "./pages/DayT2"; import DayT3 from "./pages/DayT3"; import DayT4 from "./pages/DayT4";
import PIT1 from "./pages/PIT1"; import PIT2 from "./pages/PIT2"; import PIT3 from "./pages/PIT3"; import PIT4 from "./pages/PIT4";
import { MdCalendarMonth, MdToday, MdSyncProblem, MdFactCheck } from "react-icons/md";

const navigation=[
  {to:"/",label:"Месечни извештај",icon:<MdCalendarMonth />,end:true},
  {to:"/mesecni/priprema",label:"Припрема месечног извештаја",icon:<MdFactCheck />},
  {to:"/dnevni",label:"Дневни извештај",icon:<MdToday />},
  {to:"/pogonski",label:"Погонски извештај",icon:<MdSyncProblem />}
];
function Workspace() {
  const historyReport = useMatch("/mesecni/istorija");
  const preparation = useMatch("/mesecni/priprema");
  const intent = useSyncExternalStore(coordinator.subscribe, coordinator.current);
  const client = useQueryClient();
  const [status, setStatus] = useState("idle");
  const renewal = useRef(null);
  function beginLogout() {
    renewal.current = stopRefreshForLogout();
    setStatus("preparing");
  }
  const [logout] = useState(() => createPgiLogout({
    base: import.meta.env.VITE_BACKEND_URL,
    stopRefresh: () => renewal.current,
    publish: setStatus,
    signedOut() {
      client.clear();
      window.location.replace(portalUrl("/login"));
    },
  }));
  useBlocker(Boolean(preparation || intent || status !== "idle"));
  useEffect(() => {
    if (!preparation && intent) coordinator.complete(intent);
  }, [intent, preparation]);

  // The business tree (including Devtools) has unmounted before this effect.
  // No mounted observers can refetch while cancellation and eviction run.
  useEffect(() => {
    if (status !== "preparing") return;
    void client.cancelQueries().then(() => {
      client.clear();
      return logout.start();
    });
  }, [client, logout, status]);

  if (status !== "idle") {
    const pending = status === "preparing" || status === "sending" || status === "checking";
    return <main role="status" style={{ padding: "4rem" }}>
      {pending ? <h2>Провера одјаве…</h2> : <>
        <h2>Одјава није потврђена</h2>
        {status === "waiting" && <p>Чека се завршетак претходне обнове пријаве. Захтев за одјаву још није послат.</p>}
        {status.startsWith("uncertain") && <p>Исход обнове пријаве није познат. Провера колачића не може да потврди завршетак обнове. Затворите све ТИС картице и проверите стање пријаве на порталу.</p>}
        {status === "uncertain_absent" && <p>У последњој провери нису примљени колачићи сесије.</p>}
        <p>{status === "present" || status === "uncertain_present" ? "Колачић сесије је и даље присутан." :
          "Није могуће утврдити да ли је одјава завршена."}</p>
        <p>Поновна провера неће поново послати захтев за одјаву.</p>
        <Button onClick={logout.check}>Провери исход одјаве</Button>
        {status === "present" && <Button onClick={logout.start}>Поново покрени одјаву</Button>}
      </>}
    </main>;
  }
  function onPortal(event) {
    if (!portalClick(event)) return;
    event.preventDefault();
    const url = event.currentTarget.href;
    coordinator.request("portal", () => window.location.assign(url));
  }
  const content = (confirmedUser) => <WorkspaceLayout navigation={navigation} onPortal={onPortal} confirmedUser={confirmedUser}
    onLogout={() => coordinator.request("logout", beginLogout)} />;
  if (historyReport) return <PreparationAccessBoundary key="history" report>{content}</PreparationAccessBoundary>;
  if (preparation) return <PreparationAccessBoundary>{content}</PreparationAccessBoundary>;
  return <><AppUtilities /><ProtectedRoute>{content()}</ProtectedRoute></>;
}

const router = createBrowserRouter(createRoutesFromElements(<>
  <Route element={<Workspace />}>
    <Route index element={<Dashboard/>}/><Route path="dnevni" element={<DashboardDay/>}/><Route path="pogonski" element={<DashboardPI/>}/>
    <Route path="mesecni/istorija" element={<MonthlyHistoryReport/>}/>
    <Route path="mesecni/priprema" element={<MonthlyPreparation/>}/>
    <Route path="mesecni/t1" element={<MonthT1/>}/><Route path="mesecni/t2" element={<MonthT2/>}/><Route path="mesecni/t3" element={<MonthT3/>}/><Route path="mesecni/t4" element={<MonthT4/>}/>
    <Route path="dnevni/t1" element={<DayT1/>}/><Route path="dnevni/t2" element={<DayT2/>}/><Route path="dnevni/t3" element={<DayT3/>}/><Route path="dnevni/t4" element={<DayT4/>}/>
    <Route path="pogonski/t1" element={<PIT1/>}/><Route path="pogonski/t2" element={<PIT2/>}/><Route path="pogonski/t3" element={<PIT3/>}/><Route path="pogonski/t4" element={<PIT4/>}/>
  </Route><Route path="*" element={<Navigate replace to="/"/>}/>
  </>), { basename: "/pogonski-izvestaj" });

router.subscribe(state => coordinator.observe(state));

export default function App() {
  return <RouterProvider router={router} />;
}
