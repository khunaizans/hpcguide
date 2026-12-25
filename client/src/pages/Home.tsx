import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useLocation } from "wouter";
import { Trans, useTranslation } from "react-i18next";
import {
  animateElement,
  createIntersectionObserver,
  createResizeObserver,
  finishAnimation,
  replaceHistoryState,
  scrollInstantly,
  scrollToSection,
  subscribeMediaQuery,
  verticalTranslation,
} from "@/lib/browserCompat";
import {
  Check,
  Clock3,
  Menu,
} from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { locations } from "@/lib/locations";
import PathwaysStats from "@/components/PathwaysStats";
import { fallbackHomeContent, type HomeContent } from "@/lib/homeCms";
import { loadPublishedHome, readHomeSnapshot, readPreparedHome, saveHomeSnapshot, type PublishedHomeLoad } from "@/lib/homeData";
import { supabase } from "@/lib/supabase";
import { getMediaUrl } from "@/lib/mediaUrl";
import { readHomeNavigation, saveHomeScrollPosition, type HomeNavigation, type HomeScrollPosition } from "@/lib/homeScroll";
import { PublicShellSnapshotProvider, usePublicShell } from "@/contexts/PublicShellContext";
import "./Home.css";

const homeMedia = `${import.meta.env.BASE_URL}images/hpc-home/`;

function HomePhoto({ asset, src, fallback }: { asset?: string; src: string; fallback?: string }) {
  return (
    <picture>
      {asset && <source media="(max-width: 760px)" srcSet={`${homeMedia}mobile-${asset}.png`} />}
      <img
        src={asset ? `${homeMedia}desktop-${asset}.png` : src || undefined}
        alt=""
        loading="lazy"
        decoding="async"
        onError={event => {
          if (!asset && fallback && event.currentTarget.getAttribute("src") !== fallback) {
            event.currentTarget.src = fallback;
            return;
          }
          event.currentTarget.style.visibility = "hidden";
        }}
        onLoad={event => {
          event.currentTarget.style.visibility = "visible";
        }}
      />
    </picture>
  );
}

function Reveal({
  children,
  className = "",
  delay = 0,
  onClickCapture,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  onClickCapture?: React.MouseEventHandler<HTMLDivElement>;
}) {
  return (
    <div
      className={`home-reveal ${className}`}
      data-reveal="pending"
      style={{ "--home-reveal-delay": `${delay}ms` } as CSSProperties}
      onClickCapture={onClickCapture}
    >
      {children}
    </div>
  );
}

function Hero() {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const publishedHeaderHeight = usePublicShell()?.shell.header.height;
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoSrc = import.meta.env.BASE_URL + "videos/hpc-hero.mp4?v=20261207";
  const posterSrc = import.meta.env.BASE_URL + "videos/hpc-hero-poster.webp";

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => {
      setReducedMotion(preference.matches);
      setVideoPlaying(false);
      setVideoFailed(false);
    };
    return subscribeMediaQuery(preference, updateMotion);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || reducedMotion) return;

    let frame: number | undefined;
    let hasFrame = false;
    const revealFrame = () => {
      if (hasFrame || video.error || video.paused || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      hasFrame = true;
      setVideoPlaying(true);
      video.removeEventListener("timeupdate", onTimeUpdate);
    };
    const onTimeUpdate = () => {
      // Some web views expose video-frame callbacks without reliably delivering them.
      if (video.currentTime > 0) revealFrame();
    };
    const onPlaying = () => {
      if (hasFrame || frame !== undefined || typeof video.requestVideoFrameCallback !== "function") return;
      try {
        frame = video.requestVideoFrameCallback(() => {
          frame = undefined;
          revealFrame();
        });
      } catch {
        // A progressing playback clock can still reveal the video.
      }
    };
    const playInline = () => {
      video.defaultMuted = true;
      video.muted = true;
      void video.play()?.catch(() => {
        // Autoplay can be restricted by the browser or the embedding app.
      });
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted && video.paused && !video.error) playInline();
    };

    video.addEventListener("playing", onPlaying);
    video.addEventListener("timeupdate", onTimeUpdate);
    window.addEventListener("pageshow", onPageShow);
    playInline();

    return () => {
      if (frame !== undefined) video.cancelVideoFrameCallback?.(frame);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("timeupdate", onTimeUpdate);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [reducedMotion]);

  // Follow the existing fixed header, including its responsive and CMS sizes.
  useLayoutEffect(() => {
    const header = sectionRef.current?.parentElement?.querySelector(".site-header");
    if (!header) return;
    const updateHeight = () => sectionRef.current?.style.setProperty(
      "--hero-header-height", header.getBoundingClientRect().height + "px"
    );
    updateHeight();
    const observer = createResizeObserver(updateHeight);
    if (!observer) {
      window.addEventListener("resize", updateHeight);
      return () => window.removeEventListener("resize", updateHeight);
    }
    observer.observe(header);
    return () => observer.disconnect();
  }, [publishedHeaderHeight]);

  return (
    <section ref={sectionRef} id="hero" className="hero-section" dir={isEnglish ? "ltr" : "rtl"} lang={isEnglish ? "en" : "ar"} aria-labelledby="hero-video-title">
      <div className="hero-film">
        <div className="hero-film__media" aria-hidden="true">
          <img className="hero-film__poster" src={posterSrc} alt="" fetchPriority="high" />
          {!reducedMotion && (
            <video
              ref={videoRef}
              className={"hero-film__video" + (videoPlaying && !videoFailed ? " is-playing" : "") + (videoFailed ? " is-failed" : "")}
              src={videoSrc}
              poster={posterSrc}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              onError={() => {
                setVideoPlaying(false);
                setVideoFailed(true);
              }}
            />
          )}
        </div>
        <div className="hero-film__caption">
          <div className="hero-film__copy">
            <p className="hero-film__intro">{t("hero.videoIntro")}</p>
            <h1 id="hero-video-title">
              <Trans i18nKey="hero.videoTitle" components={{ accent: <span className="hero-film__accent" /> }} />
            </h1>
          </div>
        </div>
      </div>
    </section>
  );
}

function SectionHeading({ eyebrow, title, description, light = false }: { eyebrow: string; title: React.ReactNode; description: React.ReactNode; light?: boolean }) {
  return (
    <div className={`section-heading ${light ? "section-heading--light" : ""}`}>
      <p className="home-section-label">{eyebrow}</p>
      {title ? <h2>{title}</h2> : null}
      <p className="home-section-description">{description}</p>
    </div>
  );
}
function ScrollProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const updateProgress = () => {
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;

      const currentProgress =
        maxScroll > 0 ? window.scrollY / maxScroll : 0;

      setProgress(Math.max(0, Math.min(1, currentProgress)));
    };

    updateProgress();

    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);

    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  return (
    <div className="floating-progress" aria-hidden="true">
      <span style={{ top: `${progress * 72}%` }} />
    </div>
  );
}
function StrategicGoals() {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";

const goals = [
  "الصحة الرقمية والرعاية الصحية في ضوء الرؤية",
  "الخصخصة والاستدامة في القطاع الصحي",
  "الصحة النفسية في استراتيجية التحول",
  "تحسين جودة الحياة من خلال الخدمات الصحية",
  "تمكين الكوادر الوطنية الصحية",
  "تعزيز ثقافة الوقاية والأوبئة الصحية",
  "البحث والابتكار لدعم التحول الصحي",
];


  return (
    <section
      id="strategic-goals"
      className="strategic-goals-section"
      dir={isEnglish ? "ltr" : "rtl"}
      lang={isEnglish ? "en" : "ar"}
    >
      <div className="container">
        <h2 className="strategic-goals-title" data-reveal="pending" data-reveal-progress={0.03}>
  {isEnglish ? <>{t("strategicObjectives.headingLead")} <span>{t("strategicObjectives.headingAccent")}</span></> : <>الأهداف <span>الاستراتيجية</span></>}
</h2>

        <div className="strategic-goals-grid">
          {goals.map((goal, index) => (
            <div
              className="strategic-goal"
              key={goal}
              data-reveal="pending"
              data-reveal-progress={0.08 + index * 0.05}
            >

              <picture>
                <source media="(max-width: 760px)" srcSet={`${homeMedia}mobile-objective-icon.png`} />
                <img src={`${homeMedia}desktop-objective-icon.png`} width="58" height="64" alt="" loading="lazy" />
              </picture>

                <p>{isEnglish ? t(`strategicObjectives.items.${index + 1}`, { defaultValue: goal }) : goal}</p>
            </div>
          ))}
      </div>
    </div>
  </section>
);
}

function About({ content }: { content: HomeContent }) {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  // CMS copy may contain Arabic vowel marks, elongation, bidi controls, or
  // split a word between the two decorative lines. Normalize only for matching.
  const normalizeSlogan = (value: string) => value.normalize("NFKC")
    .replace(/[\s\u0640\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/[أإآٱ]/g, "ا");
  const isHealthSlogan = normalizeSlogan(content.about.titleLine1 + content.about.titleLine2)
    === normalizeSlogan("نبحث لصحة الإنسان");
  // Keep CMS values intact; English copy is a presentation-only translation.
  const about = isEnglish ? {
    ...content.about,
    eyebrow: t("identity.heading", { defaultValue: content.about.eyebrow }),
    titleLine1: isHealthSlogan ? t("identity.sloganLead") : content.about.titleLine1 === fallbackHomeContent.about.titleLine1 ? t("identity.titleLine1", { defaultValue: content.about.titleLine1 }) : content.about.titleLine1,
    titleLine2: isHealthSlogan ? t("identity.sloganAccent") : content.about.titleLine2 === fallbackHomeContent.about.titleLine2 ? t("identity.titleLine2", { defaultValue: content.about.titleLine2 }) : content.about.titleLine2,
    description: t("identity.description", { defaultValue: content.about.description }),
    visionLabel: t("identity.visionLabel", { defaultValue: content.about.visionLabel }),
    visionTitle: t("identity.visionDescription", { defaultValue: content.about.visionTitle }),
    visionText: "",
    missionLabel: t("identity.missionLabel", { defaultValue: content.about.missionLabel }),
    missionTitle: t("identity.missionDescription", { defaultValue: content.about.missionTitle }),
    missionText: "",
  } : content.about;
  return (
    <section id="about" className="home-identity" dir={isEnglish ? "ltr" : "rtl"} lang={isEnglish ? "en" : "ar"}>
      <div className="container home-identity__layout">
        <Reveal>
          <div className="section-heading">
            <h2>{about.eyebrow === fallbackHomeContent.about.eyebrow ? t("homepage.identity") : about.eyebrow}</h2>
            {(about.titleLine1.trim() || about.titleLine2.trim()) && (
              <p className="home-identity__slogan">{[about.titleLine1.trim(), about.titleLine2.trim()].filter(Boolean).join(" ")}</p>
            )}
            <p className="home-section-description">{about.description}</p>
          </div>
        </Reveal>
        <div className="home-identity__cards">
          <Reveal className="home-identity__card">
            <h3>{about.visionLabel}</h3>
            <p>{[about.visionTitle, about.visionText].filter(Boolean).join(" ")}</p>
          </Reveal>
          <Reveal className="home-identity__card home-identity__card--mission">
            <h3>{about.missionLabel}</h3>
            <p>{[about.missionTitle, about.missionText].filter(Boolean).join(" ")}</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function AccompanyingExhibition() {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  return (
    <section
      id="accompanying-exhibition"
      className="home-exhibition"
      dir={isEnglish ? "ltr" : "rtl"}
      lang={isEnglish ? "en" : "ar"}
    >
      <div className="container">
        <Reveal className="exhibition-content">
          <div className="exhibition-heading">
            <h2>{isEnglish ? t("exhibition.title") : "المعرض المصاحب"}</h2>
          </div>

          <div className="exhibition-intro">
            <p>
              {isEnglish ? <Trans i18nKey="exhibition.intro" components={{ edition: <span className="exhibition-highlight" /> }} /> : <>

يتضمن معرض مؤتمر التخصصات الصحية{" "}
<span className="exhibition-highlight">الحادي عشر</span>{" "}
              أركانًا متعددة تسلط الضوء على أحدث التطورات
              وتطبيقات الذكاء الاصطناعي والتقنيات الحديثة
              في المجال الصحي. مجموعة من اللقاءات تهدف إلى
              تعزيز التفاعل المباشر بين المشاركين والخبراء،
              واستعراض كيف يسهم الذكاء الاصطناعي وتقنيات
              المستقبل في إعادة تشكيل الممارسة الصحية
              والارتقاء بها.
              </>}
            </p>
          </div>

          <p className="exhibition-details">
            {isEnglish ? t("exhibition.details") : <>
            من خلال هذه اللقاءات، يحصل المشاركون على فرصة
            مميزة لتبادل الأفكار والنقاشات حول أحدث التطورات
            العلمية والتوجهات المستقبلية للذكاء الاصطناعي.
            كما تسهم هذه الجلسات في توسيع شبكة العلاقات
            المهنية، والاستفادة من خبرات وتجارب المتحدثين،
            مما يثري المعرفة ويساعد في بناء رؤية أعمق
            للتخصصات المختلفة وانتشارها بشكل أوسع عبر
            وسائل التواصل الاجتماعي.
            </>}
          </p>
        </Reveal>
      </div>
    </section>
  );
}

const trackPhotos: Record<string, string> = {
  "scientific-program": "track-1",
  "posters-research": "track-2",
  "scientific-debates": "track-3",
  "research-opportunities": "track-4",
  "clinical-skills": "track-5",
  "3mt": "track-6",
  "visual-research": "track-7",
  "research-review": "track-8",
};

function Pathways({ content }: { content: HomeContent }) {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const [, navigate] = useLocation();
  const [touchedCard, setTouchedCard] = useState<number | null>(null);
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (navigationTimer.current !== null) clearTimeout(navigationTimer.current);
  }, []);

  return (
    <section id="pathways" className="home-tracks" dir={isEnglish ? "ltr" : "rtl"}>
      <div className="container">
        <div className="home-tracks__intro">
          <Reveal>
            <SectionHeading
              eyebrow={isEnglish ? t("pathwaysIntro.label") : content.pathways.eyebrow}
              title={<>{isEnglish ? t("pathwaysIntro.titleLead") : content.pathways.titleLine1}<br /><span>{isEnglish ? t("pathwaysIntro.titleAccent") : content.pathways.titleLine2}</span></>}
              description={isEnglish ? t("pathwaysIntro.description") : content.pathways.description}
              light
            />
          </Reveal>
          <PathwaysStats />
        </div>

        <div className="pathway-grid home-track-grid">
          {content.pathways.cards.map((card, index) => {
            const number = card.eyebrow.trim();
            const translationKey = number === "07" ? "visual-research" : number === "08" ? "research-review" : card.slug;
            const title = isEnglish ? t("pathwayNames." + translationKey, { defaultValue: card.title }) : card.title;
            const description = isEnglish ? t("pathwayDescriptions." + translationKey, { defaultValue: card.text }) : card.text;
            const image = getMediaUrl(card.image);
            const stockImage = fallbackHomeContent.pathways.cards.find(item => item.slug === card.slug)?.image;
            const useFigmaPhoto = !image || image === getMediaUrl(stockImage);

            return (
              <Reveal
                key={card.eyebrow}
                delay={index * 65}
                className={"pathway-card home-track-card pathway-card--" + card.tone + " hpc-route-" + number + (touchedCard === index ? " mobile-touched" : "")}
              >
                <Link
                  href={card.link_url}
                  className="home-track-card__link"
                  aria-label={title + " · " + t("homepage.trackDetails")}
                  onClickCapture={event => {
                    const touch = "pointerType" in event.nativeEvent && event.nativeEvent.pointerType === "touch";
                    if ((!touch && !window.matchMedia("(hover: none) and (pointer: coarse)").matches) || event.detail === 0 ||
                      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;

                    event.preventDefault();
                    event.stopPropagation();
                    if (navigationTimer.current !== null) clearTimeout(navigationTimer.current);
                    setTouchedCard(index);
                    navigationTimer.current = setTimeout(() => {
                      navigationTimer.current = null;
                      navigate(card.link_url);
                    }, 550);
                  }}
                >
                  <div className="pathway-image-wrap">
                    <HomePhoto asset={useFigmaPhoto ? trackPhotos[translationKey] : undefined} src={image} />
                    <span className="pathway-index">{card.eyebrow}</span>
                  </div>
                  <div className="home-track-card__body">
                    <h3>{title}</h3>
                    <p>{description}</p>
                    <span className="home-track-card__details">
                      {t("homepage.trackDetails")}
                      <span className="home-track-card__details-arrow" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const administrativeTowerPhoto = `${import.meta.env.BASE_URL}images/tower-card-new.webp`;
const venuePhotos: Record<string, string> = {
  "postgraduate-studies": "venue-2",
  "clinical-simulation-center": "venue-3",
};

function Resources({ content }: { content: HomeContent }) {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const cards = content === fallbackHomeContent
    ? content.resources.cards.filter(card => card.slug !== "nearby-facilities" && card.slug !== "parking")
    : content.resources.cards;
  const [tappedCard, setTappedCard] = useState<string | null>(null);
  const [, navigate] = useLocation();
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (navigationTimer.current !== null) clearTimeout(navigationTimer.current);
  }, []);

  return (
    <section id="resources" className="home-venue" dir={isEnglish ? "ltr" : "rtl"}>
      <div className="container">
        <Reveal>
          <SectionHeading
            eyebrow={isEnglish ? t("navigation.venue") : content.resources.eyebrow}
            title={<>{isEnglish ? t("venueGuide.home.titleLead") : content.resources.titleLine1}<br /><span>{isEnglish ? t("venueGuide.home.titleAccent") : content.resources.titleLine2}</span></>}
            description={isEnglish ? t("venueGuide.home.description") : content.resources.description}
          />
        </Reveal>
        <div className="home-venue__grid">
          {cards.map((location, index) => {
            const isTower = location.slug === "administrative-tower";
            const isPhotoTap = location.slug === "postgraduate-studies" || location.slug === "clinical-simulation-center";
            const title = isEnglish ? t("venueGuide.venues." + location.slug + ".title", { defaultValue: location.title }) : location.title;
            const stockImage = getMediaUrl(locations.find(item => item.slug === location.slug)?.image);
            const image = getMediaUrl(
              location.image?.includes("supabase.com/dashboard/")
                ? "/images/" + location.image.split("website").pop()?.replace(/^\/+/, "")
                : location.image
            );
            const useDesignPhoto = !image || image === stockImage;
            const useOriginalTowerPhoto = isTower && (
              useDesignPhoto || image.split(/[?#]/, 1)[0].endsWith("administrative-tower_9516cac1.png")
            );
            const useNearbyIllustration = useDesignPhoto && location.slug === "nearby-facilities";
            const responsivePhoto = useDesignPhoto ? venuePhotos[location.slug] : undefined;

            return (
              <Reveal key={location.slug} delay={index * 200} className="home-venue-card">
                <Link
                  href={location.link_url}
                  className={"home-venue-card__link" + (tappedCard === location.slug ? " is-tapped" : "")}
                  aria-label={t("venueGuide.explore", { title })}
                  onClick={event => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0 || event.detail === 0) return;
                    const touch = "pointerType" in event.nativeEvent && event.nativeEvent.pointerType === "touch";
                    if (!touch && !window.matchMedia("(hover: none)").matches && !isTower) return;

                    event.preventDefault();
                    if (navigationTimer.current !== null) clearTimeout(navigationTimer.current);
                    if (isTower || isPhotoTap) setTappedCard(location.slug);
                    navigationTimer.current = setTimeout(() => {
                      navigationTimer.current = null;
                      navigate(location.link_url);
                    }, isPhotoTap ? 850 : 450);
                  }}
                >
                  <div className="home-venue-card__photo" data-crop-mobile={responsivePhoto ? "" : undefined}>
                    {useNearbyIllustration ? (
                      <picture>
                        <source media="(max-width: 760px)" srcSet={homeMedia + "mobile-venue-community.svg"} />
                        <img src={homeMedia + "desktop-venue-community.svg"} alt="" loading="lazy" />
                      </picture>
                    ) : (
                      <HomePhoto
                        asset={responsivePhoto}
                        src={useOriginalTowerPhoto
                          ? administrativeTowerPhoto
                          : image || stockImage || import.meta.env.BASE_URL + "images/nearby-map_c38385fb.png"}
                        fallback={isTower ? administrativeTowerPhoto : stockImage}
                      />
                    )}
                  </div>
                  <div className="home-venue-card__body">
                    <h3>{title}</h3>
                    <img src={homeMedia + "desktop-venue-arrow.svg"} alt="" />
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

type HomeLoad = { status: "loading" } | PublishedHomeLoad;

const revealSelector = ".home-reveal[data-reveal], .pathways-history-stats[data-reveal], [data-reveal-progress]";

function getRevealBounds(element: HTMLElement) {
  const rect = element.getBoundingClientRect();

  const styles = getComputedStyle(element);
  let offset = parseFloat(styles.translate?.split(/\s+/)[1] ?? "0") || 0;
  if (styles.translate === undefined && element.matches(".home-reveal, [data-reveal-progress]")) {
    const transform = styles.transform;
    const index = transform.startsWith("matrix3d(") ? 13 : 5;
    offset = parseFloat(transform.slice(transform.indexOf("(") + 1).split(",")[index]) || 0;
  }

  return {
    top: rect.top - offset,
    bottom: rect.bottom - offset,
    height: rect.height,
  };
}

function getRevealOverlap({ top, bottom }: { top: number; bottom: number }, viewportTop: number, viewportBottom: number) {
  return Math.min(viewportBottom, bottom) - Math.max(viewportTop, top);
}

export default function Home({ returning = false }: { returning?: boolean }) {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const publishedShell = usePublicShell();
  const mainRef = useRef<HTMLElement>(null);
  const scheduleRevealUpdate = useRef<(() => void) | null>(null);
  const updateRevealTargets = useRef<(() => void) | null>(null);
  const restoredReveals = useRef(new WeakSet<HTMLElement>());
  const animateSectionEntry = useRef(false);

  const activateSectionReveals = useRef<(() => void) | null>(null);
  const pendingHeaderEntrance = useRef<HTMLElement | null>(null);
  const syncHeaderEntrance = useRef<(() => void) | null>(null);
  
const [navigation] = useState<HomeNavigation>(() => {
  const initial = readHomeNavigation();

  const navigationEntry = performance.getEntriesByType(
    "navigation"
  )[0] as PerformanceNavigationTiming | undefined;

  const reloadOnPathways =
    !returning &&
    navigationEntry?.type === "reload" &&
    initial.hash === "#pathways";

  if (reloadOnPathways) {
    return {
      hash: "#pathways",
      intent: "section",
      headerEntrance: false,
    };
  }

  return initial;
});

  const pendingNavigation = useRef<HomeNavigation | null>(navigation);
  const [prepared] = useState(() => navigation.intent ? readPreparedHome() : undefined);
  const shell = publishedShell ?? prepared?.shell ?? null;
  

const [cached] = useState(() => {
  const internal = returning || Boolean(navigation.intent);

  if (!supabase) return;

  const snapshot = readHomeSnapshot();
  if (!snapshot) return;

  return {
    content: snapshot.content,
    shell:
      internal && publishedShell && !publishedShell.failed
        ? publishedShell
        : snapshot.shell,
    internal: true,
  };
});

  const [load, setLoad] = useState<HomeLoad>(() => prepared?.load ?? (supabase
    ? { status: "loading" }
    : { status: "success", content: fallbackHomeContent }));
  const resolved = shell && load.status !== "loading";
  // A return stays on one layout. Revalidation below prepares the snapshot for the next visit.
  const usingCache = cached && (cached.internal || (load.status !== "empty" && (!resolved || load.status === "error" || shell?.failed)));
  const content = usingCache ? cached.content : resolved
    ? load.status === "success" ? load.content : fallbackHomeContent
    : null;
  const displayShell = usingCache ? cached.shell : resolved ? shell : null;
  const ready = Boolean(content);
  const cmsError = resolved && (load.status === "error" || shell?.failed);
  const cmsEmpty = resolved && load.status === "empty";
  const cmsMessage = cached?.internal ? undefined
    : cmsEmpty ? "common.homeEmpty"
    : !cmsError ? undefined
    : usingCache ? "common.homeCached"
    : load.status === "success" ? "common.homeShellError"
    : "common.homeError";

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    let entry: string;
    let saveTimer: number | undefined;
    let lastScrollY = window.scrollY;
    let lastHash = window.location.hash;
    const headerElement = main.querySelector(".site-header");
let returnFrame1 = 0;
let returnFrame2 = 0;

    const writePosition = (y: number, hash: string) => {
      const currentY = window.scrollY;
      const headerHeight = headerElement?.getBoundingClientRect().height ?? 0;
      const line = (headerHeight + window.innerHeight) / 2;
      const scrollDelta = y - currentY;
      const position: HomeScrollPosition = { entry, offset: 0, y, hash };
      for (const section of Array.from(main.querySelectorAll<HTMLElement>(":scope > section[id]"))) {
        const rect = section.getBoundingClientRect();
        if (rect.top > line + scrollDelta || rect.bottom <= line + scrollDelta) continue;
        position.sectionId = section.id;
        position.offset = scrollDelta - rect.top;
        break;
      }
      saveHomeScrollPosition(position);
    };

    const save = () => {
      if (!ready || pendingNavigation.current || history.state?.hpcHomeEntry !== entry) return;
      window.clearTimeout(saveTimer);
      saveTimer = undefined;
      lastScrollY = window.scrollY;
      lastHash = window.location.hash;
      writePosition(lastScrollY, lastHash);
    };

    const applyNavigation = () => {
      const target = pendingNavigation.current;
      
if (
  target &&
  !ready &&
  (
    target.headerEntrance ||
    (target.scroll?.y ?? 0) > 0 ||
    (target.hash && target.hash !== "#hero")
  )
) {
  return;
}


      const savedEntry = target?.intent ? undefined : history.state?.hpcHomeEntry;
      entry = savedEntry ?? crypto.randomUUID?.() ?? String(Date.now());
      // The boot script defers the native fragment until the CMS sections exist.
      if (history.state?.hpcHomeEntry !== entry || target?.intent || history.state?.hpcPendingHomeHash) {
        const { hpcPendingHomeHash, hpcHomeIntent, hpcHeaderEntrance, ...state } = history.state ?? {};
        const hash = target?.hash ?? window.location.hash;
        replaceHistoryState({ ...state, hpcHomeEntry: entry }, location.pathname + location.search + hash);
      }

      if (target) {
        const saved = target.scroll;
        let top = saved?.y ?? 0;
        const header = main.querySelector(".site-header");
        const savedSection = saved?.sectionId ? document.getElementById(saved.sectionId) : null;
        const section = !saved && target.hash && target.hash !== "#hero"
          ? document.getElementById(target.hash.slice(1))
          : null;

        if (savedSection && saved && saved.y > 0 && Number.isFinite(saved.offset)) {
          top = window.scrollY + savedSection.getBoundingClientRect().top + saved.offset;
        } else if (section) {
          const headerHeight = header?.getBoundingClientRect().height ?? 0;
          top = window.scrollY + section.getBoundingClientRect().top - headerHeight;
        }

        

const isSectionRefresh =
  target === navigation &&
  ["#pathways", "#about", "#resources"].includes(target.hash) &&
  (
    performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined
  )?.type === "reload";

const smoothArrival =
  (returning || isSectionRefresh) &&
  (target.intent === "section" || isSectionRefresh) &&
  section !== null &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;


if (smoothArrival) {
  const sectionId = section.id;

  // Start at the homepage Hero without reloading the document.
  if (window.scrollY !== 0) scrollInstantly(0);

  // Allow Home to paint before starting the smooth scroll.
  returnFrame1 = requestAnimationFrame(() => {
    returnFrame2 = requestAnimationFrame(() => {
      const destination = document.getElementById(sectionId);
      if (!destination) return;

      const headerHeight =
        main.querySelector(".site-header")
          ?.getBoundingClientRect().height ?? 0;

      const destinationTop =
        window.scrollY +
        destination.getBoundingClientRect().top -
        headerHeight;

      scrollToSection(Math.max(0, destinationTop));
    });
  });

} else if (
  Math.abs(window.scrollY - Math.max(0, top)) > 0.5
) {
  scrollInstantly(Math.max(0, top));
}

        const entrance = target.headerEntrance && ready
          ? section ?? (target.intent === "top" ? main.querySelector<HTMLElement>("#hero") : null)
          : null;
        pendingHeaderEntrance.current = entrance;
        
animateSectionEntry.current =
  target.intent === "section" && !entrance;
        syncHeaderEntrance.current?.();

        
if (animateSectionEntry.current) {
  const activate = activateSectionReveals.current;
  if (section && activate) {
    const elements =
  section.querySelectorAll<HTMLElement>(revealSelector);

            elements.forEach(element => {
              restoredReveals.current.delete(element);
              element.dataset.reveal = "pending";
            });
            // A quick return can find the previous exit still fading out.
            // Start the entrance from the painted pending state.
            elements.forEach(element => {
              const stats = element.classList.contains("pathways-history-stats");
              const properties = stats ? ["opacity", "transform"] : ["opacity", "translate", "transform", "filter"];
              element.getAnimations?.({ subtree: stats }).forEach(animation => {
                if ("transitionProperty" in animation && properties.includes(String(animation.transitionProperty))) {
                  finishAnimation(animation);
                }
              });
            });
            activate();
          }
        } else if (!entrance && window.scrollY > 0) {
          const viewportTop = header?.getBoundingClientRect().bottom ?? 0;
          const viewportBottom = window.innerHeight;

          main.querySelectorAll<HTMLElement>(revealSelector).forEach(element => {
            if (
              getRevealOverlap(
                getRevealBounds(element),
                viewportTop,
                viewportBottom
              ) > 0
            ) {
              restoredReveals.current.add(element);
              element.dataset.reveal = "instant";
            }
          });

          scheduleRevealUpdate.current?.();
        }

        pendingNavigation.current = null;
      }
      save();
    };

 
let lastHeaderHash: string | null = null;
let dedupeFrame = 0;

const handleHistory = (event: Event) => {
  const onHome = location.pathname.replace(/\/+$/, "") === import.meta.env.BASE_URL.replace(/\/+$/, "");
  // Native Back/Forward can leave the current entry before scrolling settles.
  if (event.type === "popstate" && saveTimer !== undefined && (!onHome || history.state?.hpcHomeEntry !== entry)) {
    window.clearTimeout(saveTimer);
    saveTimer = undefined;
    writePosition(lastScrollY, lastHash);
  }
  if (!onHome) return;

  if (event.type === "hpc:home-navigation") {
    const detail = (event as CustomEvent<HomeNavigation>).detail;
    const requested = detail?.intent
      ? detail
      : readHomeNavigation();

    if (!requested.intent || lastHeaderHash === requested.hash) {
      return;
    }

    lastHeaderHash = requested.hash;

    dedupeFrame = requestAnimationFrame(() => {
      lastHeaderHash = null;
      dedupeFrame = 0;
    });

    pendingNavigation.current = requested;
  } else {
    pendingNavigation.current = readHomeNavigation();
  }

  applyNavigation();
};

const scheduleSave = () => {
  if (!ready || pendingNavigation.current || history.state?.hpcHomeEntry !== entry) return;
  lastScrollY = window.scrollY;
  lastHash = window.location.hash;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(save, 150);
};


    applyNavigation();
    window.addEventListener("hpc:home-navigation", handleHistory);
    window.addEventListener("hpc:save-home-position", save);
    window.addEventListener("popstate", handleHistory, true);
    window.addEventListener("scroll", scheduleSave, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      window.clearTimeout(saveTimer);
      cancelAnimationFrame(dedupeFrame);
      cancelAnimationFrame(returnFrame1);
cancelAnimationFrame(returnFrame2);
      window.removeEventListener("hpc:home-navigation", handleHistory);
      window.removeEventListener("hpc:save-home-position", save);
      window.removeEventListener("popstate", handleHistory, true);
      window.removeEventListener("scroll", scheduleSave);
      window.removeEventListener("pagehide", save);
    };
  }, [ready]);

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main || !ready) return;

    const header = main.querySelector(".site-header");
    let targets = new Set<HTMLElement>();
    let goals: HTMLElement | null = null;
    let stats: Element | null = null;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const targetBounds = new Map<HTMLElement, ReturnType<typeof getRevealBounds>>();
    const revealChanges = new Map<HTMLElement, string>();
    const watchedLayout = new Set<Element>();
    let layoutDirty = true;
    let headerBottom = 0;
    let statsBottomInset = 0;
    let goalsBounds: { top: number; height: number } | undefined;

    const positioned = restoredReveals.current;

    let frame = 0;
    let firstPaintFrame = 0;
    let activationFrame = 0;

    let allowRevealUpdate = true;
    const headerAnimations = new Map<HTMLElement, Animation>();

    const stopHeaderAnimation = (element: HTMLElement, animation: Animation) => {
      animation.onfinish = null;
      animation.cancel();
      headerAnimations.delete(element);
      delete element.dataset.headerEntrance;
    };
    const stopHeaderAnimations = () => {
      headerAnimations.forEach((animation, element) => stopHeaderAnimation(element, animation));
    };
    
const playHeaderAnimation = (element: HTMLElement) => {
  const isHero = element.classList.contains("hero-film__copy");

  
const animation = animateElement(element,
  isHero
    ? [
        {
          opacity: 0.15,
          ...verticalTranslation(32),
          filter: "blur(4px)",
        },
        {
          opacity: 1,
          ...verticalTranslation(0),
          filter: "blur(0px)",
        },
      ]
    : [
        {
          opacity: 0.78,
          ...verticalTranslation(16),
        },
        {
          opacity: 1,
          ...verticalTranslation(0),
        },
      ],
  {
    duration: isHero ? 900 : 400,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    fill: "both",
  }
);

  if (!animation) {
    delete element.dataset.headerEntrance;
    return;
  }

  headerAnimations.set(element, animation);

  animation.onfinish = () => {
    stopHeaderAnimation(element, animation);
  };
};


    const measureLayout = (scrollY: number) => {
      headerBottom = header?.getBoundingClientRect().bottom ?? 0;
      statsBottomInset = document.documentElement.clientWidth * 0.05;
      const rect = goals?.getBoundingClientRect();
      goalsBounds = rect ? { top: rect.top + scrollY, height: rect.height } : undefined;
      targetBounds.clear();
      targets.forEach(target => {
        const bounds = getRevealBounds(target);
        targetBounds.set(target, { ...bounds, top: bounds.top + scrollY, bottom: bounds.bottom + scrollY });
      });
      layoutDirty = false;
    };

    const update = () => {
      frame = 0;

      // Let the browser paint the pending state first.
      // Otherwise the elements may appear without transition.
      if (!allowRevealUpdate) return;

      const section = pendingHeaderEntrance.current;
      pendingHeaderEntrance.current = null;
      if (reducedMotion.matches) stopHeaderAnimations();
      const entrance = section && !reducedMotion.matches && typeof section.animate === "function" ? section : null;
      const intro = entrance?.querySelector<HTMLElement>(".hero-film__copy")
        ?? entrance?.querySelector<HTMLElement>(".home-reveal > .section-heading")?.parentElement;
      const scrollY = window.scrollY;
      if (!reducedMotion.matches && (layoutDirty || !resizeObserver)) measureLayout(scrollY);
      const viewportHeight = window.innerHeight;
      const viewportTop = scrollY + headerBottom;
      const viewportBottom = scrollY + viewportHeight;
      // Preserve the statistics observer's 5% bottom margin, which was relative to root width.
      const statsBottom = viewportBottom - statsBottomInset;
      const goalsProgress = goalsBounds ? (viewportBottom - goalsBounds.top) / (viewportHeight + goalsBounds.height) : 0;
      const getRevealState = (element: HTMLElement) => {
        if (reducedMotion.matches) return "instant";
        const trigger = element.dataset.revealProgress;
        const bounds = targetBounds.get(element);
        if (!bounds) return "pending";
        const bottom = element === stats ? statsBottom : viewportBottom;
        const entering = element.dataset.reveal === "pending";
        const minimumOverlap = entering ? Math.min(24, bounds.height * 0.16) : 0;
        // A card hidden behind the header has left the visible viewport. Measure its layout
        // bounds on exit so its own transition cannot bring it back into view.
        const visible = trigger !== undefined
          ? goalsProgress >= Number(trigger)
          : getRevealOverlap(bounds, viewportTop, bottom) > minimumOverlap
            && (!entering || element === intro || element.getBoundingClientRect().top < bottom - scrollY);

        // Release restored visibility when the element leaves the viewport.
        if (entrance?.contains(element)) positioned.delete(element);
        if (positioned.has(element)) {
          const stillOnScreen =
            getRevealOverlap(
              bounds,
              viewportTop,
              viewportBottom
            ) > 0;

          if (stillOnScreen) {
            return "instant";
          }

          positioned.delete(element);
          return "pending";
        }

        return visible ? "revealed" : "pending";

      };
      const shouldAnimate = (element: HTMLElement) =>
        element === intro || (element === stats && entrance?.contains(element));
      // Finish all geometry reads before starting or updating transitions.
      revealChanges.clear();
      targets.forEach(element => {
        const state = getRevealState(element);
        if (element.dataset.reveal !== state || headerAnimations.has(element) || shouldAnimate(element)) {
          revealChanges.set(element, state);
        }
      });
      revealChanges.forEach((state, element) => {
        const animate = state === "revealed" && shouldAnimate(element);
        const active = headerAnimations.get(element);
        if (active && state !== "revealed") stopHeaderAnimation(element, active);
        if (animate) element.dataset.headerEntrance = "";
        if (element.dataset.reveal !== state) element.dataset.reveal = state;
        if (animate) playHeaderAnimation(element);
      });
      if (intro && entrance?.id === "hero") {
        // A fresh Home mount also starts the Hero copy's own entrance.
        // Settle that copy before animating it for this header click.
        intro.getAnimations?.({ subtree: true }).forEach(animation => {
          if ("animationName" in animation && animation.animationName === "hero-copy-enter") finishAnimation(animation);
        });
        intro.dataset.headerEntrance = "";
        playHeaderAnimation(intro);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const invalidateLayout = () => {
      layoutDirty = true;
      schedule();
    };

    scheduleRevealUpdate.current = schedule;

    const syncEntrance = () => {
      stopHeaderAnimations();
      if (!pendingHeaderEntrance.current) return;
      cancelAnimationFrame(firstPaintFrame);
      cancelAnimationFrame(activationFrame);
      cancelAnimationFrame(frame);
      allowRevealUpdate = true;
      update();
    };
    syncHeaderEntrance.current = syncEntrance;

    const activateAfterPaint = () => {
      allowRevealUpdate = false;
      cancelAnimationFrame(firstPaintFrame);
      cancelAnimationFrame(activationFrame);
      firstPaintFrame = requestAnimationFrame(() => {
        activationFrame = requestAnimationFrame(() => {
          allowRevealUpdate = true;
          animateSectionEntry.current = false;
          schedule();
        });
      });
    };
    activateSectionReveals.current = activateAfterPaint;
    if (animateSectionEntry.current) activateAfterPaint();

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", invalidateLayout);
    const unsubscribeRevealMotion = subscribeMediaQuery(
  reducedMotion,
  schedule
);
    const revealObserver = createIntersectionObserver(schedule, { threshold: 0.16 });
    const resizeObserver = createResizeObserver(invalidateLayout);
    resizeObserver?.observe(main);
    if (header) resizeObserver?.observe(header);
    document.fonts?.addEventListener?.("loadingdone", invalidateLayout);
    updateRevealTargets.current = () => {
      const next = new Set(main.querySelectorAll<HTMLElement>(revealSelector));
      targets.forEach(element => {
        if (!next.has(element) && element.dataset.revealProgress === undefined) revealObserver?.unobserve(element);
      });
      next.forEach(element => {
        if (!targets.has(element) && element.dataset.revealProgress === undefined) revealObserver?.observe(element);
      });
      targets = next;
      goals = main.querySelector<HTMLElement>("#strategic-goals");
      stats = main.querySelector(".pathways-history-stats[data-reveal]");
      const layout = new Set<Element>(Array.from(main.querySelectorAll(":scope > section")));
      targets.forEach(element => layout.add(element));
      watchedLayout.forEach(element => {
        if (layout.has(element)) return;
        resizeObserver?.unobserve(element);
        watchedLayout.delete(element);
      });
      layout.forEach(element => {
        if (watchedLayout.has(element)) return;
        resizeObserver?.observe(element);
        watchedLayout.add(element);
      });
      layoutDirty = true;
      if (pendingHeaderEntrance.current) syncEntrance();
      else schedule();
    };

    return () => {
      scheduleRevealUpdate.current = null;
      updateRevealTargets.current = null;
      activateSectionReveals.current = null;
      syncHeaderEntrance.current = null;
      stopHeaderAnimations();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(firstPaintFrame);
      cancelAnimationFrame(activationFrame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", invalidateLayout);
      document.fonts?.removeEventListener?.("loadingdone", invalidateLayout);
      unsubscribeRevealMotion();
      revealObserver?.disconnect();
      resizeObserver?.disconnect();
    };
  }, [ready]);

  useLayoutEffect(() => {
    updateRevealTargets.current?.();
  }, [content]);

  useLayoutEffect(() => {
    if (!supabase || !resolved) return;
    if (load.status === "success" && shell && !shell.failed) {
      saveHomeSnapshot({ content: load.content, shell });
    } else if (load.status === "empty") {
      saveHomeSnapshot();
    }
  }, [load, resolved, shell]);

  useEffect(() => {
    if (!supabase || prepared) return;
    const controller = new AbortController();
    void loadPublishedHome(controller.signal).then(result => {
      if (!controller.signal.aborted) setLoad(result);
    });

    return () => controller.abort();
  }, [prepared]);

  useLayoutEffect(() => {
  if (ready) {
    document.documentElement.removeAttribute("data-home-boot");
  }
}, [ready]);

if (!ready) {
  return null;
}
  
  return (
    <PublicShellSnapshotProvider value={displayShell}>
      <main
        ref={mainRef}
        className="home-page"
        dir={isEnglish ? "ltr" : "rtl"}
        aria-busy={!ready || undefined}
      >
        <SiteHeader contentReady={ready} homepage />
        {content?.visibility.hero && <Hero />}
        {content && (
          <>
            {content.visibility.about && <About content={content} />}
            {content.visibility.about && <StrategicGoals />}
            <AccompanyingExhibition />
            {content.visibility.pathways && <Pathways content={content} />}
            {content.visibility.resources && <Resources content={content} />}
          </>
        )}
        {cmsMessage && <p className="container home-cms-status" role="status">{t(cmsMessage)}</p>}
      </main>
      {content && <SiteFooter homepage originalLogo />}
    </PublicShellSnapshotProvider>
  );
}
