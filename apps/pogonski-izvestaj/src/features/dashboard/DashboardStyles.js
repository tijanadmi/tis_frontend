import styled from "styled-components";

export const DashboardGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-template-rows: auto auto auto;
  gap: .8rem;
  & > * { min-width: 0; }
  & h2 { font-size: 1.5rem; line-height: 1.25; }

  @media (max-width: 1150px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    & > :nth-child(n+5) { grid-column: 1 / -1; }
  }

  @media (max-width: 650px) {
    grid-template-columns: minmax(0, 1fr);

    & > * {
      grid-column: 1 / -1;
      min-width: 0;
    }
  }
`;

export const ActivityPanel = styled.div`
  /* Box */
  background-color: var(--color-grey-0);
  border: 1px solid var(--color-grey-100);
  border-radius: var(--border-radius-md);

  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: .7rem;
  grid-column: 1 / span 2;


  @media (max-width: 560px) {
    padding: .8rem;
  }
`;

export const ActivityList = styled.ul`
  overflow: auto;
  overflow-x: hidden;

  /* Removing scrollbars for webkit, firefox, and ms, respectively */
  &::-webkit-scrollbar {
    width: 0 !important;
  }
  scrollbar-width: none;
  -ms-overflow-style: none;
`;

export const NoActivity = styled.p`
  text-align: center;
  font-size: 1.4rem;
  font-weight: 500;
  margin-top: 0.8rem;
`;

export const ActivityItem = styled.li`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 3.5rem auto;
  &:has(> :nth-child(4)) { grid-template-columns: minmax(0, 1fr) 3.5rem auto auto; }
  gap: .6rem;
  align-items: center;

  font-size: 1.25rem;
  padding: .45rem 0;
  border-bottom: 1px solid var(--color-grey-100);

  &:first-child {
    border-top: 1px solid var(--color-grey-100);
  }

  & button, & a { font-size: 1.2rem; padding: .3rem .6rem; }
  & > :first-child { overflow-wrap: anywhere; white-space: normal; }
  @media (max-width: 560px) {
    &, &:has(> :nth-child(4)) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    gap: 0.8rem 1.2rem;
    padding: .6rem 0;

    & > :nth-child(1) {
      justify-self: start;
      max-width: 100%;
    }

    & > :nth-child(2) {
      justify-self: end;
    }

    & > :nth-child(3),
    & > :nth-child(4) {
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
  }
`;

export const ChartBox = styled.div`
  /* Box */
  background-color: var(--color-grey-0);
  border: 1px solid var(--color-grey-100);
  border-radius: var(--border-radius-md);

  padding: 1rem;
  grid-column: 3 / span 2;

  & > *:first-child {
    margin-bottom: .7rem;
  }

  & .recharts-pie-label-text {
    font-weight: 600;
  }
`;

export const ChartContent = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  align-items: center;
  gap: .8rem;
  min-width: 0;
`;

export const LegendList = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
  align-content: center;
  gap: .35rem .8rem;
  min-width: 0;
`;

export const LegendItem = styled.li`
  display: flex;
  align-items: flex-start;
  gap: 0.8rem;
  min-width: 0;
  color: var(--color-grey-700);
  font-size: 1.25rem;
  line-height: 1.35;

  &::before {
    content: "";
    width: 1.2rem;
    height: 1.2rem;
    flex: 0 0 1.2rem;
    margin-top: 0.35rem;
    border-radius: 50%;
    background-color: ${(props) => props.$color};
  }

  span {
    overflow-wrap: anywhere;
  }
`;
