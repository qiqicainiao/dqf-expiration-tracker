---
title: "CDL medical renewal tracker: 30 and 60 day warnings"
description: "A CDL medical certificate renewal tracker: the printed expiration date, 30-day and 60-day warning windows, the fields to store, and the renewal steps."
slug: "cdl-medical-renewal-tracker"
category: "calculator"
tags: ["cdl medical", "renewal", "tracker"]
related: ["dqf-expiration-reminder-app", "how-to-build-your-first-dqf", "free-dqf-tracker"]
jsonLdType: "WebPage"
pageType: "tool"
datePublished: 2026-12-04
dateModified: 2026-12-04
authorName: "dqfsuite Team"
intentLevel: "B"
prefill:
  - { key: "doc_type", value: "medical" }
  - { key: "bucket", value: "60" }
prefillPath: "/calc/medical/60/"
noindex: false
sources:
  - label: "FMCSA medical requirements"
    url: "https://www.fmcsa.dot.gov/medical/driver-medical-requirements"
    scope: "medical examiner's certificate"
    updated: "2026-12-04"
    version: "current FMCSA page"
  - label: "49 CFR Part 391"
    url: "https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-391"
    scope: "physical qualification and certificate expiration"
    updated: "2026-12-04"
    version: "current eCFR text"
---

A CDL medical tracker watches one date that can stop a driver from working: the expiration printed on the medical examiner's certificate. The tool records that date once, sorts drivers into 30-day and 60-day warning buckets, and shows what to reorder. This page covers the renewal timeline, the fields worth storing, and the steps that keep a certificate current.

The timeline varies by state and examiner, so verify each requirement with current 49 CFR Part 391 rather than relying only on the windows shown here.

## How far ahead should a CDL medical renewal start?

The printed expiration is the deadline, and the work to replace it begins earlier than most drivers expect. A medical exam needs an appointment, the examiner needs time to complete the paperwork, and the driver needs the new certificate in hand before the old one lapses. A workable plan starts the conversation 60 days out and books the exam inside the 30-day window. A driver with a condition that needs monitoring should start sooner, because the examiner may issue a shorter certificate than the usual maximum. Confirm the applicable requirement in 49 CFR Part 391 rather than relying on memory.

## What do the 30-day and 60-day windows mean?

The two windows are planning buckets, not rule deadlines. They exist so a date does not turn into a surprise on the morning it expires.

| Window | Typical action | Who acts |
|---|---|---|
| More than 60 days out | Confirm the printed date and the examiner | Driver |
| 60 days out | Book the exam and block the calendar | Driver, with dispatch |
| 30 days out | Exam completed; new certificate expected | Driver |
| 7 days out | Certificate in hand, or the driver is held | Carrier |
| Day 0 | The old certificate expires | — |
| Overdue | No driving until a valid certificate exists | Carrier |

> Source: [FMCSA medical requirements](https://www.fmcsa.dot.gov/medical/driver-medical-requirements) · Scope: medical examiner's certificate · Updated: 2026-12-04 · Version: current FMCSA page

The buckets do not override the document. If the certificate says a date, that date controls, and if the state CDL cycle runs on a different clock, track both under Part 383. When the rule text and the bucket disagree, the rule text wins; verify with 49 CFR Part 391.

## Which fields belong in a CDL medical tracker?

A tracker that stores only a name and a date will pass the first month and fail the first audit. The fields below are the ones that answer a question later.

| Field | Why it matters | Example |
|---|---|---|
| Driver label | Ties the record to a person without a full name | Driver A |
| Certificate expiration | The controlling date | Date printed on the certificate |
| Exam date | Shows how fresh the certificate is | Date of the exam |
| Examiner name | Supports a lookup if the certificate is questioned | Name on the certificate |
| Restriction noted | Some certificates carry a limitation | Corrective lenses |
| CDL expiration | A separate state-issued date | Date on the license |
| Warning sent | Evidence that someone acted | 60-day note |

> Source: [49 CFR Part 391](https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-391) · Scope: physical qualification records · Updated: 2026-12-04 · Version: current eCFR text

The restriction line is easy to skip and worth keeping. A certificate limited to corrective lenses or to a limited time frame changes what the driver may do, and a tracker that hides the limitation gives false comfort.

## How do you run the renewal itself?

1. Read the expiration date from the certificate, not from the exam date and not from the date the file was updated.
2. Book the exam with a qualified examiner and confirm any requirement in 49 CFR Part 391 that applies to the driver.
3. Attend the exam with the current CDL and any needed corrective lenses or records.
4. Receive the new certificate and enter its printed expiration the same day, replacing the old date rather than adding a second row.
5. Export the backup, and confirm with the issuing state agency whether the certificate must be submitted or shown.

Step four is where most trackers drift. A new row added beside the old one doubles the list and leaves the expired date in the overdue bucket forever.

## Why track CDL and medical separately?

They are two documents, two issuers, and two dates. A CDL can run for years while the medical certificate lapses in a month, and a driver with a current medical card can still lose privileges when the license expires. One combined date hides which document moved, and the failure looks sudden even though the record warned about it 60 days earlier.

Keeping them apart also keeps the response honest. A lapsed license is a state renewal problem; a lapsed medical certificate is an exam scheduling problem. Different fixes, different lead times.

## FAQ

### Does the tracker replace the medical certificate?

No. The tracker stores a date and a label. The certificate itself is the record, and it must exist in the qualification file.

### How early is too early to renew?

Renewing early is usually harmless, but the new expiration is set at the exam, so renewing months ahead may shorten the next cycle by the same margin. Plan the 60-day window and avoid renewing a year early.

### What if the examiner issues a shorter certificate?

Enter the printed date as it is. A short certificate is a signal to check back sooner, so set the next review from that date rather than assuming the usual maximum.

### Can I track a non-CDL driver's medical card?

Yes, in most interstate operations the medical qualification requirement follows the commercial motor vehicle definition rather than CDL status. Confirm the definition that applies to your operation with 49 CFR Part 391.

Last updated: 2026-12-04
