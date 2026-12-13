
import i18n from "./lib/i18n";
import { createRoot } from "react-dom/client";
import App from "./App";
import { getHomeLayoutFonts, readHomeNavigation } from "./lib/homeScroll";
import "./admin.css";

void i18n;

const render = () => createRoot(document.getElementById("root")!).render(<App />);
const restoringHome = document.documentElement.hasAttribute("data-home-boot")
  && (readHomeNavigation().scroll?.y ?? 0) > 0;
const layoutFonts = restoringHome ? getHomeLayoutFonts() : [];

if (layoutFonts.length) {
  let rendered = false;

  const renderOnce = () => {
    if (rendered) return;
    rendered = true;
    window.clearTimeout(fontTimeout);
    render();
  };

  const fontTimeout = window.setTimeout(renderOnce, 1500);

  void Promise.all(
    layoutFonts.map(font =>
      Promise.resolve()
        .then(() => font.load())
        .catch(() => undefined)
    )
  ).then(renderOnce, renderOnce);
} else {
  render();
}