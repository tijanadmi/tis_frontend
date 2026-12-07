import { useState } from "react";
import styled from "styled-components";
import Select from "@tis/ui/Select";
import Input from "@tis/ui/Input";
import ButtonIcon from "@tis/ui/ButtonIcon";
import { HiChevronLeft, HiChevronRight } from "react-icons/hi2";

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: .25rem .7rem;
  max-width: 100%;
`;

const Field = styled.label`
  display: grid;
  gap: .1rem;
  font-size: 1.2rem;

  > select, > input {
    padding: .25rem .5rem;
    font-size: 1.25rem;
    line-height: 1.35;
  }
`;

const YearInput = styled(Input)`
  width: 6rem;
`;

const FilterInput = styled(Input)`
  width: 16rem;
  max-width: 100%;
`;

const PageBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .25rem .45rem;
  margin-inline-start: auto;
  font-size: 1.2rem;

  select {
    padding: .2rem .4rem;
    font-size: inherit;
  }
`;

const PageButton = styled(ButtonIcon)`
  display: inline-grid;
  place-items: center;
  padding: .2rem;

  & svg { width: 1.6rem; height: 1.6rem; color: var(--color-grey-800); }
  &:focus-visible { outline: 2px solid var(--color-grey-700); outline-offset: 2px; }
  &:disabled { opacity: .4; cursor: default; background: transparent; }
`;

const months = [
  "Јануар", "Фебруар", "Март", "Април", "Мај", "Јун",
  "Јул", "Август", "Септембар", "Октобар", "Новембар", "Децембар",
].map((label, index) => ({ value: index + 1, label }));

export default function MonthlyPreparationControls({ period, points, onPeriodChange, filter, onFilterChange, periodLocked, disabled }) {
  const [yearDraft, setYearDraft] = useState(null);
  return (
    <Bar>
      <Field>
        Месец
        <Select options={months} value={period.month} disabled={disabled || periodLocked}
          onChange={(event) => onPeriodChange("month", Number(event.target.value))} />
      </Field>
      <Field>
        Година
        <YearInput inputMode="numeric" value={yearDraft ?? period.year} disabled={disabled || periodLocked}
          onChange={(event) => setYearDraft(event.target.value)}
          onBlur={() => {
            if (yearDraft !== null) onPeriodChange("year", yearDraft);
            setYearDraft(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }} />
      </Field>
      <Field>
        Тачка извештаја
        <Select options={points.map((point) => ({ value: point, label: `Т${point}` }))}
          value={period.tipd} disabled={disabled} onChange={(event) => onPeriodChange("tipd", Number(event.target.value))} />
      </Field>
      <Field>
        Претрага догађаја
        <FilterInput type="search" value={filter} onChange={(event) => onFilterChange(event.target.value)} />
      </Field>
    </Bar>
  );
}

export function MonthlyPreparationPagination({ page, pageCount, onPageChange, pageSize, onPageSizeChange }) {
  return (
    <PageBar role="group" aria-label="Странице догађаја">
      <label>
        Група по страници{" "}
        <Select value={pageSize} options={[5, 10, 20, 50].map((size) => ({ value: size, label: String(size) }))}
          onChange={(event) => onPageSizeChange(Number(event.target.value))} />
      </label>
      <PageButton type="button" aria-label="Претходна страница" title="Претходна страница"
        disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        <HiChevronLeft aria-hidden="true" />
      </PageButton>
      <span aria-live="polite">{page} / {pageCount}</span>
      <PageButton type="button" aria-label="Следећа страница" title="Следећа страница"
        disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>
        <HiChevronRight aria-hidden="true" />
      </PageButton>
    </PageBar>
  );
}
