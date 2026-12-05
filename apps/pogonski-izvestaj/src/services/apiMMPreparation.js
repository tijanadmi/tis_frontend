import { apiFetch } from "@tis/api-client/apiFetch";

const API_URL = import.meta.env.VITE_BACKEND_URL;

async function readPreparation(path, signal) {
  const response = await apiFetch(`${API_URL}${path}`, { signal });
  if (!response.ok) {
    const messages = {
      401: "Пријавите се поново да бисте приступили припреми.",
      403: "Немате право приступа припреми месечног извештаја.",
      409: "Пронађено је више профила за месечну припрему.",
      503: "Сервис је привремено недоступан.",
    };
    const error = new Error(messages[response.status] ?? "Подаци нису могли да се учитају.");
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export function getPreparationCommissions(signal) {
  return readPreparation("/mesecni/priprema/komisije", signal);
}

export function getMonthlyPreparation({ year, month, tipd }, signal) {
  const query = new URLSearchParams({ year, month, tipd });
  return readPreparation(`/mesecni/priprema?${query}`, signal);
}
