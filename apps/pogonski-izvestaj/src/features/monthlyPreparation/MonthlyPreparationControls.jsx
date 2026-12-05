import { useState } from "react";
import styled from "styled-components";
import Select from "@tis/ui/Select";
import Input from "@tis/ui/Input";
import Button from "@tis/ui/Button";

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: .8rem 1.2rem;
`;

const Field = styled.label`
  display: grid;
  gap: .3rem;
  font-size: 1.3rem;
`;

const YearInput = styled(Input)`
  width: 9rem;
`;

const FilterInput = styled(Input)`
  width: min(24rem, 100%);
`;

const PageBar = styled(Bar)`
  align-items: center;
  font-size: 1.3rem;
`;

const months = [
  "Јануар", "Фебруар", "Март", "Април", "Мај", "Јун",
  "Јул", "Август", "Септембар", "Октобар", "Новембар", "Децембар",
].map((label, index) => ({ value: index + 1, label }));

export default function MonthlyPreparationControls({ period, points, onPeriodChange, filter, onFilterChange }) {
  const [yearDraft, setYearDraft] = useState(period.year);
  return (
    <Bar>
      <Field>
        Месец
        <Select options={months} value={period.month}
          onChange={(event) => onPeriodChange("month", Number(event.target.value))} />
      </Field>
      <Field>
        Година
        <YearInput inputMode="numeric" value={yearDraft}
          onChange={(event) => setYearDraft(event.target.value)}
          onBlur={() => onPeriodChange("year", yearDraft)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }} />
      </Field>
      <Field>
        Тачка извештаја
        <Select options={points.map((point) => ({ value: point, label: `Т${point}` }))}
          value={period.tipd} onChange={(event) => onPeriodChange("tipd", Number(event.target.value))} />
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
    <PageBar aria-label="Странице догађаја">
      <label>
        Група по страници{" "}
        <Select value={pageSize} options={[5, 10, 20, 50].map((size) => ({ value: size, label: String(size) }))}
          onChange={(event) => onPageSizeChange(Number(event.target.value))} />
      </label>
      <Button size="small" variation="secondary" disabled={page === 1}
        onClick={() => onPageChange(page - 1)}>Претходна</Button>
      <span>Страница {page} од {pageCount}</span>
      <Button size="small" variation="secondary" disabled={page === pageCount}
        onClick={() => onPageChange(page + 1)}>Следећа</Button>
    </PageBar>
  );
}
