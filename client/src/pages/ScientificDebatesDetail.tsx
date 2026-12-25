import { useTranslation } from "react-i18next";
import TrackDetailLayout, { TrackParticipation } from "./TrackDetailLayout";
import PathwayName from "@/components/PathwayName";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import {
  loadPublishedRoute,
  routeToPathway,
  type RouteRecord,
} from "@/lib/routesCms";

import { getPathway } from "@/lib/pathways";

import "./PosterOralDetail.css";
import "./ScientificDebatesDetail.css";
import { getMediaUrl } from "@/lib/mediaUrl";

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


export default function ScientificDebatesDetail() {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const resources = i18n.getResourceBundle("en", "translation");
  const copy = { ...resources.posterOral, ...resources.debateTrack.copy } as Record<string, string>;
  const normalize = (text: string) => text.normalize("NFKC").replace(/[\u0640\u064b-\u065f\u0670]/g, "").trim().replace(/\s+/g, " ");
  const localize = (text: string) => isEnglish ? Object.entries(copy).find(([key]) => normalize(key) === normalize(text))?.[1] ?? text : text;
  const [route, setRoute] = useState<RouteRecord | null | undefined>(undefined);

  useEffect(() => {
    let active = true;

    loadPublishedRoute("scientific-debates").then((data) => {
      if (active) setRoute(data ?? null);
    });

    return () => {
      active = false;
    };
  }, []);

const previewEvents = [
  ["27 ديسمبر 2026", "بداية التسجيل"],
  ["10 مارس 2027", "انتهاء التسجيل"],
  ["15 مارس 2027", "إعلان القبول"],
  ["11–12 أبريل 2027", "منافسات دوري 16 افتراضية"],
  ["17–18 أبريل 2027", "منافسات دوري 8 افتراضية"],
  ["18 أبريل 2027", "منافسات نصف النهائي حضورية"],
  ["18 أبريل 2027", "المناظرة النهائية حضورية"],
  ["19 أبريل 2027", "الحفل الختامي وإعلان الفائزين"],
].map(([date, title], index) => ({
  id: `preview-${index}`,
  date,
  title,
  description: "",
  visible: true,
  order: index,
}));


const timelineEvents = [
  ...(import.meta.env.DEV && !route?.events?.length
    ? previewEvents
    : route?.events ?? []),
]
  .filter((event) => event.visible)
  .sort((a, b) => a.order - b.order);

const previewRequirements = [
  "التسجيل كفريق مكوّن من 3 طلاب من التخصصات الصحية، جميعهم من جامعة واحدة معتمدة داخل المملكة.",
  "عدم تكرار الأعضاء بين الفرق.",
  "الالتزام بالحضور إلى مدينة الرياض للمراحل النهائية.",
  "يمنع استخدام أي أدوات أو أجهزة مساعدة خارج الوسائل المتاحة في المرحلة الثالثة من المسابقة.",
].map((text, index) => ({
  id: `preview-requirement-${index}`,
  text,
  visible: true,
  order: index,
}));

const participationRequirements = [
  ...(import.meta.env.DEV && !route?.requirements?.length
    ? previewRequirements
    : route?.requirements ?? []),
]
  .filter((item) => item.visible)
  .sort((a, b) => a.order - b.order);

const debatesImage =
  (route ? routeToPathway(route).image : null) ||
  getPathway("scientific-debates")?.image;

const debatesImageSrc = getMediaUrl(debatesImage);

  if (route === undefined) {
    return <TrackDetailLayout isEnglish={isEnglish} accent="#62b4ff" />;
  }

  return (
    <TrackDetailLayout
      isEnglish={isEnglish}
      accent="#62b4ff"
      registrationHover="#172493"
      hero={{
        title: <PathwayName slug="scientific-debates">{route?.title || "مسار المناظرات العلمية"}</PathwayName>,
        description: localize(route?.details || route?.description || ""),
        image: debatesImageSrc,
        label: isEnglish ? t("debateTrack.track") : "المسار 03",
        backLabel: localize("الرجوع إلى المسارات"),
      }}
    >
      <TrackParticipation
        timeline={timelineEvents.length > 0 ? (
          <PosterTimeline events={timelineEvents.map(event => ({ ...event, date: localize(event.date), title: localize(event.title) }))} />
        ) : null}
        requirements={participationRequirements}
        localize={localize}
      />
    </TrackDetailLayout>
  );
}
