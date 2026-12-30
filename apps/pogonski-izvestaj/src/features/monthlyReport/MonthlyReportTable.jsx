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
// Existing daily/operational columns, with explicit minima for shared alignment.
const dailyTracks = {
  1: [[4.4, .3], [5.4, .3], [7, .5], [4, .5], [7, 1], [12, 2.5], [10, 2.5], [6, .6], [9, 1.2], [9, 1.2]],
  2: [[4.4, .3], [5.4, .3], [7, .5], [4, .5], [7, 1], [12, 2.5], [10, 2.5], [9, 1], [9, 1.5]],
  3: [[4.4, .3], [5.4, .3], [12, 1.5], [7, 1], [12, 2.5], [10, 2.5], [6, .6], [9, 1.2], [9, 1.2]],
  4: [[5.4, 1], [18, 5]],
};
const columnGap = .8;
const inlinePadding = .75;

const ScrollArea = styled.div`
  width: 100%;
  min-width: 0;
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
  container-type: inline-size;

  & > [role="table"] {
    min-width: ${p => p.$minWidth}rem;
    max-width: none;
    overflow: visible;
    font-size: 1.25rem;
    line-height: 1.25;
    font-weight: 400;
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

    span { font-size: inherit; font-weight: inherit; line-height: inherit; }
  }

  & [role="table"] > header {
    font-size: 1.25rem;
    line-height: 1.25;
    font-weight: 600;
    position: sticky;
    top: 0;
    z-index: 2;
    padding-block: .5rem;
    background: var(--color-grey-100);
    letter-spacing: normal;
  }

  & [role="table"] > section { margin: 0; }
  & [role="table"] > section > [role="row"] {
    font-size: 1.25rem;
    line-height: 1.25;
    font-weight: 400;
    padding-block: .8rem;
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
    font-size: 1.25rem;
    line-height: 1.25;
    font-weight: 400;
    color: var(--color-grey-800);
    padding: .8rem .75rem;
    border-bottom: 2px solid var(--color-grey-400);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  & [role="table"] > section > [data-report-event-description]:empty {
    padding-block: 0;
  }
  & [role="table"] > footer {
    position: sticky;
    bottom: 0;
    left: 0;
    z-index: 2;
    width: min(100%, 100cqw);
    padding: .35rem ${inlinePadding}rem;
    border-top: 1px solid var(--color-grey-300);
    background: var(--color-grey-100);
  }
  & footer button { font-size: 1.25rem; padding: .25rem .5rem; }
  & footer p { font-size: 1.25rem; }
`;

function MonthlyReportTable({ point, variant = "monthly", children }) {
  const columns = variant === "monthly" ? tracks[point]
    : variant === "operational" && point !== 4 ? dailyTracks[point].slice(1) : dailyTracks[point];
  const minWidth = columns.reduce((sum, [min]) => sum + min, 0) + (columns.length - 1) * columnGap + 2 * inlinePadding + .2;
  const template = columns.map(([min, fraction]) => `minmax(${min}rem, ${fraction}fr)`).join(" ");
  return <ScrollArea data-monthly-report-table $minWidth={minWidth} tabIndex={0} role="region" aria-label="Садржај извештаја">
    <Table columns={template}>{children}</Table>
  </ScrollArea>;
}

MonthlyReportTable.Header = Table.Header;
MonthlyReportTable.Body = Table.Body;
MonthlyReportTable.Footer = Table.Footer;

export default MonthlyReportTable;