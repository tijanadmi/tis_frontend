import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import styled from "styled-components";

const Message = styled.div`
  position: fixed;
  z-index: 50;
  width: max-content;
  max-width: min(32rem, calc(100vw - 16px));
  padding: .5rem .8rem;
  border: 1px solid var(--color-red-700);
  border-radius: 8px;
  background: var(--color-grey-0);
  color: var(--color-red-700);
  .dark-mode & { color: #fca5a5; }
  box-shadow: var(--shadow-md);
  pointer-events: none;
  font-size: 1.25rem;
  overflow-wrap: anywhere;

  &[data-offscreen] {
    clip-path: inset(50%);
  }
`;

export default function PreparationDurationError({ anchor, id, children }) {
  const message = useRef(null);

  useLayoutEffect(() => {
    const field = anchor.current;
    const popup = message.current;
    const region = field.closest('[role="region"]');
    const margin = 8;

    function position() {
      const rect = field.getBoundingClientRect();
      const clip = region?.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = document.documentElement.clientHeight;
      const visible = rect.width > 0 && rect.height > 0 &&
        rect.bottom > Math.max(0, clip?.top ?? 0) &&
        rect.top < Math.min(height, clip?.bottom ?? height) &&
        rect.right > Math.max(0, clip?.left ?? 0) &&
        rect.left < Math.min(width, clip?.right ?? width);
      popup.toggleAttribute("data-offscreen", !visible);
      const { width: popupWidth, height: popupHeight } = popup.getBoundingClientRect();
      const below = rect.bottom + margin;
      const above = rect.top - popupHeight - margin;
      const top = below + popupHeight <= height - margin ? below : above;
      popup.style.top = `${Math.max(margin, top)}px`;
      popup.style.left = `${Math.max(margin, Math.min(rect.left, width - popupWidth - margin))}px`;
    }

    const observer = new ResizeObserver(position);
    observer.observe(field);
    observer.observe(popup);
    if (region) observer.observe(region);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    position();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [anchor]);

  return createPortal(<Message id={id} ref={message} role="alert" data-offscreen="">
    {children}
  </Message>, document.body);
}
