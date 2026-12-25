export function createTimeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(ms);
  }

  const controller = new AbortController();

  window.setTimeout(() => {
    controller.abort();
  }, ms);

  return controller.signal;
}

export function createIntersectionObserver(
  callback: IntersectionObserverCallback,
  options?: IntersectionObserverInit
): IntersectionObserver | undefined {
  if (typeof IntersectionObserver !== "function") return;
  try {
    return new IntersectionObserver(callback, options);
  } catch {
    // Render the content normally if observation is unavailable.
  }
}

export function createResizeObserver(callback: ResizeObserverCallback): ResizeObserver | undefined {
  if (typeof ResizeObserver !== "function") return;
  try {
    return new ResizeObserver(callback);
  } catch {
    // Callers can still measure on resize and content updates.
  }
}

export function animateElement(
  element: HTMLElement,
  frames: Keyframe[],
  options: KeyframeAnimationOptions
): Animation | undefined {
  if (typeof element.animate !== "function") return;
  try {
    return element.animate(frames, options);
  } catch {
    // Leave the element in its normal CSS state.
  }
}

export function finishAnimation(animation: Animation) {
  try {
    animation.finish();
  } catch {
    animation.cancel();
  }
}

export function verticalTranslation(pixels: number): Keyframe {
  return window.CSS?.supports?.("translate", "0 0")
    ? { translate: `0 ${pixels}px` }
    : { transform: `translateY(${pixels}px)` };
}

export function scrollInstantly(top: number) {
  try {
    window.scrollTo({ top, left: 0, behavior: "instant" });
  } catch {
    // "auto" can inherit the page's smooth scrolling.
    const style = document.documentElement.style;
    const value = style.getPropertyValue("scroll-behavior");
    const priority = style.getPropertyPriority("scroll-behavior");
    style.setProperty("scroll-behavior", "auto", "important");
    try {
      window.scrollTo(0, top);
    } finally {
      if (value) style.setProperty("scroll-behavior", value, priority);
      else style.removeProperty("scroll-behavior");
    }
  }
}

export function scrollToSection(top: number) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    scrollInstantly(top);
    return;
  }

  try {
    window.scrollTo({ top, behavior: "smooth" });
  } catch {
    scrollInstantly(top);
  }
}

export function replaceHistoryState(state: unknown, url?: string) {
  try {
    history.replaceState(state, "", url);
  } catch {
    // Keep navigation and rendering usable if the web view rejects history writes.
  }
}

export function showModalDialog(dialog: HTMLDialogElement | null): boolean {
  if (!dialog || typeof dialog.showModal !== "function") return false;
  try {
    if (!dialog.open) dialog.showModal();
    return true;
  } catch {
    return false;
  }
}

export function subscribeMediaQuery(
  query: MediaQueryList,
  callback: () => void
): () => void {
  if (
    typeof query.addEventListener === "function" &&
    typeof query.removeEventListener === "function"
  ) {
    query.addEventListener("change", callback);

    return () => {
      query.removeEventListener("change", callback);
    };
  }

  if (
    typeof query.addListener === "function" &&
    typeof query.removeListener === "function"
  ) {
    query.addListener(callback);

    return () => {
      query.removeListener(callback);
    };
  }

  return () => {};
}
