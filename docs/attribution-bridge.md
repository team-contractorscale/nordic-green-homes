# UTM attribution bridge — Nordic Green Homes

Status as of 2026-12-01. Code: `src/lib/attribution.ts`, wired in `src/lib/form-tracking.ts`
(`attachAttribution`) and `src/routes/__root.tsx` (`captureAttribution`). Ported from
CS-Web-Template's CRM attribution bridge.

## What the site now does

1. **Capture (first touch).** On whatever page a visitor lands on, the site stores in
   `localStorage["attribution:v1"]`: `utm_source`, `utm_medium`, `utm_campaign`,
   `utm_term`/`utm_keyword`, `utm_content`, `utm_matchtype`, `gclid`, `gbraid`, `wbraid`,
   `gad_source`, `gad_campaignid`, `campaign_id`, `ad_group_id`, `ad_id`, `fbclid`, the landing
   page URL, the referrer and a session source (`Campaign: google`, `Organic: Google`,
   `Referral: x.com`, `Direct traffic`). First values are never overwritten.
2. **Classify.** Each lead gets one channel tag value:

   | Tag value | Rule |
   | --- | --- |
   | `s - paid search` | gclid / gbraid / wbraid / gad_source / gad_campaignid present, or utm_source google + paid medium (cpc, ppc, paid…) |
   | `s - paid social` | utm_source facebook/instagram/meta/tiktok/linkedin/x + paid medium, or fbclid with no UTMs |
   | `s - paid other` | any other source with a paid medium |
   | `s - campaign` | utm_source set, non-paid medium (e.g. email, newsletter) |
   | `s - organic search` | no UTMs, referrer is Google/Bing/DuckDuckGo/Yahoo |
   | `s - organic social` | no UTMs, referrer is a social site |
   | `s - referral` | any other external referrer |
   | `s - direct` | nothing above |

3. **Send.** Every form submission (both estimate surveys and the `/contact` form, via
   `postTrackingEvent`) now carries:
   - **Form submission fields:** `lead_channel`, `utm_source`, `utm_medium`, `utm_campaign`,
     `utm_keyword`, `utm_content`, `utm_match_type`, `gclid`, `fb_click_id`, `source_url`,
     `referrer`, `session_source`, `form_page` (only the ones that have a value). These are
     visible on the form submission record in HighLevel.
   - **Note text:** a `⚙️ SYSTEM LOG — Website attribution` block appended to the existing
     **Project Details** contact field (`{{contact.project_details}}`), for example:

     ```text
     ⚙️ SYSTEM LOG — Website attribution (Nordic Green Homes site)
     📋 Project Conversation submitted
     Traffic channel: s - paid search
     UTM Source: google
     UTM Medium: cpc
     UTM Campaign: nordic-test
     UTM Keyword: passive house bc
     GCLID: TEST123
     Session Source: Campaign: google
     Landing Page: https://nordicgreenhomes.ca/?utm_source=google&...
     Form Page: /contact
     ```

   Verified locally on 2026-12-01 with a headless browser (request intercepted, nothing sent to
   the CRM).

## Tags and notes (same as CS-Web-Template)

The lead still arrives through HighLevel's external-tracking event (that endpoint can't tag or
write notes). Right after it, the browser calls **`/api/lead-tags`**
(`src/routes/api.lead-tags.ts`), the port of the template's `/api/lead` + `/api/estimate-lead`.
It calls the HighLevel API directly:

1. `POST /contacts/upsert` (matched by email/phone) with **tags**:

   | Form | formId | Tags added |
   | --- | --- | --- |
   | Custom home estimate | `estimate-customHome` | `estimate`, `Luxury Custom Home`, `s - <channel>` |
   | Garden suite estimate | `estimate-gardenSuite` | `estimate`, `Garden Suite`, `s - <channel>` |
   | Contact page | `project-conversation` | `contact-page-form`, `s - <channel>` |

   Contact `source` is set to `Website — Estimate Funnel` or `Website — Contact Page Form`.
2. `POST /contacts/{id}/notes` with a **timeline note**: the submitted summary (answers /
   goals) followed by the `⚙️ SYSTEM LOG — Website attribution` block shown above.

The channel tag is computed on the server, and tags come from a fixed list per form, so the public
endpoint can't add arbitrary tags. A failed tag or note call never blocks the lead.

**Required to switch it on:** set server env vars in AI Studio (project secrets / environment):

| Variable | Value |
| --- | --- |
| `GHL_PIT_TOKEN` | Private Integration token for location `yHohxdtdZLdf0DUv8x7z`, scopes `contacts.write` + `contacts.readonly` |
| `GHL_LOCATION_ID` | optional; defaults to `yHohxdtdZLdf0DUv8x7z` |

Until `GHL_PIT_TOKEN` is set, the route answers `{ skipped: true }` and leads still arrive
untagged (verified locally).

## HighLevel sync (done 2026-12-01 with the location's Private Integration token)

The token is stored only in `.env.local` (git-ignored). Every field id in the code was checked
against the location (`yHohxdtdZLdf0DUv8x7z`): all 26 existing mappings still exist.

**Fixed: three dropdowns were silently dropping every Nordic value.** Project Type, Target
Timeline and Estimated Budget are O'Brien's dropdowns (options like "Custom Garage Build",
"3 - 6 months", "$250k - $500k"), so the values Nordic sends never matched and were discarded.
Adding Nordic's options would have shown them on O'Brien's own forms, so instead the site now
writes to new Nordic-only text fields. O'Brien's dropdowns are untouched.

**Created 15 contact custom fields (TEXT):**

| Field | Id | Merge tag |
| --- | --- | --- |
| NGH Project Type | `bsplBlaTQGD63Tdu1zEA` | `{{contact.ngh_project_type}}` |
| NGH Target Timeline | `kNCeDqUwH7CKZV5zUG1X` | `{{contact.ngh_target_timeline}}` |
| NGH Estimated Budget | `9hiKgqlUOgUoBASWWK2w` | `{{contact.ngh_estimated_budget}}` |
| Lead Channel | `txRLfI1SYdZre4lpcWEz` | `{{contact.lead_channel}}` |
| UTM Source | `QC10aTj297sXYB3R0j9J` | `{{contact.utm_source}}` |
| UTM Medium | `HZm76lCAQX7ZFuk57sfM` | `{{contact.utm_medium}}` |
| UTM Campaign | `2BtKSn1vc2oLAe3PRcUa` | `{{contact.utm_campaign}}` |
| UTM Keyword | `KvVZ1tIPDscA7FahCPnd` | `{{contact.utm_keyword}}` |
| UTM Content | `MFYzLNfAyo0khCu2ZIao` | `{{contact.utm_content}}` |
| UTM Match Type | `ZAbwd8Pg0WzRDhgR6p4s` | `{{contact.utm_match_type}}` |
| Google Click Identifier (GCLID) | `tid5XWAoho6NYfAFBFKO` | `{{contact.google_click_identifier_gclid}}` |
| FBCLID | `OzVZgSIfTm8uxj5OkiSB` | `{{contact.fbclid}}` |
| Session Source | `luFVfpwGAy8TxDxFufjj` | `{{contact.session_source}}` |
| Landing Page URL | `7ebLDvKnnZqWbqMJb7FH` | `{{contact.landing_page_url}}` |
| Referrer | `8xcFKOWTarrwjJxNL5eQ` | `{{contact.referrer}}` |

"GCLID" alone is reserved by HighLevel (it conflicts with a built-in field), hence the longer
name, the same one CS-Web-Template uses. The ids are in `ghlFieldMap` and `ATTRIBUTION_FIELD_IDS`.
Attribution fields are written twice: by the tracking event and by `/api/lead-tags` on upsert.

**Existing channel tags differ slightly.** The location already has `s - direct`, `s - organic`,
`s - paid search`, `s - paid social`, `s - referral` and `s - social`, probably used by the
"[TRACKING] Source Update" workflow. The bridge uses the template's names, so `s - organic search`,
`s - organic social`, `s - paid other` and `s - campaign` will be created as new tags on the
first matching lead. Decide whether to keep the template names or map to the existing ones.

## What to do in HighLevel

### 1. Custom fields

Done (see above). Use the merge tags in emails and workflows.

### 2. Update the lead workflow

The site now adds the tags and the note itself, so the workflow no longer has to build them:

- **Trigger:** Contact Tag Added, filtered on `estimate` or `contact-page-form`. This fires once
  the contact is tagged and noted. Alternatively, keep External Form Submitted with the formIds
  above.
- **Branch by channel:** If/Else on *Contact Tags includes* `s - paid search`, `s - paid social`,
  and so on, for any channel-specific follow-up or pipeline source.
- **Remove** any workflow step that adds a note from Project Details or tags the channel, to avoid
  duplicates.
- Keep the existing estimate / follow-up steps.
- Optional: for `s - paid search`, the GCLID field (once created) enables offline conversion
  upload to Google Ads later.

### 3. Set `GHL_PIT_TOKEN` in AI Studio

Locally it is in `.env.local`. For the live site, add `GHL_PIT_TOKEN` (and optionally
`GHL_LOCATION_ID`) to the AI Studio project's server environment. Without it the live site skips
tags and notes.

### 4. Test

Open the live site with
`?utm_source=google&utm_medium=cpc&utm_campaign=test&gclid=TEST123`, then submit a form with a
test email. Confirm on the contact: tags `contact-page-form` (or `estimate` + survey) and
`s - paid search`, the SYSTEM LOG note on the timeline, and (after step 1) the UTM fields filled. Delete the test contact afterwards.

## Known limits

- First touch only. A returning visitor keeps their original source (clear
  `localStorage["attribution:v1"]` to retest).
- Attribution is per browser. A lead who lands on mobile and converts on desktop shows as direct.
- The chat widget (HighLevel's own) is not covered by this bridge; it uses HighLevel's native
  tracking.
