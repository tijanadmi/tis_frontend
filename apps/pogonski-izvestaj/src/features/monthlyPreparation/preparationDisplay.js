export function reportDate(value) {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}.${month}.${year}.`;
}

export function eventTime(value, fullDate) {
  if (!value) return null;
  const time = value.slice(11, fullDate ? 19 : 16);
  return fullDate ? `${reportDate(value)} ${time}` : time;
}

export function preparationItemValues(item, tipd, commissionCode) {
  const showCommissionType = tipd !== 4 && ["2", "3", "4"].includes(commissionCode);
  const showCommissionDuration = showCommissionType && commissionCode !== "2";
  if (!item) return { showCommissionType, showCommissionDuration };

  const { original } = item;
  const values = showCommissionType ? item.korekcijePoKomisiji?.[commissionCode] : undefined;
  const originalType = tipd === 2 ? (original.nazvrpd ?? original.skr_vrpd) : original.nazvrpd;
  return {
    showCommissionType,
    showCommissionDuration,
    originalType,
    eventType: values?.nazvrpd ?? values?.id_s_vrpd ?? originalType,
    duration: (showCommissionDuration ? values?.trajanje : undefined) ?? original.trajanje,
    note: values?.napomena,
  };
}

export const preparationCommissionNames = ["UP", "ZAM", "VN", "DV", "TSU", "TK", "...", "AUT"];

const choiceDescriptions = {
  "1": "Изабран",
  "0": "Разматран, није изабран",
  " ": "Није разматран",
};

export function describePreparationChoice(choice) {
  return choice == null ? "Није разматран" : (choiceDescriptions[choice] ?? "Непозната вредност");
}
