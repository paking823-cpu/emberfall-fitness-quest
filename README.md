# Emberfall: Fitness Quest

A phone-first fitness coach with a fantasy theme. Your training is a quest: you earn XP, level up, climb nine ranks and compete in the Arena. Plain HTML, CSS and JavaScript, with no build step and no server code.

| Onboarding | Hall | Battle | Feast |
|---|---|---|---|
| ![Onboarding: pick a hero name and class](docs/screenshots/onboarding.png) | ![Hall: hero, today's quest, rations and daily quests](docs/screenshots/hall.png) | ![Battle: the weekly workout campaign](docs/screenshots/battle.png) | ![Feast: calorie ring, macros and meals](docs/screenshots/feast.png) |

## Tech stack

- Vanilla JavaScript, HTML and CSS. No framework, no build step, no dependencies to install.
- `localStorage` for all data. Nothing leaves the browser unless you turn on Claude.
- Web Audio API for sound effects made live in the browser.
- Optional: the Anthropic API (Claude) for the Sage coach, called from the browser with your own key.
- Tests run on JavaScriptCore (`jsc`), which ships with macOS.

## Run it

You need any static file server. Python's works:

```bash
git clone https://github.com/paking823-cpu/emberfall-fitness-quest.git
cd emberfall-fitness-quest
python3 -m http.server 8811
```

Then open http://localhost:8811. To use it on your phone, put your phone on the same Wi-Fi and open `http://<your computer's IP address>:8811`. Or host the folder on any static host (GitHub Pages, Netlify and so on).

## What it does

- **Onboarding** asks for your name, class, body stats, goal, activity, experience, equipment and training days. These set your calorie and macro targets (Mifflin-St Jeor formula, with a safety floor), build a weekly plan (2 to 6 days, gym, dumbbells or bodyweight) and feed the coach.
- **Battle** is the workout tracker. It covers the plan, starting from a plan day or an empty workout, and sets with weight and reps (or minutes and km for cardio). It shows last time's numbers and a suggested next weight, and carries your numbers down to the empty sets. There is a rest timer, an exercise search with muscle filters, and custom exercises. Live record badges appear as you lift, and a finished workout gets a victory screen. The history keeps every set, and each exercise has its records and a progress chart.
- **Feast** tracks food. It has a daily ring with macro bars, four meals and a search of 43 common foods. You can add custom foods, quick-add calories, set servings, and edit or delete entries. It also has a day picker, a water counter and a weight log (logging your weight updates your targets).
- **Sage** is the coach. The built-in Sage answers from your own data: today's workout, calories left, protein, meal ideas that fit, progress, plateaus, soreness or pain, exercise swaps for your equipment, cardio and ranks. With your own Anthropic API key, Claude (`claude-opus-5-5`) answers instead, with your profile and logs as context.
- **Arena** has leaderboards for this week, all time and streak, a rank ladder, friends by banner code, and optional computer sparring rivals that are clearly labelled.
- **Hall** shows your hero, level, streak, today's quest, rations, daily quests, a week chart and 13 achievements.
- Sounds are made live in the browser, and there is a mute button in the top bar. Animations include level-up, rank-up and victory screens, floating XP and rising embers. Calm mode reduces motion.
- Profile lets you edit your stats (targets update, and the plan can be rebuilt), switch between kg/cm and lb/ft, set the rest timer, export or import a backup, and start over.

## Setup the extras need

- **Claude for the Sage (optional):** create an API key at console.anthropic.com and paste it in Profile → "Sage powered by Claude". The key stays in this browser's storage. It is sent only to Anthropic and never goes into backups. Calls are billed to your Anthropic account. The browser calls the API directly, which is fine for personal use. If you host the app for other people, put a small proxy server in front of the API instead, so no key lives in anyone's browser.
- **Friends:** there is no server. Each person copies their banner code (Arena → Copy or Share) and sends it to friends, who paste it in. A code is a snapshot, so swap new codes to update the board. A live, automatic leaderboard would need a backend (a database plus sign-in).

## Data

Everything is saved in the browser's localStorage under `emberfall.v1`. Clearing site data erases it, so use Export for backups.

## Tests

The logic has 27 tests (nutrition numbers, plans for every combination of settings, XP, records, streaks, banner codes, the coach). Run them from the project folder with:

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc tests/run.js
```

## Credits

All art (crests, icons, badges), sounds and names are original. Fonts: Jacquarda Bastarda 9, Pixelify Sans and Silkscreen (digits only) from Google Fonts (SIL Open Font License). The Sage gives general fitness guidance, not medical advice.

## How this was built

A personal project I designed and shipped: the game design, the nutrition and plan
logic, the rank system and the UI are mine, and I wrote the 27 tests. I used Claude
(an AI assistant) as a coding pair while building it — drafting code, refactoring and
writing docs — and I reviewed and tested everything it produced. The optional Sage
coach calls the Anthropic API only with a key you supply.
