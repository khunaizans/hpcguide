import { useEffect, useRef, useState } from "react";

export function useTimelineReveal(
  eventCount: number,
  mobileThreshold: number,
  desktopEnd = 0.7,
  mobileScrollMinimum = 0,
) {
  const [visibleCount, setVisibleCount] = useState(0);
  const eventRefs = useRef<Array<HTMLLIElement | null>>([]);

  useEffect(() => {
    let frame = 0;
    let previousCount: number | undefined;

    const update = () => {
      frame = 0;
      const firstEvent = eventRefs.current[0];
      if (!firstEvent || !eventCount) return;

      const height = window.innerHeight;
      const firstTop = firstEvent.getBoundingClientRect().top;
      let count = 0;
      if (window.innerWidth > 760) {
        const start = height * 0.95;
        const end = height * desktopEnd;
        const progress = Math.max(0, Math.min(1, (start - firstTop) / (start - end)));
        count = Math.ceil(progress * eventCount);
      } else if ((!mobileScrollMinimum || window.scrollY > mobileScrollMinimum) && firstTop < height * mobileThreshold) {
        const threshold = height * mobileThreshold;
        const lastEvent = eventRefs.current[eventCount - 1];
        // Mobile events are stacked. Inspect the individual markers only
        // while the trigger is between the first and last events.
        if (lastEvent && lastEvent.getBoundingClientRect().top < threshold) {
          count = eventCount;
        } else {
          count = 1;
          for (let index = 1; index < eventCount - 1; index++) {
            const event = eventRefs.current[index];
            if (!event || event.getBoundingClientRect().top >= threshold) break;
            count++;
          }
        }
      }

      if (count !== previousCount) {
        previousCount = count;
        setVisibleCount(count);
      }
    };

    const scheduleUpdate = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [eventCount, mobileThreshold, desktopEnd, mobileScrollMinimum]);

  return { visibleCount, eventRefs };
}
