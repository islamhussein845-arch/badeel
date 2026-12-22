# Competitor features of page-change monitoring tools

Evidence: **[P]** = page or source file loaded through a page-reading tool; **[S]** = read only in a search summary, because the vendor site was blocked (distill.io, wachete.com, urlwatch.readthedocs.io) or was not opened. Treat [S] as weaker. Checked 22 Dec 2026.

## Which useful features do these tools have that the app lacks?

### Takeaway
The clearest gaps that suit a small local app are active hours, error handling, a "selector no longer found" alert and noise filters. Phone alerts, login steps, price/restock mode and AI summaries also recur, but add more setup or outside dependencies.

### Cited Findings

| Missing feature | Tools with evidence |
|---|---|
| Active hours / days | changedetection.io: any time zone, day of week and time, with shortcuts for business hours or weekends [P] — [README](https://github.com/dgtlmoon/changedetection.io). Visualping: weekdays plus one time window per day; checks outside it are skipped [S] — [Help](https://help.visualping.io/en/articles/6087580-advanced-scheduling) |
| Error handling | urlwatch: per-job ignoring of connection errors, chosen HTTP codes and incomplete reads [P] — [docs source](https://raw.githubusercontent.com/thp/urlwatch/master/docs/source/advanced.rst). Wachete: error alerts can be turned off, or one error ignored from its notification [S] — [FAQ](https://www.wachete.com/faq) |
| "Element disappeared" alert | changedetection.io: notifies when the filter is no longer found, after a set number of misses [P] — [forms.py](https://raw.githubusercontent.com/dgtlmoon/changedetection.io/master/changedetectionio/forms.py) |
| Noise filters beyond selectors | changedetection.io: ignore lines containing text, trim whitespace, sort text, only alert on never-seen lines [P] — [forms.py](https://raw.githubusercontent.com/dgtlmoon/changedetection.io/master/changedetectionio/forms.py). Update Scanner Reborn: ignore numbers [S] — [Add-on page](https://addons.mozilla.org/firefox/addon/update-scanner-reborn/) |
| Flip-flop suppression | urlwatch `compared_versions`: report only if the page differs from the last N distinct states [P] — [docs source](https://raw.githubusercontent.com/thp/urlwatch/master/docs/source/advanced.rst) |
| Visual diff / threshold | changedetection.io: minimum screenshot change percentage [P] — [forms.py](https://raw.githubusercontent.com/dgtlmoon/changedetection.io/master/changedetectionio/forms.py). urlwatch: compares pages visually [P] — [docs source](https://raw.githubusercontent.com/thp/urlwatch/master/docs/source/advanced.rst). Fluxguard: pixel, DOM and text comparison [S] — [AlternativeTo](https://alternativeto.net/software/fluxguard/about) |
| Phone alerts | Distill: push through its mobile app [S] — [Distill](https://distill.io/); SMS for paid users [S] — [KB](https://distill.io/kb/help/get-sms-alert-on-webpage-change/). Wachete: app push [S] — [FAQ](https://www.wachete.com/faq). Telegram: Visualping [S] — [Changelog](https://visualping.io/whats-new); Hexowatch [S] — [Telegram page](https://hexowatch.com/telegrambot/); changedetection.io [P] — [README](https://github.com/dgtlmoon/changedetection.io) |
| Login / browser steps | changedetection.io: fill text boxes and click buttons before the check [P] — [README](https://github.com/dgtlmoon/changedetection.io). Distill: recorded macros, recommended to run locally [S] — [Blog](https://distill.io/blog/track-availability-of-us-visa-appointment-slots-with-automatic-checks/). Wachete: login-protected pages on some plans [S] — [TechRadar](https://www.techradar.com/pro/wachete-web-content-monitoring-review) |
| Restock / price mode | changedetection.io: restock and price detection for single-product pages [P] — [README](https://github.com/dgtlmoon/changedetection.io). Hexowatch: listed price monitor [S] — [Capterra](https://www.capterra.com/p/206900/Hexowatch/) |
| AI summary | changedetection.io: optional, per watch or global, custom prompt [P] — [README](https://github.com/dgtlmoon/changedetection.io). Visualping: plain-language summaries on all plans [S] — [Blog](https://visualping.io/blog/release-recap-visualping-ai) |
| AI "notify me when..." | changedetection.io: "AI Change Intent" field [P] — [forms.py](https://raw.githubusercontent.com/dgtlmoon/changedetection.io/master/changedetectionio/forms.py). Visualping: "Important Alerts" [S] — [Blog](https://visualping.io/blog/release-recap-visualping-ai) |
| Digest | Visualping Reports: AI briefing on a schedule or on demand [S] — [Barchart, press item](https://www.barchart.com/story/news/727683/new-ai-feature-turns-hundreds-of-website-alerts-into-one-briefing) |
| Monitor health view | Visualping Health page [S] — [Help](https://help.visualping.io/en/articles/14214273) |
| Random timing | changedetection.io: jitter in seconds around each check [P] — [forms.py](https://raw.githubusercontent.com/dgtlmoon/changedetection.io/master/changedetectionio/forms.py) |
| Subpage crawling | Wachete [S] — [TechRadar](https://www.techradar.com/reviews/wachete-web-content-monitoring) |
| PDF text and checksum | changedetection.io [P] — [README](https://github.com/dgtlmoon/changedetection.io) |

### Inferences
- Best fit for simplicity: active hours, "element missing" alert, ignore numbers/lines, and a clear per-monitor error state.
- The existing webhook may already reach some phone-push services; a preset could be cheaper than a companion app.
- Existing number and text conditions cover much of what a restock mode does; a template may suffice.
- AI summaries, crawling and SMS suit a cloud service better than a small local app.

### Gaps
- **Snooze:** no evidence found in any tool, but it was not searched for by name.
- **Automatic retry:** not found in the changedetection.io README or forms file, nor in urlwatch's advanced docs. Other tools unverified.
- Active hours unconfirmed for Distill, Wachete, Hexowatch and Fluxguard. Not proof of absence.
- Some app features listed as existing (for example, screenshots) may partly cover visual diff; the app itself was not inspected.

## Which are defaults or headline features rather than niche?

### Takeaway
Visual/text comparison and multi-channel alerts are the most widespread. AI summaries are now heavily marketed. Scheduling is prominent in two tools; most fine-grained noise and error controls are settings, not headlines.

### Cited Findings
- **Headline in changedetection.io:** its README promotes scheduling, restock/price, browser steps, AI summaries and screenshots in notifications [P] — [README](https://github.com/dgtlmoon/changedetection.io)
- **AI as headline:** Fluxguard's homepage is titled "Monitor Website Changes With AI" [S] — [Fluxguard](https://fluxguard.com/); Hexowatch's newer OR:ON promises AI that "explains every change" [S] — [OR:ON](https://orion.hexowatch.com/)
- **Paid extras in Distill:** macros and AI summaries [S] — [Distill](https://distill.io/)
- **Basic in browser extensions:** Update Scanner lists per-site frequency, highlighted changes and ignoring minor changes [S] — [Mozilla](https://addons.mozilla.org/en-US/firefox/addon/update-scanner/)
- **Niche settings:** `compared_versions` and error-code lists are documented under urlwatch's advanced topics [P] — [docs source](https://raw.githubusercontent.com/thp/urlwatch/master/docs/source/advanced.rst)

### Inferences
- "Headline" is judged from prominence on vendor pages; no usage data was found.

### Gaps
- Default on/off states were not verified for any missing feature.

## How does each tool explain or implement them, briefly?

### Takeaway
Hosted tools lean on AI, crawling and channels; self-hosted tools and extensions lean on filters. changedetection.io is the best-verified model.

### Cited Findings
- **Distill:** local checks as often as every 5 seconds while the browser or desktop app is open; cloud checks are slower [S] — [Distill](https://distill.io/)
- **Visualping:** the schedule window is dragged across 30-minute boxes [S] — [Help](https://help.visualping.io/en/articles/6087580-advanced-scheduling)
- **changedetection.io:** scheduler has optional time zone and run duration [P] — [forms.py](https://raw.githubusercontent.com/dgtlmoon/changedetection.io/master/changedetectionio/forms.py)
- **Wachete:** crawls subpages automatically [S] — [TechRadar](https://www.techradar.com/reviews/wachete-web-content-monitoring)
- **urlwatch:** per-job configuration keys; `diff_filter` can keep only added lines [P] — [docs source](https://raw.githubusercontent.com/thp/urlwatch/master/docs/source/advanced.rst)
- **Update Scanner Reborn:** continuation for Firefox 140+, with desktop and audio alerts [S] — [Add-on page](https://addons.mozilla.org/firefox/addon/update-scanner-reborn/)
- **Page Monitor (Chrome):** listing says it is discontinued and points to Visualping [S] — [Chrome store](https://chrome.google.com/webstore/detail/page-monitor/ogeebjpdeabhncjpfhgdibjajcajepgg)
- **Fluxguard:** filters false positives and minor changes [S] — [Fluxguard](https://fluxguard.com/?p=1885)
- **Hexowatch:** separate monitor types (visual, HTML element, keyword, technology, availability, price) [S] — [Capterra](https://www.capterra.com/p/206900/Hexowatch/)

### Gaps
- Fluxguard login handling and Hexowatch pre-check actions were not confirmed from vendor documentation.
- Several Hexowatch pages and Distill's pricing page appeared years old; plan limits are omitted.
