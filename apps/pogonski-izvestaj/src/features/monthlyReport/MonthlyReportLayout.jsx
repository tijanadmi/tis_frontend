import styled, { createGlobalStyle } from "styled-components";
import Heading from "@tis/ui/Heading";
import TableOperations from "@tis/ui/TableOperations";
import MonthlyReportBack from "./MonthlyReportBack";

// Local to report pages; the preparation screen and other apps retain their styles.
const ReportLayout = createGlobalStyle`
  main:has(> div > [data-compact-monthly-report]) {
    min-width: 0;
    padding: .75rem clamp(.75rem, 2vw, 2rem);
  }

  main:has(> div > [data-detail-report]) {
    min-height: 0;
    overflow: hidden;
    > div { height: 100%; min-height: 0; }
  }

  @media (max-height: 420px) {
    main:has(> div > [data-detail-report]) {
      overflow: auto;
      > div { min-height: 32rem; }
    }
  }
`;

const Page = styled.section`
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: .7rem;
  &[data-detail-report] {
    flex: 1;
    min-height: 0;
    gap: 0;
    > :not([data-monthly-report-table]) { flex-shrink: 0; }
    > a { margin-bottom: .7rem; }
    > [data-report-header] { margin-bottom: 12px; }
  }
`;

const Header = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: .5rem 1rem;
  min-width: 0;
`;

const Title = styled(Heading)`
  font-size: clamp(1.5rem, 1.6vw, 2rem);
  line-height: 1.2;
  font-weight: 600;
`;

export const ReportControls = styled(TableOperations)`
  flex-wrap: wrap;
  min-width: 0;
  gap: .35rem .7rem;
  font-size: 1.25rem;

  & > div { flex-wrap: wrap; gap: .3rem; padding: .25rem; max-width: 100%; }
  select, input, button, a {
    font-size: 1.25rem;
    line-height: 1.35;
    padding: .25rem .5rem;
  }
`;

export default function MonthlyReportLayout({ title, titleAction, controls, children, detail = false, dashboard = "/" }) {
  return (
    <Page data-compact-monthly-report data-detail-report={detail ? "" : undefined}>
      <ReportLayout />
      {detail && <MonthlyReportBack dashboard={dashboard} />}
      <Header data-report-header>
        {titleAction ? <Header><Title as="h1">{title}</Title>{titleAction}</Header> : <Title as="h1">{title}</Title>}
        {controls}
      </Header>
      {children}
    </Page>
  );
}
