import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import TrackRegistrationAction from "@/components/TrackRegistrationAction";
import SiteFooter from "@/components/SiteFooter";
import { createIntersectionObserver } from "@/lib/browserCompat";
import TrackDetailHeader from "./TrackDetailHeader";

type TrackHero = {
  title: ReactNode;
  description: string;
  image: string;
  label: ReactNode;
  backLabel: string;
};

type TrackDetailLayoutProps = {
  isEnglish: boolean;
  accent: string;
  registrationHover?: string;
  hero?: TrackHero;
  loadingLabel?: string;
  children?: ReactNode;
};

export default function TrackDetailLayout({ isEnglish, accent, registrationHover, hero, loadingLabel, children }: TrackDetailLayoutProps) {
  const main = useRef<HTMLElement>(null);
  const ready = Boolean(hero);
  const BackArrow = isEnglish ? ArrowLeft : ArrowRight;

  useEffect(() => {
    if (!ready || !main.current ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const items = main.current.querySelectorAll<HTMLElement>("[data-track-reveal]");
    const observer = createIntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle("hpc-in-view", entry.isIntersecting));
    }, { threshold: 0.15 });
    if (!observer) {
      items.forEach(item => item.classList.remove("hpc-scroll-reveal", "hpc-in-view"));
      return;
    }

    items.forEach(item => {
      item.classList.add("hpc-scroll-reveal");
      observer.observe(item);
    });

    return () => observer.disconnect();
  }, [ready, children]);

  return (
    <>
      <main
        ref={main}
        className="track-detail-redesign track-detail-unified"
        dir={isEnglish ? "ltr" : "rtl"}
        lang={isEnglish ? "en" : "ar"}
        style={{ "--track-accent": accent, "--registration-hover": registrationHover } as CSSProperties}
      >
        <TrackDetailHeader />
        {hero ? (
          <>
            <section className="track-detail-hero" aria-labelledby="track-page-title">
              <div className="track-detail-hero-image" aria-hidden="true">
                {hero.image && <img src={hero.image} alt="" />}
              </div>
              <div className="track-detail-hero-content">
                <Link className="detail-back" href="/#pathways">
                  <BackArrow size={18} aria-hidden="true" />
                  {hero.backLabel}
                </Link>
                <span className="track-detail-eyebrow">{hero.label}</span>
                <h1 id="track-page-title">{hero.title}</h1>
                <p className="track-detail-description">{hero.description}</p>
              </div>
            </section>
            <section className="track-detail-body">{children}</section>
          </>
        ) : <div className="cms-content-placeholder" aria-busy="true" aria-label={loadingLabel} />}
      </main>
      {hero && !loadingLabel && <SiteFooter homepage />}
    </>
  );
}

export function TrackRegistration({ title, description }: { title: string; description: string }) {
  return (
    <aside className="track-detail-registration" data-track-reveal>
      <h2>{title}</h2>
      <p>{description}</p>
      <TrackRegistrationAction />
    </aside>
  );
}

type TrackParticipationProps = {
  timeline: ReactNode;
  requirements: { id: string; text: string }[];
  localize: (text: string) => string;
  loadingLabel?: string;
  timelineTitle?: string;
  requirementsLabel?: string;
  registrationTitle?: string;
  registrationDescription?: string;
  showEmptyRequirements?: boolean;
};

export function TrackParticipation({
  timeline,
  requirements,
  localize,
  loadingLabel,
  timelineTitle = localize("الخط الزمني"),
  requirementsLabel = localize("قبل المشاركة"),
  registrationTitle = localize("مهتم بالمشاركة؟"),
  registrationDescription = localize("سجل الآن"),
  showEmptyRequirements = true,
}: TrackParticipationProps) {
  const heading = (
    <div className="track-detail-heading track-timeline-heading" data-track-reveal>
      <span className="track-detail-section-label">{localize("رحلة المشاركة")}</span>
      <h2>{timelineTitle}</h2>
    </div>
  );

  if (loadingLabel) {
    return (
      <>
        {heading}
        <p className="track-timeline-empty" role="status">{loadingLabel}</p>
      </>
    );
  }

  return (
    <>
      {heading}
      {timeline ?? <p className="track-timeline-empty">{localize("سيتم عرض المواعيد بعد نشرها من لوحة Admin.")}</p>}
      <section className="track-requirements">
        <div className="track-detail-heading" data-track-reveal>
          <span className="track-detail-section-label">{requirementsLabel}</span>
          <h2>{localize("شروط التسجيل")}</h2>
        </div>
        {requirements.length || !showEmptyRequirements ? (
          <ol className="track-requirements-list" role="list">
            {requirements.map((item, index) => (
              <li className="track-requirement-card" key={item.id} data-track-reveal>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <p>{localize(item.text)}</p>
              </li>
            ))}
          </ol>
        ) : <p>{localize("سيتم عرض شروط المشاركة بعد نشرها من لوحة Admin.")}</p>}
      </section>
      <TrackRegistration title={registrationTitle} description={registrationDescription} />
    </>
  );
}
