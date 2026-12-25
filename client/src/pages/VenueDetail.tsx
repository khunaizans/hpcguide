import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUpLeft, ArrowUpRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { createIntersectionObserver, showModalDialog } from "@/lib/browserCompat";
import { Link } from "wouter";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import "./VenueDetail.css";
import "./VenueGuide.css";

const locationIcon = `${import.meta.env.BASE_URL}images/nearby-map_c38385fb.png`;

type VenueDetailProps = {
  venue: string;
  title: string;
  titleId?: string;
  description: string;
  image: string;
  imageAlt: string;
  backLabel?: string;
  eyebrow?: string;
  guide?: boolean;
  illustrated?: boolean;
  children: ReactNode;
};

export default function VenueDetail({
  venue,
  title,
  titleId = "venue-page-title",
  description,
  image,
  imageAlt,
  backLabel,
  eyebrow,
  guide = false,
  illustrated = false,
  children,
}: VenueDetailProps) {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const BackArrow = isEnglish ? ArrowLeft : ArrowRight;
  const mainRef = useRef<HTMLElement>(null);
  const heroClass = guide ? "venue-guide-hero" : "venue-hero";
  const label = eyebrow ?? (guide ? t("navigation.venue") : undefined);

  useLayoutEffect(() => {
    const elements = mainRef.current?.querySelectorAll("[data-venue-reveal]");
    if (
      !elements ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;

    const observer = createIntersectionObserver(entries => {
      entries.forEach(entry => {
        entry.target.classList.toggle("hpc-in-view", entry.isIntersecting);
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -5% 0px" });
    if (!observer) return;

    elements.forEach(element => {
      element.classList.add("hpc-scroll-reveal");
      observer.observe(element);
    });

    return () => {
      observer.disconnect();
      elements.forEach(element => {
        element.classList.remove("hpc-scroll-reveal", "hpc-in-view");
      });
    };
  }, [venue]);

  const heroCopy = (
    <div className={`${heroClass}__copy`} data-venue-reveal>
      <Link className={`detail-back ${heroClass}__back`} href="/#resources">
        <BackArrow size={16} aria-hidden="true" />
        <bdi>{backLabel ?? t("venueGuide.back")}</bdi>
      </Link>
      {label && <p className={`${heroClass}__eyebrow`}><bdi>{label}</bdi></p>}
      <h1 id={titleId}><bdi>{title}</bdi></h1>
      <p className={`${heroClass}__description`}><bdi>{description}</bdi></p>
    </div>
  );

  return (
    <>
      <main
        ref={mainRef}
        className={guide ? "venue-guide" : "venue-detail"}
        data-venue={venue}
        dir={isEnglish ? "ltr" : "rtl"}
        lang={isEnglish ? "en" : "ar"}
      >
        {guide ? (
          <SiteHeader homepage frameClassName="home-page venue-guide__header" />
        ) : <SiteHeader />}
        <section className={heroClass} aria-labelledby={titleId}>
          {!illustrated && (
            <div className={`${heroClass}__media`}>
              <img src={image} alt={imageAlt} />
            </div>
          )}
          {guide ? (
            <div className="venue-guide-hero__inner">
              {illustrated && <img className="venue-guide-hero__illustration" src={image} alt="" />}
              {heroCopy}
            </div>
          ) : heroCopy}
        </section>
        {children}
      </main>
      <SiteFooter homepage={guide} />
    </>
  );
}

type VenueMapProps = {
  venueName: string;
  query: string;
  sectionLabel: string;
  frameTitle: string;
};

export function VenueMap({ venueName, query, sectionLabel, frameTitle }: VenueMapProps) {
  const { t, i18n } = useTranslation();
  const encodedQuery = encodeURIComponent(query);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;
  const isEnglish = i18n.resolvedLanguage === "en";
  const MapArrow = isEnglish ? ArrowUpRight : ArrowUpLeft;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mapRequested, setMapRequested] = useState(false);

  function openMap() {
    if (showModalDialog(dialogRef.current)) setMapRequested(true);
    else window.open(mapsUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <section className="venue-guide-section" aria-label={sectionLabel}>
      <h2 className="venue-guide-section__heading" data-venue-reveal>
        <bdi>{t("venueGuide.map.heading")} {venueName}</bdi>
      </h2>
      <div className="venue-guide-map" data-venue-reveal>
        <button
          type="button"
          className="venue-guide-map__preview"
          aria-haspopup="dialog"
          aria-label={t("venueGuide.map.preview", { venue: venueName })}
          onClick={openMap}
        >
          <img src={locationIcon} alt="" width="74" height="74" />
          <span>
            <strong>{venueName}</strong>
            <small>{t("venueGuide.map.address")}</small>
          </span>
        </button>
        <a className="venue-guide-map__link" href={mapsUrl} target="_blank" rel="noopener noreferrer">
          <bdi>{t("venueGuide.map.open")}</bdi>
          <MapArrow size={17} aria-hidden="true" />
        </a>
      </div>
      <dialog ref={dialogRef} className="venue-guide-map__dialog" aria-label={frameTitle}>
        <div className="venue-guide-map__dialog-header">
          <strong>{venueName}</strong>
          <button type="button" aria-label={t("venueGuide.map.close")} onClick={() => dialogRef.current?.close()}>
            <X size={23} aria-hidden="true" />
          </button>
        </div>
        {mapRequested && (
          <iframe
            src={`https://www.google.com/maps?q=${encodedQuery}&z=17&output=embed${isEnglish ? "&hl=en" : ""}`}
            title={frameTitle}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        )}
      </dialog>
    </section>
  );
}
