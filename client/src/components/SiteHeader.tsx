import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { useLocation } from "wouter";
import { Menu, X } from "lucide-react";
import { defaultShell, resolveShellLogoUrl, type ShellLink } from "@/lib/siteShell";
import { useTranslation } from "react-i18next";
import { usePublicShell } from "@/contexts/PublicShellContext";
import type { HomeIntent, HomeNavigation } from "@/lib/homeScroll";
import { flushSync } from "react-dom";
import { animateElement, createResizeObserver, replaceHistoryState, scrollToSection, verticalTranslation } from "@/lib/browserCompat";
import { translatePublicCopy } from "@/lib/publicCopy";

let headerArrivalToken = 0;
let headerArrivalAnimation: Animation | null = null;

function animateHeaderArrival(hash: string) {
  const token = ++headerArrivalToken;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  const id = hash.replace(/^#/, "") || "hero";
  let attempts = 0;

  const check = () => {
    if (token !== headerArrivalToken) return;

    const main = document.querySelector<HTMLElement>("main.home-page");
    const section = document.getElementById(id);

    const headerHeight =
      document.querySelector(".site-header")
        ?.getBoundingClientRect().height ?? 0;

    const aligned =
      section &&
      Math.abs(section.getBoundingClientRect().top - headerHeight) < 120;

    if (
      !main ||
      !section ||
      !main.contains(section) ||
      main.getAttribute("aria-busy") === "true" ||
      !aligned
    ) {
      if (++attempts < 180) requestAnimationFrame(check);
      return;
    }

    // Animate the section heading, not the entire section.
    const heading = section.querySelector<HTMLElement>("h1, h2");

    if (!heading || typeof heading.animate !== "function") {
  return;
}

    headerArrivalAnimation?.cancel();

    headerArrivalAnimation = animateElement(heading,
      [
        { opacity: 0.35, transform: "translateY(18px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      {
        duration: 500,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      }
    ) ?? null;
  };

  requestAnimationFrame(check);
}


function HeaderLogo({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  return <img src={failed ? defaultShell.header.logoUrl : url} fetchPriority="high" alt="" onError={() => setFailed(true)} />;
}

function isPlainClick(event: MouseEvent<HTMLAnchorElement>) {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey
    && !event.shiftKey && !event.altKey;
}

export default function SiteHeader({
  contentReady = true,
  homepage = false,
  frameClassName,
}: {
  contentReady?: boolean;
  homepage?: boolean;
  frameClassName?: string;
}) {
  const snapshot = usePublicShell();

const HEADER_ANIMATION_KEY = "hpc:header-arrival";

let activeHeaderAnimation: Animation | null = null;

function playHeaderAnimation(id: string) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  const section = document.getElementById(id);
  if (!section) return;

  // Vision and Mission cards must remain stationary.
  const target =
    id === "about"
      ? section.querySelector<HTMLElement>("h2") ?? section
      : id === "hero"
        ? section.querySelector<HTMLElement>(".hero-film__copy") ?? section
        : section;

 if (typeof target.animate !== "function") {
  return;
}

activeHeaderAnimation?.cancel();

activeHeaderAnimation = animateElement(target,
    [
      {
        opacity: 0.72,
        ...verticalTranslation(16),
      },
      {
        opacity: 1,
        ...verticalTranslation(0),
      },
    ],
    {
      duration: 480,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    }
  ) ?? null;
}

  const shell = snapshot?.shell ?? defaultShell;
  // Only remember the header geometry, never published navigation or logos.
  const headerHeight = snapshot ? shell.header.height
    : history.state?.hpcHeaderHeight === "compact" ? "compact" : defaultShell.header.height;
  const [location, navigate] = useLocation(); const isHome = location === "/"; const [menuOpen, setMenuOpen] = useState(false); const [activeSection, setActiveSection] = useState("hero");
  const [menuClosing, setMenuClosing] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const sampleMenuMotion = (resume: boolean) => {
    const menu = navRef.current;
    if (!homepage || !menu) return;
    if (resume) {
      const { opacity, transform } = getComputedStyle(menu);
      menu.style.setProperty("--hpc-menu-start-opacity", opacity);
      menu.style.setProperty("--hpc-menu-start-transform", transform);
    } else {
      menu.style.removeProperty("--hpc-menu-start-opacity");
      menu.style.removeProperty("--hpc-menu-start-transform");
    }
  };
  const closeMenu = () => {
    if (homepage && menuOpen && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      sampleMenuMotion(true);
      setMenuClosing(true);
    }
    setMenuOpen(false);
  };

  useEffect(() => {
    if (!menuClosing) return;
    // The animation end normally closes the menu. Keep a fallback if canceled.
    const timeout = window.setTimeout(() => setMenuClosing(false), 320);
    return () => window.clearTimeout(timeout);
  }, [menuClosing]);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({}); const [indicator, setIndicator] = useState({ left: 0, width: 0, top: 0 });
const { i18n, t } = useTranslation();
const currentLanguage = i18n.resolvedLanguage === "en" ? "en" : "ar";
const english = currentLanguage === "en";
const headerCopy = i18n.getResourceBundle("en", "translation").publicCopy;

const toggleLanguage = (language: "en" | "ar") => {
  void i18n.changeLanguage(language);
};
const headerScrollTarget = useRef<string | null>(null);

useLayoutEffect(() => {
  if (!snapshot || history.state?.hpcHeaderHeight === headerHeight) return;
  replaceHistoryState({ ...history.state, hpcHeaderHeight: headerHeight });
}, [snapshot, headerHeight, location]);

const navigationTranslations: Record<string, string> = {
  "#hero": t("navigation.home"),
  "#about": t("navigation.about"),
  "#pathways": t("navigation.pathways"),
  "#resources": t("navigation.venue"),
  "#assistant": t("navigation.assistant"),
};

const links = (snapshot?.shell.header.links ?? [])
  .filter((item) => item.visible)
  .sort((a, b) => a.order - b.order)
  .map((item) => {
    const sectionHref = item.href.startsWith("/#")
      ? item.href.slice(1)
      : item.href;

    return {
      ...item,
      href: item.kind === "section" ? sectionHref : item.href,
      label:
        english
          ? translatePublicCopy(item.labelEn?.trim() || navigationTranslations[sectionHref] || item.label, headerCopy)
          : item.label,
    };
  });



useEffect(() => {
  if (!isHome) return;
  const sectionIds = shell.header.links
    .filter(item => item.kind === "section")
    .map(item => item.href.replace(/^\/?#/, ""));
  const header = navRef.current?.closest(".site-header");
  const main = header?.closest(".home-page");
  const sectionTops = new Map<string, number>();
  let headerHeight = 0;
  let layoutDirty = true;
  let frame = 0;
  let scrollSettle: number | undefined;

  const measureLayout = (scrollY: number) => {
    headerHeight = header?.getBoundingClientRect().height ?? 0;
    sectionTops.clear();
    for (const id of sectionIds) {
      const section = document.getElementById(id);
      if (section) sectionTops.set(id, section.getBoundingClientRect().top + scrollY);
    }
    layoutDirty = false;
  };

  const updateActiveSection = () => {
    frame = 0;
    const scrollY = window.scrollY;
    if (layoutDirty || !resizeObserver) measureLayout(scrollY);
    const pendingId = headerScrollTarget.current;

    if (pendingId) {
      const target = sectionTops.get(pendingId);
      const reached = pendingId === "hero"
        ? scrollY <= 4
        : target !== undefined && Math.abs(target - scrollY - headerHeight) <= 5;
      if (!reached) return;
      headerScrollTarget.current = null;
    }

    const threshold = scrollY + headerHeight + 30;
    let currentSection = "hero";
    sectionTops.forEach((top, id) => {
      if (top <= threshold) currentSection = id;
    });
    setActiveSection(currentSection);
  };

  const scheduleActiveSection = () => {
    if (!frame) frame = requestAnimationFrame(updateActiveSection);
  };
  const invalidateLayout = () => {
    layoutDirty = true;
    scheduleActiveSection();
  };
  const handleScrollEnd = () => {
    window.clearTimeout(scrollSettle);
    headerScrollTarget.current = null;
    scheduleActiveSection();
  };
  const handleScroll = () => {
    if (headerScrollTarget.current) {
      // Some web views do not dispatch scrollend after an interrupted smooth scroll.
      window.clearTimeout(scrollSettle);
      scrollSettle = window.setTimeout(handleScrollEnd, 120);
    }
    scheduleActiveSection();
  };

  const resizeObserver = createResizeObserver(invalidateLayout);
  if (header) resizeObserver?.observe(header);
  if (main) {
    resizeObserver?.observe(main);
    main.querySelectorAll(":scope > section").forEach(section => resizeObserver?.observe(section));
  }
  document.fonts?.addEventListener?.("loadingdone", invalidateLayout);
  window.addEventListener("resize", invalidateLayout);
  window.addEventListener("scroll", handleScroll, { passive: true });
  window.addEventListener("scrollend", handleScrollEnd);
  updateActiveSection();

  return () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(scrollSettle);
    resizeObserver?.disconnect();
    document.fonts?.removeEventListener?.("loadingdone", invalidateLayout);
    window.removeEventListener("resize", invalidateLayout);
    window.removeEventListener("scroll", handleScroll);
    window.removeEventListener("scrollend", handleScrollEnd);
  };
}, [isHome, shell.header.links, contentReady, currentLanguage]);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const item = itemRefs.current[`#${activeSection}`];
    if (!isHome || !nav || !item || !nav.getClientRects().length) {
      setIndicator(current => current.width ? { left: 0, top: 0, width: 0 } : current);
      return;
    }

    const updateIndicator = () => {
      const navRect = nav.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const width = homepage ? itemRect.width : window.innerWidth <= 900 ? 24 : 54;
      const next = {
        left: homepage ? item.offsetLeft : itemRect.left + (itemRect.width - width) / 2 - navRect.left,
        top: homepage ? item.offsetTop : itemRect.bottom - navRect.top - 1,
        width,
      };
      setIndicator(current =>
        current.left === next.left && current.top === next.top && current.width === next.width
          ? current
          : next
      );
    };
    updateIndicator();
    const observer = createResizeObserver(updateIndicator);
    observer?.observe(nav);
    observer?.observe(item);
    window.addEventListener("resize", updateIndicator);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateIndicator);
    };
  }, [activeSection, menuOpen, isHome, snapshot, currentLanguage, homepage]);


const goToHomeAnchor = (hash: string) => {
  const intent: HomeIntent =
    hash && hash !== "#hero" ? "section" : "top";

  const search = isHome ? window.location.search : "";

  setActiveSection(hash.slice(1) || "hero");


if (isHome) {
  const id = hash.replace(/^#/, "") || "hero";
  const section = document.getElementById(id);

  if (!section) return;

  const headerHeight =
    document.querySelector(".site-header")
      ?.getBoundingClientRect().height ?? 0;

  const top =
    window.scrollY +
    section.getBoundingClientRect().top -
    headerHeight;

  replaceHistoryState(
    window.history.state,
    `${window.location.pathname}${window.location.search}${hash || "#hero"}`
  );


headerScrollTarget.current =
  Math.abs(window.scrollY - Math.max(0, top)) > 2
    ? id
    : null;

  scrollToSection(Math.max(0, top));

  return;
}

 
const performNavigation = () => {
  navigate(`/${search}${hash}`, {
    replace: isHome && window.location.hash === hash,
    state: {
      hpcHomeIntent: intent,
      hpcHeaderEntrance: intent === "top",
    },
  });
};

const reducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

if (
  !isHome &&
  !reducedMotion &&
  typeof document.startViewTransition === "function"
) {
  document.documentElement.classList.add(
    "hpc-route-transition"
  );

  let didNavigate = false;
  const navigateOnce = () => {
    if (didNavigate) return;
    didNavigate = true;
    performNavigation();
  };
  const clearTransition = () => {
    document.documentElement.classList.remove(
      "hpc-route-transition"
    );
  };
  try {
    const transition = document.startViewTransition(() => flushSync(navigateOnce));
    void transition.ready.catch(() => {});
    void transition.updateCallbackDone.catch(() => {});
    void transition.finished.then(clearTransition, () => {
      clearTransition();
      navigateOnce();
    });
  } catch {
    clearTransition();
    navigateOnce();
  }
} else {
  performNavigation();
}

if (isHome) {
  window.dispatchEvent(
    new CustomEvent<HomeNavigation>("hpc:home-navigation", {
      detail: {
        hash,
        intent,
        headerEntrance: intent === "top",
      },
    })
  );
}
};
useEffect(() => {
  if (!isHome || !contentReady) return;

  let frame1 = 0;
  let frame2 = 0;
  frame1 = requestAnimationFrame(() => {
    frame2 = requestAnimationFrame(() => {
      try {
        const targetId = sessionStorage.getItem(HEADER_ANIMATION_KEY);
        if (!targetId || !document.getElementById(targetId)) return;
        sessionStorage.removeItem(HEADER_ANIMATION_KEY);
        playHeaderAnimation(targetId);
      } catch {
        // A browser without session storage can still use the page entrance.
      }
    });
  });

  return () => {
    cancelAnimationFrame(frame1);
    cancelAnimationFrame(frame2);
  };
}, [isHome, contentReady]);


  const goToSection = (link: ShellLink) => {
    if (link.href === "#assistant") {
      window.dispatchEvent(new CustomEvent("hpc:open-assistant"));
      return;
    }
    goToHomeAnchor(link.href);
  };

  const goHome = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    closeMenu();
    goToHomeAnchor("");
  };

  const logoUrl = resolveShellLogoUrl(shell.header.logoUrl || defaultShell.header.logoUrl);

  const header = <header className={`site-header shell-header--${shell.header.background} shell-header-text--${shell.header.textColor} shell-header-height--${headerHeight} shell-header-logo--${shell.header.logoSize}`}>
    <div className="header-inner">
      {snapshot && (
        <button
          type="button"
          className="mobile-menu"
          onClick={() => {
            if (menuOpen) closeMenu();
            else {
              sampleMenuMotion(menuClosing);
              setMenuClosing(false);
              setMenuOpen(true);
            }
          }}
          aria-expanded={homepage ? menuOpen : undefined}
          aria-label={english ? (menuOpen ? "Close menu" : "Open menu") : "فتح القائمة"}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      )}
      {snapshot ? (
        <a className="header-logo" href={import.meta.env.BASE_URL} aria-label={homepage || english ? t("footer.backHome") : "العودة للرئيسية"} onClick={goHome}>
          <div className="brand-mark brand-mark--compact">
            <HeaderLogo key={logoUrl} url={logoUrl} />
          </div>
        </a>
      ) : <span className="header-logo" aria-hidden="true" />}
      <nav
        ref={navRef}
        className={`nav-links${menuOpen || menuClosing ? " nav-links--open" : ""}${menuClosing ? " nav-links--closing" : ""}`}
        inert={menuClosing || undefined}
        onAnimationEnd={menuClosing ? event => {
          if (event.target === event.currentTarget && event.animationName === "hpcMobileMenuClose") setMenuClosing(false);
        } : undefined}
        aria-label={english ? "Main navigation" : "التنقل الرئيسي"}
      >{links.map((item) => { const href = !isHome && item.kind === "section"
  ? import.meta.env.BASE_URL + item.href
  : item.href; return <a ref={(node) => { itemRefs.current[item.href] = node; }} key={`${item.order}-${item.href}`} href={href}
onClick={(event) => {
  if (item.kind !== "section") {
    closeMenu();
    return;
  }
  if (!isPlainClick(event)) return;
  event.preventDefault();
  closeMenu();
  goToSection(item);
}}
 aria-current={homepage && activeSection === item.href.replace(/^#/, "") ? "location" : undefined}
 className={isHome && activeSection === item.href.replace(/^#/, "") ? "active" : ""}>{item.label}</a>; })}
{isHome && snapshot && indicator.width > 0 && (
  <span
    className="nav-indicator"
    style={homepage ? {
      left: 0,
      top: 0,
      width: indicator.width,
      transform: `translate(${indicator.left}px, ${indicator.top}px)`,
    } : {
      left: indicator.left,
      width: indicator.width,
      top: indicator.top,
    }}
    aria-hidden="true"
  />
)}
</nav>{snapshot?.shell.header.buttons.filter((button) => button.visible).sort((a, b) => a.order - b.order).map((button) => <a className="header-chat" key={button.order} href={button.href}>{english ? translatePublicCopy(button.labelEn?.trim() || button.label, headerCopy) : button.label}</a>)}
<div
  className="site-language-switch"
  role="group"
  aria-label={english ? "Language" : "Language / اللغة"}
  dir="ltr"
  data-language={currentLanguage}
  onKeyDown={(event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const language = event.key === "ArrowLeft" || event.key === "Home" ? "en" : "ar";
    toggleLanguage(language);
    event.currentTarget.querySelector<HTMLButtonElement>(`button[lang="${language}"]`)?.focus();
  }}
>
  <button type="button" lang="en" aria-label="Switch to English" aria-pressed={currentLanguage === "en"} onClick={() => toggleLanguage("en")}>EN</button>
  <button type="button" lang={english ? "en" : "ar"} aria-label={english ? "Switch to Arabic" : "التبديل إلى العربية"} aria-pressed={currentLanguage === "ar"} onClick={() => toggleLanguage("ar")}>AR</button>
</div>
</div></header>;
  return frameClassName
    ? <div className={frameClassName} data-header-height={headerHeight}>{header}</div>
    : header;
}
