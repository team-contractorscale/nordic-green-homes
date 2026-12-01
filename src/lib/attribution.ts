/**
 * CRM attribution bridge — ported from CS-Web-Template (lib/estimate/attribution.ts +
 * ghl-channel-tag.ts; lineage Bear-Construction → InVogue → JRA → B&H Homes → template).
 *
 * Captured on the FIRST page a visitor lands on (RootComponent calls captureAttribution on every
 * route change; first-touch, so stored values are never overwritten) and read back by
 * postTrackingEvent, which attaches it to every form submission (estimate + contact).
 *
 * Each submission (postTrackingEvent) carries:
 *   - formData `lead_channel` + `utm_*` / click-id keys on the external-tracking event
 *   - the "SYSTEM LOG" attribution block appended to Project Details
 *   - each UTM / click id in its own custom field once ATTRIBUTION_FIELD_IDS has ids
 * and then calls /api/lead-tags (src/routes/api.lead-tags.ts), which — like CS-Web-Template's
 * /api/lead + /api/estimate-lead — upserts the contact with tags and writes a timeline note via
 * the HighLevel API (needs GHL_PIT_TOKEN on the server; skipped cleanly when unset).
 */

export interface Attribution {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmKeyword?: string;
  utmContent?: string;
  utmMatchType?: string;
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  gadSource?: string;
  gadCampaignId?: string;
  campaignId?: string;
  adGroupId?: string;
  adId?: string;
  fbClickId?: string;
  sessionSource?: string;
  sourceUrl?: string; // landing page of the first visit
  referrer?: string;
  /** Page that submitted the form — set at read time, never stored. */
  formPage?: string;
}

const STORAGE_KEY = "attribution:v1";

/** URL param → attribution key. utm_term and utm_keyword both map to keyword. */
const PARAM_MAP: Record<string, keyof Attribution> = {
  utm_source: "utmSource",
  utm_medium: "utmMedium",
  utm_campaign: "utmCampaign",
  utm_term: "utmKeyword",
  utm_keyword: "utmKeyword",
  utm_content: "utmContent",
  utm_matchtype: "utmMatchType",
  matchtype: "utmMatchType",
  gclid: "gclid",
  gbraid: "gbraid",
  wbraid: "wbraid",
  gad_source: "gadSource",
  gad_campaignid: "gadCampaignId",
  campaign_id: "campaignId",
  ad_group_id: "adGroupId",
  ad_id: "adId",
  fbclid: "fbClickId",
};

/**
 * HighLevel contact custom-field ids for the attribution keys (O'Brien Contracting sub-account
 * yHohxdtdZLdf0DUv8x7z; created via the API on 2026-12-01). Same ids as ghlFieldMap.
 */
export const ATTRIBUTION_FIELD_IDS: Partial<Record<keyof Attribution | "leadChannel", string>> = {
  leadChannel: "txRLfI1SYdZre4lpcWEz", // Lead Channel — the `s - …` tag value
  utmSource: "QC10aTj297sXYB3R0j9J", // UTM Source
  utmMedium: "HZm76lCAQX7ZFuk57sfM", // UTM Medium
  utmCampaign: "2BtKSn1vc2oLAe3PRcUa", // UTM Campaign
  utmKeyword: "KvVZ1tIPDscA7FahCPnd", // UTM Keyword (utm_term)
  utmContent: "MFYzLNfAyo0khCu2ZIao", // UTM Content
  utmMatchType: "ZAbwd8Pg0WzRDhgR6p4s", // UTM Match Type
  gclid: "tid5XWAoho6NYfAFBFKO", // Google Click Identifier (GCLID)
  fbClickId: "OzVZgSIfTm8uxj5OkiSB", // FBCLID
  sessionSource: "luFVfpwGAy8TxDxFufjj", // Session Source
  sourceUrl: "7ebLDvKnnZqWbqMJb7FH", // Landing Page URL
  referrer: "8xcFKOWTarrwjJxNL5eQ", // Referrer
};

/** Human labels, also used as formData labels on the tracking event. */
export const ATTRIBUTION_LABELS: Record<keyof Attribution | "leadChannel", string> = {
  leadChannel: "Lead Channel",
  utmSource: "UTM Source",
  utmMedium: "UTM Medium",
  utmCampaign: "UTM Campaign",
  utmKeyword: "UTM Keyword",
  utmContent: "UTM Content",
  utmMatchType: "UTM Match Type",
  gclid: "GCLID",
  gbraid: "GBRAID",
  wbraid: "WBRAID",
  gadSource: "gad_source",
  gadCampaignId: "gad_campaignid",
  campaignId: "Campaign ID",
  adGroupId: "Ad Group ID",
  adId: "Ad ID",
  fbClickId: "FBCLID",
  sessionSource: "Session Source",
  sourceUrl: "Landing Page",
  referrer: "Referrer",
  formPage: "Form Page",
};

function deriveSessionSource(referrer: string): string {
  if (referrer) {
    try {
      const host = new URL(referrer).hostname;
      if (host && !host.includes(window.location.hostname)) {
        if (/google\./i.test(host)) return "Organic: Google";
        if (/bing\./i.test(host)) return "Organic: Bing";
        if (/facebook\.|fb\.com|instagram\./i.test(host)) return "Social: Meta";
        return `Referral: ${host}`;
      }
    } catch {
      // unparsable referrer
    }
  }
  return "Direct traffic";
}

/** Capture attribution from the current URL. Safe on every navigation (first-touch). */
export function captureAttribution(): void {
  if (typeof window === "undefined") return;
  try {
    const stored: Attribution = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    const params = new URLSearchParams(window.location.search);
    let changed = false;

    for (const [param, key] of Object.entries(PARAM_MAP)) {
      const value = params.get(param);
      if (value && !stored[key]) {
        stored[key] = value;
        changed = true;
      }
    }
    if (!stored.sourceUrl) {
      stored.sourceUrl = window.location.href.split("#")[0] ?? window.location.href;
      changed = true;
    }
    if (!stored.referrer && document.referrer) {
      stored.referrer = document.referrer;
      changed = true;
    }
    if (stored.utmSource) {
      // A campaign param outranks a sessionSource locked in by an earlier param-less hop.
      const campaignSource = `Campaign: ${stored.utmSource}`;
      if (stored.sessionSource !== campaignSource) {
        stored.sessionSource = campaignSource;
        changed = true;
      }
    } else if (!stored.sessionSource) {
      stored.sessionSource = deriveSessionSource(document.referrer);
      changed = true;
    }

    if (changed) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // localStorage unavailable (private mode etc.) — best-effort
  }
}

/** Stored attribution, with the current page recorded as the submitting page. */
export function getAttribution(): Attribution {
  if (typeof window === "undefined") return {};
  try {
    const stored: Attribution = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    stored.formPage = window.location.pathname;
    return stored;
  } catch {
    return { formPage: window.location.pathname };
  }
}

// ── Channel classification → HighLevel tag value (`s - …`) ──
// Google click ids are the strongest signal (only a real Ads click sets them); utm_source/medium
// is the fallback for manually tagged links; a bare search-engine referrer is organic.

const SOCIAL = new Set(["facebook", "instagram", "meta", "tiktok", "linkedin", "twitter", "x"]);
const PAID_MEDIUMS = new Set([
  "cpc",
  "ppc",
  "paid",
  "paidsearch",
  "paid-search",
  "paidsocial",
  "paid-social",
]);

export const CHANNEL_TAGS = [
  "s - paid search",
  "s - paid social",
  "s - paid other",
  "s - campaign",
  "s - organic search",
  "s - organic social",
  "s - referral",
  "s - direct",
] as const;
export type ChannelTag = (typeof CHANNEL_TAGS)[number];

/** `siteHost` lets the server classify too (no window there); defaults to the live domain. */
export function channelTag(a?: Attribution, siteHost?: string): ChannelTag {
  const ownHost =
    siteHost ?? (typeof window !== "undefined" ? window.location.hostname : "nordicgreenhomes.ca");
  if (!a) return "s - direct";
  const src = a.utmSource?.trim().toLowerCase();
  const med = a.utmMedium?.trim().toLowerCase();

  const googleClick = !!(a.gclid || a.gbraid || a.wbraid || a.gadSource || a.gadCampaignId);
  const googleSrc = src === "google" || src === "adwords" || src === "googleads";
  if (googleClick || (googleSrc && !!med && PAID_MEDIUMS.has(med))) return "s - paid search";

  if (src && med && PAID_MEDIUMS.has(med)) {
    return SOCIAL.has(src) ? "s - paid social" : "s - paid other";
  }
  if (a.fbClickId) return "s - paid social"; // Meta ad click without UTMs
  if (src) return "s - campaign";

  let host: string | null = null;
  try {
    host = a.referrer ? new URL(a.referrer).hostname.replace(/^www\./, "").toLowerCase() : null;
  } catch {
    host = null;
  }
  if (!host || host.includes(ownHost)) return "s - direct";
  if (/(^|\.)google\.|(^|\.)bing\.|(^|\.)duckduckgo\.|(^|\.)yahoo\./.test(host)) {
    return "s - organic search";
  }
  if (SOCIAL.has(host.split(".")[0] ?? "") || /(^|\.)(fb|l\.facebook)\./.test(host)) {
    return "s - organic social";
  }
  return "s - referral";
}

/** Timeline-note text (same shape as the template's GHL note). */
export function buildAttributionNote(formName: string, a: Attribution, siteHost?: string): string {
  const lines = [
    "⚙️ SYSTEM LOG — Website attribution (Nordic Green Homes site)",
    `📋 ${formName} submitted`,
    `Traffic channel: ${channelTag(a, siteHost)}`,
  ];
  for (const key of Object.keys(ATTRIBUTION_LABELS) as (keyof typeof ATTRIBUTION_LABELS)[]) {
    if (key === "leadChannel") continue;
    const v = a[key];
    if (v) lines.push(`${ATTRIBUTION_LABELS[key]}: ${v}`);
  }
  return lines.join("\n");
}
