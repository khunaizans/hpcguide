type EnglishCopy = Readonly<Record<string, string>>;

export function normalizePublicCopy(text: string) {
  return text.normalize("NFKC")
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .trim()
    .replace(/[.!?؟]+$/g, "")
    .replace(/\s+/g, " ");
}

export function translatePublicCopy(text: string, ...dictionaries: EnglishCopy[]) {
  const normalized = normalizePublicCopy(text);
  for (const dictionary of dictionaries) {
    const translation = Object.prototype.hasOwnProperty.call(dictionary, text)
      ? dictionary[text]
      : Object.entries(dictionary).find(([source]) => normalizePublicCopy(source) === normalized)?.[1];
    if (translation !== undefined) return withPublicTerminology(translation);
  }
  return withPublicTerminology(text);
}

function withPublicTerminology(text: string) {
  return text.replace(/\bconference portal\b/gi, "Conference Gate").replace(/\bpathways?\b/gi, word => {
    const track = word.toLowerCase().endsWith("s") ? "tracks" : "track";
    if (word === word.toUpperCase()) return track.toUpperCase();
    return /^[A-Z]/.test(word) ? track[0].toUpperCase() + track.slice(1) : track;
  });
}

const arabicMonths: Record<string, string> = {
  يناير: "January", فبراير: "February", مارس: "March", أبريل: "April",
  مايو: "May", يونيو: "June", يوليو: "July", أغسطس: "August",
  سبتمبر: "September", أكتوبر: "October", نوفمبر: "November", ديسمبر: "December",
};

export function translatePublicDate(text: string) {
  const date = normalizePublicCopy(text).replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660));
  const match = /^(\d{1,2})(?:\s*[-–—]\s*(\d{1,2}))?\s+([\u0600-\u06ff]+)\s+(\d{4})$/.exec(date);
  if (!match) return text;
  const [, day, through, month, year] = match;
  const englishMonth = arabicMonths[month];
  return englishMonth ? `${englishMonth} ${day}${through ? `–${through}` : ""}, ${year}` : text;
}
