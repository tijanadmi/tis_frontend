import styled from "styled-components";
import Button from "@tis/ui/Button";
import { HiOutlineBookOpen } from "react-icons/hi2";

export const PreparationAction = styled(Button)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 33px;
  min-height: 33px;
  padding: 0 10px;
  gap: 7px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  text-transform: uppercase;
  border: 1px solid transparent;
  border-radius: 6px;
  svg { width: 15px; height: 15px; flex-shrink: 0; }
  &:focus-visible { outline: 2px solid #60a5fa; outline-offset: 2px; }
  &:disabled { opacity: .55; cursor: not-allowed; }
`;

const GuideLink = styled(PreparationAction)`
  background: #1d4ed8;
  color: white;
  &:hover { background: #1e40af; }
`;

export function PreparationGuideAction() {
  return <GuideLink as="a" href={import.meta.env.BASE_URL + "monthly-preparation-guide/index.html"}
    target="_blank" rel="noopener noreferrer"><HiOutlineBookOpen aria-hidden="true" />Упутство</GuideLink>;
}
