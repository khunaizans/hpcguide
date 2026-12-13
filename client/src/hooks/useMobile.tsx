import * as React from "react";
import { subscribeMediaQuery } from "@/lib/browserCompat";

const MOBILE_BREAKPOINT = 768;

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(
    undefined
  );

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    };
    const unsubscribe = subscribeMediaQuery(mql, onChange);
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    return unsubscribe;
  }, []);

  return !!isMobile;
}
