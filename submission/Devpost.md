# Offcut

**A browser agent that checks the scrap rack before you buy another sheet.**

[Open Offcut](https://dewforest.github.io/offcut-network/site/) · [Source](https://github.com/Dewforest/offcut-network) · [Partner demo](https://dewforest.github.io/offcut-network/site/partner/) · [Reusable client](https://github.com/Dewforest/offcut-network/blob/main/site/partner/client.js)

## Inspiration

The difficult question in a small woodshop is often whether to buy one more sheet. A leftover panel can have enough area and still be a few millimetres too short once the blade takes its share. A useful assistant should show which pieces fit, where the saw would pass and what the purchase would cost.

## What it does

Offcut takes a rectangular cut list, stock dimensions, grain preference, kerf and a small rack of offcuts. It compares a fresh-only plan with a reuse plan. Select a part to locate it, inspect each cut, then export a printable layout, an ordered CSV or a replayable JSON file.

The sample record console uses ten panels. With a 1,200 mm remnant the search still needs two $84 sheets. A 1,320 mm piece fits two 640 mm sides with the kerf included. A second remnant takes both dividers. The verified estimate changes from $168 to $84, material yield rises from 55.9% to 81.7%, and the tradeoff is one extra cut. These are worked example numbers.

## How it works

An open JSON network runs in the browser. A bench manager reads the job, a stock scout compares layouts and a cut auditor replays every cut. Find savings routes these calls locally without an API key. Optional model chat connects the same network to a visitor-selected provider. The approval card shows the destination, current revision and estimate. A stale or declined change cannot replace a plan.

A partner site can submit anonymous dimensions and prices to a read-only quote tool. In the included shelf configurator a single remnant brings a four-panel order down from $76 to $38. The partner cannot read the workshop's open project or change it. The bridge client, material solver and standalone verification command are reusable under Apache 2.0.

## What was difficult

A plausible drawing can hide an impossible cut sequence. Offcut records the parent rectangle, reference edge and retained width or height for each cut. A separate pass starts from the stock, replays the sequence and balances finished area, kerf and remainders. This also provides a way to check a downloaded plan away from the website.

A small local model initially confused a panel width with a sheet width. The job reader now distinguishes new-sheet fields explicitly. The chat shows computed stock facts alongside the model answer. The comparison and verifier do their own arithmetic.

## Testing instructions

1. Open the planner. Use **Reset sample** if needed. No sign-in or model setup is required.
2. Choose **Find savings → See agent calls**. Cancel once and check that the price stays at $168.
3. Run the comparison again and confirm the reuse plan. Inspect **Offcut 1**, **Offcut 2** and **Cut order**. Export the complete JSON and replay it using the [verification instructions](https://github.com/Dewforest/offcut-network/blob/main/TESTING.md).
4. Open the [partner demo](https://dewforest.github.io/offcut-network/site/partner/), request a quote, clear the remnant and request another quote.
5. Optional model test. Choose **Ask agent**, set up a tool-capable provider, then ask “What are the exact current dimensions and prices of one new sheet in my current workshop job? Use the website_read_job tool before answering.”

The original browser recording shows the earlier chat dialog. The published version opens chat above the planner and keeps it open when saving model settings.

## Built with

Browser JavaScript, SVG, JSON Schema, the Cognizant Agentic Web reference runtime, Playwright, a custom guillotine packing search and an independent geometric verifier. Development used AI coding assistance. The reference runtime and bridge HTML are credited in the [source notice](https://github.com/Dewforest/offcut-network/blob/main/NOTICE).

## Next steps

Test the export with real community shops and add optional edge trimming and defect zones. Today’s search works on measured, usable rectangles of one material and thickness. The layout is a planning aid and cannot evaluate machine or material condition.

---

## Video field · preparation note only

The [challenge page](https://cognizant-agenticweb.devpost.com/) requires the entrant's own explanation and excludes AI-generated explanations. The [official rules](https://cognizant-agenticweb.devpost.com/rules) recommend an entrant explanation in section 4. The [existing YouTube preview](https://www.youtube.com/watch?v=u01nG0tgQDg) uses synthetic speech. Leave the video field open until the entrant records a personal walkthrough. Replace any preview URL there with the new public YouTube link. See the [submission checklist](Submission-checklist.md).
