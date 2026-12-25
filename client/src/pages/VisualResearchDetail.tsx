import { useTranslation } from "react-i18next";
import { createIntersectionObserver } from "@/lib/browserCompat";
import PathwayName from "@/components/PathwayName";
import { getMediaUrl } from "@/lib/mediaUrl";
import LockedRegistrationAction from "@/components/LockedRegistrationAction";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import {
  loadPublishedRoute,
  loadPublishedRouteRecords,
  routeToPathway,
  type RouteRecord,
} from "@/lib/routesCms";

import { getPathway } from "@/lib/pathways";
import { Link, useRoute } from "wouter";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import TrackDetailLayout, { TrackParticipation } from "./TrackDetailLayout";
import "./PosterOralDetail.css";
import "./VisualResearchDetail.css";
import { Sparkles, ArrowLeft, ArrowRight } from "lucide-react";

// These public routes have a known identity before their CMS records arrive.
const visualResearch = {
  number: "07",
  title: "مسار العرض المرئي للأبحاث",
  description: "يهدف المسار الى تقديم البحث العلمي في صورة مقطع مرئي قصير، يُعيد المشارك صياغة المحتوى البحثي بأسلوب مبسط وجذّاب، وينقل فكرته من إطارها الأكاديمي المتخصص إلى رسالة علمية واضحة يسهل استيعابها من قِبل جمهور متنوع من مختلف التخصصات والخلفيات المعرفية",
  image: "visual-research.jpeg",
};

const researchReview = {
  number: "08",
  title: "مسار النقد والتحليل البحثي",
  description: "يهدف مسار النقد والتحليل البحثي إلى تنمية مهارات التفكير النقدي والتحليل العلمي لدى طلبة التخصصات الصحية، من خلال إتاحة الفرصة لهم لتقييم الدراسات العلمية المنشورة بأسلوب منهجي قائم على الأدلة.",
  image: "research-review.jpeg",
};


type PosterTimelineEvent = {
  date: string;
  title: string;
};

function PosterTimeline({ events }: { events: PosterTimelineEvent[] }) {
  const [visibleCount, setVisibleCount] = useState(0);
  const eventRefs = useRef<Array<HTMLLIElement | null>>([]);


useEffect(() => {

const updateTimeline = () => {
  const viewportHeight = window.innerHeight;
  const isMobile = window.innerWidth <= 760;

  if (isMobile) {
    const count = eventRefs.current
      .slice(0, events.length)
      .filter(
        (element) =>
          element &&
          element.getBoundingClientRect().top <
            viewportHeight * 0.8
      ).length;

    setVisibleCount(count);
    return;
  }

  // Keep the existing desktop animation
  const firstEvent = eventRefs.current[0];
  if (!firstEvent) return;

  const top = firstEvent.getBoundingClientRect().top;

  const start = viewportHeight * 0.95;
  const end = viewportHeight * 0.70;

  const progress = Math.max(
    0,
    Math.min(1, (start - top) / (start - end))
  );

  setVisibleCount(Math.ceil(progress * events.length));
};

  window.addEventListener("scroll", updateTimeline, {
    passive: true,
  });
  window.addEventListener("resize", updateTimeline);

  updateTimeline();

  return () => {
    window.removeEventListener("scroll", updateTimeline);
    window.removeEventListener("resize", updateTimeline);
  };
}, [events.length]);


  return (
    <ol
      className="research-timeline"
      style={{
        "--research-progress": `${
          events.length
            ? Math.min(100, (visibleCount / events.length) * 100)
            : 0
        }%`,
      } as CSSProperties}
    >
      {events.map((event, index) => (
        <li
          ref={(node) => {
            eventRefs.current[index] = node;
          }}
          data-index={index}
          className={`research-timeline__event ${
            index < visibleCount ? "is-visible" : ""
          }`}
          key={`${event.date}-${event.title}-${index}`}
        >
          <div className="research-timeline__marker">
            <span>{String(index + 1).padStart(2, "0")}</span>
          </div>

          <div className="research-timeline__copy">
            <time>{event.date}</time>
            <h3>{event.title}</h3>
          </div>
        </li>
      ))}
    </ol>
  );
}


export default function VisualResearchDetail() {
  const { t, i18n } = useTranslation();
  const [, params] = useRoute<{ slug: string }>("/pathways/:slug");
  const slug = params?.slug;

  const track = slug === "custom-1794033410320" || slug === "visual-research"
    ? visualResearch
    : slug === "custom-1794033679599" || slug === "research-review"
      ? researchReview
      : undefined;
  const [resolved, setResolved] = useState<{ slug: string; route: RouteRecord | null }>();
  const current = resolved?.slug === slug ? resolved : undefined;
  const route = current?.route;
  const isLoading = Boolean(slug) && !current;

  useEffect(() => {
    if (!slug) return;

    let active = true;
    void loadPublishedRoute(slug)
      .then(async data => {
        if (data || slug !== "research-review") return data;
        const records = await loadPublishedRouteRecords();
        return records.find(record => record.eyebrow.trim() === "08");
      })
      .then(data => {
        if (active) setResolved({ slug, route: data ?? null });
      })
      .catch(error => {
        console.error("Failed to load route:", error);
        if (active) setResolved({ slug, route: null });
      });

    return () => {
      active = false;
    };
  }, [slug]);

const timelineEvents = (route?.events ?? [])
  .filter((event) => event.visible)
  .sort((a, b) => a.order - b.order);

const participationRequirements = (route?.requirements ?? [])
  .filter((item) => item.visible)
  .sort((a, b) => a.order - b.order);

useEffect(() => {
  const cards = document.querySelectorAll(
  ".poster-oral-page .poster-oral-requirements-heading h2, " +
  ".poster-oral-page .poster-oral-requirement, " +
  ".poster-oral-page .poster-oral-registration"
);
  const observer = createIntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.target.closest(".hpc-route-07")) {
          entry.target.classList.toggle("is-visible", entry.isIntersecting);
        } else if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  if (!observer) {
    cards.forEach((card) => card.classList.add("is-visible"));
    return;
  }

  cards.forEach((card) => observer.observe(card));

  return () => observer.disconnect();
}, [route]);



const posterImage =
  (route ? routeToPathway(route).image : null) ||
  (track ? `${import.meta.env.BASE_URL}images/${track.image}` : null) ||
  getPathway("posters-research")?.image;

const posterImageSrc = getMediaUrl(posterImage);

const trackNumber = track?.number ?? route?.eyebrow?.trim();
const routeTheme =
  trackNumber === "07"
    ? "hpc-route-07"
    : trackNumber === "08"
    ? "hpc-route-08"
    : "";


const translationSection = routeTheme === "hpc-route-08" ? "researchReview" : "visualResearch";
const isEnglish = i18n.resolvedLanguage === "en" && (routeTheme === "hpc-route-07" || routeTheme === "hpc-route-08");
const resources = i18n.getResourceBundle("en", "translation");
const copy = { ...resources.posterOral, ...resources[translationSection].copy } as Record<string, string>;
const normalize = (text: string) => text.normalize("NFKC").replace(/[\u0640\u064b-\u065f\u0670]/g, "").trim().replace(/\s+/g, " ");
const localize = (text: string) => isEnglish ? Object.entries(copy).find(([key]) => normalize(key) === normalize(text))?.[1] ?? text : text;

if (routeTheme) {
  const accent = routeTheme === "hpc-route-08" ? "#6061b6" : "#b9f2e1";
  const labelNumber = route?.eyebrow || track?.number;
  const loadingLabel = isLoading
    ? isEnglish ? t(`${translationSection}.loading`) : "جارٍ تحميل بيانات المسار"
    : undefined;

  return (
    <TrackDetailLayout
      key={slug}
      isEnglish={isEnglish}
      accent={accent}
      registrationHover="#172493"
      loadingLabel={loadingLabel}
      hero={{
        title: <PathwayName slug={slug} number={labelNumber}>{route?.title ?? track?.title ?? ""}</PathwayName>,
        description: localize(route ? route.details || route.description || "" : track?.description ?? ""),
        image: posterImageSrc,
        label: isEnglish ? t(`${translationSection}.track`) : <>المسار {labelNumber || "—"}</>,
        backLabel: localize("الرجوع إلى المسارات"),
      }}
    >
      <TrackParticipation
        timeline={timelineEvents.length > 0 ? (
          <PosterTimeline events={timelineEvents.map(event => ({ ...event, date: localize(event.date), title: localize(event.title) }))} />
        ) : null}
        requirements={participationRequirements}
        loadingLabel={loadingLabel}
        localize={localize}
      />
    </TrackDetailLayout>
  );
}

if (isLoading) {
  return (
    <main
      className={`poster-oral-page ${routeTheme}`}
      dir={isEnglish ? "ltr" : "rtl"}
      lang={isEnglish ? "en" : "ar"}
      style={{
        minHeight: "100vh",
      }}
    >
      <SiteHeader />

      <section
        aria-busy="true"
        aria-label={isEnglish ? t(`${translationSection}.loading`) : "جارٍ تحميل بيانات المسار"}
        style={{
          minHeight: "100vh",
        }}
      />
    </main>
  );
}

  const heroTitle = <PathwayName slug={slug} number={route?.eyebrow}>{route?.title || ""}</PathwayName>;

  return (<>
    <main
      className={`poster-oral-page ${routeTheme}`}
      dir={isEnglish ? "ltr" : "rtl"}
      lang={isEnglish ? "en" : "ar"}
    >
      <SiteHeader />

      <section className="poster-oral-hero">
        <div
          className="poster-oral-hero-image"
          aria-hidden="true"
        >
          {posterImageSrc && (
            <img src={posterImageSrc} alt="" />
          )}
        </div>

        <div className="poster-oral-hero-content">
          <Link
            href="/#pathways"
            className="detail-back hpc-pathways-back"
          >
            {isEnglish ? <ArrowLeft size={18} /> : <ArrowRight size={18} />}
            {localize("الرجوع إلى المسارات")}
          </Link>

          <span
            className="poster-oral-eyebrow"
            style={{ color: "#FFFFFF" }}
          >
            {isEnglish ? t(`${translationSection}.track`) : <>المسار {route?.eyebrow || "—"}</>}
          </span>

          <h1>{heroTitle}</h1>

          <p className="poster-oral-description">
            {localize(route?.details || route?.description || "")}
          </p>
        </div>

        <div className="poster-oral-visual" aria-hidden="true">
          <div className="poster-oral-orbit" />
          <div className="poster-oral-visual-core">
            RESEARCH
          </div>
        </div>
      </section>

      <section
        className="poster-oral-timeline"
        aria-labelledby="poster-timeline-title"
      >
        <div className="poster-oral-timeline-heading">
          <span>{localize("رحلة المشاركة")}</span>
          <h2 id="poster-timeline-title">{localize("الخط الزمني")}</h2>
        </div>

        <div className="poster-oral-timeline-main">
          {timelineEvents.length > 0 ? (
            <PosterTimeline events={timelineEvents.map(event => ({ ...event, date: localize(event.date), title: localize(event.title) }))} />
          ) : (
            <p>{localize("سيتم عرض المواعيد بعد نشرها من لوحة Admin.")}</p>
          )}

          <section className="poster-oral-requirements">
            <div className="poster-oral-requirements-heading">
              <span>{localize("قبل المشاركة")}</span>
              <h2>{localize("شروط التسجيل")}</h2>
            </div>

            {participationRequirements.length > 0 ? (
              <ol className="poster-oral-requirements-list">
                {participationRequirements.map((item, index) => (
                  <li
                    key={item.id}
                    className="poster-oral-requirement"
                  >
                    <span className="poster-oral-requirement-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <p>{localize(item.text)}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p>{localize("سيتم عرض شروط المشاركة بعد نشرها من لوحة Admin.")}</p>
            )}
          </section>
        </div>

        <aside className="research-cta poster-oral-registration">
          <span className="research-cta__number">
            {route?.eyebrow || "—"} <i />
          </span>

          <div className="research-cta__icon">
            <Sparkles size={20} />
          </div>

          <h2>{localize("مهتم بالمشاركة؟")}</h2>
          <p>{localize("سجل الآن")}</p>

          <LockedRegistrationAction />
        </aside>
      </section>

    </main>
    <SiteFooter />
    </>
  );
}
