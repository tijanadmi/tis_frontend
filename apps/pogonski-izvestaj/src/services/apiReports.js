import { apiFetch, isLogoutStarted } from "@tis/api-client/apiFetch";
import toast from "react-hot-toast";
import { downloadPiMmPdf } from "./piMmPdfDownload";

const API_URL = import.meta.env.VITE_BACKEND_URL;

export async function openPiMmPdfReport({ startDate, endDate, tipd, komisija, expectedUser }) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    tipd,
    komisija,
  });

  const tab = window.open("about:blank", "_blank");
  if (!tab) {
    toast.error("Дозволите отварање нове картице за PDF извештај.");
    return;
  }
  tab.opener = null;
  tab.document.title = "Месечни погонски извештај";
  tab.document.body.textContent = "Учитавање PDF извештаја…";
  try {
    const blob = await downloadPiMmPdf({ read: apiFetch, base: API_URL, params, isLogoutStarted, expectedUser });
    if (tab.closed) return;
    if (isLogoutStarted()) {
      tab.close();
      return;
    }
    const url = URL.createObjectURL(blob);
    try {
      tab.location.replace(url);
    } catch {
      URL.revokeObjectURL(url);
      throw new Error("report");
    }
    const timer = window.setInterval(() => {
      if (!tab.closed) return;
      window.clearInterval(timer);
      URL.revokeObjectURL(url);
    }, 1000);
  } catch {
    if (!tab.closed) tab.document.body.textContent =
      "PDF извештај није доступан. Проверите пријаву и поново покушајте.";
    toast.error("PDF извештај није доступан.");
  }
}


export function openSmenaPdfReport({ idSmena }) {
    
  const url = `${API_URL}/reports/smena/${idSmena}/pdf`;

  window.open(url, "_blank");
}
