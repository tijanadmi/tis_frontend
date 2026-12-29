import styled from "styled-components";
import Table from "@tis/ui/Table";

// Each track has an explicit minimum. Independent CSS grids otherwise use
// different automatic minimum sizes for header labels and row content.
const tracks = {
  1: [[4.4, .4], [5.4, .4], [5.4, .4], [12, 1.6], [7, 1], [13, 2.5], [10, 2.5], [9, 1.2], [9, 1.2]],
  2: [[4.4, .3], [5.4, .3], [5.4, .3], [12, 1.6], [7, .7], [13, 2.5], [10, 2.5], [9, 1.2], [9, 1.2]],
  3: [[4.4, .3], [5.4, .3], [5.4, .3], [8, 1], [12, 1.6], [7, 1], [13, 2.5], [10, 2.5], [9, 1.2], [9, 1.2]],
  4: [[4.4, .5], [5.4, .5], [10, 1.6], [18, 6]],
};
const columnGap = .8;
const inlinePadding = .75;

const ScrollArea = styled.div`
  width: 100%;
  min-width: 0;
  overflow-x: auto;

  & > [role="table"] {
    min-width: ${p => p.$minWidth}rem;
    max-width: none;
    font-size: 1.6rem;
    line-height: 1.4;
    border-radius: var(--border-radius-sm);
  }

  & [role="table"] > header,
  & [role="table"] > section > [role="row"] {
    column-gap: ${columnGap}rem;
    padding-inline: ${inlinePadding}rem;
    font-size: inherit;
    line-height: inherit;
    box-sizing: border-box;

    > * {
      min-width: 0;
      font-size: inherit;
      overflow-wrap: anywhere;
    }

    span { font-size: inherit; }
  }

  & [role="table"] > header {
    font-size: 1.25rem;
    line-height: 1.25;
    padding-block: .5rem;
    background: var(--color-grey-100);
    letter-spacing: normal;
  }

  & [role="table"] > section { margin: 0; }
  & [role="table"] > section > [role="row"] {
    font-size: 1.6rem;
    line-height: 1.4;
    padding-block: .65rem;
    border-bottom: 1px solid var(--color-grey-200);
    & span:first-child { color: var(--color-grey-800); }
    & span + span { color: var(--color-grey-600); }
  }

  :root:not(.dark-mode) & {
    & > [role="table"] { border-color: #cbd5e1; }
    & [role="table"] > header { background: #e2e8f0; border-bottom-color: #cbd5e1; }
    & [role="table"] > section > [role="row"] { background: #f3f4f6; }
    & [role="table"] > section > [data-report-event-description] { background: #f3f4f6; }
  }

  & [role="table"] > section > [data-report-event-description] {
    font-size: 1.6rem;
    line-height: 1.5;
    color: var(--color-grey-800);
    padding: .45rem .75rem .85rem;
    border-bottom: 2px solid var(--color-grey-400);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  & [role="table"] > section > [data-report-event-description]:empty {
    padding-block: 0;
  }
  & [role="table"] > footer { padding: .35rem ${inlinePadding}rem; }
  & footer button { font-size: 1.25rem; padding: .25rem .5rem; }
  & footer p { font-size: 1.25rem; }
`;

function MonthlyReportTable({ point, children }) {
  const columns = tracks[point];
  const minWidth = columns.reduce((sum, [min]) => sum + min, 0) + (columns.length - 1) * columnGap + 2 * inlinePadding + .2;
  const template = columns.map(([min, fraction]) => `minmax(${min}rem, ${fraction}fr)`).join(" ");
  return <ScrollArea data-monthly-report-table $minWidth={minWidth}>
    <Table columns={template}>{children}</Table>
  </ScrollArea>;
}

MonthlyReportTable.Header = Table.Header;
MonthlyReportTable.Body = Table.Body;
MonthlyReportTable.Footer = Table.Footer;

export default MonthlyReportTable;