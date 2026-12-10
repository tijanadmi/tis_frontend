const groupChoice = ["izborKomisije"];
const zamGroup = [...groupChoice, "tekst"];
const zamT4Group = [...zamGroup, "opisT4"];
const zamItem = ["opis", "napomena", "vrstaDogadjaja"];
const vnDvItem = ["napomena", "vrstaDogadjaja", "trajanje"];

export const maxPreparationSaveBytes = 20 * 1024 * 1024;

export function isPreparationPoint(tipd) {
  return Number.isInteger(tipd) && tipd >= 1 && tipd <= 4;
}

export function isPreparationCommission(commission) {
  return typeof commission === "string" && commission.length === 1 && /^[1-8]$/.test(commission);
}

export function canEditPreparationField(commission, tipd, scope, field) {
  if (!isPreparationCommission(commission) || !isPreparationPoint(tipd)) return false;
  if (scope === "event") {
    const fields = commission === "2" ? (tipd === 4 ? zamT4Group : zamGroup) : groupChoice;
    return fields.includes(field);
  }
  if (scope !== "item" || tipd === 4) return false;
  if (commission === "2") return zamItem.includes(field);
  return ["3", "4"].includes(commission) && vnDvItem.includes(field);
}

export function isPreparationPeriod(year, month) {
  return Number.isInteger(year) && year >= 1 && year <= 9999 &&
    Number.isInteger(month) && month >= 1 && month <= 12 && !(year === 9999 && month === 12);
}

export function isPreparationLockToken(token) {
  return typeof token === "string" && token.length === 32 && /^[0-9A-Fa-f]+$/.test(token);
}

export function isPreparationDecimalID(value, maxDigits = 19) {
  return typeof value === "string" && /^(?:0|-?[1-9][0-9]*)(?![\s\S])/.test(value) &&
    value.length - Number(value.startsWith("-")) <= maxDigits;
}

export function isPreparationEventKey(key, { year, month, tipd }) {
  if (!isPreparationPoint(tipd) || !key || key.id_s_tipd !== tipd || !isPreparationDecimalID(key.id1) ||
    typeof key.datizv !== "string" || key.datizv.length !== 19) return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/.exec(key.datizv);
  if (!match) return false;
  const [keyYear, keyMonth, day, hour, minute, second] = match.slice(1).map(Number);
  if (keyYear !== year || keyMonth !== month || !isPreparationPeriod(year, month) ||
    hour > 23 || minute > 59 || second > 59) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}

export function isPreparationRawValue(value) {
  // The Unicode flag treats a valid surrogate pair as a single code point.
  return value === null || (typeof value === "string" && !/[\uD800-\uDFFF]/u.test(value));
}

export function preparationUTF8Size(value) {
  return new TextEncoder().encode(value).byteLength;
}

export function isPreparationEditValue(field, value, tipd) {
  if (!isPreparationRawValue(value) || value === "") return false;
  switch (field) {
    case "izborKomisije":
      return value === null || value === "0" || value === "1";
    case "tekst":
      return value !== null && /[^\p{White_Space}]/u.test(value);
    case "opis":
    case "napomena":
      return value === null || preparationUTF8Size(value) <= 3000;
    case "opisT4":
      return value === null || preparationUTF8Size(value) <= 255;
    case "vrstaDogadjaja":
      return value === null || isPreparationDecimalID(value, 38);
    case "trajanje": {
      if (![1, 2, 3].includes(tipd)) return false;
      if (value === null) return true;
      if (tipd === 1 && value.length !== 5) return false;
      if (value.length > 8 || !/^[0-9]+:[0-9]{2}(?![\s\S])/.test(value)) return false;
      const [first, last] = value.split(":").map(Number);
      if (tipd === 3) return last <= 23;
      if (last > 59) return false;
      return tipd === 2 || first < 24 || (first === 24 && last === 0);
    }
    default:
      return false;
  }
}
