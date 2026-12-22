export function preparationIdentity(user, profile) {
  const values = [user?.user_id, profile?.aktivniProfil?.idKor, profile?.aktivnaKomisija?.id];
  if (!values.every(value => Number.isSafeInteger(value) && value > 0) ||
      profile?.aktivniProfil?.idUser !== values[0] ||
      !Array.isArray(user.user_role) || !user.user_role.includes("PGI")) return null;
  return values.join(":");
}

export function identityHttpOutcome(status, profile) {
  if (status === 401) return "renew";
  if (status === 403 || (profile && status === 409)) return "forbidden";
  return status === 200 ? "ok" : "temporary";
}

export async function confirmPreparationIdentity({ read, renew, signal, renewFirst = false }) {
  async function check() {
    const user = await read("/users/get_user_by_token", signal);
    const central = identityHttpOutcome(user.status, false);
    if (central !== "ok") return { status: central };
    const account = await user.json();
    if (!Number.isSafeInteger(account?.user_id) || account.user_id <= 0 ||
        !Array.isArray(account.user_role)) return { status: "temporary" };
    if (!account.user_role.includes("PGI")) return { status: "forbidden" };
    const response = await read("/mesecni/priprema/komisije", signal);
    const authorized = identityHttpOutcome(response.status, true);
    if (authorized !== "ok") return { status: authorized };
    const profile = await response.json();
    if (profile?.identityBindingVersion !== 1) return { status: "unsupported" };
    const identity = preparationIdentity(account, profile);
    return identity ? { status: "ready", identity, profile, account } : { status: "temporary" };
  }
  try {
    const initial = renewFirst ? { status: "renew" } : await check();
    if (initial.status !== "renew") return initial;
    const outcome = await renew();
    if (signal.aborted) return { status: "temporary" };
    if (outcome === "rejected") return { status: "signedOut" };
    if (outcome !== "success") return { status: "temporary" };
    const next = await check();
    return next.status === "renew" ? { status: "temporary" } : next;
  } catch {
    return { status: "temporary" };
  }
}
