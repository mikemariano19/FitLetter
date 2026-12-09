/**
 * A coarse job type from the job title, so lessons learned on one letter reach
 * letters for related jobs. Keyword based on purpose: free, instant, and the
 * same answer every time. Checked in order; the first match wins.
 */
const CATEGORIES: [category: string, pattern: RegExp][] = [
  ["software", /\b(developer|engineer(?:ing)? .*(software|web|front|back|full|stack|mobile|devops|cloud|qa|test)|software|programmer|full[- ]?stack|front[- ]?end|back[- ]?end|web dev|devops|sre|mobile|android|ios|react|node|python|java|php|wordpress|shopify dev|qa|tester|automation engineer)\b/i],
  ["data", /\b(data|analyst|analytics|bi |business intelligence|machine learning|ml |ai engineer|scientist|sql|excel specialist)\b/i],
  ["design", /\b(design(?:er)?|ui|ux|graphic|illustrat\w*|animator|motion|video editor|editor.*video|photo|creative|art director|canva|figma)\b/i],
  ["marketing", /\b(marketing|seo|sem|ppc|ads|social media|community manager|growth|brand|email marketing|campaign|hubspot|copywriter|content strateg\w*)\b/i],
  ["writing", /\b(writer|writing|content|copy|editor|proofread|translator|transcri\w*|journalist|blog)\b/i],
  ["sales", /\b(sales|account executive|business development|bdr|sdr|appointment setter|cold call|closer|lead gen)\b/i],
  ["support", /\b(customer (?:service|support|success|care)|support|csr|call center|chat agent|help ?desk|technical support|tsr)\b/i],
  ["admin", /\b(virtual assistant|va\b|assistant|admin|secretary|executive assistant|data entry|operations|coordinator|receptionist|scheduler)\b/i],
  ["finance", /\b(account(?:ant|ing)|bookkeep\w*|finance|financial|payroll|auditor|tax|billing|quickbooks|xero)\b/i],
  ["engineering", /\b(autocad|cad|drafter|draftsman|drafting|civil|mechanical|electrical|structural|architect|estimator|revit|solidworks)\b/i],
  ["healthcare", /\b(nurse|nursing|medical|health|clinic|pharma\w*|therap\w*|caregiver|dental|coder.*medical|medical (?:coder|biller))\b/i],
  ["education", /\b(teacher|tutor|instructor|esl|trainer|professor|education)\b/i],
  ["hr", /\b(recruit\w*|talent|hr\b|human resources|people ops)\b/i],
  ["management", /\b(manager|lead|head of|director|supervisor|project manager|product manager|scrum)\b/i],
];

export function jobCategory(title: string): string {
  const t = ` ${title} `;
  return CATEGORIES.find(([, re]) => re.test(t))?.[0] ?? "other";
}
