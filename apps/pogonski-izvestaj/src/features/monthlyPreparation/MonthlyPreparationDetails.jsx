import styled from "styled-components";
import { describePreparationChoice, preparationCommissionNames } from "./MonthlyPreparationTable";

import Button from "@tis/ui/Button";
import { canEditPreparationField, isPreparationEditValue, preparationUTF8Size } from "./preparationEditRules";
import { preparationItemValues } from "./preparationDisplay";

const Decisions = styled.div`
  display: flex;
  flex-shrink: 0;
  gap: .3rem;
  overflow-x: auto;
`;

const Decision = styled.div`
  flex: 1 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: .5rem;
  padding: .35rem .65rem;
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-sm);
  background: var(--color-grey-0);
  font-size: 1.25rem;
  > span:first-child { font-weight: 600; }
  select { color: var(--color-grey-800); background: var(--color-grey-0); font: inherit; }

  &[aria-current="true"] {
    background: #e0e7ff;
    color: #1f2937;
    border-color: var(--color-brand-600);
    font-weight: 600;
    & > span:last-child { border-bottom-color: #667085; }
  }
`;

const Value = styled.span`
  min-width: 1.4rem;
  border-bottom: 1px solid var(--color-grey-300);
  text-align: center;
`;

const Details = styled.section`
  display: grid;
  min-height: 0;
  overflow: auto;
  align-content: start;
  gap: .35rem;
`;

const Panel = styled.div`
  padding: 5px;
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-sm);
  background: var(--color-grey-0);
  font-size: 1.25rem;

  h3 { font-size: 1.2rem; line-height: 1.15; }
`;

const Text = styled.p`
  line-height: 1.25;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;


const Editor = styled.div`
  display: grid;
  gap: .25rem;
  margin-top: .3rem;

  select, input, textarea {
    width: 100%;
    padding: .35rem .5rem;
    color: var(--color-grey-800);
    background: var(--color-grey-0);
    border: 1px solid var(--color-grey-300);
    border-radius: var(--border-radius-sm);
    font: inherit;
  }

  textarea { resize: vertical; }
  [aria-invalid="true"] { border-color: var(--color-red-700); }
`;

const CorrectionSummary = styled.dl`
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: .15rem .6rem;

  dt { font-weight: 600; }
  dd { white-space: pre-wrap; overflow-wrap: anywhere; }
`;

const LocalMark = styled.span`
  margin-inline-start: .35rem;
  color: var(--color-brand-700);
  font-weight: 600;
`;

const choiceOption = { "0": "0", "1": "1", " ": "legacy" };

export function MonthlyPreparationCommissionDecisions({ event, commission, canEdit, onEdit }) {
  return (
    <Decisions role="group" aria-label="Одлуке комисија за означени догађај">
      {preparationCommissionNames.map((name, index) => {
        const code = String(index + 1);
        const active = code === commission.sifra;
        const choice = event?.izboriKomisija[index];
        const selectedOption = choice == null ? "" : (choiceOption[choice] ?? "other");
        const description = event ? describePreparationChoice(choice) : "Нема означеног догађаја";
        const editable = event && active && canEdit && canEditPreparationField(code, event.kljuc.id_s_tipd, "event", "izborKomisije");
        const changed = active && event?.draftFields?.includes("izborKomisije");
        return (
          <Decision key={code} aria-current={active ? "true" : undefined}
            title={`Комисија ${name}: ${description}. 1 — изабран; 0 — разматран, није изабран; празно — није разматран.`}>
            <span>{name}{changed && <LocalMark aria-label="Локална измена">●</LocalMark>}</span>
            {editable ? (
              <select aria-label={`Избор комисије ${name}`} value={selectedOption}
                onChange={(input) => onEdit(event, null, "izborKomisije", input.target.value || null)}>
                <option value="">Празно</option>
                <option value="0">0</option>
                <option value="1">1</option>
                {selectedOption === "legacy" && <option value="legacy" disabled>Затечени размак</option>}
                {selectedOption === "other" && <option value="other" disabled>Затечена вредност</option>}
              </select>
            ) : <Value aria-label={description}>{choice === "0" || choice === "1" ? choice : "\u00a0"}</Value>}
          </Decision>
        );
      })}
    </Decisions>
  );
}

function TextEditor({ title, field, value, tipd, changed, editable, onChange }) {
  if (!editable) return <Text>{value ?? "—"}</Text>;
  const limit = field === "opisT4" ? 255 : field === "tekst" ? null : 3000;
  const bytes = preparationUTF8Size(value ?? "");
  const invalid = changed && !isPreparationEditValue(field, value, tipd);

  return (
    <Editor>
      <textarea aria-label={title} aria-invalid={invalid} value={value ?? ""}
        rows={field === "tekst" ? 8 : 3}
        onChange={(input) => onChange(field !== "tekst" && input.target.value === "" ? null : input.target.value)} />
      {limit !== null && <span>{bytes} / {limit} UTF-8 бајтова</span>}
      {invalid && <span role="alert">{field === "tekst"
        ? "Текст мора да садржи важећи, непразан садржај."
        : "Проверите садржај и дозвољену дужину."}</span>}
    </Editor>
  );
}

function CorrectionEditor({ field, correction, original, effective, changed, tipd, lov, editable, onChange }) {
  const title = { vrstaDogadjaja: "Врста догађаја", trajanje: "Трајање", napomena: "Напомена" }[field];
  const isType = field === "vrstaDogadjaja";
  const format = tipd === 3 ? "DD:HH" : "HH:MM";
  const options = lov?.data?.vrste ?? [];
  const activeOption = options.find(({ id }) => id === correction);
  const correctionLabel = isType ? activeOption?.naziv ?? correction : correction;
  const invalid = changed && !isPreparationEditValue(field, correction, tipd);

  return (
    <Panel>
      <h3>{title}{changed && <LocalMark>Измењено</LocalMark>}</h3>
      <CorrectionSummary>
        <dt>Изворна вредност</dt><dd>{original ?? "—"}</dd>
        <dt>Корекција</dt><dd>{correctionLabel ?? "—"}</dd>
        <dt>Ефективна вредност</dt><dd>{effective ?? "—"}</dd>
      </CorrectionSummary>
      {editable && <Editor>
        {isType ? (
          <>
            <select aria-label={`Корекција: ${title}`} value={correction ?? ""}
              disabled={!lov?.isSuccess} onChange={(input) => onChange(input.target.value || null)}>
              <option value="">Без корекције</option>
              {correction != null && !activeOption && <option value={correction} disabled>
                Затечена вредност: {correction}
              </option>}
              {options.map(({ id, sifra, naziv }) => <option key={id} value={id}>{sifra} — {naziv}</option>)}
            </select>
            {lov?.isLoading && <span role="status">Учитавање врста догађаја…</span>}
            {lov?.isError && <div>
              <span role="alert">Врсте догађаја нису могле да се учитају. </span>
              <Button type="button" size="small" variation="secondary" onClick={() => lov.refetch()}>Покушај поново</Button>
            </div>}
          </>
        ) : field === "trajanje" ? (
          <>
            <input aria-label={`Корекција: трајање (${format})`} aria-invalid={invalid} placeholder={format}
              value={correction ?? ""} onChange={(input) => onChange(input.target.value || null)} />
            {invalid && <span role="alert">Унесите трајање у облику {format}.</span>}
          </>
        ) : <TextEditor title="Корекција: напомена" field={field} value={correction}
          tipd={tipd} changed={changed} editable onChange={onChange} />}
        <div>
          <Button type="button" size="small" variation="secondary" disabled={correction == null}
            onClick={() => onChange(null)}>Врати изворну вредност</Button>
        </div>
      </Editor>}
    </Panel>
  );
}

export default function MonthlyPreparationDetails({ selected, commission, tipd, canEdit, onEdit, lov }) {
  if (!selected) return null;
  const { event, item } = selected;
  const code = commission.sifra;
  const showNote = item && ["2", "3", "4"].includes(code);
  const showCorrectionDetails = showNote && (canEdit || item.draftFields?.length > 0);
  const correction = item?.korekcijePoKomisiji?.[code];
  const values = preparationItemValues(item, tipd, code);
  const editField = (itemId, field, value) => onEdit(event, itemId, field, value);
  const editable = (scope, field) => canEdit && canEditPreparationField(code, tipd, scope, field);
  const edited = (target, field) => Boolean(target?.draftFields?.includes(field));
  const descriptionField = tipd === 4 ? "opisT4" : "opis";
  const descriptionTitle = tipd === 4 ? "Опис" : "Опис ставке";
  const descriptionTarget = tipd === 4 ? event : item;

  return (
    <Details tabIndex={0} aria-label="Детаљи означеног догађаја">
      {showNote && !showCorrectionDetails && <Panel>
        <h3>Напомена ({preparationCommissionNames[Number(code) - 1]})</h3>
        <Text>{correction?.napomena ?? "—"}</Text>
      </Panel>}
      {showCorrectionDetails && <>
        <CorrectionEditor field="napomena" correction={correction?.napomena} effective={values.note}
          changed={edited(item, "napomena")} tipd={tipd} editable={editable("item", "napomena")}
          onChange={(value) => editField(item.id_pi_dd, "napomena", value)} />
        <CorrectionEditor field="vrstaDogadjaja" correction={correction?.id_s_vrpd} original={values.originalType}
          effective={values.eventType} changed={edited(item, "vrstaDogadjaja")} tipd={tipd} lov={lov}
          editable={editable("item", "vrstaDogadjaja")}
          onChange={(value) => editField(item.id_pi_dd, "vrstaDogadjaja", value)} />
        {values.showCommissionDuration && <CorrectionEditor field="trajanje" correction={correction?.trajanje}
          original={item.original.trajanje} effective={values.duration} changed={edited(item, "trajanje")}
          tipd={tipd} editable={editable("item", "trajanje")}
          onChange={(value) => editField(item.id_pi_dd, "trajanje", value)} />}
      </>}
      <Panel>
        <h3>{descriptionTitle}{edited(descriptionTarget, descriptionField) && <LocalMark>Измењено</LocalMark>}</h3>
        <TextEditor title={descriptionTitle} field={descriptionField} value={tipd === 4 ? event.opist4 : item?.opis}
          tipd={tipd} changed={edited(descriptionTarget, descriptionField)}
          editable={Boolean(descriptionTarget && editable(tipd === 4 ? "event" : "item", descriptionField))}
          onChange={(value) => editField(tipd === 4 ? null : item.id_pi_dd, descriptionField, value)} />
      </Panel>
      <Panel>
        <h3>Текст догађаја{edited(event, "tekst") && <LocalMark>Измењено</LocalMark>}</h3>
        <TextEditor title="Текст догађаја" field="tekst" value={event.tekst}
          tipd={tipd} changed={edited(event, "tekst")} editable={editable("event", "tekst")}
          onChange={(value) => editField(null, "tekst", value)} />
        {canEdit && code === "2" && tipd !== 4 &&
          <Text>Опис ставке и текст догађаја по потреби ручно усагласите.</Text>}
      </Panel>
    </Details>
  );
}
