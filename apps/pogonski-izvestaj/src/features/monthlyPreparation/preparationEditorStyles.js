import { css } from "styled-components";

export const preparationFieldFocus = css`
  box-sizing: border-box;

  --preparation-focus-border: #2563eb;
  --preparation-focus-ring: #3b82f64d;
  --preparation-invalid-border: #b91c1c;
  --preparation-invalid-ring: #dc26264d;

  .dark-mode & {
    --preparation-focus-border: #60a5fa;
    --preparation-focus-ring: #93c5fd59;
    --preparation-invalid-border: #f87171;
    --preparation-invalid-ring: #f8717159;
  }

  &:focus {
    outline: 2px solid transparent;
    outline-offset: 0;
  }

  &:focus:not([aria-invalid="true"]) {
    border-color: var(--preparation-focus-border);
    box-shadow: 0 0 0 2px var(--preparation-focus-ring);
  }

  &[aria-invalid="true"] {
    border-color: var(--preparation-invalid-border);
  }

  &[aria-invalid="true"]:focus {
    box-shadow: 0 0 0 2px var(--preparation-invalid-ring);
  }
`;
