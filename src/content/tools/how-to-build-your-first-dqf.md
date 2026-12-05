---
title: "How to build your first DQF (Driver Qualification File)"
description: "A step-by-step guide to the driver qualification file: which documents belong, how long each one lasts, common gaps, and how to track the next due date."
slug: "how-to-build-your-first-dqf"
category: "guide"
tags: ["dqf", "part-391", "basics"]
related: ["fmcs-part-391-dqf-requirements", "dqf-expiration-reminder-app"]
jsonLdType: "FAQPage"
pageType: "guide"
datePublished: 2026-11-13
dateModified: 2026-12-03
authorName: "dqfsuite Team"
intentLevel: "A"
prefill:
  - { key: "doc_type", value: "medical" }
  - { key: "bucket", value: "overdue" }
prefillPath: "/calc/medical/overdue/"
noindex: false
sources:
  - label: "49 CFR Part 391 (FMCSA)"
    url: "https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-391"
    scope: "US interstate motor carriers and drivers"
    updated: "2026-12-03"
    version: "2026-11-13"
---

A driver qualification file (DQF) is the record a motor carrier keeps for each driver it employs or uses. It is not a single form. It is a folder of documents that prove the driver was qualified at hire and has stayed qualified since. For a new owner-operator, the first DQF is usually assembled in a hurry after authority is granted, and the dates are entered once and then forgotten.

> Source: 49 CFR Part 391 (FMCSA) · Scope: US interstate motor carriers and drivers · Updated: 2026-12-03 · Rule version: 2026-11-13

Last updated: 2026-12-03

## What belongs in a driver qualification file?

Under 49 CFR Part 391, a DQF generally includes the driver's application, a motor vehicle record (MVR) from each state where the driver held a license in the past three years, a road test certificate or equivalent, a medical examiner's certificate, employment verification, and the annual review of the driving record. Some documents are collected once. Others repeat on a schedule.

| Document | Rule reference | One-time or recurring |
|---|---|---|
| Driver application | 49 CFR 391.21 | One-time at hire |
| Road test certificate | 49 CFR 391.31 | One-time at hire |
| Employment verification | 49 CFR 391.51(b)(2) | One-time at hire |
| Medical examiner's certificate | 49 CFR 391.45(b) | Recurring, certificate expiration date |
| MVR pull | 49 CFR 391.25(c)(2) | Recurring, every 12 months |
| Annual review of driving record | 49 CFR 391.25(a) | Recurring, every 12 months |
| CDL expiration | 49 CFR Part 383 | Recurring, date on the license |

Separate the folder into two ideas: one-time documents that prove the driver was qualified at hire, and recurring documents that need a new date on a regular cadence. A folder that mixes the two tends to look complete while a recurring date quietly passes.

## Which documents are one-time at hire?

- **Road test certificate.** 49 CFR 391.31. The road test is a one-time document unless the driver changes employers or the certificate is no longer valid under the rule.
- **Employment verification.** 49 CFR 391.51(b)(2). The file should show that the previous employer's safety performance history was requested and reviewed.
- **Driver application and related hiring records.** These are also one-time and are not date calculations.

One-time does not mean "file it and forget it." If a driver leaves and is rehired, or if the operation changes from non-CDL to CDL, the one-time documents may need to be refreshed. The tracker shows them as "on file" instead of inventing a due date.

## Which documents repeat, and when is the next date due?

- **Medical examiner's certificate.** 49 CFR 391.45(b). The certificate itself carries an expiration date, and that date always wins. A 24-month estimate is a fallback, not a guarantee; examiners can issue a shorter certificate.
- **MVR pull.** 49 CFR 391.25(c)(2). The next pull is generally due 12 months after the last one. Enter the date the report was actually pulled, not the date it was filed.
- **Annual review of driving record.** 49 CFR 391.25(a). Twelve months after the last review is a useful planning date.
- **CDL expiration.** 49 CFR Part 383. CDL validity is set by the issuing state. Enter the date printed on the license.

## How do you build the file in the right order?

1. **Start with the driver, not the folder.** Create one record per driver. The label is only for you.
2. **Enter the dates you can prove.** Pull the medical certificate, the last MVR, the license, and the last annual review. If a date is missing, leave it blank rather than guessing.
3. **Mark one-time documents as on file.** The tracker will not turn them into recurring due dates.
4. **Write down the next date for each recurring item.** The tracker groups dates into overdue, 30-day, and 60-day buckets.
5. **Back up the file.** Export a JSON backup before clearing browser data or moving to another device.

## What gaps appear in a first DQF?

- Using the issue date as the medical expiration date.
- Recording the MVR file date instead of the pull date.
- Assuming a CDL lasts a fixed number of years.
- Skipping the annual review because the MVR is current.
- Keeping the only copy in one browser profile.

## FAQ

### Is a DQF required for non-CDL drivers?

Yes, in most interstate operations. Part 391 applies to drivers of commercial motor vehicles as defined in the rule, and many non-CDL drivers of vehicles over the weight thresholds are covered. Check the definition that applies to your operation rather than assuming CDL status decides it.

### How long do I keep a DQF?

The file must generally be kept for the duration of employment and for a period after the driver leaves, as set by 49 CFR 391.51. The exact retention period depends on the document and the rule text in force; keep the file until you have confirmed the applicable retention requirement.

### What happens if a medical certificate expires?

The driver generally cannot operate a commercial motor vehicle until a new certificate is issued. The tracker flags the expiration, but it does not extend it. Treat the printed expiration date as the deadline, not a reminder.

### Can I keep the DQF only in a browser?

The tracker stores labels and dates in your browser's localStorage. That is convenient, not archival. Export a JSON backup and keep the underlying documents in a separate, access-controlled folder.
