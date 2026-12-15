import styled from "styled-components";
import { useId, useRef } from "react";
import PreparationDurationError from "./PreparationDurationError";
import { preparationFieldFocus } from "./preparationEditorStyles";
import { describePreparationChoice, preparationCommissionNames } from "./preparationDisplay";

import Button from "@tis/ui/Button";
import { canEditPreparationField, isPreparationEditValue, preparationUTF8Size } from "./preparationEditRules";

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
  scrollbar-gutter: stable;
  align-content: start;
  :root:not(.dark-mode) & { background: #e5e7eb; }
  gap: .35rem;
`;

const Panel = styled.div`
  padding: 5px;
  border: 1px solid var(--color-grey-200);
  border-radius: 6px;
  background: var(--color-grey-0);
  font-size: 1.25rem;

  :root:not(.dark-mode) & { background: #f3f4f6; border-color: #cbd5e1; }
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

  textarea {
    width: 100%;
    padding: .35rem .5rem;
    color: var(--color-grey-800);
    background: var(--color-grey-0);
    border: 1px solid var(--preparation-field-border, var(--color-grey-300));
    border-radius: 10px;
    resize: vertical;
    font: inherit;
    ${preparationFieldFocus}
  }
  :root:not(.dark-mode) & textarea { background: #fafafa; --preparation-field-border: #cbd5e1; }
`;

const CompactCorrection = styled.div`
  display: flex;
  flex-direction: column;
  gap: .3rem;
  min-width: 12rem;
  /* Native option labels must not change the table's intrinsic column width. */
  contain: inline-size;
  padding: .35rem;
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-sm);
  background: var(--color-grey-0);
  color: var(--color-grey-800);

  select, input {
    width: 100%;
    min-width: 0;
    padding: .35rem .5rem;
    color: var(--color-grey-800);
    background: var(--color-grey-0);
    border: 1px solid var(--color-grey-300);
    border-radius: 20px;
    font: inherit;
    ${preparationFieldFocus}
  }

`;

const OriginalValue = styled.div`
  font-size: 1.15rem;
  line-height: 1.3;
  white-space: normal;
  overflow-wrap: normal;
  color: var(--color-grey-600);
`;

const LocalMark = styled.span`
  margin-inline-start: .35rem;
  color: var(--color-brand-700);
  font-weight: 600;
`;


export function MonthlyPreparationCommissionDecisions({ event, commission }) {
  return (
    <Decisions role="group" aria-label="Одлуке комисија за означени догађај">
      {preparationCommissionNames.map((name, index) => {
        const code = String(index + 1);
        const active = code === commission.sifra;
        const choice = event?.izboriKomisija[index];
        const description = event ? describePreparationChoice(choice) : "Нема означеног догађаја";
        const changed = active && event?.draftFields?.includes("izborKomisije");
        return (
          <Decision key={code} aria-current={active ? "true" : undefined}
            title={`Комисија ${name}: ${description}. 1 — изабран; 0 — разматран, није изабран; празно — није разматран.`}>
            <span>{name}{changed && <LocalMark aria-label="Локална измена">●</LocalMark>}</span>
            <Value aria-label={description}>{choice === "0" || choice === "1" ? choice : "\u00a0"}</Value>
          </Decision>
        );
      })}
    </Decisions>
  );
}

function TextEditor({ title, field, value, tipd, changed, editable, disabled, onChange }) {
  if (!editable) return <Text>{value ?? "—"}</Text>;
  const limit = field === "opisT4" ? 255 : field === "tekst" ? null : 3000;
  const bytes = preparationUTF8Size(value ?? "");
  const invalid = changed && !isPreparationEditValue(field, value, tipd);

  return (
    <Editor>
      <textarea disabled={disabled} aria-label={title} aria-invalid={invalid} value={value ?? ""}
        rows={field === "tekst" ? 8 : 3}
        onChange={(input) => onChange(field !== "tekst" && input.target.value === "" ? null : input.target.value)} />
      {limit !== null && <span>{bytes} / {limit} UTF-8 бајтова</span>}
      {invalid && <span role="alert">{field === "tekst"
        ? "Текст мора да садржи важећи, непразан садржај."
        : `Унесите важећи текст до ${limit} UTF-8 бајтова.`}</span>}
    </Editor>
  );
}

export function CorrectionEditor({
  field,
  correction,
  disabled,
  original,
  changed,
  tipd,
  lov,
  onChange,
}) {
  const title = {
    vrstaDogadjaja: "Врста догађаја",
    trajanje: "Трајање",
  }[field];

  const isType = field === "vrstaDogadjaja";
  const durationInput = useRef(null);
  const durationErrorId = useId();
  const format = tipd === 3 ? "DD:HH" : "HH:MM";
  const options = lov?.data?.vrste ?? [];
  const activeOption = options.find(({ id }) => id === correction);
  const invalid = changed &&
    !isPreparationEditValue(field, correction, tipd);

  return (
    <CompactCorrection
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <OriginalValue>
        Изворна: {original ?? "—"}
        {changed && <LocalMark>●</LocalMark>}
      </OriginalValue>

      {isType ? (
        <>
          <select
            aria-label={`Корекција: ${title}`}
            value={correction ?? ""}
            disabled={disabled || !lov?.isSuccess}
            onChange={(input) =>
              onChange(input.target.value || null)
            }
          >
            <option value="">Без корекције</option>

            {correction != null && !activeOption && (
              <option value={correction} disabled>
                Затечена вредност: {correction}
              </option>
            )}

            {options.map(({ id, sifra, naziv }) => (
              <option key={id} value={id}>
                {sifra} — {naziv}
              </option>
            ))}
          </select>

          {lov?.isLoading && (
            <span role="status">Учитавање…</span>
          )}

          {lov?.isError && (
            <div>
              <span role="alert">
                Грешка при учитавању.
              </span>

              <Button
                type="button"
                size="small"
                variation="secondary"
                disabled={disabled}
                onClick={() => lov.refetch()}
              >
                Покушај поново
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <input
            disabled={disabled}
            ref={durationInput}
            aria-describedby={invalid ? durationErrorId : undefined}
            aria-label={`Корекција: трајање (${format})`}
            aria-invalid={invalid}
            placeholder={format}
            value={correction ?? ""}
            onChange={(input) =>
              onChange(input.target.value || null)
            }
          />

          {invalid && (
            <PreparationDurationError anchor={durationInput} id={durationErrorId}>
              Унесите трајање у облику {format}, до 8 бајтова.
              {tipd === 1
                ? " Унесите две цифре за сате и две за минуте. Дозвољено је од 00:00 до 24:00."
                : tipd === 3 ? " Сати морају бити од 00 до 23." : " Минути морају бити од 00 до 59."}
            </PreparationDurationError>
          )}
        </>
      )}
    </CompactCorrection>
  );
}

export default function MonthlyPreparationDetails({
  selected,
  commission,
  tipd,
  showEditors,
  canEdit,
  onEdit,
}) {
  if (!selected) return null;

  const { event, item } = selected;
  const code = commission.sifra;
  const note = item?.korekcijePoKomisiji?.[code]?.napomena;

  const editable = (scope, field) =>
    showEditors &&
    canEditPreparationField(code, tipd, scope, field);

  const edited = (target, field) =>
    Boolean(target?.draftFields?.includes(field));

  const fieldProps = (target, itemId, field, value) => ({
    field,
    value,
    tipd,
    changed: edited(target, field),
    disabled: !canEdit,
    editable: editable(
      itemId === null ? "event" : "item",
      field
    ),
    onChange: (next) =>
      onEdit(event, itemId, field, next),
  });

  return (
    <Details
      tabIndex={0}
      aria-label="Детаљи означеног догађаја"
    >
      {item && (
        <>
          <Panel>
            <h3>Опис</h3>

            <TextEditor
              title="Опис"
              {...fieldProps(
                item,
                item.id_pi_dd,
                "opis",
                item.opis
              )}
            />

            {editable("item", "opis") && (
              <Text>
                Измену у пољу ОПИС уради и у пољу ТЕКСТ
              </Text>
            )}
          </Panel>

          {["2", "3", "4"].includes(code) && (
            <Panel>
              <h3>
                Напомена (
                {preparationCommissionNames[Number(code) - 1]})
              </h3>

              <TextEditor
                title="Напомена"
                {...fieldProps(
                  item,
                  item.id_pi_dd,
                  "napomena",
                  note
                )}
              />
            </Panel>
          )}
        </>
      )}

      {tipd === 4 && (
        <Panel>
          <h3>Опис</h3>

          <TextEditor
            title="Опис"
            {...fieldProps(
              event,
              null,
              "opisT4",
              event.opist4
            )}
          />
        </Panel>
      )}

      <Panel>
        <h3>Текст</h3>

        <TextEditor
          title="Текст"
          {...fieldProps(
            event,
            null,
            "tekst",
            event.tekst
          )}
        />
      </Panel>
    </Details>
  );
}
