---
title: "What are the requirements for an electronic DQF?"
description: "How an electronic driver qualification file meets legibility, copy, access, backup, and retention rules under 49 CFR Part 391 and 390.31."
slug: "dqf-electronic-records-requirements"
category: "retention"
tags: ["dqf", "electronic-records", "retention", "copies"]
related: ["how-long-to-keep-dqf-records", "dqf-expiration-reminder-app"]
questions:
  - q: "Are electronic driver qualification files allowed?"
    a: "Part 391 does not require paper. Section 391.51(a) requires a qualification file for each employed driver, and 49 CFR 390.31 permits legible copies that accurately reflect the required information to be kept in place of originals. FMCSA guidance has treated electronic files as acceptable when they meet the same content, legibility, and availability standards as paper. The permission is conditional, not automatic: the electronic version must be complete, readable, and producible on request. A document that exists only as an unreadable image does not satisfy the copy standard merely because it is stored somewhere in a folder."
  - q: "What makes an electronic DQF legible and usable?"
    a: "Legibility means a reviewer can read the document on screen and in print without special tools. Scans should be straight, complete, and sharp enough to read dates, names, and certificate numbers. Usability means the file is organized by driver and searchable by document type and date, so an annual MVR, a medical certificate, or a review note can be located in seconds. Keep the same document set required by 391.51(b); an electronic index that omits a required record is still an incomplete file. Test a sample file on a machine other than the one that created it."
  - q: "What retention period applies to an electronic DQF?"
    a: "The medium does not shorten the clock. Section 391.51(c) requires the qualification file to be kept for as long as the driver is employed and for three years afterward, except for the records listed in 391.51(d), which may be removed three years after execution. An electronic system should enforce those rules rather than rely on memory. That means retention labels or folders that mirror the rule, plus a documented deletion process. Deleted records should remain recoverable until the retention period ends; a recycle bin that empties on a fixed schedule is not a retention policy."
  - q: "What backup and access controls are expected?"
    a: "Expectations are practical: the file must survive a lost laptop, a failed drive, or a departed employee. Keep an off-device backup, test restoration periodically, and restrict editing so records cannot be silently altered. Access should be role-based. The person who reviews driving records may need edit rights, while dispatchers may need read-only access to expiration status. Log who viewed or changed a record when the system supports it. The 390.31 copy standard is about accurate reproduction, and a corrupted or partially restored file fails that standard even when a backup file exists."
  - q: "How should an electronic DQF be presented during an audit?"
    a: "Produce the requested documents in a format the investigator can use, usually a readable PDF or a screen view showing the original image. Be ready to show the full set for a named driver, not just a dashboard. Section 391.25(c)(2) makes the review note and the reviewer's name part of the file, so an electronic system must store those fields rather than only a status badge. Keep a simple index by driver and date, and know how to export it. If a document lives in a third-party portal, confirm you can retrieve and print it without the vendor's help."
datePublished: 2026-12-04
dateModified: 2026-12-04
authorName: "dqfsuite Team"
prefill:
  - { key: "doc_type", value: "annual" }
  - { key: "bucket", value: "30" }
prefillPath: "/calc/annual/30/"
sources:
  - label: "49 CFR Part 391 (FMCSA)"
    url: "https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-391"
    scope: "US interstate motor carriers and drivers"
    updated: "2026-12-04"
    version: "2026-12"
noindex: false
---

An electronic DQF is not a separate rulebook. Part 391 still defines what the file must contain and how long it stays available, while 49 CFR 390.31 addresses copies. Going paperless changes where evidence lives and who can reach it. Audits find problems there: unreadable scans, single-laptop folders, and untested backups.

Not legal advice; verify with current 49 CFR Part 391 / counsel.
