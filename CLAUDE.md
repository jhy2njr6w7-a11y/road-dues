# Parking+: project notes for Claude Code

Owner: Saif (UAE, Kalba). Works on a **Windows PC** (his Mac is too old for current Xcode; no Android phone). Tests on iPhone via TestFlight: `eas build -p ios --profile production --auto-submit` (EAS builds in the cloud and uploads). Prefers concise, direct answers.
This project was designed in a claude.ai chat. The chat could not install packages or build, so **nothing here has been run in a real Expo project yet**. That is the first job.

## What the app is
A free iPhone + Android app (Expo / React Native, JavaScript) for UAE drivers:
- **Parking:** detects when the car stops during paid hours and asks "Did you pay for parking?". It builds the official parking SMS for the emirate the car is in and opens the Messages composer pre-filled. The user taps Send.
- **Salik:** detects toll-gate crossings by GPS, charges the 2026 tariff, keeps an estimated balance the user entered, warns when low or negative.
- **Fines:** user enters fines; reminders 7 days and 1 day before an early-payment discount ends.
- **Vehicles:** several cars, one default; brand shown as the maker's one-colour logo outline (Simple Icons, CC0) where available, initials otherwise. Saif chose this over full-colour logos to keep trademark/store-review risk low; if a store objects, fall back to initials.
- **Languages:** English, Arabic (RTL), Hindi, Chinese (Simplified), Russian.
- **Privacy:** all data on the device (AsyncStorage). No server, no accounts, no analytics.
- **Payments:** the app never takes payments. Buttons open official sites; parking goes by SMS. In-app payment would need a licensed partner and a UAE trade license (out of scope).

## Decisions already made (keep them)
| Topic | Decision |
|---|---|
| Parking SMS | Dubai 7275 `A12345 335A 2` (Dubai plate) / `SHJ3 12345 335A 1` (other plates); Sharjah 5566 `SHJ 12345 2` (1,2,3,5 h); Abu Dhabi 3009 `AUH 1 12345 S 2` (S/P); Ajman 5155 `AJM B 12345`; RAK, Fujairah, UAQ: **no parking** in the app (Oct 2026 check found no public paid street parking or SMS service there; mostly free, paid spots use machines). `PARKING_EMIRATES` = DXB, SHJ, AUH, AJM; cars registered anywhere still work |
| Paid hours | DXB Mon–Sat 08–22; SHJ Sat–Thu 08–24 (until midnight since 1 Jul 2026, Sharjah Municipality, incl. Kalba/Khorfakkan/Al Dhaid); AUH 08–24 (free Sun); AJM Sat–Thu 08–13 & 17–22; RAK/FUJ/UAQ never (no reminders) |
| Salik | AED 6.30 peak (Mon–Sat 06–10, 16–20), 4.20 off-peak and Sunday, free 01–06; 1-hour pair rule for Safa N/S and Mamzar N/S; ignore same gate within 10 min. Ramadan schedule not implemented |
| Fine discounts | Abu Dhabi and Sharjah: 35% within 60 days, 25% within a year, not for serious violations. Dubai: no built-in rule; user enters the discount shown in the official app |
| Parking detection | `src/park-detect.js` (pure, tested with simulated trips in tests/logic.test.mjs) + `src/location.js`. GPS updates ≥ 2.5 m/s (or > 100 m moved when speed is -1) = driving: push the fallback reminder back by the in-car wait (Settings 5/10/15 min, default 10) and move a 100 m geofence ("anchor") to the car. Leaving the anchor wakes the app even when iOS holds GPS back; with < 20 steps (iPhone Pedometer, expo-sensors, Motion permission) it's still driving, with ≥ 20 steps the driver walked off → ask now. Slow movement ≥ 30 m from the stop = walking only if the step counter agrees (else crawling traffic). Parking logic runs before the campaign download. Skipped near free spots (150 m) and outside paid hours. Build 6: only steps in the last 2 min count (RECENT_STEPS_S); once the in-car wait has passed the stop counts as asked, so driving off never asks; readings with accuracy > 50 m are ignored (indoor drift kept pushing the reminder back); unknown speed needs > 300 m; leaving the circle without steps needs > 150 m from the stop. Build 7 (from Saif's logs): coarse readings (accuracy > 50 m: iOS gives Wi-Fi/cell positions after a stop) count only when > accuracy + 300 m from the stop (+150 m for leaving the circle); after 3 coarse readings in a row the task asks once a minute for a BestForNavigation fix; "crawling" needs 0 steps and a known speed ≥ 1 m/s (GPS wobble at a stop no longer re-arms); a paid ticket is never cleared while valid. Free-parking holidays: `campaigns.json` ▸ `freeDays` [{from,to,emirates,name}] (Saif adds each one when announced) → no reminder, and a warning before paying, also outside paid hours. Hidden trip log: tap "Reminders" in Settings 5× (build 4 bug: asked while driving 117 km/h after a red light, because only ≥ 6 m/s updates re-armed a 4-min timer and the task waited on the campaign download first) |
| Disclaimer | Own wording (not copied from another app). Pinned card on home (hideable), ⓘ button on every screen, shown before fine/Salik payments and after parking SMS, with "Don't show this again"; Settings toggles bring it back. Red line = disc3 |
| Fine campaigns | No fines API exists (UAE PASS is login only). Saif publishes police discount campaigns in `campaigns.json` (repo, served from raw.githubusercontent.com); the app downloads it on open / every ≤3 h from the GPS task and reminds on start day, 3 days before end, last day at 09:00. Only network request; sends no user data. Manual fine tracking kept as optional |
| Real-device setup | iOS: `pausesUpdatesAutomatically: false` (paused updates never resume in background); `TRACKING_VERSION` in location.js restarts tracking when options change. Android: explain "Allow all the time" before the settings page (11+), create the channel before asking for notifications (13+), Settings/onboarding row opens battery-optimisation settings. No exact alarms (Play restricts SCHEDULE_EXACT_ALARM), so reminders can be a few minutes late in Doze |
| Name | App is called **Parking+** (Arabic مواقف+), renamed from Road Dues before release. Bundle ID / package `ae.parkingplus.app`. Internal names stay `road-dues` (repo, Expo slug linked to EAS project, AsyncStorage key, location task name) so saved data and the EAS project keep working |
| Arabic font | Arabic UI text uses **Janna LT Bold** (`useArabicFont()` in ui.js; plates keep their own fonts; language-picker chips keep the system font). Licensed: `assets/fonts/JannaLT-Bold.ttf` is git-ignored (public repo) and sent to EAS via `.easignore`; Saif copies it in locally |
| iOS launch crash (build 2) | `dyld: Symbol not found ... ExpoModulesCore` from ExpoFileSystem: SDK 58 ships **prebuilt** iOS frameworks, so every expo-* package must match `expo/bundledNativeModules.json` exactly (expo-file-system 58.0.12 needed expo-modules-core ≥ 58.0.27). Fixed by expo 58.0.21 + aligned packages. After any package change, check every installed version satisfies bundledNativeModules and that each prebuilt framework's `$s15ExpoModulesCore` imports are defined in ExpoModulesCore (`llvm-nm`) |
| Build 5 (Saif's TestFlight feedback, list in FEEDBACK.md on branch `claude/feedback`) | 12-hour times (`clock()` in i18n.js; Arabic صباحاً/ظهراً/مساءً); approximate prices `PRICES` in data.js shown "+ SMS fee" (SHJ 2/5/8/12 for 1/2/3/5 h, AUH 2 S / 3 P per h, AJM 2, DXB 2–6/h range); Settings sub-pages (Salik gates with Maps / I'm here / reset, App colour 9 accents, Accessibility text size `TEXT_SIZES`, Transaction history `state.history`, Disclaimer page `dp1–dp5`, rate app, footer with version + "SAIF ALQAYDI"); free spots get names; update notice from `campaigns.json` ▸ `latestVersion` (bump it when a new version is live); emirate badges `EM_STYLE`/`EM_PALETTES` in screens.js (our own colours, Saif chooses). Darb (Abu Dhabi tolls) not built: gates/peak hours not confirmed officially |
| Build 8 | Swipe back (`SwipeBack` in screens.js): start point is `g.moveX - g.dx` (g.x0 is 0 before the grant; build 7 read it, so Arabic's right edge never matched); Arabic accepts both edges; the previous page shows underneath (Settings sub-pages → Settings, Settings → the tab it was opened from, `backTo` in App.js). No "Did you pay?" while a paid ticket runs near its spot (`coveredByTicket`, 300 m). Ticket reminders at −15 min and at the end. Parking tab: Send SMS floats above the tab bar (`StickySend`); "Pay now" on the Parking tab sends |
| Location off | Notice on Today/Parking/Salik/Settings listing what won't work; "While Using" gets a softer notice asking for "Always" |
| Validation | Plate code 1–3 A–Z/0–9 required; plate number 1–5 digits; Arabic-Indic digits converted; zone code `^\d{2,4}[A-Z]?$`; balance 0–5000 |

## Files
| File | Purpose |
|---|---|
| `App.js` | Startup, language, tab bar, notification button handling, global disclaimer sheet |
| `src/data.js` | All rules (pure functions): SMS formats, paid hours, emirate from GPS, Salik tariff/gates, discounts, validation |
| `src/location.js` | Background GPS task: gate crossings + parking check |
| `src/notify.js` | Notification categories/buttons and scheduling |
| `src/actions.js` | Pay fine, top up, send SMS, mark paid, free spot (wraps payments in the disclaimer) |
| `src/screens.js` | All screens, disclaimer sheet/card, location notice, onboarding |
| `src/i18n.js`, `src/i18n-extra.js` | Translations; every key must exist in all 5 languages with the same `{placeholders}` |
| `src/campaigns.js`, `src/campaign-source.js`, `campaigns.json` | Fine discount campaigns: download, reminders, the published list (web preview uses demo campaigns from `campaign-source.web.js`) |
| `src/plates.js`, `src/brand-logos.js` | Number plate per emirate (from photos; names typeset, no emblems) and car-maker logo outlines (`scripts/make-brand-logos.mjs`) |
| `src/store.js` | AsyncStorage state shared by UI and background task |
| `scripts/simulate-users.js` | Simulated users on the web preview (crashes, overflow, junk text, SMS format). Default and Saif's preference: **40 users** (`node scripts/simulate-users.js`); run it after UI changes |
| `tests/logic.test.mjs` | `node tests/logic.test.mjs`: 900+ checks of rules and translations. Run after any rule or string change |
| `docs/privacy.html`, `docs/index.html` | Privacy policy and support page, served by GitHub Pages (main ▸ /docs) at https://jhy2njr6w7-a11y.github.io/road-dues/ |
| `STORE-LISTING.md`, `README.md`, `store/screenshots/` | Store text + App Review notes, Windows build guide, store screenshots (`scripts/store-screenshots.js`) |
| `translations/review-*.csv` | Sheets for native-speaker review (`node scripts/export-translations.mjs`) |

## First tasks (what the chat could not do)
1. Create the Expo project per `README.md` steps 1–2 (`npx create-expo-app@latest`, then `npx expo install expo-location expo-task-manager expo-notifications expo-sms expo-localization @react-native-async-storage/async-storage react-native-safe-area-context`) and move these files in. Or convert this folder into that project directly.
2. Run `npx expo start` / `npx expo export` and **fix every error**. APIs most likely to need adjusting for the installed SDK: `Notifications.setNotificationHandler` fields, `SchedulableTriggerInputTypes`, `textInput` on category actions, `Location.startLocationUpdatesAsync` options.
3. Run `node tests/logic.test.mjs`; keep it passing.
4. Add a web preview if useful (`npx expo start --web`) so Saif can click through it in a browser.
5. Set up EAS (`eas build:configure`) and get an Android preview `.apk` building. iOS build needs Saif's Apple Developer account ($99/yr).
6. Review for real-device issues: background location on Android 14+ (foreground service type), iOS "Always" upgrade flow, notification permission on Android 13+.

## Open items for Saif (before publishing)
- Drive-test and correct Salik gate coordinates (Settings ▸ "I'm here"), then copy into `GATES` in `src/data.js`.
- Confirm SMS formats with real payments.
- Native-speaker review of Hindi, Chinese, Russian.
- Turn on GitHub Pages (Settings ▸ Pages ▸ main, /docs) and put his email in `docs/privacy.html` and `docs/index.html` (`PRIVACY_URL` already points there).
- Not legal advice: free app needs no government permission; earning money (ads/subscriptions) usually needs a UAE freelance/trade license; never use Salik/RTA/police logos.

## Related
A clickable web demo of the same app exists as a claude.ai artifact ("Parking+ Demo"). It mirrors these features and was used for testing with 100 simulated users and 5 persona testers.
