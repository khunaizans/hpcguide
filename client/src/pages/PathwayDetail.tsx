import PathwayName from "@/components/PathwayName";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Check } from "lucide-react";
import { Link, useRoute } from "wouter";
import { getPathway, type Pathway } from "@/lib/pathways";
import { loadPublishedRoute, routeToPathway } from "@/lib/routesCms";
import { supabase } from "@/lib/supabase";
import { createIntersectionObserver } from "@/lib/browserCompat";
import { translatePublicCopy } from "@/lib/publicCopy";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ResearchOpportunityDetail from "@/pages/ResearchOpportunityDetail";
import ScientificProgramDetail from "@/pages/ScientificProgramDetail";
import PosterOralDetail from "@/pages/PosterOralDetail";
import ScientificDebatesDetail from "@/pages/ScientificDebatesDetail";
import ClinicalSkillsDetail from "@/pages/ClinicalSkillsDetail";
import ThreeMTDetail from "@/pages/ThreeMTDetail";
import VisualResearchDetail from "@/pages/VisualResearchDetail";
import "./TrackDetailRedesign.css";
import "./TrackDetailLayout.css";


function DetailVisual({ tone, title }: { tone: string; title: string }) {
  return <div className={`visual-fallback visual-fallback--${tone}`} role="img" aria-label={title}><span className="visual-fallback__core">AI</span><span className="visual-fallback__orbit visual-fallback__orbit--one" /><span className="visual-fallback__orbit visual-fallback__orbit--two" /><span className="visual-fallback__spark visual-fallback__spark--one" /><span className="visual-fallback__spark visual-fallback__spark--two" /></div>;
}

export default function PathwayDetail() {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const copy = i18n.getResourceBundle("en", "translation").publicCopy;
  const localize = (text: string) => isEnglish ? translatePublicCopy(text, copy) : text;
  const [, params] = useRoute<{ slug: string }>("/pathways/:slug");
  const slug = params?.slug;
  const basePathway = slug ? getPathway(slug) : undefined;
  const usesResearchLayout = slug?.startsWith("custom-") || slug === "research-review";
  const needsLookup = Boolean(slug && !basePathway && !usesResearchLayout && supabase);
  const [resolved, setResolved] = useState<{ slug: string; pathway?: Pathway }>();
  const loading = needsLookup && resolved?.slug !== slug;
  const pathway = basePathway ?? (resolved?.slug === slug ? resolved?.pathway : undefined);

  useEffect(() => {
    if (!slug || !needsLookup) return;
    let active = true;
    void loadPublishedRoute(slug).then(route => {
      if (active) setResolved({ slug, pathway: route ? routeToPathway(route) : undefined });
    }).catch(() => {
      if (active) setResolved({ slug });
    });
    return () => { active = false; };
  }, [needsLookup, slug]);

/* Shared scroll animation for pathway pages */
useEffect(() => {
  // Scientific Program already has its own animation
  const visualResearch = !pathway && slug?.startsWith("custom-");
  if ((!pathway && !visualResearch) || pathway?.slug === "scientific-program") {
    return;
  }
  if (document.querySelector("main.track-detail-unified")) return;

  if (
    window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
  ) {
    return;
  }

  const repeatReveal = visualResearch || ["research-opportunities", "clinical-skills", "3mt"].includes(pathway?.slug ?? "");
  const observed = new Set<HTMLElement>();
  const detailPath = window.location.pathname;

  const observer = createIntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (repeatReveal) {
          entry.target.classList.toggle("hpc-in-view", entry.isIntersecting);
        } else if (entry.isIntersecting) {
          entry.target.classList.add("hpc-in-view");
          observer.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.1,
      rootMargin: "0px 0px -5% 0px",
    }
  );
  if (!observer) return;

  const observeElements = () => {
    if (window.location.pathname !== detailPath) return;
    const root = document.querySelector(visualResearch ? "main.poster-oral-page.hpc-route-07" : "main");
    if (!root || root.classList.contains("track-detail-unified")) return;
    const elements = root.querySelectorAll<HTMLElement>(
      [
        "section h1",
        "section h2",
        "section h3",
        "section p",
        "section [class*='-card']",
        "section .detail-highlights",
        "section .research-cta",
      ].join(", ")
    );

    elements.forEach((element) => {
      if (
        observed.has(element) ||
        element.closest(
          ".hpc-scroll-reveal, .reveal, " +
          ".scientific-reveal, .research-timeline__event"
        )
      ) {
        return;
      }

      observed.add(element);
      element.classList.add("hpc-scroll-reveal");
      observer.observe(element);
    });
  };

  observeElements();

  // Also detect content loaded later from Supabase
  const mutationObserver = typeof MutationObserver === "function"
    ? new MutationObserver(observeElements)
    : undefined;

  mutationObserver?.observe(document.body, {
    childList: true,
    subtree: true,
  });

  return () => {
    mutationObserver?.disconnect();
    observer.disconnect();

    observed.forEach((element) => {
      element.classList.remove(
        "hpc-scroll-reveal",
        "hpc-in-view"
      );
    });
  };
}, [pathway?.slug, slug]);


if (usesResearchLayout) {
  return <VisualResearchDetail />;
}
  if (loading) {
    return <main className="pathway-detail" aria-busy="true"><SiteHeader /></main>;
  }
  if (!pathway) {
    return <main className="pathway-not-found" dir={isEnglish ? "ltr" : "rtl"}><h1>{isEnglish ? t("common.trackNotFound") : "المسار غير موجود"}</h1><Link href="/#pathways">{isEnglish ? t("common.backToTracks") : "العودة إلى المسارات"}</Link></main>;
  }

  if (pathway.slug === "research-opportunities") return <ResearchOpportunityDetail />;
  if (pathway.slug === "scientific-program") return <ScientificProgramDetail />;
  if (pathway.slug === "posters-research") return <PosterOralDetail />;
  if (pathway.slug === "scientific-debates") return <ScientificDebatesDetail />;
if (pathway.slug === "clinical-skills") {
  return <ClinicalSkillsDetail />;
}

if (pathway.slug === "3mt") {
  return <ThreeMTDetail />;
}

  return (
    <>
      <main className="pathway-detail" dir={isEnglish ? "ltr" : "rtl"}>
        <SiteHeader />
        <div className="detail-pattern detail-pattern--top" aria-hidden="true"><span /><span /><span /><i>AI</i></div>
        <section className={`detail-hero detail-hero--${pathway.tone}`}>
          <div className="detail-hero-copy">
            <Link className="detail-back" href="/#pathways"><ArrowRight size={16} /> {isEnglish ? t("common.backToTracks") : "الرجوع إلى المسارات"}</Link>
            <p className="eyebrow"><span /> {isEnglish ? t("common.trackNumber", { number: pathway.eyebrow }) : <>المسار {pathway.eyebrow}</>}</p>
            <h1><PathwayName slug={pathway.slug} number={pathway.eyebrow}>{localize(pathway.title)}</PathwayName></h1>
            <p>{localize(pathway.details)}</p>
          </div>
          <div className="detail-image-wrap"><img src={pathway.image} alt={localize(pathway.title)} /></div>
        </section>
        <section className="detail-content">
          <div className="detail-pattern detail-pattern--content" aria-hidden="true"><span /><span /><span /><i>R</i></div>
          <div><p className="detail-label">{localize("لماذا هذا المسار؟")}</p><h2>{localize("مساحتك لتتعلم")}<br /><span>{localize("وتصنع أثراً")}</span></h2></div>
          <div className="detail-highlights">{pathway.highlights.map((highlight) => <div className="detail-highlight" key={highlight}><span><Check size={15} /></span><p>{localize(highlight)}</p></div>)}</div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
