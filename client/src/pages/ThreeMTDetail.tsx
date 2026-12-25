import { useTranslation } from "react-i18next";
import TrackDetailLayout, { TrackParticipation } from "./TrackDetailLayout";
import PathwayName from "@/components/PathwayName";
import { getMediaUrl } from "@/lib/mediaUrl";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import {
  loadPublishedRoute,
  routeToPathway,
  type RouteRecord,
} from "@/lib/routesCms";


import "./ThreeMTDetail.css";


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
  const hasScrolled = window.scrollY > 40;

  const count = hasScrolled
    ? eventRefs.current
        .slice(0, events.length)
        .filter(
          (element) =>
            element &&
            element.getBoundingClientRect().top <
              viewportHeight * 0.78
        ).length
    : 0;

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


export default function ThreeMTDetail() {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const resources = i18n.getResourceBundle("en", "translation");
  const copy = { ...resources.posterOral, ...resources.clinicalSkillsRegistration, ...resources.threeMT.copy } as Record<string, string>;
  const normalize = (text: string) => text.normalize("NFKC").replace(/[\u0640\u064b-\u065f\u0670]/g, "").trim().replace(/\s+/g, " ");
  const localize = (text: string) => isEnglish ? Object.entries(copy).find(([key]) => normalize(key) === normalize(text))?.[1] ?? text : text;
  const [route, setRoute] = useState<RouteRecord | null>(null);
const [isReady, setIsReady] = useState(false);
const [heroImageSrc, setHeroImageSrc] = useState("");

  useEffect(() => {
    let active = true;

  const loadPage = async () => {
    try {
      const data = await loadPublishedRoute("3mt");

      if (!active) return;

      const image = data
        ? routeToPathway(data).image
        : "";

      const imageSrc = image
        ? image.includes("supabase.com/dashboard/")
          ? `/images/${image.split("website").pop()}`
          : image.replace(
              "/manus-storage/",
              "/images/"
            )
        : "";

      // Load the correct image before showing the page
      if (imageSrc) {
        await new Promise<void>((resolve) => {
          const img = new Image();

          img.onload = () => {
            if (active) {
              setHeroImageSrc(imageSrc);
            }
            resolve();
          };

          img.onerror = () => {
            console.error(
              "Failed to load 3MT image:",
              imageSrc
            );
            resolve();
          };

          img.src = imageSrc;
        });
      }

      if (!active) return;

      setRoute(data ?? null);
    } catch (error) {
      console.error(
        "Failed to load 3MT page:",
        error
      );
    } finally {
      if (active) {
        setIsReady(true);
      }
    }
  };

  void loadPage();

  return () => {
    active = false;
  };
}, []);

const previewEvents = [
  ["27 ديسمبر 2026", "بداية التسجيل"],
  ["10 مارس 2027", "انتهاء التسجيل"],
  ["15 مارس 2027", "إعلان القبول"],
  ["17 أبريل 2027", "يوم المؤتمر الأول"],
  ["18 أبريل 2027", "يوم المؤتمر الثاني"],
  ["19 أبريل 2027", "الحفل الختامي وإعلان الفائزين"],
].map(([date, title], index) => ({
  id: `preview-${index}`,
  date,
  title,
  description: "",
  visible: true,
  order: index,
}));


const timelineEvents = (route?.events ?? [])
  .filter((event) => event.visible)
  .sort((a, b) => a.order - b.order);


const previewRequirements = [
  "أن يكون البحث متعلقًا بأحد المجالات الصحية.",
  "أن يتضمن البحث العناصر الأساسية، وهي:\n• المقدمة والأهداف (Introduction & Objectives)\n• المنهجية (Methods)\n• النتائج والمناقشة (Results & Discussion)\n• الخاتمة (Conclusion)",
  "وجود مشرف رئيسي للبحث، ولا يشترط حضوره خلال أيام المؤتمر.",
  "أن يكون المشارك طالبًا جامعيًا أو أعلى (مثل طلاب الامتياز، الدراسات العليا، أو الممارسين الصحيين)، ولا يُسمح بمشاركة طلاب المرحلة الثانوية أو ما دونها.",
].map((text, index) => ({
  id: `preview-requirement-${index}`,
  text,
  visible: true,
  order: index,
}));


const participationRequirements = (route?.requirements ?? [])
  .filter((item) => item.visible)
  .sort((a, b) => a.order - b.order);

  if (!isReady) {
    return <TrackDetailLayout isEnglish={isEnglish} accent="#ff914d" />;
  }

  return (
    <TrackDetailLayout
      isEnglish={isEnglish}
      accent="#ff914d"
      registrationHover="#C9682F"
      hero={{
        title: <PathwayName slug="3mt">{route?.title || "مسار العرض البحثي في ثلاث دقائق"}</PathwayName>,
        description: localize(route?.details || route?.description || ""),
        image: heroImageSrc,
        label: isEnglish ? t("threeMT.track") : "المسار 06",
        backLabel: localize("الرجوع إلى المسارات"),
      }}
    >
      <TrackParticipation
        timeline={timelineEvents.length > 0 ? (
          <PosterTimeline events={timelineEvents.map(event => ({ ...event, date: localize(event.date), title: localize(event.title) }))} />
        ) : null}
        requirements={participationRequirements}
        localize={localize}
        registrationTitle={localize(route?.ctaTitle || "مهتم بالمشاركة؟")}
        registrationDescription={localize(route?.ctaDescription || "سجل الآن")}
      />
    </TrackDetailLayout>
  );
}
