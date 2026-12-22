# User feedback on webpage change monitors

**Evidence strength (read first).** Collected 22 Dec 2026.
- **[GH]** = read directly on GitHub. +1 = thumbs-up count; c = comments. Users are technical self-hosters, and some issues are the maintainer's own.
- **[S]** = search-result summary only. G2, Trustpilot, Mozilla Add-ons, Hacker News search and the Wisconsin blog were blocked, so wording is second-hand, mostly undated, and the exact review page is unconfirmed.
- No Reddit threads surfaced. No source gives comparable frequency across tools; the ranking is my judgement.

## What are the top complaints?

### Takeaway
False alerts lead in reviews of commercial tools. Notification faults and silent failures lead in the changedetection.io tracker.

### Cited Findings
1. **False or trivial alerts (most common in reviews).**
   - Visualping: the most common G2 complaint across roughly 390-430 reviews (4.6/5). Causes named include pages failing to load and a Cloudflare challenge being read as a change [S] — [G2](https://www.g2.com/products/visualping/reviews)
   - Distill: one reviewer reported constant fake alerts and nothing useful in two months [S] — [Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/distill-web-monitor-ff/reviews/?score=1)
   - Wachete: false alerts when a page goes down and returns [S] — [Capterra UK](https://www.capterra.co.uk/software/147121/wachete)
   - Vendor reply: Visualping called false positives common because any character change must be reviewed [S] — [G2](https://www.g2.com/products/visualping/reviews)
2. **Notifications broken, unreadable or too long.** Of 1,317 changedetection.io issues opened since 2023, 164 have "notification" in the title (includes feature requests) [GH] — [search](https://github.com/dgtlmoon/changedetection.io/issues?q=is%3Aissue+in%3Atitle+notification+created%3A%3E2022-12-31)
   - Raw placeholder text in emails, Nov 2025, 29c — [#3591](https://github.com/dgtlmoon/changedetection.io/issues/3591)
   - Long changes cut off by Telegram's limit; user wants only the new text, Mar 2025, +4 — [#3023](https://github.com/dgtlmoon/changedetection.io/issues/3023)
3. **Silent failures.**
   - "I think it's crucial to know if the checks are failing, else I would think that all is fine." Jul 2023, +10, 18c, still open, with follow-ups to Nov 2026. The maintainer said in May 2024 that failed deliveries are not retried [GH] — [#1678](https://github.com/dgtlmoon/changedetection.io/issues/1678)
   - Checks stuck or not running recur: [#2863](https://github.com/dgtlmoon/changedetection.io/issues/2863) (Dec 2024), [#3396](https://github.com/dgtlmoon/changedetection.io/issues/3396) (Aug 2025), [#3804](https://github.com/dgtlmoon/changedetection.io/issues/3804) (Jan 2026), [#4991](https://github.com/dgtlmoon/changedetection.io/issues/4991) (Dec 2026) [GH]
4. **Blocking.**
   - Bot-detection evasion, Feb 2024, 33c, open — [#2198](https://github.com/dgtlmoon/changedetection.io/issues/2198); captcha solving, Jun 2023, +12 — [#1619](https://github.com/dgtlmoon/changedetection.io/issues/1619) [GH]
   - A request to label "site blocked us" separately from ordinary 403 errors, Aug 2026 [GH] — [#4343](https://github.com/dgtlmoon/changedetection.io/issues/4343)
5. **Missed changes.** Distill alerts that never fire or stop, plus "SELECTION_EMPTY" errors [S] — [Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/distill-web-monitor-ff/reviews/?score=1). Some Visualping reviewers say it sometimes misses changes [S] — [G2](https://www.g2.com/products/visualping/reviews)
6. **Price and free limits.** Distill: 25 local monitors, six-hour minimum interval [S] — [Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/distill-web-monitor-ff/reviews/?score=1). Visualping: five free pages a day is too few; SMS needs a higher plan [S] — [G2](https://www.g2.com/products/visualping/reviews)

### Inferences
- Several "false alerts" are really failed loads or block pages. Treating those as errors, not changes, would address complaints 1, 3 and 4 together.

### Gaps
- No percentages for complaint themes; review dates mostly unknown.

## Which features do users request most?

### Takeaway
By votes: price tracking with history, saved screenshots, backups, flexible scheduling, and failure alerts.

### Cited Findings
changedetection.io, all [GH], from the [reaction-sorted list](https://github.com/dgtlmoon/changedetection.io/issues?q=is%3Aissue+sort%3Areactions-%2B1-desc). "Closed" does not prove shipped.

| Request | Votes | Date, state |
|---|---|---|
| Sign-in via OAuth ([#375](https://github.com/dgtlmoon/changedetection.io/issues/375)) | +34 | 2022, open |
| Show a chosen value in the price column ([#2707](https://github.com/dgtlmoon/changedetection.io/issues/2707)) | +28 | 2024, closed |
| Price and stock graph ([#2630](https://github.com/dgtlmoon/changedetection.io/issues/2630)) | +21 | 2024, closed |
| Price threshold ([#879](https://github.com/dgtlmoon/changedetection.io/issues/879), [#1501](https://github.com/dgtlmoon/changedetection.io/issues/1501)) | +8, +8 | 2022-23, closed |
| Screenshot at each change, with history ([#330](https://github.com/dgtlmoon/changedetection.io/issues/330), [#1737](https://github.com/dgtlmoon/changedetection.io/issues/1737)) | +25, +11 | 2021, 2023, open |
| Crop screenshot to watched area ([#520](https://github.com/dgtlmoon/changedetection.io/issues/520), [#3116](https://github.com/dgtlmoon/changedetection.io/issues/3116)) | +8, 0 | 2022, 2025, open |
| Restore a backup in the interface ([#130](https://github.com/dgtlmoon/changedetection.io/issues/130)) | +25 | 2021, closed |
| Automatic backups ([#3291](https://github.com/dgtlmoon/changedetection.io/issues/3291)) | +13 | 2025, open |
| Rule-based check times ([#164](https://github.com/dgtlmoon/changedetection.io/issues/164)) | +15 | 2021, open |
| Alert on failed checks ([#1678](https://github.com/dgtlmoon/changedetection.io/issues/1678)) | +10 | 2023, open |
| Plain-language change summary ([#3574](https://github.com/dgtlmoon/changedetection.io/issues/3574)) | +4 | 2025, open |

Lower votes, but clear use cases [GH]:
- Snooze until a date, for annual events (Oct 2024, 0 votes, 6c) — [#2748](https://github.com/dgtlmoon/changedetection.io/issues/2748)
- Timeline of when alerts fired: one watch had 52,632 checks and 52 alerts, and the user wanted to check less often (Nov 2026, 12c) — [#4731](https://github.com/dgtlmoon/changedetection.io/issues/4731)

urlwatch [GH]: RSS output, +7, open since 2016 — [#53](https://github.com/thp/urlwatch/issues/53); report HTTP errors only once, Mar 2024 — [#808](https://github.com/thp/urlwatch/issues/808).


### Inferences
- Older issues have had longer to collect votes, so 2025-26 requests are understated.
- For a simple app, the best fits are: failure alert after repeated failures, saved cropped screenshots, snooze, backup and restore, and an alert timeline. OAuth mainly suits technical users.

### Gaps
- No public vote board was examined for Distill, Visualping or Wachete.

## What do users say about simplicity versus options?

### Takeaway
Users praise quick setup and picking a region visually. Direct complaints about "too many options" are rare in what I could read.

### Cited Findings
- G2 reviewers often call Visualping easy to set up; one finds it basic next to richer rivals, and another says advanced features need experimenting [S] — [G2](https://www.g2.com/products/visualping/reviews)
- Some Distill reviewers cite complicated setup and thin documentation [S] — [Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/distill-web-monitor-ff/reviews/?score=1)
- A Dec 2025 law-library post reported Visualping ran reliably, that region selection cut unrelated alerts, and that Distill sent no alerts in its test. [S, one person] — [WisBlawg](https://wisblawg.law.wisc.edu/2025/12/08/monitoring-webpage-changes-with-visualping/)
- A user asked for the "Add new watch" form to collapse because it hides the list on mobile, Jun 2025, 7c [GH] — [#3264](https://github.com/dgtlmoon/changedetection.io/issues/3264)

### Inferences
- Sensible defaults, with advanced settings tucked away, fit this evidence.

### Gaps
- Searches of issue titles for "overwhelming", "complicated" or "clutter" found only one, unrelated issue. This is weak evidence either way.

## Which added features caused confusion or go unused?

### Takeaway
AI is the clearest example: some users want summaries, others want them off or on demand.

### Cited Findings
All [GH], 2026 unless stated:
- Switch to remove all AI from the interface and reduce clutter, May, +1 — [#4196](https://github.com/dgtlmoon/changedetection.io/issues/4196)
- AI only on selected watches, Jun — [#4204](https://github.com/dgtlmoon/changedetection.io/issues/4204); only on button press, to save cost, Dec — [#5013](https://github.com/dgtlmoon/changedetection.io/issues/5013)
- User thought AI was broken because notifications still sent the raw diff, Nov — [#4746](https://github.com/dgtlmoon/changedetection.io/issues/4746)
- Malformed AI output can suppress a real change, Sep — [#4385](https://github.com/dgtlmoon/changedetection.io/issues/4385)
- Unclear whether global, group or watch settings win, Sep — [#4475](https://github.com/dgtlmoon/changedetection.io/issues/4475)
- "Ignore text" still shows the ignored text in snapshots, Feb 2025, 9c — [#2997](https://github.com/dgtlmoon/changedetection.io/issues/2997)

### Inferences
- If AI summaries are added: opt-in, per monitor, and never able to block an alert.

### Gaps
- No usage data was found, so unused features cannot be established.
