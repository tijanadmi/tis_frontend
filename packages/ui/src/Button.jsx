// import styled, { css } from "styled-components";

// const sizes = {
//   small: css`
//     font-size: 1.2rem;
//     padding: 0.4rem 0.8rem;
//     text-transform: uppercase;
//     font-weight: 600;
//     text-align: center;
//   `,
//   medium: css`
//     font-size: 1.4rem;
//     padding: 1.2rem 1.6rem;
//     font-weight: 500;
//   `,
//   large: css`
//     font-size: 1.6rem;
//     padding: 1.2rem 2.4rem;
//     font-weight: 500;
//   `,
// };

// const variations = {
//   primary: css`
//     color: white;
//     background-color: var(--color-brand-600);

//     &:hover {
//       background-color: var(--color-brand-700);
//     }
//   `,
//   secondary: css`
//     color: var(--color-grey-800);
//     background-color: var(--color-grey-300);

//     &:hover {
//       background-color: var(--color-grey-400);
//     }
//   `,

//    ghost: css`
//     color: var(--color-grey-700);
//     background: transparent;
//     background-color: var(--color-grey-100);
//     box-shadow: none;

//     &:hover {
//       background-color: var(--color-grey-200);
//     }
//   `,

//   danger: css`
//     color: var(--color-grey-600);
//     background-color: var(--color-red-600);

//     &:hover {
//       background-color: var(--color-red-700);
//     }
//   `,

//   success: css`
//   color: white;
//   background-color: var(--color-green-600);

//   &:hover {
//     background-color: var(--color-green-700);
//   }
// `,

// };

// const Button = styled.button`
//   display: inline-flex;
//   align-items: center;
//   justify-content: center;
//   gap: 0.6rem;

//   border: none;
//   border-radius: 8px; /* мекше него var */
//   box-shadow: var(--shadow-sm);

//   cursor: pointer;
//   transition: all 0.2s ease;

//   ${(props) => sizes[props.size]}
//   ${(props) => variations[props.variation]}

//   &:active {
//     transform: translateY(1px);
//   }

//   &:disabled {
//     opacity: 0.6;
//     cursor: not-allowed;
//   }
// `;

// Button.defaultProps = {
//   variation: "primary",
//   size: "medium",
// };

// export default Button;

import styled, { css } from "styled-components";

const sizes = {
  small: css`
    font-size: 1.2rem;
    padding: 0.4rem 0.8rem;
    text-transform: uppercase;
    font-weight: 600;
    text-align: center;
  `,
  medium: css`
    font-size: 1.4rem;
    padding: 1.2rem 1.6rem;
    font-weight: 500;
  `,
  large: css`
    font-size: 1.6rem;
    padding: 1.2rem 2.4rem;
    font-weight: 500;
  `,
};

const variations = {
  primary: css`
    color: var(--color-brand-50);
    background-color: var(--color-brand-600);

    &:hover {
      background-color: var(--color-brand-700);
    }
  `,
  secondary: css`
    color: var(--color-grey-600);
    background: var(--color-grey-0);
    border: 1px solid var(--color-grey-200);

    &:hover {
      background-color: var(--color-grey-50);
    }
  `,
  pdf: css`
    color: var(--color-green-700);
    background-color: var(--color-green-100);
    border: 1px solid var(--color-green-400);

    &:hover {
      background-color: var(--color-green-200);
    }
  `,
  danger: css`
    color: var(--color-red-100);
    background-color: var(--color-red-700);

    &:hover {
      background-color: var(--color-red-800);
    }
  `,
};

const Button = styled.button.withConfig({ shouldForwardProp: (prop) => prop !== "variation" })`
  border: none;
  border-radius: var(--border-radius-sm);
  box-shadow: var(--shadow-sm);

  ${(props) => sizes[props.size]}
  ${(props) => variations[props.variation]}
`;

Button.defaultProps = {
  variation: "primary",
  size: "medium",
};

export default Button;

