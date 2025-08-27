import { useLayoutEffect, useRef } from "react";

// FLIP (First, Last, Invert, Play) animation hook
export function useFlipAnimation<T extends HTMLElement>(
  dependencies: any[],
  duration = 250
) {
  const elementsRef = useRef<Map<string, { element: T; rect: DOMRect }>>(new Map());
  const containerRef = useRef<HTMLElement>(null);
  const lastUpdateRef = useRef<number>(0);
  const minInterval = 200; // 5 updates per second max

  useLayoutEffect(() => {
    if (!containerRef.current) return;

    // Throttle updates to max 5 per second
    const now = Date.now();
    const timeSinceLastUpdate = now - lastUpdateRef.current;
    
    if (timeSinceLastUpdate < minInterval) {
      return;
    }
    lastUpdateRef.current = now;

    // Check for prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animationDuration = prefersReducedMotion ? 0 : duration;

    const container = containerRef.current;
    const currentElements = new Map<string, { element: T; rect: DOMRect }>();
    
    // First: Record current positions
    const elements = container.querySelectorAll<T>("[data-flip-id]");
    elements.forEach((element) => {
      const id = element.getAttribute("data-flip-id");
      if (id) {
        const rect = element.getBoundingClientRect();
        currentElements.set(id, { element, rect });
      }
    });

    // Compare with previous positions and animate
    currentElements.forEach(({ element, rect }, id) => {
      const previous = elementsRef.current.get(id);
      if (previous) {
        const deltaX = previous.rect.left - rect.left;
        const deltaY = previous.rect.top - rect.top;

        if ((deltaX !== 0 || deltaY !== 0) && animationDuration > 0) {
          // Invert: Set transform to previous position
          element.style.transition = "none";
          element.style.transform = `translate3d(${deltaX}px, ${deltaY}px, 0)`;

          // Force reflow
          element.offsetHeight;

          // Play: Animate to current position
          element.style.transition = `transform ${animationDuration}ms cubic-bezier(0.2, 0.6, 0.2, 1)`;
          element.style.transform = "translate3d(0, 0, 0)";

          // Clean up after animation
          const cleanup = () => {
            element.style.transition = "";
            element.style.transform = "";
            element.removeEventListener("transitionend", cleanup);
          };
          element.addEventListener("transitionend", cleanup, { once: true });
        }
      } else if (animationDuration > 0) {
        // New element - fade in with slide
        element.style.opacity = "0";
        element.style.transform = "translate3d(0, 8px, 0)";
        element.offsetHeight; // Force reflow
        
        element.style.transition = `opacity ${animationDuration}ms ease-out, transform ${animationDuration}ms ease-out`;
        element.style.opacity = "1";
        element.style.transform = "translate3d(0, 0, 0)";

        const cleanup = () => {
          element.style.transition = "";
          element.style.opacity = "";
          element.style.transform = "";
          element.removeEventListener("transitionend", cleanup);
        };
        element.addEventListener("transitionend", cleanup, { once: true });
      }
    });

    // Update reference for next render
    elementsRef.current = currentElements;
  }, dependencies);

  return containerRef;
}

// Focus preservation utility
export function preserveFocus() {
  const activeElement = document.activeElement as HTMLElement;
  const preservedFocus = {
    element: activeElement,
    selectionStart: (activeElement as HTMLInputElement)?.selectionStart,
    selectionEnd: (activeElement as HTMLInputElement)?.selectionEnd,
  };

  return () => {
    if (preservedFocus.element && document.contains(preservedFocus.element)) {
      preservedFocus.element.focus();
      if (preservedFocus.selectionStart !== null && preservedFocus.selectionEnd !== null) {
        const input = preservedFocus.element as HTMLInputElement;
        if (input.setSelectionRange) {
          input.setSelectionRange(preservedFocus.selectionStart, preservedFocus.selectionEnd);
        }
      }
    }
  };
}