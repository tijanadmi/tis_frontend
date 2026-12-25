export const monthlyReportCommissions = ["Све комисије", "UP", "ZAM", "VN", "DV", "TSU", "TK", "...", "AUT"];

export function monthlyReportCommission(value) {
  return typeof value === "string" && /^[0-8]$/.test(value) ? value : "0";
}
