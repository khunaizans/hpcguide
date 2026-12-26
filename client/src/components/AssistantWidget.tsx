import { translatePublicCopy } from "@/lib/publicCopy";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { createResizeObserver } from "@/lib/browserCompat";
import "./AssistantWidget.css";
import { ArrowLeft, ArrowRight, Bot, BotMessageSquare, ChevronLeft, ChevronRight, FileText, X } from "lucide-react";
import { fallbackAssistant, loadAssistant, type AnswerBlock, type AssistantContent, type AssistantQuestion } from "@/lib/assistant";
import { pathwayCards } from "@/lib/pathways";
import { loadPublishedRouteRecords } from "@/lib/routesCms";
import { supabaseConfigured } from "@/lib/supabase";

const registrationGate: AnswerBlock = {
  type: "link",
  label: "بوابة المؤتمر",
  url: "https://hpcgate.ksau-hs.edu.sa/",
};
const fallbackTracks = [
  ...pathwayCards.map(({ slug, title }) => ({ slug, title })),
  { slug: "custom-1794033410320", title: "مسار العرض المرئي للأبحاث" },
  { slug: "custom-1794033679599", title: "مسار النقد والتحليل البحثي" },
];

function Block({ block, localize, isEnglish }: { block: AnswerBlock; localize: (text?: string) => string; isEnglish: boolean }) {
  if (block.type === "image" && block.url) {
    return <img className="assistant-answer-image" src={block.url} alt={localize(block.alt || "صورة من المساعد")} />;
  }
  if (block.type === "file" && block.url) {
    return (
      <a className="assistant-answer-file" href={block.url} target="_blank" rel="noopener noreferrer">
        <FileText size={17} />{localize(block.label || "فتح الملف")}
      </a>
    );
  }
  if (block.type === "link" && block.url) {
    const LinkArrow = isEnglish ? ChevronRight : ChevronLeft;
    return (
      <a className="assistant-answer-link" href={block.url} target="_blank" rel="noopener noreferrer">
        {localize(block.label || "فتح الرابط")}<LinkArrow size={16} aria-hidden="true" />
      </a>
    );
  }
  return <p>{localize(block.text)}</p>;
}

export default function AssistantWidget() {
  const { i18n, ready, t } = useTranslation();
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const isEnglish = i18n.resolvedLanguage === "en";
  const ForwardArrow = isEnglish ? ChevronRight : ChevronLeft;
  const BackArrow = isEnglish ? ArrowLeft : ArrowRight;
  const resources = i18n.getResourceBundle("en", "translation");
  const contactArabic = i18n.getResourceBundle("ar", "translation").chatbotContact.response;
  const translatedCopy = { ...resources.chatbot.copy, ...resources.chatbotUI, [contactArabic]: resources.chatbotContact.response } as Record<string, string>;
  const normalizeCopy = (text: string) => text.normalize("NFKC").replace(/[\u0640\u064b-\u065f\u0670]/g, "").trim().replace(/\s+/g, " ");
  const localize = (text = "") => isEnglish ? translatePublicCopy(text, translatedCopy) : text;
  const [content, setContent] = useState<AssistantContent>(fallbackAssistant);
  const [contentLoading, setContentLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [selected, setSelected] = useState<AssistantQuestion | null>(null);
  const contactLinkIndex = selected && normalizeCopy(selected.question) === normalizeCopy("سؤالي غير موجود")
    ? selected.answer.findIndex(block => block.type === "link" && block.label?.trim() === "X" && block.url)
    : -1;
  const emailHref = `mailto:Hpconf@ksau-hs.edu.sa?subject=${encodeURIComponent(t("chatbotContact.subject"))}`;

  const [chatPage, setChatPage] = useState<
    "main" | "pathways" | "questions"
  >("main");

  const [activePathway, setActivePathway] = useState<{
    slug: string;
    title: string;
  } | null>(null);

  const [pathways, setPathways] = useState(fallbackTracks);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;

    void loadPublishedRouteRecords(undefined, true)
      .then(records => {
        if (active) setPathways(records.map(({ slug, title }) => ({ slug, title })));
      })
      .catch(error => console.error("Failed to load chatbot tracks:", error));

    return () => { active = false; };
  }, []);

  const closeAssistant = useCallback((resetConversation = false) => {
    if (closeTimerRef.current !== null) return;

    setClosing(true);

    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setOpen(false);

      // Reset only when ending the conversation
      if (resetConversation) {
        setSelected(null);
        setChatPage("main");
        setActivePathway(null);
      }

      setClosing(false);
    }, 240);
  }, []);


  const toggleAssistant = () => {
    if (closeTimerRef.current !== null) return;
    if (open) {
      closeAssistant();
      return;
    }

    setClosing(false);
    setOpen(true);
  };

  /* Dismiss only for interactions outside the window and launcher. */
  useEffect(() => {
    if (!open || closing) return;
    const isInside = (target: EventTarget | null) =>
      target instanceof Node && Boolean(widgetRef.current?.contains(target));
    const onOutsideInteraction = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(".site-language-switch")) return;
      if (!isInside(event.target)) closeAssistant();
    };
    // Capture catches page/element scrolling, while message scrolling stays inside the widget.
    const pressEvents = typeof PointerEvent === "function" ? ["pointerdown"] : ["touchstart", "mousedown"];
    pressEvents.forEach(type => document.addEventListener(type, onOutsideInteraction, { capture: true, passive: true }));
    document.addEventListener("wheel", onOutsideInteraction, { capture: true, passive: true });
    document.addEventListener("focusin", onOutsideInteraction, true);
    window.addEventListener("scroll", onOutsideInteraction, { capture: true, passive: true });
    return () => {
      pressEvents.forEach(type => document.removeEventListener(type, onOutsideInteraction, true));
      document.removeEventListener("wheel", onOutsideInteraction, true);
      document.removeEventListener("focusin", onOutsideInteraction, true);
      window.removeEventListener("scroll", onOutsideInteraction, true);
    };
  }, [open, closing, closeAssistant]);

  useEffect(() => {
    let active = true;
    void loadAssistant()
      .then(value => { if (active) setContent(value); })
      .catch(error => console.error("Assistant loading error:", error))
      .finally(() => { if (active) setContentLoading(false); });
    const resetWindow = () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
      setOpen(false);
      setClosing(false);
    };
    window.addEventListener("pagehide", resetWindow);
    window.addEventListener("pageshow", resetWindow);
    return () => {
      active = false;
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      window.removeEventListener("pagehide", resetWindow);
      window.removeEventListener("pageshow", resetWindow);
    };
  }, []);

  const starterQuestions = [
    {
      id: "pathways",
      question: "المسارات",
      answer: [
        {
          type: "text",
          text: "تعرّف على مسارات المؤتمر وتفاصيل المشاركة في كل مسار."
        },
        {
          type: "link",
          label: "استعراض المسارات",
          url: "/#pathways"
        }
      ]
    },

    {
      id: "registration",
      question: "التسجيل",
      answer: [
        {
          type: "text",
          text: "يفتح التسجيل يوم 27 ديسمبر 2026، وينتهي يوم 2 مارس 2027",
        },
      ],
    },
  ].map((item) =>
    content.questions.find(
      (question) => question.question.trim() === item.question
    ) ?? item
  ) as AssistantQuestion[];

  /* Dynamic Chat Height */

  const popupRef = useRef<HTMLElement | null>(null);
  const bodyContentRef = useRef<HTMLDivElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const conversationScrollRef = useRef<HTMLDivElement | null>(null);
  const [chatHeight, setChatHeight] = useState(240);

  useLayoutEffect(() => {
    if (conversationScrollRef.current) conversationScrollRef.current.scrollTop = 0;
    const body = popupRef.current?.querySelector(".assistant-popup-body");
    if (body) body.scrollTop = 0;
  }, [open, selected, chatPage, activePathway?.slug]);


  useLayoutEffect(() => {
    if (!open) return;

    const popup = popupRef.current;
    const content = bodyContentRef.current;
    const header = popup?.querySelector("header");
    const body = popup?.querySelector(".assistant-popup-body");
    const actions = actionsRef.current;
    const languageSwitch = document.querySelector(".site-language-switch");

    if (!popup || !content || !header || !body) return;

    let frameId = 0;

    const updateHeight = () => {
      cancelAnimationFrame(frameId);

      frameId = requestAnimationFrame(() => {
        const styles = getComputedStyle(body);

        const paddingY =
          parseFloat(styles.paddingTop) +
          parseFloat(styles.paddingBottom);

        const actionsStyle = actions ? getComputedStyle(actions) : null;
        const actionsHeight = actions && actionsStyle
          ? actions.getBoundingClientRect().height + parseFloat(actionsStyle.marginTop) + parseFloat(actionsStyle.marginBottom)
          : 0;

        const naturalHeight = Math.ceil(
          header.getBoundingClientRect().height +
          content.getBoundingClientRect().height +
          actionsHeight +
          paddingY +
          2
        );

        const viewportHeight = Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight);
        const maximum = Math.max(225, viewportHeight - 120);

        const nextHeight = Math.min(
          maximum,
          Math.max(225, naturalHeight)
        );

        // Keep the page's language controls reachable with a mobile conversation open.
        const languageBottom = languageSwitch?.getBoundingClientRect().bottom ?? 0;
        popup.style.setProperty("--assistant-language-bottom", `${Math.max(0, languageBottom)}px`);
        setChatHeight((current) =>
          current === nextHeight ? current : nextHeight
        );
      });
    };

    const observer = createResizeObserver(updateHeight);

    observer?.observe(content);
    if (actions) observer?.observe(actions);
    if (languageSwitch) observer?.observe(languageSwitch);
    updateHeight();

    window.addEventListener("resize", updateHeight);
    window.visualViewport?.addEventListener("resize", updateHeight);

    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", updateHeight);
      window.visualViewport?.removeEventListener("resize", updateHeight);
    };
  }, [
    open,
    selected,
    chatPage,
    activePathway?.slug,
    pathways.length,
    content.questions.length,
    isEnglish,
  ]);


  const isContactQuestion = (question: AssistantQuestion) => normalizeCopy(question.question) === normalizeCopy("سؤالي غير موجود");
  const existingContact = content.questions.find(isContactQuestion);
  const contactX = existingContact?.answer.find(block => block.type === "link" && block.label?.trim() === "X" && block.url)
    ?? { type: "link" as const, label: "X", url: "https://x.com/ksau_events" };
  const sharedContactQuestion: AssistantQuestion = {
    id: "shared-track-contact",
    question: "سؤالي غير موجود",
    pathwaySlug: activePathway?.slug,
    answer: [{ type: "text", text: contactArabic }, contactX],
  };
  const pathwayQuestions = activePathway
    ? [...content.questions.filter(question => question.pathwaySlug === activePathway.slug && !isContactQuestion(question)), sharedContactQuestion]
    : [];

  const back = () => {
    setSelected(null);
    if (chatPage === "questions") {
      setChatPage("pathways");
      setActivePathway(null);
    } else {
      setChatPage("main");
    }
  };
  const endConversation = () => {
    if (!selected) {
      setChatPage("main");
      setActivePathway(null);
    }
    closeAssistant(true);
  };
  const isRegistration = chatPage === "main" && selected && normalizeCopy(selected.question) === "التسجيل";
  const answer = isRegistration
    ? [...selected.answer.filter(block => block.type !== "link" || block.url !== registrationGate.url), registrationGate]
    : selected?.answer ?? [];
  const heading = chatPage === "main"
    ? localize(content.welcome)
    : chatPage === "pathways"
      ? localize("اختر المسار")
      : `${isEnglish ? resources.chatbot.faq : "الأسئلة الشائعة"} – ${localize(activePathway?.title)}`;

  if (!ready || !i18n.isInitialized || !i18n.resolvedLanguage || contentLoading || !content.enabled) return null;

  return createPortal(
    <div ref={widgetRef} className="assistant-widget" dir={isEnglish ? "ltr" : "rtl"}>
      <button className="assistant-fab" onClick={toggleAssistant} aria-label={localize("فتح المساعد")}>
        <Bot size={22} />
        <span className="assistant-launcher-badge">{isEnglish && content.icon === "؟" ? "?" : content.icon}</span>
      </button>
      {open && (
        <div className={`assistant-popup-backdrop ${closing ? "is-closing" : ""}`}>
          <section
            ref={popupRef}
            className={`assistant-popup ${selected ? "has-answer" : ""}`}
            style={{ "--hpc-chat-height": `${chatHeight}px` } as React.CSSProperties}
            dir={isEnglish ? "ltr" : "rtl"}
          >
            <header>
              <div className="assistant-popup-brand">
                <span><BotMessageSquare size={23} /></span>
                <div><b>{localize(content.name)}</b><small>{localize("دليلك لكل ما يخص المؤتمر")}</small></div>
              </div>
              <button onClick={() => closeAssistant()} aria-label={localize("إغلاق")}><X size={18} /></button>
            </header>
            <div className="assistant-popup-body">
              <div className="assistant-popup-content" data-pathways-list={!selected && chatPage === "pathways" ? "" : undefined}>
                <div className="assistant-conversation-scroll" ref={conversationScrollRef}>
                  <div className="assistant-conversation" ref={bodyContentRef}>
                    {selected ? (
                      <>
                        <div className="assistant-question-selected">{localize(selected.question)}</div>
                        <div className="assistant-answer">
                          {answer.map((block, index) => index === contactLinkIndex ? (
                            <div className="assistant-contact-buttons" key={`${block.type}-${index}`}>
                              <Block block={block} localize={localize} isEnglish={isEnglish} />
                              <a className="assistant-answer-link" href={emailHref}>
                                {t("chatbotContact.email")}<ForwardArrow size={16} aria-hidden="true" />
                              </a>
                            </div>
                          ) : <Block key={`${block.type}-${index}`} block={block} localize={localize} isEnglish={isEnglish} />)}
                        </div>
                      </>
                    ) : (
                      <>
                        <h2>{heading}</h2>
                        <div key={chatPage} className={`assistant-question-list ${chatPage === "pathways" ? "is-pathways-list" : ""}`}>
                          {chatPage === "pathways" ? pathways.map(pathway => (
                            <button key={pathway.slug} onClick={() => {
                              setActivePathway(pathway);
                              setChatPage("questions");
                            }}>
                              <span>{localize(pathway.title)}</span><ForwardArrow size={16} aria-hidden="true" />
                            </button>
                          )) : (chatPage === "main" ? starterQuestions : pathwayQuestions).map((question, index) => (
                            <button key={String(question.id ?? index)} onClick={() => {
                              if (chatPage === "main" && (question.id === "pathways" || question.question === "المسارات")) {
                                setChatPage("pathways");
                              } else {
                                setSelected(question);
                              }
                            }}>
                              <span>{localize(question.question)}</span><ForwardArrow size={16} aria-hidden="true" />
                            </button>
                          ))}
                          {chatPage === "questions" && !pathwayQuestions.length && (
                            <p>{localize("لم تتم إضافة أسئلة شائعة لهذا المسار بعد.")}</p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
                {(selected || chatPage !== "main") && (
                  <div className="assistant-action-buttons" ref={actionsRef}>
                    {selected && chatPage === "questions" && (
                      <button type="button" className="assistant-back" onClick={() => setSelected(null)}>
                        <BackArrow size={16} aria-hidden="true" /><span>{localize("العودة للأسئلة")}</span>
                      </button>
                    )}
                    <button type="button" className="assistant-back" onClick={back}>
                      <BackArrow size={16} aria-hidden="true" />
                      <span>{localize(chatPage === "questions" ? "العودة للمسارات" : "العودة للرئيسية")}</span>
                    </button>
                    <button type="button" className="assistant-end" onClick={endConversation}>
                      <X size={16} /><span>{localize("إنهاء المحادثة")}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>,
    document.body,
  );
}
