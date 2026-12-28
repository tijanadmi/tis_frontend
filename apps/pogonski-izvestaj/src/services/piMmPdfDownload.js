const reportIdentityHeader = "X-PGI-Report-Identity";

export async function downloadPiMmPdf({ read, base, params, isLogoutStarted, expectedUser }) {
  async function checkUser() {
    if (isLogoutStarted()) throw new Error("session");
    const response = await read(base + "/users/get_user_by_token", { cache: "no-store" });
    if (!response.ok) throw new Error("session");
    const user = await response.json();
    if (user.user_id !== expectedUser || !Array.isArray(user.user_role) || !user.user_role.includes("PGI") || isLogoutStarted()) {
      throw new Error("session");
    }
  }

  if (!Number.isSafeInteger(expectedUser) || expectedUser <= 0) throw new Error("session");
  await checkUser();
  const response = await read(base + "/reports/pi-mm/pdf?" + params.toString(), {
    cache: "no-store",
    headers: { Accept: "application/pdf", [reportIdentityHeader]: String(expectedUser) },
  });
  if (!response.ok) throw new Error("report");
  if (response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/pdf") {
    throw new Error("report");
  }
  if (response.headers.get(reportIdentityHeader) !== String(expectedUser)) throw new Error("session");
  const blob = await response.blob();
  await checkUser();
  return blob;
}
