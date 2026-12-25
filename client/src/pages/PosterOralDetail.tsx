import { translatePublicCopy, translatePublicDate } from "@/lib/publicCopy";
import { useTimelineReveal } from "@/hooks/useTimelineReveal";
import { useTranslation } from "react-i18next";
import TrackDetailLayout, { TrackParticipation } from "./TrackDetailLayout";
import PathwayName from "@/components/PathwayName";
import { getMediaUrl } from "@/lib/mediaUrl";
import { useEffect, useState, type CSSProperties } from "react";

import {
  loadPublishedRoute,
  routeToPathway,
  type RouteRecord,
} from "@/lib/routesCms";

import { getPathway } from "@/lib/pathways";

import "./PosterOralDetail.css";


type PosterTimelineEvent = {
  date: string;
  title: string;
};

function PosterTimeline({ events }: { events: PosterTimelineEvent[] }) {
  const { visibleCount, eventRefs } = useTimelineReveal(events.length, 0.8);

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


export default function PosterOralDetail() {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  // Read literal CMS-text keys without interpreting colons as i18next namespaces.
  const copy = i18n.getResourceBundle("en", "translation").posterOral as Record<string, string>;
  const normalize = (value: string) => value.normalize("NFKC").replace(/[\u0640\u064b-\u065f\u0670]/g, "").trim().replace(/\s+/g, " ");
  const localize = (value: string) => {
    if (!isEnglish) return value;
    const exact = translatePublicCopy(value, copy);
    if (exact !== value) return exact;
    // These CMS fragments may also appear within a longer text field.
    return ["مسار الملصقات البحثية ومسار العروض الشفهية.", "شهادة للمقدم وشهادة للبحث."]
      .reduce((text, key) => normalize(text).includes(normalize(key)) ? normalize(text).split(normalize(key)).join(copy[key]) : text, value);
  };
  const [route, setRoute] = useState<RouteRecord | null | undefined>(undefined);

  useEffect(() => {
    let active = true;

    loadPublishedRoute("posters-research").then((data) => {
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

const timelineEvents = [
  ...(import.meta.env.DEV && !route?.events?.length
    ? previewEvents
    : route?.events ?? []),
]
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

const participationRequirements = [
  ...(import.meta.env.DEV && !route?.requirements?.length
    ? previewRequirements
    : route?.requirements ?? []),
]
  .filter((item) => item.visible)
  .sort((a, b) => a.order - b.order);

const posterImage =
  (route ? routeToPathway(route).image : null) ||
  getPathway("posters-research")?.image;

const posterImageSrc = getMediaUrl(posterImage);

  if (route === undefined) {
    return <TrackDetailLayout isEnglish={isEnglish} accent="#ffd067" />;
  }

  return (
    <TrackDetailLayout
      isEnglish={isEnglish}
      accent="#ffd067"
      registrationHover="#172493"
      hero={{
        title: <PathwayName slug="posters-research">{route?.title || "مسار الملصقات والعروض الشفهية"}</PathwayName>,
        description: localize(route?.details || route?.description || ""),
        image: posterImageSrc,
        label: localize("المسار 02"),
        backLabel: localize("الرجوع إلى المسارات"),
      }}
    >
      <TrackParticipation
        timeline={timelineEvents.length > 0 ? (
          <PosterTimeline events={timelineEvents.map(event => ({ ...event, date: isEnglish ? translatePublicDate(event.date) : event.date, title: localize(event.title) }))} />
        ) : null}
        requirements={participationRequirements}
        localize={localize}
      />
    </TrackDetailLayout>
  );
}
