import { useTranslation } from "react-i18next";

export default function TrackRegistrationAction() {
  const { i18n } = useTranslation();
  const isEnglish = i18n.resolvedLanguage === "en";

  return (
    <>
      <a
        className="research-cta__button track-registration-link"
        href="https://hpcgate.ksau-hs.edu.sa/"
        target="_blank"
        rel="noopener noreferrer"
      >
        {isEnglish ? "Registration Link" : "رابط التسجيل"}
      </a>
      <small className="track-registration-deadline">
        {isEnglish ? "Registration closes on March 2, 2027" : "يغلق التسجيل في 2 مارس 2027"}
      </small>
    </>
  );
}
