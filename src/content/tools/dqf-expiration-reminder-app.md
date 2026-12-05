---
title: "DQF expiration reminder: how to track due dates without a spreadsheet"
description: "How to keep medical, MVR, CDL, and annual review dates visible for up to five drivers using a browser-only tracker and a JSON backup habit."
slug: "dqf-expiration-reminder-app"
category: "guide"
tags: ["reminder", "expiration", "small-fleet"]
related: ["how-to-build-your-first-dqf", "fmcs-part-391-dqf-requirements"]
jsonLdType: "Article"
pageType: "guide"
datePublished: 2026-12-03
dateModified: 2026-12-03
authorName: "dqfsuite Team"
intentLevel: "B"
prefill:
  - { key: "doc_type", value: "cdl" }
  - { key: "bucket", value: "30" }
prefillPath: "/calc/cdl/30/"
noindex: false
sources:
  - label: "49 CFR Part 391 date requirements"
    url: "https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-391"
    scope: "medical, MVR, annual review, CDL"
    updated: "2026-12-03"
    version: "2026-11-13"
---

The smallest useful DQF reminder is a list of drivers, the dates that move, and a sorted view of what is due next. A spreadsheet can hold that, but it rarely survives a phone call, a browser switch, or a forgotten tab. A browser-only tracker keeps the list one click away and sorts the next dates automatically.

> Source: 49 CFR Part 391 date requirements · Scope: medical, MVR, annual review, CDL · Updated: 2026-12-03 · Rule version: 2026-11-13

Last updated: 2026-12-03

## What should a reminder show?

A practical reminder answers three questions without opening each file:

1. Which date is overdue right now?
2. Which date falls inside the next 30 days?
3. Which date falls inside the next 60 days?

The tracker groups all drivers into those buckets and surfaces the three most urgent items in a fleet summary. That is enough for a one-person operation to act before a deadline becomes a violation. Anything outside those windows is background noise: a clean file with a date eight months away does not need a weekly look.

## Which dates should the tracker hold?

A reminder is only as good as the dates behind it. Enter the date printed on the document for anything that expires, and the date the event actually happened for anything that repeats on a twelve-month cycle.

| Document | Date to enter | Typical cycle |
|---|---|---|
| Medical examiner's certificate | Expiration date printed on the certificate | Up to 24 months, shorter if the examiner limits it |
| CDL or state license | Expiration date printed on the license | Set by the issuing state |
| Annual MVR pull | Date the report was actually pulled | Every 12 months |
| Annual review of driving record | Date the review was completed | Every 12 months |
| Road test certificate | Date the test was passed | One-time, marked on file |
| Employment verification | Date the response was received | One-time, marked on file |

> Source: [49 CFR Part 391 date requirements](https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-391) · Scope: document dates and renewal cycles · Updated: 2026-12-04 · Version: 2026-11-13

Two habits protect the table. First, never enter the filing date in place of the event date; the distance between the two is the most common reason a reminder fires late. Second, leave an unknown date blank instead of estimating it, because a guessed date looks current and hides the gap. When a date is unclear, verify with 49 CFR Part 391 or counsel rather than trusting a number from memory.

## How do you build the reminder in four steps?

1. Add each driver with a label you recognize; names are optional.
2. Enter the medical expiration date, the last MVR pull date, the last annual review date, and the CDL expiration date.
3. Mark one-time documents such as the road test and employment verification as on file.
4. Review the overdue and 30-day buckets once a month, then clear the items you have renewed.

Step two decides whether the tracker works. If only the medical date is entered, the tool cannot warn about a stale MVR or a missed annual review. Step four decides whether it stays useful: a list that is reviewed once and never cleared slowly fills with obsolete items, and the real deadline disappears in the clutter.

## When is an item overdue, and when is it only due soon?

An item is overdue when its date has passed. It is due soon when it falls inside the next 30 days, and it is worth planning when it falls between 31 and 60 days out. The three buckets need three different actions:

- Overdue needs a decision today: hold the driver, renew the document, or record why the driver is not operating.
- Due soon needs an appointment, because a medical exam and an MVR request both take lead time.
- Due later needs a note: put it on the calendar and leave it alone until it moves.

Treat the printed expiration date as the deadline, not as a reminder. A reminder that fires on the deadline has already failed.

## How do you keep a backup outside the browser?

localStorage is tied to one browser profile. Clearing site data, switching devices, or using a private window removes the list. Export a JSON backup after each update and store it with your other records. The export contains the labels and dates you entered, so treat it like any other personnel record.

A simple habit: export after every change, name the file with the date, and keep it in the same access-controlled folder as the paper documents. Open the file once a quarter to confirm it still loads. A backup you cannot read is the same as no backup.

## What should you check each month?

A ten-minute monthly pass keeps the list honest:

1. Open the overdue bucket and resolve every item, or write down why it stays.
2. Book appointments for anything in the 30-day bucket.
3. Confirm that each renewed document now carries a new date.
4. Re-export the backup and replace the older copy.
5. Compare the tracker against the paper folder once a quarter, not every month.

## FAQ

### Does the tracker send my driver dates anywhere?

No. Dates and labels stay in your browser. The optional analytics described in the privacy policy record event names and bucketed counts, never driver names, dates, or backup contents.

### How many drivers can I track?

Up to five drivers per browser in this build. A larger fleet needs a different storage design, not a bigger spreadsheet.

### What happens when a rule changes?

The rule version label on the page and in the footer shows when the date logic was last reviewed. If a citation changes, treat the tracker output as a planning estimate and confirm against the current eCFR text.

### Can the tracker replace the official file?

No. It stores dates and labels, not documents. The file itself is the set of records described in 49 CFR Part 391; the tracker only tells you when to open it.
