import { useEffect, useState, useSyncExternalStore } from "react";
import { isLogoutStarted } from "@tis/api-client/apiFetch";
import { useQueryClient } from "@tanstack/react-query";
import {
  acquirePreparationLock,
  getMonthlyPreparation,
  getPreparationLock,
  getPreparationEditor,
  heartbeatPreparationLock,
  releasePreparationLock,
  savePreparationChanges,
} from "../../services/apiMMPreparation";
import { createPreparationEditSession } from "./preparationEditSession";
import { preparationQueryKeys, usePreparationLockStatus } from "./useMonthlyPreparation";

export function usePreparationEditSession({ year, month, tipd, commission, enabled, hasDraft = false }) {
  const queryClient = useQueryClient();
  const status = usePreparationLockStatus({ year, month }, enabled);
  const [controller] = useState(() => createPreparationEditSession({
    acquire: acquirePreparationLock,
    readEditor: getPreparationEditor,
    heartbeat: heartbeatPreparationLock,
    release: releasePreparationLock,
    submitSave: savePreparationChanges,
    readStatus: getPreparationLock,
    statusChanged: ({ year, month }) => {
      void queryClient.invalidateQueries({ queryKey: preparationQueryKeys.lock(year, month), exact: true });
    },
    refreshPoint: async (period, point, expectedCommission) => {
      const queryKey = preparationQueryKeys.data(period.year, period.month, point);
      await queryClient.cancelQueries({ queryKey, exact: true });
      if (isLogoutStarted()) throw new DOMException("Logout in progress", "AbortError");
      await queryClient.fetchQuery({
        queryKey,
        staleTime: 0,
        retry: false,
        queryFn: async ({ signal }) => {
          const data = await getMonthlyPreparation({ ...period, tipd: point }, signal, { fresh: true });
          if (data?.period?.year !== period.year || data.period.month !== period.month ||
              data.tipd !== point || data.aktivnaKomisija?.sifra !== expectedCommission) {
            throw new Error("preparation_context_changed");
          }
          return data;
        },
      });
    },
  }));

  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  useEffect(() => {
    const onFocus = () => {
      if (!document.hidden) controller.recheck();
    };
    const goOffline = () => controller.setOnline(false);
    const goOnline = () => controller.setOnline(true);
    controller.attach(navigator.onLine);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
      controller.detach();
    };
  }, [controller]);

  useEffect(() => {
    controller.setPoint(tipd);
  }, [controller, tipd]);

  const contextMatches = snapshot.period?.year === year && snapshot.period?.month === month &&
    snapshot.commission === commission;
  const canEdit = snapshot.phase === "editing" && snapshot.online &&
    snapshot.readyPoint === tipd && contextMatches && enabled;
  const canStart = enabled && snapshot.online && snapshot.phase === "review" && status.isSuccess &&
    !status.isFetching && status.data?.locked === false;
  return {
    ...snapshot,
    canEdit,
    canEditNow: () => enabled && controller.canEditNow({ year, month }, tipd, commission),
    canStart,
    periodLocked: snapshot.phase !== "review",
    canChangePeriod: controller.canChangePeriod,
    canFinish: !hasDraft && ["verifying", "editing", "uncertain", "lost", "release_unconfirmed"].includes(snapshot.phase),
    status: status.data,
    statusError: status.isError,
    start: () => {
      if (canStart) void controller.start({ year, month }, tipd, commission);
    },
    finish: controller.finish,
    checkRelease: controller.checkRelease,
    abandon: controller.abandon,
    recoverLease: async () => {
      if (!enabled || controller.getSnapshot().phase !== "lost" || !controller.getSnapshot().online) return;
      await controller.recover({ year, month }, tipd, commission);
    },
    save: controller.save,
    refreshForEditing: controller.refreshForEditing,
    recheck: () => {
      controller.recheck();
      void status.refetch();
    },
  };
}
