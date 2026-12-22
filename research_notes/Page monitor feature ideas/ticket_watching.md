# Watching showtimes, ticket releases and restocks

Access: Electron, ntfy, Microsoft, changedetection.io and Scrapy docs were read from their GitHub source. Items marked † come from search summaries only, because the page was blocked. Reddit was not reached.

## What do people use, and what works or fails?

### Takeaway
People use per-film chain alerts, page monitors and specialist seat watchers. New dates and sold-out-to-available changes are distinct events, and speed after the alert matters. Evidence is thin.

### Cited Findings
- IMAX offers per-film ticket alerts by email or text.† — [IMAX](https://www.imax.com/news/imax-announces-new-customized-ticket-alerts)
- Distill's BookMyShow guide alerts when new screening dates appear for a film.† (vendor) — [Distill](https://distill.io/blog/track-and-buy-movie-tickets/)
- PageCrawl says cinemas give no reliable on-sale minute for every film, and chain reminders can be slow, batched and vague about formats.† (vendor) — [PageCrawl](https://pagecrawl.io/blog/movie-showtime-ticket-alerts)
- IMAXXING (July 2026) watches 70mm IMAX seats, alerts by email or Telegram, and checks more often near showtime.† (translated aggregator page) — [Zeli](https://zeli.app/ko/story/48960551)
- A restock app reviewer tapped an alert within five seconds and found nothing in stock.† (one anecdote) — [App Store](https://apps.apple.com/us/app/restockify/id1588032568)
- changedetection.io has an "in stock only" mode that alerts when an item returns to stock, not when it sells out — [source code](https://github.com/dgtlmoon/changedetection.io/blob/master/changedetectionio/processors/restock_diff/processor.py)

### Inferences
Priority features:
1. "Alert when text appears / disappears" (a date, "Book now", "Sold out").
2. Loud alert that stays until dismissed, with an "Open page" button.
3. Optional phone push that opens the exact page.
4. Clear "last successful check" status.

### Gaps
- No Reddit evidence, and no measured data on how fast tickets sell or which alerts are missed.
- Date-specific URLs: no source found. Test whether a URL silently falls back to another date.

## What are simple ways to reach a phone?

### Takeaway
ntfy has the least setup and is free. Telegram suits people already using it. Pushover has the strongest repeat-until-acknowledged alert but costs money. Email is the weakest fit for urgency.

### Cited Findings

| Option | Setup | Cost | Urgency and images | Privacy |
|---|---|---|---|---|
| ntfy | Install app, subscribe to a topic; no sign-up | Free on ntfy.sh; 250 messages/day | Priority 5 gives long vibration and a pop-over; 2 MB attachment limit | Topic name is "essentially a password"; messages cached 12 hours by default |
| Telegram | Create bot with @BotFather, then message it first† | Free API† | Can send photos with captions† | End-to-end encryption is for Secret Chats; cloud chats use client-server encryption† |
| Pushover | Not verified | $4.99 once per platform; 10,000 messages/month per app† | Emergency priority repeats until acknowledged and bypasses quiet hours†; minimum retry 30 seconds† | Not verified |
| Email | Gmail needs 2-Step Verification and an app password† | No added service needed | No urgent mode found | App would store a mail credential |

Sources: [ntfy publishing and limits](https://github.com/binwiederhier/ntfy/blob/main/docs/publish.md), [ntfy FAQ](https://github.com/binwiederhier/ntfy/blob/main/docs/faq.md), [Telegram bot features](https://core.telegram.org/bots/features.md), [Telegram API](https://core.telegram.org/bots/api), [Telegram FAQ](https://telegram.org/faq), [Telegram technical FAQ](https://core.telegram.org/techfaq), [Pushover pricing](https://pushover.net/pricing), [Pushover message limits](https://support.pushover.net/i12-message-size-and-frequency-limitations), [Pushover behaviour, third-party module](https://www.powershellgallery.com/packages/PushoverForPS/1.0/Content/PushoverForPS.psm1), [Pushover retry, Home Assistant](https://www.home-assistant.io/integrations/pushover/), [Gmail SMTP, third party](https://developer.nylas.com/docs/cookbook/email/gmail-smtp-settings/)

- On Android, ntfy without "instant delivery" can arrive minutes or hours late. Channels can override Do Not Disturb — [ntfy phone docs](https://github.com/binwiederhier/ntfy/blob/main/docs/subscribe/phone.md)

### Inferences
- Start with ntfy: generate a long random topic, show a QR code, add a "Send test" button.
- A 5-minute monitor makes 288 checks a day, above ntfy.sh's 250 messages. "Notify on every check" should stay desktop-only by default.
- Screenshots leave the PC when pushed, so make them opt-in.

### Gaps
- iPhone delivery speed and Pushover image limits: unconfirmed.

## What affects desktop reliability, and which APIs help?

### Takeaway
A local app cannot check while the PC sleeps. Offer keep-awake, recheck on wake, retry before warning, and show stale monitors.

### Cited Findings
- `powerMonitor` emits `suspend` and `resume`; on Windows also lock, unlock and battery events — [Electron](https://github.com/electron/electron/blob/main/docs/api/power-monitor.md)
- `powerSaveBlocker` with `prevent-app-suspension` keeps the system active while the screen can turn off — [Electron](https://github.com/electron/electron/blob/main/docs/api/power-save-blocker.md)
- `net.isOnline()` false strongly suggests no connection; true is inconclusive — [Electron](https://github.com/electron/electron/blob/main/docs/api/net.md)
- `toastXml` enables custom images and buttons. It needs an AppUserModelID, `file:///` image paths and escaped text; invalid XML triggers `failed` — [Electron tutorial](https://github.com/electron/electron/blob/main/docs/tutorial/notifications.md)
- `Notification.handleActivation` catches clicks even if the notification object is gone. `urgency: critical` alone does not stop auto-dismissal; `timeoutType: never` is also needed — [Electron](https://github.com/electron/electron/blob/main/docs/api/notification.md)
- Windows toasts allow five buttons. Reminder and alarm toasts stay until dismissed if they have a button; alarms also loop audio. "Urgent" toasts can break through Do Not Disturb on newer builds (22546+), subject to user settings — [Microsoft](https://github.com/MicrosoftDocs/windows-dev-docs/blob/docs/hub/apps/develop/notifications/app-notifications/app-notifications-content.md)
- Hero images are 364x180 at 100% scaling.† — [Microsoft](https://learn.microsoft.com/windows/apps/design/shell/tiles-and-notifications/adaptive-interactive-toasts)
- changedetection.io's filter-failure alert threshold defaults to six attempts — [source code](https://github.com/dgtlmoon/changedetection.io/blob/master/changedetectionio/model/App.py)

### Inferences
- On resume: wait briefly, confirm the page loads, then run one staggered catch-up check per monitor.
- Treat timeouts, login pages, CAPTCHAs and blank pages as "couldn't check", never as a page change or "sold out disappeared".
- Suggested default: retry twice, then one quiet warning after repeated failures; mark a monitor stale after about three missed intervals. (Judgement.)
- Make keep-awake opt-in and visible.

### Gaps
- Network delay after wake: no source found.

## Is short-interval checking acceptable?

### Takeaway
No universal safe interval was found. Slow down on errors and stop when blocked.

### Cited Findings
- changedetection.io defaults to checks every three hours with zero jitter, and offers a jitter setting — [defaults](https://github.com/dgtlmoon/changedetection.io/blob/master/changedetectionio/model/App.py)
- Scrapy advises slowing down on errors, since a high request rate may be causing them — [Scrapy](https://github.com/scrapy/scrapy/blob/master/docs/topics/autothrottle.rst)
- On HTTP 429, wait for `Retry-After`; otherwise use growing delays with jitter.† — [SerpApi](https://serpapi.com/blog/http-429-too-many-requests/)

### Inferences
- Suggested limits (judgement, not a standard): default 5–15 minutes; 1 minute as a temporary "release window" mode; one request at a time per site; about 10% jitter to spread load, not to disguise the app.
- After 403, 429 or CAPTCHA: back off, tell the user, and do not bypass it.

### Gaps
- No cinema's terms or robots.txt were checked, and this is not legal advice.
