import { useRef, useState } from "react";
import { Image as ImageIcon, Maximize } from "lucide-react";
import { useTranslation } from "react-i18next";
import { showModalDialog } from "@/lib/browserCompat";
import VenueDetail, { VenueMap } from "./VenueDetail";
import "./AdministrativeTowerPage.css";

const MEDIA = {
  tower: `${import.meta.env.BASE_URL}images/administrative-tower-hero1.webp`,
  planOne: `${import.meta.env.BASE_URL}images/tower-plan-1.webp`,
  planTwo: `${import.meta.env.BASE_URL}images/tower-plan-2.webp`,
};

const showFloorPlans = false;

function PlanImage({ src, label, heading, imageAlt = label }: { src: string; label: string; heading: string; imageAlt?: string }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(1);

  return (
    <>
      <div className="tower-plan__card">
        {failed ? (
          <div className="tower-plan__empty" role="status">
            <ImageIcon size={30} />
            <bdi>{label}</bdi>
            <bdi><small>{t("venueGuide.floorPlans.missingImage")}</small></bdi>
          </div>
        ) : (
          <a
            className="tower-plan__link"
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("venueGuide.floorPlans.openFull", { label })}
            title={t("venueGuide.floorPlans.viewFull", { label })}
            onClick={event => {
              if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              if (showModalDialog(dialogRef.current)) {
                event.preventDefault();
                setZoom(1);
              }
            }}
          >
            <img className="tower-plan__image" src={src} alt={imageAlt} width="614" height="768" loading="lazy" onError={() => setFailed(true)} />
            <span className="tower-plan__caption">
              <bdi>{heading}</bdi>
              <Maximize size={19} aria-hidden="true" />
            </span>
          </a>
        )}
      </div>

      {!failed && (
        <dialog
          ref={dialogRef}
          className="tower-plan-lightbox"
          aria-label={t("venueGuide.floorPlans.view", { label })}
          onClose={() => setZoom(1)}
        >
          <div className="tower-plan-lightbox__toolbar">
            <bdi>{label}</bdi>
            <div className="tower-plan-lightbox__controls">
              <button
                type="button"
                onClick={() => setZoom(value => Math.max(1, value - 0.25))}
                aria-label={t("venueGuide.floorPlans.zoomOut")}
              >
                −
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom(value => Math.min(3, value + 0.25))}
                aria-label={t("venueGuide.floorPlans.zoomIn")}
              >
                +
              </button>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label={t("venueGuide.floorPlans.close")}
              >
                ×
              </button>
            </div>
          </div>
          <div className="tower-plan-lightbox__viewport">
            <img src={src} alt={imageAlt} style={{ width: `${zoom * 100}%` }} />
          </div>
        </dialog>
      )}
    </>
  );
}

export default function AdministrativeTowerPage() {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const title = t("venueGuide.venues.administrative-tower.title");

  return (
    <VenueDetail
      guide
      venue="administrative-tower"
      title={title}
      titleId="tower-page-title"
      description={t("venueGuide.venues.administrative-tower.heroDescription")}
      image={MEDIA.tower}
      imageAlt={t("venueGuide.venues.administrative-tower.imageAlt")}
    >
      <VenueMap
        venueName={title}
        query="مركز المؤتمرات جامعة الملك سعود بن عبدالعزيز للعلوم الصحية الرياض"
        sectionLabel={t("venueGuide.venues.administrative-tower.mapSection")}
        frameTitle={t("venueGuide.venues.administrative-tower.mapTitle")}
      />
      {showFloorPlans && (
        <section className="venue-guide-section" aria-labelledby="tower-plans-title">
          <h2 id="tower-plans-title" className="venue-guide-section__heading" data-venue-reveal>
            <bdi>{t("venueGuide.floorPlans.heading")}</bdi>
          </h2>
          <div className="tower-plans">
            <figure data-venue-reveal>
              <PlanImage src={MEDIA.planOne} label={t("venueGuide.floorPlans.ground")} heading={t("venueGuide.floorPlans.groundHeading")} imageAlt={isEnglish ? t("venueGuide.floorPlans.groundImageAlt") : undefined} />
            </figure>
            <figure data-venue-reveal>
              <PlanImage src={MEDIA.planTwo} label={t("venueGuide.floorPlans.first")} heading={t("venueGuide.floorPlans.firstHeading")} imageAlt={isEnglish ? t("venueGuide.floorPlans.firstImageAlt") : undefined} />
            </figure>
          </div>
        </section>
      )}
    </VenueDetail>
  );
}
