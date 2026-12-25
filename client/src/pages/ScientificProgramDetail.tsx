import { useTranslation } from "react-i18next";
import TrackDetailLayout, { TrackRegistration } from "./TrackDetailLayout";
import "./ScientificProgramDetail.css";
import PathwayName from "@/components/PathwayName";
import { useEffect, useState } from "react";


import {
  loadPublishedRoute,
  routeToPathway,
  type RouteRecord,
} from "@/lib/routesCms";

import { getPathway } from "@/lib/pathways";


export default function ScientificProgramDetail() {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const copy = t("scientificProgram.copy", { lng: "en", returnObjects: true }) as Record<string, string>;
  const normalizeCopy = (value: string) => value.normalize("NFKC").replace(/[\u0640\u064b-\u065f\u0670]/g, "").trim().replace(/\s+/g, " ").replace(/[.،]+$/, "");
  const localize = (value: string) => isEnglish ? Object.entries(copy).find(([arabic]) => normalizeCopy(arabic) === normalizeCopy(value))?.[1] ?? value : value;
  const [route, setRoute] = useState<RouteRecord | null | undefined>(undefined);

  useEffect(() => {
    let active = true;

    void loadPublishedRoute("scientific-program").then(data => {
      if (active) setRoute(data ?? null);
    });
    return () => {
      active = false;
    };
  }, []);
const lectures = route?.contentItems
  ?.filter((item) => item.visible)
  .find((item) => (isEnglish ? normalizeCopy(item.title) : item.title).includes("المحاضرات"));

  const workshops = route?.contentItems
  ?.filter((item) => item.visible)
  .find((item) => (isEnglish ? normalizeCopy(item.title) : item.title).includes("ورش العمل"));

const heroImage =
  route
    ? routeToPathway(route).image
    : getPathway("scientific-program")?.image;

const heroImageSrc = (() => {
  if (!heroImage) return "";

  if (heroImage.startsWith("http") && !heroImage.includes("supabase.com/dashboard/")) {
    return heroImage;
  }

  const path = heroImage.includes("supabase.com/dashboard/")
    ? `/images/${heroImage.split("website").pop()}`
    : heroImage.replace(/^\/manus-storage\//, "/images/");

  return `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;
})();

  if (route === undefined) {
    return <TrackDetailLayout isEnglish={isEnglish} accent="#0c1e85" />;
  }

  return (
    <TrackDetailLayout
      isEnglish={isEnglish}
      accent="#0c1e85"
      hero={{
        title: <PathwayName slug="scientific-program">{route?.title || "مسار البرنامج العلمي"}</PathwayName>,
        description: localize(route?.details || route?.description || ""),
        image: heroImageSrc,
        label: localize("المسار 01"),
        backLabel: localize("الرجوع إلى المسارات"),
      }}
    >
      <div className="track-detail-topics">
        <article className="track-detail-topic" data-track-reveal>
          <p className="track-detail-section-label">{localize(lectures?.title || "المحاضرات والجلسات النقاشية")}</p>
          <h2>{localize(lectures?.subtitle || "تبادل المعرفة والخبرات الصحية")}</h2>
          <p className="track-topic-description">
            {localize(lectures?.description ||
              "يتيح البرنامج العلمي للطلاب والممارسين الصحيين فرصة التفاعل المباشر مع نخبة من الخبراء والمتخصصين في المجال الصحي، والاطلاع على أحدث الأبحاث والتطورات والممارسات في مختلف التخصصات الصحية.")}
          </p>
        </article>
        <article className="track-detail-topic" data-track-reveal>
          <p className="track-detail-section-label">{localize(workshops?.title || "ورش العمل")}</p>
          <h2>{localize(workshops?.subtitle || "تطبيق المعرفة وتطوير المهارات")}</h2>
          <p className="track-topic-description">
            {localize(workshops?.description ||
              "تقدم ورش العمل تجربة تعليمية وتفاعلية تتيح للمشاركين تطوير مهاراتهم وتطبيق المعرفة في مختلف المجالات الصحية.")}
          </p>
        </article>
      </div>
      <TrackRegistration
        title={localize("مهتم بالمشاركة؟")}
        description={localize("اطّلع على تفاصيل البرنامج العلمي وفرص المشاركة.")}
      />
    </TrackDetailLayout>
  );
}
