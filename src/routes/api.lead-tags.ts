import { createFileRoute } from "@tanstack/react-router";
import {
  ATTRIBUTION_FIELD_IDS,
  buildAttributionNote,
  channelTag,
  type Attribution,
} from "@/lib/attribution";

/**
 * Tags + timeline note for website leads — the server half of the CRM attribution bridge,
 * ported from CS-Web-Template (app/api/lead + app/api/estimate-lead, lib/estimate/ghl-client.ts).
 *
 * The lead itself still arrives through HighLevel's external-tracking event (postTrackingEvent).
 * That endpoint can't tag a contact or write a note, so postTrackingEvent also calls this route,
 * which upserts the same contact (matched by email / phone) with:
 *   tags:  estimate → ["estimate", "<survey label>", "s - <channel>"]
 *          contact  → ["contact-page-form", "s - <channel>"]
 *   note:  the submitted summary + the "SYSTEM LOG" attribution block
 *
 * The channel tag is computed HERE from the raw attribution and tags come from a fixed list, so
 * the browser can't put arbitrary tags on contacts. Needs GHL_PIT_TOKEN (a Private Integration
 * token for the location, scopes contacts.write) on the server; without it the route answers
 * { skipped: true } and the lead is unaffected.
 */

const BASE_URL = "https://services.leadconnectorhq.com";
const DEFAULT_LOCATION_ID = "yHohxdtdZLdf0DUv8x7z";

// formId (sent by the browser) → fixed tags + human form name. Unknown formIds are rejected.
const FORMS: Record<string, { name: string; tags: string[]; source: string }> = {
  "estimate-customHome": {
    name: "Luxury Custom Home Estimate",
    tags: ["estimate", "Luxury Custom Home"],
    source: "Website — Estimate Funnel",
  },
  "estimate-gardenSuite": {
    name: "Garden Suite Estimate",
    tags: ["estimate", "Garden Suite"],
    source: "Website — Estimate Funnel",
  },
  "project-conversation": {
    name: "Project Conversation",
    tags: ["contact-page-form"],
    source: "Website — Contact Page Form",
  },
};

interface Body {
  formId?: string;
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  summary?: string;
  attribution?: Attribution;
}

const ATTRIBUTION_KEYS = [
  "utmSource",
  "utmMedium",
  "utmCampaign",
  "utmKeyword",
  "utmContent",
  "utmMatchType",
  "gclid",
  "gbraid",
  "wbraid",
  "gadSource",
  "gadCampaignId",
  "campaignId",
  "adGroupId",
  "adId",
  "fbClickId",
  "sessionSource",
  "sourceUrl",
  "referrer",
  "formPage",
] as const satisfies readonly (keyof Attribution)[];

/** Keep only known string keys, trimmed to a sane length. */
function cleanAttribution(raw: unknown): Attribution {
  const out: Attribution = {};
  if (!raw || typeof raw !== "object") return out;
  for (const key of ATTRIBUTION_KEYS) {
    const v = (raw as Record<string, unknown>)[key];
    if (typeof v === "string" && v.trim()) out[key] = v.trim().slice(0, 500);
  }
  return out;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });

export const Route = createFileRoute("/api/lead-tags")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Body;
        try {
          body = (await request.json()) as Body;
        } catch {
          return json({ error: "Invalid JSON" }, 400);
        }

        const form = body.formId ? FORMS[body.formId] : undefined;
        if (!form) return json({ error: "Unknown form" }, 400);
        const email = body.email?.trim() ?? "";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return json({ error: "A valid email is required" }, 400);
        }

        const token = process.env["GHL_PIT_TOKEN"];
        const locationId = process.env["GHL_LOCATION_ID"] || DEFAULT_LOCATION_ID;
        if (!token) return json({ ok: true, skipped: true, reason: "GHL_PIT_TOKEN not set" });

        const siteHost = new URL(request.url).hostname;
        const attribution = cleanAttribution(body.attribution);
        const tag = channelTag(attribution, siteHost);
        const headers = {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          Version: process.env["GHL_API_VERSION"] || "2021-07-28",
        };

        const contact: Record<string, unknown> = {
          locationId,
          email,
          source: form.source,
          tags: [...form.tags, tag],
          // Attribution custom fields, written server-side so they land even if the
          // external-tracking event ignores them.
          customFields: Object.entries({ ...attribution, leadChannel: tag })
            .map(([key, value]) => ({
              id: ATTRIBUTION_FIELD_IDS[key as keyof typeof ATTRIBUTION_FIELD_IDS],
              value,
            }))
            .filter((f) => f.id && f.value),
        };
        if (body.firstName?.trim()) contact["firstName"] = body.firstName.trim().slice(0, 100);
        if (body.lastName?.trim()) contact["lastName"] = body.lastName.trim().slice(0, 100);
        if (body.phone?.trim()) contact["phone"] = body.phone.trim().slice(0, 40);

        const upsert = async (payload: Record<string, unknown>) => {
          const res = await fetch(`${BASE_URL}/contacts/upsert`, {
            method: "POST",
            headers,
            body: JSON.stringify(payload),
          });
          const data = (await res.json().catch(() => null)) as {
            contact?: { id?: string };
            message?: string;
          } | null;
          return { ok: res.ok, status: res.status, data };
        };

        try {
          let res = await upsert(contact);
          // Same as the template: GHL rejects local-format phones — retry once without phone.
          if (
            !res.ok &&
            res.status === 400 &&
            String(res.data?.message ?? "")
              .toLowerCase()
              .includes("country calling code")
          ) {
            const { phone: _drop, ...rest } = contact;
            res = await upsert(rest);
          }
          if (!res.ok) {
            console.error("[api/lead-tags] upsert failed:", res.status, JSON.stringify(res.data));
            return json({ ok: false, error: "CRM upsert failed" }, 502);
          }

          const contactId = res.data?.contact?.id;
          if (contactId) {
            const summary = body.summary?.trim().slice(0, 5000);
            const note = [summary, buildAttributionNote(form.name, attribution, siteHost)]
              .filter(Boolean)
              .join("\n\n");
            const n = await fetch(`${BASE_URL}/contacts/${contactId}/notes`, {
              method: "POST",
              headers,
              body: JSON.stringify({ body: note }),
            });
            if (!n.ok) console.error("[api/lead-tags] note failed with status", n.status);
          }
          return json({ ok: true, tags: contact["tags"] });
        } catch (err) {
          console.error("[api/lead-tags] request to GHL threw:", err);
          return json({ ok: false, error: "CRM request failed" }, 502);
        }
      },
    },
  },
});
