// Form tracking helper for the Nordic Green Homes discovery call form.
// Wired to the CRM external-tracking endpoint using the connected
// trackingId / locationId / projectId from the form-tracking integration.

import {
  ATTRIBUTION_FIELD_IDS,
  ATTRIBUTION_LABELS,
  buildAttributionNote,
  channelTag,
  getAttribution,
  type Attribution,
} from "./attribution";

type StandardTrackingFieldKey = string;
type RegisteredCustomFieldId = string;
type TrackingCustomField = { value?: unknown; label: string };
type TrackingFileField = { file?: File; label: string };
type TrackingImageDataField = { dataUrl?: string; label: string };

// Internal pilot: nothing may reach the live CRM until the enquiry workflow is tested and approved.
// Gates every form submission (postTrackingEvent) and the chat widget mount in __root.tsx.
export const PILOT_CRM_ENABLED = true;

const TRACKING_ENDPOINT = "https://backend.leadconnectorhq.com/external-tracking/events";

export const TRACKING_IDS = {
  trackingId: "tk_1570958cc8b84389ad27f83994443eaf",
  locationId: "yHohxdtdZLdf0DUv8x7z",
  projectId: "1792226139280090093",
} as const;

export const postTrackingEvent = (
  trackingPayload: Record<string, unknown> & {
    formData: Record<StandardTrackingFieldKey, unknown>;
    formLabels: Record<StandardTrackingFieldKey, string>;
  },
  options: {
    customFields?: Record<RegisteredCustomFieldId, TrackingCustomField>;
    fileFields?: Record<RegisteredCustomFieldId, TrackingFileField>;
    imageDataFields?: Record<RegisteredCustomFieldId, TrackingImageDataField>;
  } = {},
) => {
  const { fileFields = {}, imageDataFields = {} } = options;
  const customFields = { ...options.customFields };
  const eventPayload = {
    ...trackingPayload,
    formData: { ...trackingPayload.formData },
    formLabels: { ...trackingPayload.formLabels },
  };
  const summary = String(customFields[CUSTOM_FIELD_IDS.projectDetails]?.value ?? "");
  const attribution = attachAttribution(eventPayload, customFields);
  const body = new FormData();

  for (const [key, field] of Object.entries(customFields)) {
    if (field.value === undefined) continue;
    eventPayload.formData[key] = field.value;
    eventPayload.formLabels[key] = field.label;
  }

  for (const [key, field] of Object.entries(imageDataFields)) {
    const dataUrl = field.dataUrl;
    if (!dataUrl) continue;
    if (!dataUrl.startsWith("data:image/")) {
      throw new Error("Image data field must be a data:image/* base64 string");
    }
    eventPayload.formData[key] = dataUrl;
    eventPayload.formLabels[key] = field.label;
  }

  for (const [key, field] of Object.entries(fileFields)) {
    const file = field.file;
    if (!file) continue;
    if (file.size > 50 * 1024 * 1024) {
      throw new Error("File must be 50 MB or smaller");
    }
    eventPayload.formData[key] = {
      filename: file.name,
      size: file.size,
      type: file.type || "application/octet-stream",
    };
    eventPayload.formLabels[key] = field.label;
    body.append(key, file, file.name);
  }

  for (const key of Object.keys(eventPayload.formData)) {
    eventPayload.formLabels[key] ||= key;
  }

  body.append("event", JSON.stringify(eventPayload));

  if (!PILOT_CRM_ENABLED) {
    console.info("[pilot] CRM submission disabled — event not sent", eventPayload);
    return;
  }

  const fd = eventPayload.formData;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  fetch(TRACKING_ENDPOINT, {
    method: "POST",
    headers: {
      version: "2021-07-28",
    },
    body,
  })
    .catch(() => {})
    // Then tags + timeline note via our server (CS-Web-Template parity). Sent after the tracking
    // event so the upsert finds the contact it created rather than racing it.
    .then(() =>
      fetch("/api/lead-tags", {
        method: "POST",
        headers: { "content-type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          formId: trackingPayload["formId"],
          email: str(fd["email"]),
          phone: str(fd["phone"]),
          firstName: str(fd["first_name"]),
          lastName: str(fd["last_name"]),
          summary,
          attribution,
        }),
      }),
    )
    .catch(() => {}); // Fire-and-forget — don't block form UX
};

// CRM attribution bridge (src/lib/attribution.ts). Every submission gets:
// - formData `lead_channel` + `utm_*` / click-id keys (visible on the form submission record)
// - each value in its own contact custom field, once ATTRIBUTION_FIELD_IDS has ids
// - the full attribution note appended to Project Details (a field that already exists)
function attachAttribution(
  eventPayload: {
    formData: Record<string, unknown>;
    formLabels: Record<string, string>;
    properties?: unknown;
  },
  customFields: Record<string, TrackingCustomField>,
): Attribution {
  const a = getAttribution();
  const tag = channelTag(a);
  const props = (eventPayload.properties ?? {}) as Record<string, unknown>;
  const formName = String(props["formName"] ?? "Website form");
  const values: Partial<Record<keyof Attribution | "leadChannel", string>> = {
    ...a,
    leadChannel: tag,
  };

  for (const [key, value] of Object.entries(values) as [
    keyof typeof ATTRIBUTION_LABELS,
    string,
  ][]) {
    if (!value) continue;
    const snake = key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
    eventPayload.formData[snake] = value;
    eventPayload.formLabels[snake] = ATTRIBUTION_LABELS[key];
    const id = ATTRIBUTION_FIELD_IDS[key];
    if (id) customFields[id] = { value, label: ATTRIBUTION_LABELS[key] };
  }

  const note = buildAttributionNote(formName, a);
  const detailsId = CUSTOM_FIELD_IDS.projectDetails;
  const existing = customFields[detailsId]?.value;
  customFields[detailsId] = {
    value: existing ? `${String(existing)}\n\n${note}` : note,
    label: "Project Details",
  };

  eventPayload.properties = { ...props, leadChannel: tag, attribution: a };
  return a;
}

// Reuse the published site's analytics session (set by /__vibe/analytics.js) so the
// submission joins the visit's page views; fall back to a fresh id when it is absent
// or unreadable (document.cookie throws in a sandboxed iframe).
export const getTrackingSessionId = () => {
  try {
    const sid = document.cookie.match(/(?:^|;\s*)__vibe_sid=([0-9a-f-]{36})(?:;|$)/)?.[1];
    if (sid) return sid;
  } catch {}
  return crypto.randomUUID();
};

// Custom field IDs returned by register_custom_field for the discovery form.
export const CUSTOM_FIELD_IDS = {
  projectType: "bsplBlaTQGD63Tdu1zEA",
  targetTimeline: "kNCeDqUwH7CKZV5zUG1X",
  estimatedBudget: "9hiKgqlUOgUoBASWWK2w",
  propertyLocation: "MmloWfeY4uxourKWTLin",
  projectDetails: "CZnRAdMA3DtectHXwtA4",
  // Contact form — individual fields (registered 2026-10-28)
  designStage: "ZnW2JK4XlTMRwqJLZc7u",
  projectGoals: "A7M2x1w4arz0D4MFJaY2",
  preferredNextStep: "4e7aAYQmutKHr2eNsX82",
  // Estimate wizard — every survey question (registered 2026-10-28)
  homeType: "gHfmkBBMlT6CITzSFXwA",
  landStatus: "bONFyHJhRfAYdi2AII1T",
  bedrooms: "hrxMrYmeeXHOeDmBJ0kB",
  bathrooms: "UMS9uI0qxuSgoX01HZpk",
  livingAreas: "kjoQRBev5AQP7EeWWfDU",
  carSpaces: "SZ9xfcD35zvobDWjulJW",
  size: "0wFzYFPZnLQC8cBIDVDV",
  finishLevel: "wkzTofRMHefR9YbuleMa",
  performanceGoal: "eTpWCGB9yCmYhA5mPGaK",
  designerSelected: "iNiM0cJQ7YEKxJVXJzcR",
  completedPlans: "Torg3xE4yabolv3ZOoj8",
  financing: "GhUg38BMuEczDpNIzVog",
  ownerAuthorized: "CDSburyyNkz3tCgQmihw",
  suiteType: "mo6W2mVuKgL6Tsxtz9kZ",
  intendedUse: "LlOPo1Y7D2GZnuQ1xgLM",
} as const;
