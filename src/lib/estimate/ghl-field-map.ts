// GoHighLevel custom-field mapping for the "O'Brien Contracting Ltd" sub-account
// (locationId yHohxdtdZLdf0DUv8x7z), which Nordic reuses by agreement. Fetched from that
// account's real contact custom fields via the GHL API on 28 October 2026 and matched by name to
// this app's survey question ids (same structure as CS-Web-Template). A key missing here shows as
// "Needs ID" on /audit: create the field in HighLevel, then add its id below.
//
// Re-sync if the client's GHL fields change:
//   GET https://services.leadconnectorhq.com/locations/yHohxdtdZLdf0DUv8x7z/customFields?model=contact

export const ghlFieldMap: Record<string, string> = {
  // ── Computed / meta (auto-set by the app) ──
  // Project Type / Target Timeline / Estimated Budget point at Nordic-only TEXT fields (created
  // 2026-12-01). The original O'Brien dropdowns (QhNOcjRK349mkqOPg9U4, EmCelWWjJ9caHbNd5WBb,
  // Xv5zDcrcW98GWT8nHBJJ) only accept O'Brien's options, so every Nordic value was dropped.
  projectType: "bsplBlaTQGD63Tdu1zEA", // NGH Project Type (text)
  estimateLow: "5lTQLNCuc38KxPQ6jv4m", // Quote (number)
  estimateHigh: "mPVcjGGiVtRrwjE7VrGj", // Estimate – High (text)
  estimateRange: "Q57C7AXxa2nHTxWW1tk2", // Quote Range (text)
  propertyLocation: "MmloWfeY4uxourKWTLin", // Property Location (large text)
  details: "CZnRAdMA3DtectHXwtA4", // Project Details (large text)

  // ── Shared survey questions (asked by both surveys) ──
  timeline: "kNCeDqUwH7CKZV5zUG1X", // NGH Target Timeline (text)
  budget: "9hiKgqlUOgUoBASWWK2w", // NGH Estimated Budget (text)
  bedrooms: "hrxMrYmeeXHOeDmBJ0kB", // Bedrooms (dropdown)
  bathrooms: "UMS9uI0qxuSgoX01HZpk", // Bathrooms (dropdown)
  finishLevel: "wkzTofRMHefR9YbuleMa", // Finish Level (dropdown)
  performanceGoal: "eTpWCGB9yCmYhA5mPGaK", // Performance Goal (dropdown)
  designerSelected: "iNiM0cJQ7YEKxJVXJzcR", // Designer Selected (dropdown)
  financing: "GhUg38BMuEczDpNIzVog", // Financing (dropdown)
  ownerAuthorized: "CDSburyyNkz3tCgQmihw", // Owner Authorized (dropdown)

  // ── Custom-home-only questions ──
  homeType: "gHfmkBBMlT6CITzSFXwA", // Home Type (dropdown)
  landStatus: "bONFyHJhRfAYdi2AII1T", // Land Status (dropdown)
  livingAreas: "kjoQRBev5AQP7EeWWfDU", // Living Areas (dropdown)
  carSpaces: "SZ9xfcD35zvobDWjulJW", // Garage Spaces (dropdown)
  completedPlans: "Torg3xE4yabolv3ZOoj8", // Completed Plans (dropdown)
  size: "0wFzYFPZnLQC8cBIDVDV", // Home Size (text)

  // ── Garden-suite-only questions ──
  suiteType: "mo6W2mVuKgL6Tsxtz9kZ", // Suite Type (dropdown)
  intendedUse: "LlOPo1Y7D2GZnuQ1xgLM", // Intended Use (dropdown)

  // ── Contact form (discovery call) ──
  designStage: "ZnW2JK4XlTMRwqJLZc7u", // Current Design Stage (dropdown)
  projectGoals: "A7M2x1w4arz0D4MFJaY2", // Project Goals (large text)
  preferredNextStep: "4e7aAYQmutKHr2eNsX82", // Preferred Next Step (text)

  // ── Attribution (CRM attribution bridge, src/lib/attribution.ts; created 2026-12-01) ──
  leadChannel: "txRLfI1SYdZre4lpcWEz", // Lead Channel
  utmSource: "QC10aTj297sXYB3R0j9J", // UTM Source
  utmMedium: "HZm76lCAQX7ZFuk57sfM", // UTM Medium
  utmCampaign: "2BtKSn1vc2oLAe3PRcUa", // UTM Campaign
  utmKeyword: "KvVZ1tIPDscA7FahCPnd", // UTM Keyword
  utmContent: "MFYzLNfAyo0khCu2ZIao", // UTM Content
  utmMatchType: "ZAbwd8Pg0WzRDhgR6p4s", // UTM Match Type
  gclid: "tid5XWAoho6NYfAFBFKO", // Google Click Identifier (GCLID) — "GCLID" is reserved by GHL
  fbClickId: "OzVZgSIfTm8uxj5OkiSB", // FBCLID
  sessionSource: "luFVfpwGAy8TxDxFufjj", // Session Source
  sourceUrl: "7ebLDvKnnZqWbqMJb7FH", // Landing Page URL
  referrer: "8xcFKOWTarrwjJxNL5eQ", // Referrer
};

// {{contact.xxx}} merge tags for the fields above — usable in GHL workflows/emails.
export const ghlMergeTagMap: Record<string, string> = {
  timeline: "{{contact.ngh_target_timeline}}",
  budget: "{{contact.ngh_estimated_budget}}",
  projectType: "{{contact.ngh_project_type}}",
  estimateLow: "{{contact.quote}}",
  estimateHigh: "{{contact.estimate_high}}",
  estimateRange: "{{contact.quote_range}}",
  propertyLocation: "{{contact.property_location}}",
  details: "{{contact.project_details}}",
  bedrooms: "{{contact.bedrooms}}",
  bathrooms: "{{contact.bathrooms}}",
  finishLevel: "{{contact.finish_level}}",
  performanceGoal: "{{contact.performance_goal}}",
  designerSelected: "{{contact.designer_selected}}",
  financing: "{{contact.financing}}",
  ownerAuthorized: "{{contact.owner_authorized}}",
  homeType: "{{contact.home_type}}",
  landStatus: "{{contact.land_status}}",
  livingAreas: "{{contact.living_areas}}",
  carSpaces: "{{contact.garage_spaces}}",
  completedPlans: "{{contact.completed_plans}}",
  size: "{{contact.home_size}}",
  suiteType: "{{contact.suite_type}}",
  intendedUse: "{{contact.intended_use}}",
  designStage: "{{contact.current_design_stage}}",
  projectGoals: "{{contact.project_goals}}",
  preferredNextStep: "{{contact.preferred_next_step}}",
  leadChannel: "{{contact.lead_channel}}",
  utmSource: "{{contact.utm_source}}",
  utmMedium: "{{contact.utm_medium}}",
  utmCampaign: "{{contact.utm_campaign}}",
  utmKeyword: "{{contact.utm_keyword}}",
  utmContent: "{{contact.utm_content}}",
  utmMatchType: "{{contact.utm_match_type}}",
  gclid: "{{contact.google_click_identifier_gclid}}",
  fbClickId: "{{contact.fbclid}}",
  sessionSource: "{{contact.session_source}}",
  sourceUrl: "{{contact.landing_page_url}}",
  referrer: "{{contact.referrer}}",
};

// Dropdown fields only store a value that matches one of their options; /audit flags any survey
// option that doesn't. Every survey dropdown (bedrooms, finishLevel, …) matched HighLevel on
// 2026-12-01; projectType / timeline / budget are now TEXT fields, so nothing is listed here.
export const ghlFieldOptions: Record<string, readonly string[]> = {};
