import { useLayoutEffect, useRef } from "react";

// FLIP (First, Last, Invert, Play) animation hook
export function useFlipAnimation<T extends HTMLElement>(
  dependencies: any[],
  duration = 300
) {
  const elementsRef = useRef<Map<string, { element: T; rect: DOMRect }>>(new Map());
  const containerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (!containerRef.current) return;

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

        if (deltaX !== 0 || deltaY !== 0) {
          // Invert: Set transform to previous position
          element.style.transition = "none";
          element.style.transform = `translate(${deltaX}px, ${deltaY}px)`;

          // Force reflow
          element.offsetHeight;

          // Play: Animate to current position
          element.style.transition = `transform ${duration}ms cubic-bezier(0.2, 0.6, 0.2, 1)`;
          element.style.transform = "translate(0, 0)";

          // Clean up after animation
          const cleanup = () => {
            element.style.transition = "";
            element.style.transform = "";
            element.removeEventListener("transitionend", cleanup);
          };
          element.addEventListener("transitionend", cleanup, { once: true });
        }
      } else {
        // New element - fade in
        element.style.opacity = "0";
        element.style.transform = "translateY(8px)";
        element.offsetHeight; // Force reflow
        
        element.style.transition = `opacity ${duration}ms ease-out, transform ${duration}ms ease-out`;
        element.style.opacity = "1";
        element.style.transform = "translateY(0)";

        const cleanup = () => {
          element.style.transition = "";
          element.style.opacity = "";
          element.style.transform = "";
          element.removeEventListener("transitionend", cleanup);
        };
        element.addEventListener("transitionend", cleanup, { once: true });
      }
    });

    // Handle removed elements (not implemented in this simple version)
    
    // Update reference for next render
    elementsRef.current = currentElements;
  }, dependencies);

  return containerRef;
}

// Debounced animation trigger to limit updates to 5/sec
export function useAnimationThrottle() {
  const throttleRef = useRef<NodeJS.Timeout | null>(null);
  const lastUpdate = useRef<number>(0);
  const minInterval = 200; // 200ms = 5 updates per second max

  const triggerAnimation = (callback: () => void) => {
    const now = Date.now();
    const timeSinceLastUpdate = now - lastUpdate.current;

    if (timeSinceLastUpdate >= minInterval) {
      // Execute immediately
      callback();
      lastUpdate.current = now;
    } else {
      // Throttle the update
      if (throttleRef.current) {
        clearTimeout(throttleRef.current);
      }
      
      throttleRef.current = setTimeout(() => {
        callback();
        lastUpdate.current = Date.now();
        throttleRef.current = null;
      }, minInterval - timeSinceLastUpdate);
    }
  };

  return triggerAnimation;
}