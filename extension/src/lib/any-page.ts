import { clean, cleanBlock, jobPostings, type PageJob } from "../content/parsers";

/**
 * Jobs on sites FitLetter has no reader for. Chrome lets us read such a page
 * only after the user clicks the toolbar icon there (activeTab), and only until
 * they leave that site. Nothing is sent anywhere until they ask for a check.
 */

export type GuessedJob = { url: string; title: string | null; company: string | null; description: string };
export type AnyPage = { status: "found"; job: PageJob } | { status: "guess"; guess: GuessedJob } | { status: "no-job" };

type PageText = { url: string; tabTitle: string; headings: string[]; ld: string[]; section: string; sectionTitles: string[]; main: string; jobLinks: number; body: string };

/** Runs inside the page, so it can't use anything from outside itself. */
function collect(): PageText {
  const MAX = 200_000;
  const shown = (el: Element) => el.getClientRects().length > 0;
  const text = (el: Element | null | undefined) => ((el as HTMLElement | null)?.innerText ?? "").trim().slice(0, MAX);
  const longest = (selector: string) =>
    [...document.querySelectorAll(selector)]
      .filter(shown)
      .map((el) => ({ el, t: text(el) }))
      .sort((a, b) => b.t.length - a.t.length)[0];
  const main = longest("main, [role=main], article")?.el ?? document.body;
  let mainText = text(main);
  for (const el of main.querySelectorAll("nav, header, footer, aside, [role=navigation]")) {
    const t = text(el);
    // A header often holds the job's own title: only menus and footers go.
    if (t && !(el.localName === "header" && el.querySelector("h1"))) mainText = mainText.replace(t, () => "\n");
  }
  const section = longest(
    '#jobDescriptionText, [data-automation="jobAdDetails"], [itemprop="description"], [id*="job-description" i], [class*="job-description" i], [id*="jobdescription" i], [class*="jobdescription" i], [data-testid*="job-description" i]',
  );
  // Headings above the description, nearest box first: beside a results list, the page's h1 isn't the job.
  const sectionTitles: string[] = [];
  for (let el = section?.el.parentElement, i = 0; el && i < 8 && sectionTitles.length < 8; el = el.parentElement, i++)
    for (const h of el.querySelectorAll('h1, h2, h3, [data-automation="job-detail-title"]'))
      if (section && h.compareDocumentPosition(section.el) === Node.DOCUMENT_POSITION_FOLLOWING && shown(h) && text(h) && !sectionTitles.includes(text(h))) sectionTitles.push(text(h));
  // Many links to numbered pages: a list of jobs, not one job.
  const jobLinks = new Set<string>();
  for (const a of main.querySelectorAll<HTMLAnchorElement>("a[href]"))
    if (/\d{4,}|[0-9a-f]{8}-[0-9a-f]{4}/i.test(a.pathname + a.search) && text(a).length > 7) jobLinks.add(a.pathname);
  return {
    url: location.href,
    tabTitle: document.title,
    headings: [...document.querySelectorAll("h1")].filter(shown).map(text).filter(Boolean).slice(0, 5),
    ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => (s.textContent ?? "").slice(0, MAX)).slice(0, 30),
    section: section?.t ?? "",
    sectionTitles,
    main: mainText,
    jobLinks: jobLinks.size,
    body: text(document.body),
  };
}

const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** The address without tracking tags, short enough to save. */
export function tidyUrl(url: string): string {
  const u = new URL(url);
  u.hash = "";
  for (const key of [...u.searchParams.keys()]) if (/^(utm_|gclid$|fbclid$)/i.test(key)) u.searchParams.delete(key);
  return u.href.length > 2000 ? u.origin + u.pathname : u.href;
}

/** What job posts talk about. One or two of these turn up anywhere; several together rarely do. */
const SIGNS = [
  /\b(responsibilit(y|ies)|duties|what you.ll (do|be doing)|(your|the) role)\b/i,
  /\b(requirements|qualifications|what you.ll (need|bring)|what you bring|looking for|must.have)\b/i,
  /\b(years?.? (of )?experience|experience (in|with)|work experience)\b/i,
  /\b(apply (now|for|here|today)|how to apply|submit (your |an )?(application|resume|cv)|send (us )?your (resume|cv))\b/i,
  /\b(full.?time|part.?time|permanent|freelance|salary|benefits|compensation|per month|work from home|hybrid|on.?site)\b/i,
  /\b(job (description|summary|title|details|type)|about the (job|role|position)|hiring|vacancy|position)\b/i,
];
/** The same six, in other languages job sites use. Word starts only, so "posted" isn't French "poste". */
const WORLD = [
  "aufgaben|tätigkeiten|responsabil|funciones|missions?|tâches|mansioni|werkzaamheden|opgaver|arbetsuppgift|arbeidsoppgave|tehtäv|obowiązk|tanggung jawab|tugas|mô tả công việc|nhiệm vụ|görev|sorumluluk|náplň práce|feladat|responsabilități|обов'язки|обязанности|หน้าที่|仕事内容|業務内容|담당업무|주요업무|岗位职责|職責|工作内容|工作內容|المهام|مسؤوليات",
  "anforderung|dein profil|ihr profil|qualifikation|requisitos|requisiti|exigences|compétences|profil recherché|functie-eisen|kvalifikation|krav(?!\\p{L})|vaatimu|wymagania|persyaratan|kualifikasi|yêu cầu|nitelik|aranan|požadav|elvárás|cerințe|вимоги|требования|คุณสมบัติ|応募資格|必須|자격요건|任职要求|任職|條件|المتطلبات|المؤهلات|kompetenc",
  "erfahrung|berufserfahrung|expérience|experiencia|experiência|esperienza|ervaring|erfaring|erfarenhet|kokemu|doświadczen|pengalaman|kinh nghiệm|deneyim|tecrübe|zkušenost|skúsenos|tapasztalat|experiență|досвід|опыт|ประสบการณ์|経験|경력|经验|經驗|خبرة",
  "bewerb|postule|candidat|inscríbe|inscreva|candidate-se|candidarsi|sollicite|ansøg|søk |ansök|aplikuj|melamar|lamar sekarang|ứng tuyển|nộp hồ sơ|başvur|odpovědět|jelentkez|aplică|відгукнутися|สมัคร|応募|지원|申请|應徵|申請|تقدم|التقديم",
  "vollzeit|teilzeit|unbefristet|temps plein|temps partiel|jornada|tiempo completo|tempo integral|salário|salario|sueldo|salaire|tempo pieno|stipendio|contratto|fulltime|voltijd|fuldtid|deltid|heltid|lön(?!\\p{L})|palkka|kokoaika|pełny etat|wynagrodzen|gaji|penuh waktu|lương|toàn thời gian|maaş|tam zamanlı|plný úvazek|mzda|fizetés|teljes munkaidő|зарплата|เงินเดือน|給与|正社員|급여|정규직|薪|全职|全職|راتب|دوام",
  "stelle(?!\\p{L})|stellenangebot|stellenbeschreibung|poste(?!\\p{L})|emploi|vacante|puesto|empleo|vaga(?!\\p{L})|lavoro|vacature|stilling|søger|tjänst|työpaikka|stanowisk|oferta pracy|lowongan|việc làm|tuyển|iş ilanı|pozisyon|pozice|pracovní|állás|loc de muncă|вакансія|вакансия|ตำแหน่ง|求人|募集|채용|职位|招聘|職位|وظيفة",
].map((words) => new RegExp(`(?<!\\p{Script=Latin})(?:${words})`, "iu"));
const signs = (text: string) => SIGNS.filter((s, i) => s.test(text) || WORLD[i].test(text)).length;

/** Headings that name the page, not the job. */
const NOT_A_TITLE =
  /^(full |single |the )?(job|position|vacancy|role)s?( ?(details?|description|advert|summary|posting|openings?|search|alerts?))?$|^(single position|careers?|overview|description|profile insights|pay|benefits|location|about .{0,40}|similar jobs)$|\bjobs (in|at|near|on)\b|\bjobs? (search|vacancies)\b|^[\d,.+ ]+.*\bjobs\b/i;
function titleOf(page: PageText, list: boolean): string | null {
  const tab = page.tabTitle.split(/ [|–—-] /)[0];
  const order = list ? [...page.sectionTitles, ...page.headings] : [...page.headings, ...page.sectionTitles.slice(0, 2), tab];
  return order.map((t) => clean(t.split("\n")[0])).find((t) => t && !NOT_A_TITLE.test(t))?.slice(0, 200) ?? null;
}

/** From the job's own title down to where "similar jobs" begin. */
function trimToPost(text: string, title: string | null): string {
  const from = title ? text.indexOf(title) : -1;
  let post = from > 0 ? text.slice(from) : text;
  const end = post.search(
    /^[ \t]*((similar|related|recommended|more|other) (jobs|roles|positions|openings|vacancies)|ähnliche (jobs|stellen)|offres similaires|(ofertas|empleos|vagas) (similares|semelhantes|relacionad[ao]s)|offerte simili|vergelijkbare vacatures|lignende (jobs?|stillinger)|liknande (jobb|annonser)|podobne oferty|việc làm (tương tự|liên quan)|benzer (iş )?ilanlar)(?!\p{L}).*$/imu,
  );
  if (end > 400) post = post.slice(0, end);
  return cleanBlock(post).slice(0, 30_000).trim();
}

/** jobPage: the address already says it's one job, so only the text needs finding. */
export function understand(page: PageText, jobPage = false): AnyPage {
  const url = tidyUrl(page.url);
  const body = flat(page.body);
  const top = flat([...page.headings, page.tabTitle].join(" "));

  // Sites that open jobs in place can leave the last job's data behind: use only what's on screen.
  const posts = page.ld
    .flatMap((text) => jobPostings(text, url, "other"))
    .filter((p) => (p.title && (` ${body} `.includes(` ${flat(p.title)} `) || top.includes(flat(p.title)))) || body.includes(flat(p.description).slice(0, 60)));
  const named = posts.filter((p) => p.title && top.includes(flat(p.title)));
  const job = named.length ? named[0] : posts.length === 1 ? posts[0] : null;
  const text = findText(page, url, jobPage || !!job);
  if (!job) return text ? { status: "guess", guess: text.guess } : { status: "no-job" };

  // Some sites publish only a summary there, with the whole post on the page.
  const more = text && page.jobLinks < 15 ? text.guess.description : "";
  if (text?.sure && job.description.length < 1200 && more.length > job.description.length * 2) return { status: "found", job: { ...job, description: more } };
  if (job.description.length < 500 && more.length > job.description.length * 3)
    return { status: "guess", guess: { url, title: job.title, company: job.company, description: more } };
  return { status: "found", job };
}

/** The post in the page's own text. sure: the page marks it as the job description. */
function findText(page: PageText, url: string, jobPage: boolean): { guess: GuessedJob; sure: boolean } | null {
  const list = page.jobLinks >= 15;
  const title = titleOf(page, list);
  // On a list, a short match is one result's blurb, not an open job.
  if (page.section.length >= (list ? 500 : 200) && signs(page.section) >= 2)
    return { guess: { url, title, company: null, description: trimToPost(page.section, null) }, sure: true };
  const main = trimToPost(page.main, title);
  if ((jobPage || !list) && main.length >= 300 && signs(main) >= (jobPage ? 2 : 3)) return { guess: { url, title, company: null, description: main }, sure: false };
  return null;
}

/** null when Chrome doesn't let us read the page: the icon wasn't clicked there, or it's one of Chrome's own pages. */
export async function readAnyPage(tabId: number, jobPage = false): Promise<AnyPage | null> {
  let page: PageText | undefined;
  try {
    page = (await chrome.scripting.executeScript({ target: { tabId }, func: collect }))[0]?.result as PageText | undefined;
  } catch {
    return null;
  }
  return page ? understand(page, jobPage) : null;
}
