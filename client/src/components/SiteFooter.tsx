import { type ReactNode, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { createResizeObserver } from "@/lib/browserCompat";
import { defaultShell } from "@/lib/siteShell";
import { usePublicShell } from "@/contexts/PublicShellContext";
import { translatePublicCopy } from "@/lib/publicCopy";

function FooterBrand({
  english,
  children,
}: {
  english: boolean;
  children: ReactNode;
}) {
  return english ? (
    <div className="footer-brand">{children}</div>
  ) : (
    <>{children}</>
  );
}

function FooterCredits() {
  const { t } = useTranslation();
  const creditsRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const credits = creditsRef.current;
    const footer = credits?.closest(".home-footer");
    const socials = footer?.querySelector(".home-footer__socials");
    const linkedIn = socials?.querySelector('[data-social-icon="linkedin"]');
    const x = socials?.querySelector('[data-social-icon="x"]');
    if (!credits || !footer || !socials || !linkedIn || !x) return;

    const alignCredits = () => {
      const linkedInBox = linkedIn.getBoundingClientRect();
      const xBox = x.getBoundingClientRect();
      const iconsCenter = (Math.min(linkedInBox.left, xBox.left) + Math.max(linkedInBox.right, xBox.right)) / 2;
      const creditBox = credits.getBoundingClientRect();
      const creditsCenter = creditBox.left + creditBox.width / 2;
      credits.style.setProperty("--footer-credits-shift", `${iconsCenter - creditsCenter}px`);
    };

    alignCredits();
    const observer = createResizeObserver(alignCredits);
    observer?.observe(footer);
    observer?.observe(socials);
    observer?.observe(credits);
    window.addEventListener("resize", alignCredits);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", alignCredits);
      credits.style.removeProperty("--footer-credits-shift");
    };
  });

  return (
    <div className="footer-credits" ref={creditsRef}>
      <span className="footer-credits__text">{t("footer.credits")}</span>
    </div>
  );
}

const conferenceGate = "https://hpcgate.ksau-hs.edu.sa/Home/Index";
const conferenceCommunity = "https://chat.whatsapp.com/HXQhP4QKWGjKSLYh4JxITh";

function leafSocialIcon(href: string) {
  if (/linkedin\.com\//i.test(href)) return "linkedin";
  if (/(?:x|twitter)\.com\//i.test(href)) return "x";
}

export default function SiteFooter({
  homepage = false,
  originalLogo = false,
}: {
  homepage?: boolean;
  originalLogo?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";
  const footerCopy = i18n.getResourceBundle("en", "translation").publicCopy;
  const localize = (source: string, english?: string) =>
    isEnglish ? translatePublicCopy(english?.trim() || source, footerCopy) : source;

  const snapshot = usePublicShell();
  if (!snapshot) return null;

  const { shell, customized } = snapshot;

  if (!customized && !homepage) {
    return (
      <footer
        className={`site-footer${isEnglish ? " site-footer--english" : ""}`}
        dir={isEnglish ? "ltr" : undefined}
      >
        <div className="container footer-inner">
          <FooterBrand english={isEnglish}>
            <a
              href={import.meta.env.BASE_URL}
              className="footer-logo"
              aria-label={t("footer.backHome")}
            >
              <img
                src={`${import.meta.env.BASE_URL}images/hpc-logo_739bab33-optimized.png`}
                alt={t("footer.title")}
              />
            </a>

            {isEnglish ? (
              <div className="shell-footer-copy">
                <span className="footer-fallback-title">{t("footer.title")}</span>
                <p>{t("footer.description")}</p>
              </div>
            ) : (
              <p>{t("footer.description")}</p>
            )}
          </FooterBrand>

          <div className="footer-meta">
            <div className="footer-copyright">
              {!isEnglish && <span>{t("footer.title")}</span>}
              <span>© HPC 2027</span>
            </div>
            <FooterCredits />
          </div>
        </div>
      </footer>
    );
  }

  const footer = shell.footer;

  const links = footer.links
    .filter(item => item.visible)
    .sort((a, b) => a.order - b.order);

  const socials = footer.socials
    .filter(item => item.visible)
    .sort((a, b) => a.order - b.order);
  const linkedInIndex = socials.findIndex(item => leafSocialIcon(item.href) === "linkedin");
  const xIndex = socials.findIndex(item => leafSocialIcon(item.href) === "x");
  if (xIndex !== -1 && linkedInIndex > xIndex) {
    [socials[xIndex], socials[linkedInIndex]] = [socials[linkedInIndex], socials[xIndex]];
  }

  const partners = footer.partners
    .filter(item => item.visible)
    .sort((a, b) => a.order - b.order);

  const title = isEnglish
    ? localize(footer.title === defaultShell.footer.title ? t("footer.title") : footer.title, footer.titleEn)
    : footer.title;

  const description = isEnglish
    ? localize(footer.description === defaultShell.footer.description ? t("footer.description") : footer.description, footer.descriptionEn)
    : footer.description;

  const copyright = localize(footer.copyright, footer.copyrightEn);
  const socialLabels = { x: "X", linkedin: "LinkedIn", instagram: "Instagram", youtube: "YouTube", globe: "Website" };
  const socialLabel = (social: (typeof socials)[number]) =>
    localize(social.label, social.labelEn) || (isEnglish ? socialLabels[social.icon] : "");

  if (homepage) {
    const media = `${import.meta.env.BASE_URL}images/hpc-home/`;
    const logoUrl = originalLogo ? defaultShell.footer.logoUrl : footer.logoUrl || defaultShell.footer.logoUrl;

    return (
      <footer className="home-footer" dir={isEnglish ? "ltr" : "rtl"}>
        <div className="home-footer__inner">
          <div className="home-footer__community">
            <a href={import.meta.env.BASE_URL} className="home-footer__logo" aria-label={t("footer.backHome")}>
              {logoUrl === defaultShell.footer.logoUrl ? (
                <picture>
                  {!originalLogo && <source media="(max-width: 760px)" srcSet={`${media}mobile-footer-logo.png`} />}
                  <img src={originalLogo ? logoUrl : `${media}desktop-footer-logo.png`} width="220" height="220" alt={title} loading="lazy" />
                </picture>
              ) : <img src={logoUrl} width="220" height="220" alt={title} loading="lazy" />}
            </a>
            <h2>{t("homepage.communityHeading")}</h2>
            <div className="home-footer__actions">
              <a className="home-footer__portal" href={conferenceGate} target="_blank" rel="noopener noreferrer">
                {t("homepage.portal")}
                <img src={`${media}desktop-footer-portal-icon.svg`} alt="" />
              </a>
              <a className="home-footer__join" href={conferenceCommunity} target="_blank" rel="noopener noreferrer" aria-label={t("homepage.communityHeading")}>
                {t("homepage.join")}
                <img src={`${media}footer-whatsapp.svg`} alt="" />
              </a>
            </div>
            <p className="home-footer__description">{description}</p>
            {links.length > 0 && (
              <nav className="home-footer__links" aria-label={t("homepage.footerLinks")}>
                {links.map(item => (
                  <a key={`${item.order}-${item.label}`} href={item.href}>
                    {localize(item.label, item.labelEn)}
                  </a>
                ))}
              </nav>
            )}
            {partners.length > 0 && (
              <div className="shell-footer-partners">
                {partners.map(item => (
                  <a key={`${item.order}-${item.name}`} href={item.href || "#"}>
                    <img src={item.imageUrl} alt={localize(item.name, item.nameEn)} />
                  </a>
                ))}
              </div>
            )}
          </div>
          {socials.length > 0 && (
            <nav className="home-footer__socials" dir="ltr" aria-label={t("homepage.follow")}>
              {socials.map(item => {
                const label = socialLabel(item);
                const icon = leafSocialIcon(item.href);

                return (
                  <a key={`${item.order}-${item.label}`} href={item.href} aria-label={label} data-social-icon={icon} target="_blank" rel="noopener noreferrer">
                    {icon ? <img src={`${media}desktop-footer-social-${icon}.svg`} alt="" /> : item.icon}
                  </a>
                );
              })}
            </nav>
          )}
          <div className="home-footer__base">
            <div className="home-footer__copyright"><span>{title}</span> <span>{copyright}</span></div>
            <FooterCredits />
          </div>
        </div>
      </footer>
    );
  }

 const socialLinks = socials.length > 0 && (
  <div className="shell-footer-socials hpc-footer-socials">

    <a
      className="hpc-footer-heading hpc-footer-side-link--right"
      href={conferenceGate}
      target="_blank"
      rel="noopener noreferrer"
    >
      {t("homepage.portal")}
    </a>

    <div className="hpc-footer-follow">

      <span className="hpc-footer-heading">
        {isEnglish ? "Follow Us" : "تابعنا"}
      </span>

      <div className="hpc-footer-social-icons" dir="ltr">
        {socials.map(item => (
          <a
            key={`${item.order}-${item.label}`}
            href={item.href}
            aria-label={socialLabel(item)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {item.icon}
          </a>
        ))}
      </div>

    </div>

    <a
      className="hpc-footer-heading hpc-footer-side-link--left"
      href={conferenceCommunity}
      target="_blank"
      rel="noopener noreferrer"
    >
      {isEnglish
        ? "Join the Conference Community"
        : "أنضم إلى مجتمع المؤتمر"}
    </a>

  </div>
);

  return (
    <footer
      className={`site-footer shell-footer--${footer.background} shell-footer-text--${footer.textColor}${isEnglish ? " site-footer--english" : ""}`}
      dir={isEnglish ? "ltr" : undefined}
    >
      <div className="container footer-inner">
        <FooterBrand english={isEnglish}>
          <a
            href={import.meta.env.BASE_URL}
            className="footer-logo"
            aria-label={t("footer.backHome")}
          >
            <img
              src={footer.logoUrl || defaultShell.footer.logoUrl}
              alt={t("footer.title")}
            />
          </a>

          <div className="shell-footer-copy">
            <b>{title}</b>
            <p>{description}</p>

            {links.length > 0 && (
              <nav aria-label={isEnglish ? "Footer links" : "روابط الفوتر"}>
                {links.map(item => (
                  <a key={`${item.order}-${item.label}`} href={item.href}>
                    {localize(item.label, item.labelEn)}
                  </a>
                ))}
              </nav>
            )}

            {!isEnglish && socialLinks}

            {partners.length > 0 && (
              <div className="shell-footer-partners">
                {partners.map(item => (
                  <a key={`${item.order}-${item.name}`} href={item.href || "#"}>
                    <img
                      src={item.imageUrl}
                      alt={localize(item.name, item.nameEn)}
                    />
                  </a>
                ))}
              </div>
            )}
          </div>
        </FooterBrand>

        {isEnglish && socialLinks}

        <div className="footer-meta">
          <div className="footer-copyright">
            <span>{title}</span>
            <span>{copyright}</span>
          </div>

          <FooterCredits />
        </div>
      </div>
    </footer>
  );
}
