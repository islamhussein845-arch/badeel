# Make Blinkless trustworthy before adding more

Add reliability before features. The best next step for Blinkless is to **tell you when a monitor has stopped working**, because today a broken monitor can look the same as "no tickets yet". After that, stop block pages counting as changes, offer a way to keep the PC awake, offer optional phone alerts, and make important alerts stay on screen. Together these add three switches, all off by default. Skip AI summaries, price graphs and automatic logins, which add setup or clutter and do little for cinema pages.

**How strong is the evidence?** Links marked † were read only as search summaries, so treat them as second-hand. Unmarked links were read directly. They are mostly GitHub, where users are unusually technical. No Reddit threads and no usage data were found, so the ranking and effort sizes are my judgement.

## What users of similar tools say

| Tool | What users like or ask for | What they complain about |
|---|---|---|
| Visualping | Easy setup ([G2†](https://www.g2.com/products/visualping/reviews)) | False alerts, small free plan ([G2†](https://www.g2.com/products/visualping/reviews)) |
| Distill | No praise found | Fake alerts, alerts that stop, complicated setup ([Mozilla†](https://addons.mozilla.org/en-US/firefox/addon/distill-web-monitor-ff/reviews/?score=1)) |
| Wachete | No praise found | False alerts when a page goes down and returns ([Capterra†](https://www.capterra.co.uk/software/147121/wachete)) |
| changedetection.io | Price tracking, screenshots, backups, schedules ([GitHub votes](https://github.com/dgtlmoon/changedetection.io/issues?q=is%3Aissue+sort%3Areactions-%2B1-desc)) | Notification faults, failures nobody is told about ([#1678](https://github.com/dgtlmoon/changedetection.io/issues/1678)) |
| urlwatch | Report a web error only once ([#808](https://github.com/thp/urlwatch/issues/808)) | Little feedback found |

Blinkless already has several popular requests, including cropped before/after screenshots and number alerts.

## The five features worth adding, in order

### 1. Tell me when a monitor stops working
- **What it does:** retries a failed check quietly. If it keeps failing, you get one notification, then one more when it recovers.
- **Why:** one changedetection.io user wrote, "I think it's crucial to know if the checks are failing, else I would think that all is fine." That request has 10 votes and is [still open](https://github.com/dgtlmoon/changedetection.io/issues/1678). A urlwatch request asks for web errors to be [reported only once](https://github.com/thp/urlwatch/issues/808).
- **What you would see:** no new control. The owl looks worried, and a message says "Couldn't check this page. Last good check: 14:05."
- **Effort:** small to medium. I suggest two retries before warning.

### 2. Recognise "are you human?" pages
- **What it does:** treats a block or CAPTCHA page as "couldn't check", not as a change. It then slows down and tells you.
- **Why:** Visualping reviewers report a security check being [read as a change†](https://www.g2.com/products/visualping/reviews). A changedetection.io user asked for ["site blocked us" to be labelled separately](https://github.com/dgtlmoon/changedetection.io/issues/4343). Blinkless has this gap when it watches a whole page.
- **What you would see:** no new control, just a "Site blocked the check" status.
- **Effort:** medium. Detection will not be perfect, so an uncertain case should still alert you.

### 3. Keep the PC awake while monitoring
- **What it does:** an optional switch stops the PC going to sleep while monitors run. Blinkless already runs overdue checks after the PC wakes, but the first ones can fail if the internet is not back yet. It should wait for the connection first.
- **Why:** a local app cannot check while the PC sleeps. The evidence here is technical, not user demand: Electron, the app's toolkit, can [detect sleep and wake](https://github.com/electron/electron/blob/main/docs/api/power-monitor.md) and [keep the PC active with the screen off](https://github.com/electron/electron/blob/main/docs/api/power-save-blocker.md).
- **What you would see:** one switch, "Keep PC awake while monitoring", off by default.
- **Effort:** small.

### 4. Send changes to my phone
- **What it does:** sends an alert that opens the exact page when you are away from the PC.
- **Why:** [Distill†](https://distill.io/) and [Wachete†](https://www.wachete.com/faq) say they offer phone app alerts (vendor claims).
- **How:** use ntfy, a free app with [no sign-up](https://github.com/binwiederhier/ntfy/blob/main/docs/faq.md). The existing webhook may already reach it, which should be tested first.
- **What you would see:** one "Phone alerts" switch, which reveals a QR code and a "Send test" button.
- **Effort:** medium.
- **Limits:** alerts pass through an outside service, and the private channel name is ["essentially a password"](https://github.com/binwiederhier/ntfy/blob/main/docs/publish.md). On Android, alerts can arrive [minutes or hours late](https://github.com/binwiederhier/ntfy/blob/main/docs/subscribe/phone.md) unless "instant delivery" is on. iPhone speed is unconfirmed. Send only changes and failures, without screenshots.

### 5. Keep important alerts on screen
- **What it does:** holds the Windows notification until you dismiss it, with "Open page" and "Pause" buttons.
- **Why:** an alert that fades is easy to miss. Windows supports [buttons and alerts that stay until dismissed](https://github.com/MicrosoftDocs/windows-dev-docs/blob/docs/hub/apps/develop/notifications/app-notifications/app-notifications-content.md). I found no direct user request for this, so it ranks last.
- **What you would see:** one switch per monitor, "Keep alert until I dismiss it".
- **Effort:** small to medium.

## Maybe later

- **Automatic backup:** a useful safety net, with [13 votes](https://github.com/dgtlmoon/changedetection.io/issues/3291) on changedetection.io. Manual export covers the basics. This is first in line, and could run silently with no control.
- **Active hours:** [15 votes](https://github.com/dgtlmoon/changedetection.io/issues/164), but quiet hours could hide a late-night ticket release.
- **Snooze until a date:** one [clear request, no votes](https://github.com/dgtlmoon/changedetection.io/issues/2748). Pause mostly covers it.
- **Ignore numbers or flickering content:** [urlwatch can ignore pages that flip between known versions](https://raw.githubusercontent.com/thp/urlwatch/master/docs/source/advanced.rst). Add this only if false alerts continue.

## Skip

- **AI summaries:** changedetection.io users have asked to [remove AI from the interface](https://github.com/dgtlmoon/changedetection.io/issues/4196), and one report says bad AI output can [suppress a real change](https://github.com/dgtlmoon/changedetection.io/issues/4385). Some users do [want summaries](https://github.com/dgtlmoon/changedetection.io/issues/3574), but short showtime changes rarely need one.
- **Price columns and graphs:** these are popular, with [28](https://github.com/dgtlmoon/changedetection.io/issues/2707) and [21](https://github.com/dgtlmoon/changedetection.io/issues/2630) votes, but they suit shopping. Your number and text alerts already cover "Sold out" and "Book now".
- **CAPTCHA solving or block evasion:** requested, with [12 votes](https://github.com/dgtlmoon/changedetection.io/issues/1619), but it works against the site's wishes and would need constant repair.
- **Automatic logins and click recording:** complicated to set up and easy to break.
- **Email, SMS and Telegram too:** one phone route is enough.
- **Crawling whole sites, digests and a separate health page:** these suit people with many monitors.

## What to do next

Build 1 and 2 together, since both answer "Did the check really work?" Then add 3. Before building 4, send one test alert through the existing webhook to your own phone.

For cinema pages, you can already set a "contains" alert for a date or "Book now". First check that a link to a future date does not quietly show today's listings instead. No cinema's terms were checked, and no universally safe checking speed was found, so use the shortest intervals only around an expected release.

## Sources

**Read directly**
- changedetection.io: [requests by votes](https://github.com/dgtlmoon/changedetection.io/issues?q=is%3Aissue+sort%3Areactions-%2B1-desc), and issues [#164](https://github.com/dgtlmoon/changedetection.io/issues/164), [#1619](https://github.com/dgtlmoon/changedetection.io/issues/1619), [#1678](https://github.com/dgtlmoon/changedetection.io/issues/1678), [#2630](https://github.com/dgtlmoon/changedetection.io/issues/2630), [#2707](https://github.com/dgtlmoon/changedetection.io/issues/2707), [#2748](https://github.com/dgtlmoon/changedetection.io/issues/2748), [#3291](https://github.com/dgtlmoon/changedetection.io/issues/3291), [#3574](https://github.com/dgtlmoon/changedetection.io/issues/3574), [#4196](https://github.com/dgtlmoon/changedetection.io/issues/4196), [#4343](https://github.com/dgtlmoon/changedetection.io/issues/4343), [#4385](https://github.com/dgtlmoon/changedetection.io/issues/4385)
- urlwatch: [advanced documentation](https://raw.githubusercontent.com/thp/urlwatch/master/docs/source/advanced.rst), [#808](https://github.com/thp/urlwatch/issues/808)
- Electron: [sleep and wake](https://github.com/electron/electron/blob/main/docs/api/power-monitor.md), [keep awake](https://github.com/electron/electron/blob/main/docs/api/power-save-blocker.md)
- Microsoft: [notification content](https://github.com/MicrosoftDocs/windows-dev-docs/blob/docs/hub/apps/develop/notifications/app-notifications/app-notifications-content.md)
- ntfy: [publishing](https://github.com/binwiederhier/ntfy/blob/main/docs/publish.md), [FAQ](https://github.com/binwiederhier/ntfy/blob/main/docs/faq.md), [phone app](https://github.com/binwiederhier/ntfy/blob/main/docs/subscribe/phone.md)

**Search summaries only (†)**
- Reviews: [G2 on Visualping](https://www.g2.com/products/visualping/reviews), [Mozilla on Distill](https://addons.mozilla.org/en-US/firefox/addon/distill-web-monitor-ff/reviews/?score=1), [Capterra on Wachete](https://www.capterra.co.uk/software/147121/wachete)
- Vendor pages: [Distill](https://distill.io/), [Wachete FAQ](https://www.wachete.com/faq)
