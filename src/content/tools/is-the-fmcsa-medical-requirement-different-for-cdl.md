---
title: "Is the FMCSA medical requirement different for CDL drivers?"
description: "How medical certification differs for CDL and non-CDL drivers, how long the certificate lasts, and where the interstate and intrastate lines change the answer."
slug: "is-the-fmcsa-medical-requirement-different-for-cdl"
category: "faq"
tags: ["cdl", "medical", "fmcsa"]
related: ["dqf-vs-annual-review", "how-to-build-your-first-dqf", "fmcs-part-391-dqf-requirements"]
jsonLdType: "FAQPage"
pageType: "faq"
datePublished: 2026-12-04
dateModified: 2026-12-04
authorName: "dqfsuite Team"
intentLevel: "C"
prefill:
  - { key: "doc_type", value: "medical" }
  - { key: "bucket", value: "60" }
prefillPath: "/calc/medical/60/"
noindex: false
sources:
  - label: "FMCSA driver medical requirements"
    url: "https://www.fmcsa.dot.gov/medical/driver-medical-requirements"
    scope: "medical examiner's certificate for CMV drivers"
    updated: "2026-12-04"
    version: "2026-11-13"
  - label: "eCFR Title 49, Part 383"
    url: "https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-383"
    scope: "CDL medical certification and self-certification"
    updated: "2026-12-04"
    version: "2026-11-13"
---

The medical requirement is not split into two rulebooks. A CDL driver and a non-CDL driver of a commercial motor vehicle both need a valid medical examiner's certificate under 49 CFR Part 391; the difference is how the certificate is recorded, who checks it, and which extra state requirements apply to the CDL.

## Does the FMCSA medical requirement differ for CDL and non-CDL drivers?

The physical qualification standard itself is the same rule. Part 391 sets the baseline for drivers of commercial motor vehicles in interstate commerce, and that baseline applies whether or not the driver holds a CDL. What changes is the paperwork path around the certificate.

A CDL holder certifies an operating category with the licensing state, and the state records the medical status against the driving record. A non-CDL driver of a qualifying CMV does not file that declaration, so the certificate lives mainly in the carrier's driver qualification file. The CDL adds a state-facing layer; it does not replace the underlying medical standard.

| Point | CDL driver, interstate | Non-CDL CMV driver, interstate |
|---|---|---|
| Medical examiner's certificate | Required | Required when the vehicle meets the CMV definition |
| Underlying standard | 49 CFR Part 391 | 49 CFR Part 391 |
| Where the certificate is tracked | State licensing record, plus the carrier file | Carrier driver qualification file |
| Self-certification of operating category | Required under Part 383 | Not applicable |
| Who checks it before dispatch | Carrier, and the state at renewal | Carrier |
| Effect of an expired certificate | Driver is generally not qualified to operate | Driver is generally not qualified to operate |

> Source: [FMCSA driver medical requirements](https://www.fmcsa.dot.gov/medical/driver-medical-requirements) · Scope: medical examiner's certificate for CMV drivers · Updated: 2026-12-04 · Version: 2026-11-13

The table is a planning aid. Definitions and citations change, so confirm a disputed point with 49 CFR Part 391 or Part 383 rather than this summary.

## How long is a medical examiner's certificate valid?

The printed expiration date controls, and it is not always the same length. Twenty-four months is a common maximum, but an examiner can issue a shorter certificate when a condition needs monitoring, and some drivers are issued certificates tied to a shorter review cycle. Never assume a fixed two years and never enter the issue date in place of the expiration date.

For a CDL holder the expiry also propagates to the state record, so a lapsed certificate can affect the driving privilege as well as the file. For a non-CDL driver the consequence sits primarily with the carrier's qualification file and the driver's ability to be dispatched. Either way, the date on the card is the deadline, not a reminder.

## Where is the line between interstate and intrastate rules?

Part 391 is written around interstate commerce. A driver who never crosses a state line may fall under state requirements instead, and those requirements can differ from the federal baseline in ways this page does not attempt to describe. The safe answer for an intrastate-only operation is to check the state's own rules and the state's medical certification process, then confirm the federal baseline still applies where the operation touches interstate commerce.

The boundary matters most for small carriers that assume a CDL settles the question. It does not: the vehicle definition and the nature of the operation decide which rule applies, and the state may add requirements on top. When the answer is unclear, verify with 49 CFR Part 391 and the relevant state rules.

## How should the medical date be recorded in a DQF?

Record two things and keep them separate: the expiration date printed on the certificate and the date the new certificate was received. The first is the deadline the tracker watches; the second tells you when the file was actually refreshed. Mixing them produces a file that looks updated on the day it was filed but still carries an old expiry.

Keep the certificate itself with the file rather than only its date. A tracker can warn you about the date, but it cannot produce the certificate during a review, and a date without the document behind it is not evidence.

## FAQ

### Do non-CDL drivers need a DOT medical card?

Not every non-CDL driver, but many do. The trigger is whether the driver operates a commercial motor vehicle as the rule defines it, not whether the driver holds a CDL. Check the vehicle definition against your operation, and verify with 49 CFR Part 391 when the answer is close.

### Can a CDL holder drive on an expired medical certificate?

Generally no, not while operating a CMV that requires qualification. The certificate's expiration ends the qualification until a new one is issued. The state record may also reflect the lapse, so renew before the date rather than after it.

### Does a CDL medical certificate work for a non-CDL driving job?

The certificate is issued to the driver by a medical examiner listed on the national registry, and the same certificate can support qualification in a non-CDL CMV role. What differs is where it is filed and who checks it, not the document itself. Confirm the examiner and certificate meet the current Part 391 requirements.

### What changes if the driver never leaves the state?

Potentially a lot, and not in a direction this page can promise. Intrastate-only operations may follow state medical requirements rather than the federal interstate baseline, and states can differ. Verify with the state's rules and, where interstate commerce is involved, with 49 CFR Part 391.

Last updated: 2026-12-04
