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
`;

const Page = styled.section`
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: .7rem;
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

export default function MonthlyReportLayout({ title, controls, children, detail = false }) {
  return (
    <Page data-compact-monthly-report>
      <ReportLayout />
      {detail && <MonthlyReportBack />}
      <Header>
        <Title as="h1">{title}</Title>
        {controls}
      </Header>
      {children}
    </Page>
  );
}
