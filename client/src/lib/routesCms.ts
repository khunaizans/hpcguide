import { supabase } from "@/lib/supabase";
import { pathwayCards } from "@/lib/pathways";
import type { CmsRow } from "@/lib/adminTables";
import { createTimeoutSignal } from "@/lib/browserCompat";

export type RouteContentItem = { id: string; title: string; subtitle: string; description: string; imageUrl: string; buttonLabel: string; buttonUrl: string; visible: boolean; order: number };
export type RouteEvent = { id: string; date: string; title: string; description: string; visible: boolean; order: number };
export type RouteRequirement = { id: string; text: string; visible: boolean; order: number };
export type RouteRecord = { slug: string; eyebrow: string; title: string; description: string; details: string; imageUrl: string; tone: string; highlights: string[]; ctaTitle: string; ctaDescription: string; ctaLabel: string; ctaUrl: string; contentItems: RouteContentItem[]; events: RouteEvent[]; requirements: RouteRequirement[]; visible: boolean; order: number; pageId?: string; published: boolean };

const researchEvents: RouteEvent[] = [
  ["27 ديسمبر 2026", "بداية التسجيل"], ["10 مارس 2027", "انتهاء التسجيل"], ["15 مارس 2027", "إعلان القبول"], ["16 أبريل 2027", "ورشة عمل افتراضية"], ["18 أبريل 2027", "تسليم المقترحات البحثية"], ["17–18 أبريل 2027", "ورشة عمل حضورية"], ["19 أبريل 2027", "الحفل الختامي وإعلان الفائزين"]
].map(([date, title], index) => ({ id: `event-${index + 1}`, date, title, description: "", visible: true, order: index }));
const researchDescription = "مسار يهدف إلى تمكين الباحثين والمهتمين من تطوير أفكار بحثية نوعية تسهم في مواجهة التحديات الصحية وتحسين جودة الرعاية. يقدّم المسار رحلة متكاملة تبدأ من التسجيل، مرورًا بتطوير المقترحات من خلال المحاضرات وورش العمل، وصولًا إلى تقديم المقترحات البحثية والحفل الختامي وإعلان الفائزين.";
const researchRequirements: RouteRequirement[] = [
  "التسجيل كفريق مكوّن من 3 إلى 5 طلاب من التخصصات الصحية، جميعهم من جامعة واحدة معتمدة داخل المملكة.",
  "أن يكون المشارك طالبًا جامعيًا منتظمًا.",
  "لا يُسمح بتكرار الأعضاء بين الفرق.",
  "تقديم فكرة بحثية مميزة قائمة على الأصالة والأهمية والتأثير.",
  "يُفضّل وجود مشرف من أعضاء هيئة التدريس.",
  "الالتزام بالحضور إلى الرياض للمراحل النهائية.",
].map((text, index) => ({ id: `requirement-${index + 1}`, text, visible: true, order: index }));

export function routeSlug(slug: string) { return `route-${slug}`; }
export function fallbackRoute(slug: string): RouteRecord | undefined { const source = pathwayCards.find((item) => item.slug === slug); if (!source) return undefined; return { slug: source.slug, eyebrow: source.eyebrow, title: slug === "research-opportunities" ? source.title.replace(/^مسار\s*/, "") : source.title, description: slug === "research-opportunities" ? researchDescription : source.text, details: source.details, imageUrl: source.image, tone: source.tone, highlights: source.highlights, ctaTitle: slug === "research-opportunities" ? "مهتم بالمشاركة؟" : "اكتشف المسار", ctaDescription: slug === "research-opportunities" ? "اطّلع على تفاصيل المسار وشروط التسجيل." : "تعرف على تفاصيل المسار ومحتواه.", ctaLabel: "زيارة موقع المؤتمر", ctaUrl: "", contentItems: [], events: slug === "research-opportunities" ? researchEvents : [], requirements: slug === "research-opportunities" ? researchRequirements : [], visible: true, order: Number(source.eyebrow) || 0, published: false }; }
export function allFallbackRoutes() { return pathwayCards.map((item) => fallbackRoute(item.slug)!).sort((a, b) => a.order - b.order); }

function parseSettings(value: unknown) { if (!value) return null; try { return typeof value === "string" ? JSON.parse(value) : value; } catch { return null; } }
function normalize(raw: Partial<RouteRecord>, base: RouteRecord): RouteRecord { return { ...base, ...raw, slug: base.slug, highlights: Array.isArray(raw.highlights) ? raw.highlights : base.highlights, contentItems: Array.isArray(raw.contentItems) ? raw.contentItems : base.contentItems, events: Array.isArray(raw.events) ? raw.events : base.events, requirements: Array.isArray(raw.requirements) ? raw.requirements : base.requirements }; }
function fromPage(row: CmsRow, published: boolean): RouteRecord | undefined { const slug = String(row.slug ?? "").replace(/^route-/, ""); if (!slug) return undefined; const settings = parseSettings(row.settings); const payload = published ? settings?.published : (settings?.draft ?? settings?.published); const base = fallbackRoute(slug) ?? { slug, eyebrow: String(row.sort_order ?? ""), title: String(row.title ?? "مسار جديد"), description: "", details: "", imageUrl: "", tone: "mint", highlights: [], ctaTitle: "", ctaDescription: "", ctaLabel: "", ctaUrl: "", contentItems: [], events: [], requirements: [], visible: row.is_visible !== false, order: Number(row.sort_order ?? 0), published: false }; return normalize(payload ?? {}, { ...base, pageId: String(row.id ?? ""), visible: row.is_visible !== false, order: Number(row.sort_order ?? base.order), published }); }

export async function loadRouteRecords(): Promise<RouteRecord[]> { const fallback = allFallbackRoutes(); if (!supabase) return fallback; const { data, error } = await supabase.from("pages").select("*").like("slug", "route-%").order("sort_order", { ascending: true }); if (error || !data) return fallback; const bySlug = new Map(data.map((row) => [String(row.slug).replace(/^route-/, ""), row])); const records = fallback.map((item) => fromPage(bySlug.get(item.slug) ?? {}, false) ?? item); data.forEach((row) => { const slug = String(row.slug).replace(/^route-/, ""); if (!fallback.some((item) => item.slug === slug)) { const custom = fromPage(row, false); if (custom) records.push(custom); } }); return records.sort((a, b) => a.order - b.order); }

export async function loadPublishedRouteRecords(signal?: AbortSignal, throwOnError = false): Promise<RouteRecord[]> {
  const fallback = allFallbackRoutes();
  if (!supabase) return fallback;

  const query = supabase
    .from("pages")
    .select("*")
    .like("slug", "route-%")
    .order("sort_order", { ascending: true });
  const { data, error } = await (signal ? query.abortSignal(signal) : query);

  if (error && throwOnError) throw error;
  if (error || !data) return fallback;

  const bySlug = new Map(
    data.map((row) => [
      String(row.slug).replace(/^route-/, ""),
      row,
    ])
  );

  const records: RouteRecord[] = fallback.map(
    (item) => fromPage(bySlug.get(item.slug) ?? {}, true) ?? item
  );

  data.forEach((row) => {
    const slug = String(row.slug).replace(/^route-/, "");

    if (fallback.some((item) => item.slug === slug)) return;

    const settings = parseSettings(row.settings);
    if (!settings?.published) return;

    const custom = fromPage(row, true);
    if (custom) records.push(custom);
  });

  return records
    .filter((item) => item.visible)
    .sort((a, b) => a.order - b.order);
}


export async function loadPublishedRoute(slug: string) {
  const base = fallbackRoute(slug);

  if (!supabase) return base;

  const { data, error } = await supabase
    .from("pages")
    .select("*")
    .eq("slug", routeSlug(slug))
    .abortSignal(createTimeoutSignal(8000))
    .maybeSingle();

  if (error || !data) return base;

  if (!base && !parseSettings(data.settings)?.published) {
    return undefined;
  }

  const record = fromPage(data, true) ?? base;

  return record?.visible ? record : undefined;
}


export function routeToPathway(route: RouteRecord) {
  const number = route.eyebrow?.trim();

  const image =
    route.slug === "visual-research" ||
    number === "07" ||
    number === "7"
      ? `${import.meta.env.BASE_URL}images/visual-research.jpeg`
      : route.slug === "research-review" ||
        number === "08" ||
        number === "8"
      ? `${import.meta.env.BASE_URL}images/research-review.jpeg`
      : route.imageUrl;

  return {
    slug: route.slug,
    eyebrow: route.eyebrow,
    title: route.title,
    image: image,
    tone: route.tone,
    text: route.description,
    details: route.details,
    highlights: route.highlights,
    link_url: `/pathways/${route.slug}`,
  };
}

async function saveSectionAndItems(route: RouteRecord, pageId: string) { if (!supabase) return; let section = await supabase.from("sections").select("id").eq("page_id", pageId).eq("name", "route-content").maybeSingle(); if (!section.data?.id) { const created = await supabase.from("sections").insert({ page_id: pageId, name: "route-content", section_type: route.slug === "research-opportunities" ? "timeline" : "route-content", title: route.title, is_visible: route.visible, sort_order: 1 }).select("id").single(); if (created.error) throw new Error(created.error.message); section = { data: created.data, error: null } as typeof section; } const sectionId = String(section.data?.id ?? ""); if (!sectionId) throw new Error("تعذر تجهيز قسم المسار"); const existing = await supabase.from("items").select("id").eq("section_id", sectionId); if (existing.error) throw new Error(existing.error.message); if ((existing.data ?? []).length) { const deleted = await supabase.from("items").delete().eq("section_id", sectionId); if (deleted.error) throw new Error(deleted.error.message); } const items = route.contentItems.map((item) => ({ section_id: sectionId, name: item.id, title: item.title, subtitle: item.subtitle, description: item.description, image_url: item.imageUrl || null, link_label: item.buttonLabel, link_url: item.buttonUrl, is_visible: item.visible, sort_order: item.order, data: { route_slug: route.slug, kind: "content" } })); const events = route.events.map((event) => ({ section_id: sectionId, name: event.id, title: event.title, subtitle: event.date, description: event.description, is_visible: event.visible, sort_order: event.order, data: { route_slug: route.slug, kind: "timeline", date: event.date } })); const requirements = route.requirements.map((requirement) => ({ section_id: sectionId, name: requirement.id, title: requirement.text, description: requirement.text, is_visible: requirement.visible, sort_order: requirement.order, data: { route_slug: route.slug, kind: "requirement" } })); const rows = [...items, ...events, ...requirements]; if (rows.length) { const inserted = await supabase.from("items").insert(rows); if (inserted.error) throw new Error(inserted.error.message); } }

export async function saveRoute(route: RouteRecord, publish: boolean) { if (!supabase) throw new Error("اتصال Supabase غير مهيأ"); const pageSlug = routeSlug(route.slug); const existing = await supabase.from("pages").select("id,settings,is_visible").eq("slug", pageSlug).maybeSingle(); if (existing.error) throw new Error(existing.error.message); const oldSettings = parseSettings(existing.data?.settings) ?? {}; const nextSettings = { ...oldSettings, draft: route, ...(publish ? { published: route } : {}) }; const visible = publish ? route.visible : (existing.data?.is_visible ?? false); const payload = { name: pageSlug, slug: pageSlug, title: route.title, is_visible: visible, sort_order: route.order, settings: nextSettings, updated_at: new Date().toISOString() }; let pageId = String(existing.data?.id ?? ""); if (pageId) { const result = await supabase.from("pages").update(payload).eq("id", pageId); if (result.error) throw new Error(result.error.message); } else { const result = await supabase.from("pages").insert(payload).select("id").single(); if (result.error) throw new Error(result.error.message); pageId = String(result.data.id); } await saveSectionAndItems(route, pageId); }
