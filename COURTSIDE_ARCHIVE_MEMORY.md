# Courtside Archive — Continuity and Decision Record

**Maintainer:** Ryan Ferron  
**Repository:** `ryanferronbaseball-oss/ferronnbaarchive`  
**Last consolidated:** 2026-11-06  
**Purpose:** A durable handoff for future conversations, contributors, and maintenance. This is a decision record, **not** a substitute for live source data or a claim that every historical task was published.

## Start here in a new conversation

1. Read this file, then inspect the relevant sport's current GitHub data and recent commits before editing.
2. Preserve user-confirmed decisions. Distinguish **approved**, **committed**, **published**, and **verified live**; these are not interchangeable.
3. Internal attended-game box scores and player profiles are the canonical experience. External ESPN/NCAA/league sources verify source facts but should not replace working internal links.
4. Never invent statistics, roster participation, player identities, awards, dates, or venues. Mark unavailable data explicitly. An upcoming candidate game is **not attended** until Ryan confirms attendance after it happens.
5. For potentially destructive identity merges, file deletions, or ambiguous image placements, resolve the exact target first. Preserve original material and maintain an audit trail.
6. After changes, validate file integrity, relevant pages, internal links, and deployment; report the commit and any unverified live behavior.

## Project identity and presentation

The archive chronicles games Ryan attended across MLB, NBA, NFL, NCAA men's basketball, college football, college baseball, and soccer. Core ideas include **“Every Game Has a Story,”** game-level box scores, player pages and game logs, Player of the Game, signature performances, relevant career honors, and cross-sport recognition. The site favors a unified **Games** experience and clickable internal player-to-game links.

On 2026-11-13, chronological baseball recaps were launched with MLB first and college baseball after the MLB queue is complete. As of 2026-11-27, baseball game detail order is score bug, game photo where available, line score by inning, official win/loss/save, Player of the Game, box score, Statcast where available, home runs, and game recap last. Preserve college future MLB alumni/draftee panels before Home Runs. Recaps render last; player mentions should use internal player-profile links when the player appeared in that game.

Current design direction (site-wide since 2026-12-10): **burgundy and ice blue**—burgundy `#831738` (hover `#67112D`), navy text `#192E43`, muted `#566879`, page `#F8FBFD`, ice surfaces `#EAF6FC`/`#D9F0FA`, borders `#D4E1E9`, white cards, rounded corners, legible editorial spacing. The earlier Courtside Editorial palette (ivory `#FAF8F2`, evergreen `#284D3C`) is retired; `assets/site.css` and the per-sport stylesheets were recolored to burgundy/ice on 2026-12-10. Semantic colors stay as they are: win green `#246848`, gold honor labels, caution tan. **2026 redesign (approved by Ryan from a mockup, 2026-12-10):** homepage rebuilt (`index.html` + `assets/home-2026.css`): slim header (Sports and Collections dropdowns, phone menu), hero with the rotating photo gallery, totals strip, scoreboard-style Latest games, sports ranked as bars, On deck, milestone timeline, venue map, calendar, Collections list. Fonts are self-hosted in `assets/fonts/` (Inter text, Inter Tight headings, Barlow Condensed scores/stat numbers). Every other page loads `assets/design-2026.css` (type system, one-row swipeable section menus on phones) and `assets/nav-2026.js`; `*/game.html` also loads `assets/game-2026.css` (score first: the generic "Game details." heading is screen-reader-only and its label/intro are hidden). The Museum's magazine covers (`gg-mag-*`) intentionally keep their serif masthead. **Round 2 (2026-12-10):** sport folders load `assets/sport-2026.css`/`sport-2026.js` (white sport-home hero and totals strip, scoreboard latest-game rows, flat record cards, underline section tabs, white player header with gold Hall of Fame/MVP chips, honors folded after 4 behind "+N more", stat strip); `*/game.html` loads `assets/game-2026.js` (player column pinned while swiping, game leaders shaded per stat across same-column tables, many-way ties not shaded); collection pages and `*/coaches.html` load `assets/collection-2026.css`/`collection-2026.js` (white headers, light stamps/seals, Yearbook games-per-year chart that drives the existing year tiles). These layers use `html body:not(#x):not(#y)` prefixes on purpose: older page styles use `!important` and `:has(#id)`, so the new rules need ID-level specificity. Preserve functionality during redesigns; maintain consistent honor/tag colors across sports. Text on burgundy heroes must stay light (white / `#F3DBE4`); global muted-text and link rules in `site.css` use `!important`, so check hero text contrast after edits. The home venue map belongs **below the introduction and above the archives**.

## Adding an attended game: required checklist

1. Confirm actual attendance, date, teams, competition, and correct home/neutral-site designation. Do not add mere calendar candidates.
2. Verify final score, venue, game identity, and official box-score source. Enter every player who **participated**, including a new profile when appropriate; do not create a profile solely because a player was on the roster.
3. Preserve full available team/player statistics and source game logs. Missing values display as `—`, not invented estimates.
4. Fix team identification and abbreviation problems (`undefined` is unacceptable). Round displayed basketball minutes to the nearest **whole minute** while preserving accurate source-derived calculations and totals where appropriate.
5. Link game rows to the correct existing player identity, including transfers, initials, suffixes, and multi-school histories. Do not merge names on similarity alone.
6. Apply already-earned, verified player awards and career-status tags using the intended season/year, including NBA/MLB/NFL debuts and draft status if supported.
7. Add/update player headshots when reputable source photos are available; user-supplied game photography must be matched to the **exact game** and displayed in that game slot.
8. Recognize a new physical venue through its canonical venue profile, aliases, map location, and associated visit; do not accidentally create duplicate venues for renamed buildings.
9. Determine Player of the Game through the relevant sport's established impact methodology and update signature performances if applicable.
10. Validate pages, stats, links, photos, mobile rendering and deployment before reporting completion. Correct errors in one pass where practical.

### Critical photo lessons

Past photo batches suffered incorrect game assignments. Treat a user's explicit `current slot → correct slot` correction as authoritative, and verify **both** removed and destination slots. Distinguish image identification, upload to the repository, mapping to a game, and live-site rendering. Favor user photos over generic stock where supplied, but retain appropriate rights/attribution information when known. Never say "uploaded" solely from image recognition.

The 2026-11-06 GitHub photo work included `college/data/game_photos.json` game 80 (`2024-03-21`, Michigan State 69–Mississippi State 51), and NFL images integrated into `nfl/game.html` for 2007-11-25 SF–ARI, 2008-12-07 STL–ARI, and 2023-12-03 IND–TEN. Inspect current commits for final state.

## Sport-specific rules

### College basketball (NCAAB)

- Game, player and career pages support NBA-alumnus recognition; keep College-to-NBA coverage up to date with a visible last-updated date. Specific audit requests included **Vlad Goldin**, **Jaylen Clark**, and **Dylan Cardwell** (not “Caldwell”).
- Basketball advanced stats use overview plus Scoring/Efficiency, Playmaking, Rebounding/Defense, and Overall Impact groupings; aggregate makes/attempts, compute per-36 from total minutes, show missing values as `—`, and require fouls before standard Game Score.
- Records & Milestones include individual performances, player-frequency rankings, and player/team/game records.
- Verified conference honors should be attached to the correct player and school/season; guard against similarly named athletes and transfer confusion.

### College baseball

- Scope: attended college baseball games, notably 2017–2026 (major imports 2024–2026); **exclude JUCO** from this portion unless Ryan changes scope.
- Hitter aggregate fields: `G, PA, AB, R, H, 2B, 3B, HR, RBI, BB, K, BA, OBP, SLG, OPS, BB%, K%`. Pitcher fields: `G, GS, IP, BF, H, ER, BB, K, ERA, WHIP, BB%, K%`. Player game log preview shows the most recent **three** games.
- Approved identity merges include Tate Soderstrom (Arizona/UC San Diego), Ethan Lizama (WKU/South Carolina), and Kyle Hvidsten (WKU/Liberty). 2026-12-10: 19 same-school duplicate profiles combined with owner approval, recorded in `player_identity_crosswalk.json` merges with an `approval` note. These were spelling, initial, suffix and truncated-name variants that never appear in the same game, e.g. Ben/B. Nemivant, Chaz Meyers/Myers, Harris Williams/III, the Quinnipiac 2025 truncations, Blake Van Cleve. Preserve explicit **DO NOT MERGE** decisions (e.g., Christian Rodriguez Cal State Fullerton/Florida; Sam Beck San Francisco/BYU). Full decision records exist under `college-baseball/data/identity_audit*`, `player_identity_crosswalk.json`, `player_identity_merges.json`, and `player_identity_reconciliation_audit.json`.
- Names, extra-base hits, dual-team player attachment, and venue corrections were important historical cleanup areas. Notable fixtures: 2021-02-20 SDSU, 2018 USD/Cincinnati, 2018-03-13 SDSU–USD, 2023-05-12 Saint Mary's, 2025-03-19 Virginia, 2025-03-22 WKU–Milwaukee, LSU 2025-05-31 and 2025-06-01. Recheck actual current data rather than assuming every correction is published.
- For MLB draft tags when a player was drafted twice, use the **later** draft selection. Do not build a separate "drafted only" section until requested.
- National individual awards scope (2014–2026): Golden Spikes, Dick Howser, Buster Posey catcher, two-way, Brooks Wallace shortstop, and national Defensive Player; **not** relief-pitcher awards. Record only Ryan-confirmed YES matches on existing profiles. NO/UNSURE remain untagged. Dominic Keegan was corrected to YES.
- Baseball America postseason All-American screening excludes **high-school players**. Kevin McGonigle was NO/excluded. Preserve YES/NO/UNSURE decisions rather than inferring attendance. All-CWS teams, MOP and national champions should also be recognized for confirmed attendees.
- Conference individual award research and All-Conference team selection are distinct. All-Conference scope: seasons **2015–2026**, official **First, Second and Third Teams when published**, **no Honorable Mentions**. Initial priority was SEC, ACC, Big Ten, Big 12, WCC, then remaining conferences. Verify transfers and school-season attribution; preserve gaps and uncertain attendance separately.
- `college-baseball/data/all_conference_*`, `conference_attendance_match_audit_2026-11-04.json`, `mountain_west_attendance_yes_recovery_2026_11_05.json`, and `all_conference_attendance_completion_2026_11_05.json` are starting points for recent progress. Earlier conversational counts can be stale; recompute from these files.
- Tomas Valincius was specifically flagged for a missing All-SEC tag; verify current status. Some player searches may require aliases such as **Hank/Henry** or **EJ/… Jr.**

### NFL, NBA, MLB and college football

- NFL: complete scoring chronology, offense/defense/special teams boxes, Player of the Game, full-PPR milestones and career honors (All-Pro, MVP, Pro Bowl, NFL 100, championships, retired numbers, franchise honors). At mid-article, distinguish eventual NFL participants from players **drafted without an NFL regular-season game**.
- MLB: box scores, MLB debut/status, draft tags, Statcast leaders, Gold Gloves, other honors and World Series titles. Verify season/year of awards before attaching them.
- NBA: NBA Top 75, retired jerseys, championships and other career recognition, linked from attended college and NBA histories.
- College football: an article section between score and box highlights attendees who later reached the NFL; link internally. Preserve draft-only distinctions.

## Venue map and venue naming

Ryan approved preferred venue names for **129 physical venues** and generally approved address/coordinate and profile framework. One physical venue should have one profile, with historic names as aliases and first-visit date. Approved examples: Crypto.com Arena, Cameron Indoor Stadium, Dean E. Smith Center, Angel Stadium, Oracle Park, Wrigley Field, Original Nissan Stadium, GEODIS Park, Mercedes-Benz Stadium, and Fowler Park and Cunningham Field. Exact canonical spellings must be taken from `venues/data/venues.json` and approved-name records, not this sample list.

Photo preference: **interior with game action or spectators**, not an empty facility, when possible. Ryan may later supply his own replacements. Verify licensing, attribution and exact venue identity. Not all venue facts/pins were fully verified; preserve explicit uncertainty. Useful files: `venues/data/venues.json` and `venues/data/photos.json`.

College-baseball venue rules: avoid generic automatic host attribution when games were neutral or moved. Explicit conventions mentioned by Ryan include Tennessee at Lindsey Nelson, Louisville at Jim Patterson, Kentucky at Kentucky Proud Park, Vanderbilt at Hawkins Field (excluding tournament context). USD's default Fowler Park varies by individual road/neutral dates.

## Pregame previews and attendance calendar

- Notion **“Courtside Archive — Potential Games”** is the candidate-game source of truth. A daily **10:00 a.m. America/Chicago** check-in asks for attendance confirmation and generates a preview when appropriate; the day after the game, ask if attendance occurred and then process the box score/tags. A deleted calendar entry should no longer cause reminders.
- Every preview is a **phone-friendly PDF**. Give five or six relevant players per team when warranted, current context, transfers, key stats, honors **already earned**, storylines, and especially surprising players Ryan has previously seen. Include exact prior game date, school and appearance where validated. Current-roster presence does **not** prove current-game participation; eventual archives only tag actual participants.
- Ryan prefers useful depth and unusual connections over exhaustive boilerplate. He can seek a preview to judge a prospective game's value without committing to attend; such a preview should not add the game.
- As of the November 2026 planning discussion, candidates included SIUE at Lipscomb (Nov 7), Tennessee State at Tennessee (Nov 13), Central Michigan at Northern Kentucky (Nov 14), a Kentucky home game (Nov 16), Texas at Louisville (Dec 1), Bridgestone Arena doubleheader (Dec 6), and Santa Clara–Boise State (Dec 21). These are **historical planning snapshots**, not a current schedule or proof of attendance. Recheck Notion and official schedules before acting.

## Sitewide search — keep the index fresh (added 2026-12-10)

Every page loads `assets/search-2026.js`/`.css` (header button on the homepage, floating Search button elsewhere, "/" shortcut). It reads `assets/search-index.json`: all attended games (same id rules as the homepage), every player linked from a rendered box score (so each sport's own identity merges and DO-NOT-MERGE decisions are respected), venues with aliases, and sports/collections. Teams are derived from games.

**After adding or correcting games, players or venues, rebuild the index** from the repo root and commit it with the data change:

```
pip install playwright && python -m playwright install chromium
python3 scripts/build_search_index.py
```

A stale index only means new games/players don't appear in search yet; nothing else breaks. Built 2026-12-10: 8,720 players, 856 games, 147 venues.

## On This Day, Yearbook calendar, player stat strips (added 2026-12-10)

- **On This Day** (`on-this-day/index.html`): reached only from the homepage Collections menu (approved: menu link, nothing on the homepage body). It uses the visitor's local date, or `?d=M-D`, and lists every attended game on that month/day across all 13 sports, grouped by year and newest first. It loads the same 13 data sources and id rules as the homepage; **if a new sport or data file is added to the homepage loader, add it here too.** Empty days say "No games on {date} yet." and offer the date picker (approved).
- **Yearbook:** the "games you attended" list was replaced (approved) by a 12-month calendar of the selected year, built in `yearbook/yearbook.js` `renderGameList()` and styled at the end of `yearbook/yearbook.css`. Game days are shaded with up to 3 dots. Tapping a day lists its games with "View game" links. The Sport and Find filters still apply; the Order control was removed.
- **Player profile card:** `.ca-player-masthead` / `.mlb-profile-masthead` get inner padding (30px on desktop, 16px on phones) so the photo, name and stat strip do not touch the card border (owner request 2026-12-11).
- **Player stat strips:** basketball headline stats (`.stats.ca-player-headline`) are fixed at **2 rows of 8** on desktop (4 per row on phones); this is an approved user preference. MLB/MiLB genuine two-way players (`.mlb-profile-headline-stats.is-two-way`, e.g. Ohtani) show separate Batting and Pitching strips. `assets/sport-2026.css` must never style the role-group wrappers as stat tiles; style only `.mlb-profile-stat-grid` inside them. College baseball keeps the primary-role rule **except** for owner-approved two-way players listed in `college-baseball/data/two_way_profiles.json` (approved 2026-12-10: Austin Smith, Kyle Carr), who show both strips with their primary role first. About 50 other college players both hit and pitched in attended games; the owner will approve more case by case, so add an id to that list only when he asks.

## Audit and publication discipline

| State | Meaning |
| --- | --- |
| Proposed | Suggested change; no approval yet |
| Approved | Ryan confirmed decision, but implementation may remain pending |
| Recorded | Decision saved in a review file; live tags need not have changed |
| Committed | GitHub commit exists on target branch |
| Published | Deployment step succeeded |
| Verified live | Site rendering and expected behavior checked after deployment |

**Do not collapse these states.** In particular, a YES in an attendance review file does not automatically mean a player has a visible live award tag. Inspect the latest commit and deployed page when reporting completion. Preserve NO and UNSURE review outcomes, and do not convert them into tags.

## Pointers to canonical repository data

| Topic | Likely source of truth |
| --- | --- |
| NCAA basketball games | `college/data/games.csv`, `attendance.csv`, `game_photos.json`, `career_awards.json` |
| NFL games | `nfl/data/games.json`, `nfl/game.html` |
| Baseball games/identities | `college-baseball/data/games.json`, `attendance_master_444.csv`, `player_identity_crosswalk.json` |
| Baseball national/conference tags | `college-baseball/data/national_award_profile_tags.json`, `baseball_america_all_american_tags.json`, `all_conference_profile_tags.json`, `conference_award_profile_tags.json` |
| Baseball review/audit state | `college-baseball/data/all_conference_*`, `identity_audit*`, `conference_attendance_match_audit_2026-11-04.json` |
| Venues and venue photos | `venues/data/venues.json`, `venues/data/photos.json` |

These paths describe the layout at consolidation time. Check actual repository structure before making changes.

## Preservation and safe cleanup

The GitHub repository preserves code/data and version history; **ChatGPT saved memory, chat history, and Library files are separate systems**. This document captures major project rules and known decisions, but cannot reproduce every past transcript, ambiguous image identification, or unpublished review result. Do not delete valuable source conversations or files based solely on this summary. Before any cleanup, compare source files against GitHub and keep recoverable backups of originals and important user photographs.

### Maintenance convention

After a meaningful new rule, approval batch, correction or workflow change: update this document **and** the canonical data/audit file as applicable. Record the date, exact file/commit, and whether the outcome was approved, committed or verified live. Keep the main guide readable; detailed per-player screening decisions belong in structured audit files.

## Worst Performances — 2026-12-02

Overall homepage links to `worst/index.html`. Sport tabs NBA, NCAAB, NCAAW, College Baseball and MLB each have 13 live-data leaderboards. Basketball single-game: missed FG, missed FG without a make, turnovers, lowest Hollinger Impact; cumulative 100+ MIN: lowest PPG/RPG/APG/SPG/BPG and most total turnovers; shooting 20+ attempts independently for FG/3P/FT. Baseball single-game: runs, walks, baserunners (H+BB+HBP) allowed and hitter K; cumulative 75+ PA: lowest BA/OBP/ISO/OPS/BB% and highest K%; cumulative 45 outs: highest ERA, lowest K%, highest BB%. Use verified identities and the canonical college baseball loader (including attendance, name, transfer and stat corrections). No missing stats imputed; exclude incomplete required fields. Pitcher rate denominator BF, and include zero-out appearances in single-game rankings. Ties share ranks; links to player and game pages; 5/10/25/all selector. More sports will be added on request.

## Game photograph publication checklist — 2026-12-05

A photo upload is not complete merely because the file exists or the box-score page has a mapping. For **every sport**, verify these five destinations for the exact attended-game identity:

1. Game detail / box score: personal photo in that game's designated photo slot, linked to the correct game.
2. Sport overview: Latest Games Attended (or Latest Matches Attended) card, when the game is among the three most recent.
3. Sport overview: rotating cover/hero photo gallery; a photographed game should be eligible for the gallery even after it leaves the three recent cards.
4. Overall archive homepage: Latest Games Attended card, when the game is among the three most recent across all sports.
5. Overall archive homepage: rotating cover/hero photo gallery, with the correct sport, date, teams and internal game link.

Use one canonical association by sport + game ID, normally `<sport>/data/game_photos.json` pointing to `./assets/game-photos/<exact-case filename>` (single string or ordered array where supported). MLB keys are attendance_id. WNBA presently stores the association in `wnba/data/archive.json` games[].photo; NHL game detail presently uses embedded photo.url/photo_url rather than the common map. Audit these exceptions rather than assuming the common map is sufficient. MiLB and women's college volleyball detail renderers did not yet read the common game-photo map during the Dec 5 source review; verify or implement the consumer before reporting a future upload complete. Shared overview code is `assets/cross-sport-overview.js`; NBA, NCAAB, NCAAW and WNBA have separate overview implementations. Do not manually duplicate the same assignment in every view when a canonical registry can supply it. Use fresh registry fetches to avoid stale recent cards; check actual image HTTP availability, correct case, image decoding and link target, and preserve unrelated mappings. If the game no longer qualifies for a recent card, mark that destination not applicable rather than replacing another game.

Venue profile photographs use the separate `venues/data/photos.json` registry keyed by canonical venue ID. For first visits, check whether a supplied game photo is suitable for the venue profile, but do not replace an existing venue photo or mislabel the image without confirmation. Yearbook, attendance calendar, Museum exhibits and player portraits are separate features; they are not automatic game-photo destinations under the current renderers. Do not assume their links imply a photo is rendered.

Example: NCAAB #102, 2026-12-05 Brescia at Chattanooga, `college/assets/game-photos/BresciaChatt.png`, mapped in `college/data/game_photos.json`. Main and NCAAB recent/cover pages were updated to bypass stale photo-map cache; NBA, NCAAW and shared sport overview cache policies were also refreshed. Verify deployed browser views before reporting all placements green.

## College baseball player photos — school-by-school rules (2026-12-10)

- Photos come only from the school's official roster pages (Sidearm `images.sidearmdev.com` crops, 603×803).
- **Which school:** a player who played for more than one school gets the photo from the school where he had the most witnessed plate appearances (or outs pitched, for pitchers). Do not add a photo from a minority school; wait for the primary school's pass.
- **Which photo:** use the newest headshot that school has posted for the player, including seasons after the one Ryan attended (e.g. seen in 2024, use the 2026 photo).
- Any existing MLB photo is kept as a fallback behind the college photo.
- **Notre Dame and UC Riverside:** do not touch until Ryan says so (earlier issue).
- **Progress:** SEC, Big 12 and Oregon State were done earlier, plus most of the ACC and Big Ten. USC was added 2026-12-10: 25 players. WCC was added 2026-12-10: 438 players, see `wcc_portrait_audit.json`. Sun Belt was added 2026-12-10: 211 players, see `sunbelt_portrait_audit.json`. Atlantic 10 was added 2026-12-10: 192 players, see `a10_portrait_audit.json`; Rhode Island photos come from bio pages, and St. Bonaventure's site is now gobonnies.com. ASUN was added 2026-12-10: 129 players, see `asun_portrait_audit.json`. Big West was added 2026-12-11: 140 players, see `bigwest_portrait_audit.json`; UC Riverside is still on hold. Per Ryan (2026-12-11), Hawaii's Pontes and Calderon display their official roster names, Blaze Koali‘i Pontes and Naighel Ali‘i Calderon, consistently everywhere. Pontes' 2022 All-Big West First Team honor is now linked to his profile. Joey Soberon stays as is: he is already one combined profile across UCSD and USF, which list him differently. MVC, MAC, America East, Cal Baptist, NEC, Ivy, Bucknell and Milwaukee were added 2026-12-11: 341 players, see `final_conf_portrait_audit.json`. OVC, Big East, Mountain West, MAAC and Southland were added 2026-12-11: 355 players, see `five_conf_portrait_audit.json`; 20 truncated box-score names now show roster names, and 2 Quinnipiac truncation duplicates were combined. D-II/NAIA, SoCon, Big South and American were added 2026-12-10: 379 players, see `four_conf_portrait_audit.json`. UIndy is at athletics.uindy.edu. Tampa uses PrestoSports (`/sports/bsb/YYYY-YY/roster`) and has no roster photos; its bio pages are behind a human-verification check, so its 12 players have no photo. Vanguard's 2021 players and Carter Sanford (Mercer) have no headshot posted. CAA and Conference USA were added 2026-12-10: 383 players, see `caa_cusa_portrait_audit.json`; UNCW, Hofstra and three Kennesaw State photos come from bio pages, because those roster pages are text-only. `college-baseball/data/usc_portrait_audit.json` records Kaikea Harrison as left for Tulane, and Will Watson as matched to William Watson on the 2024 roster.
- **Sites on another platform (Seattle, Old Dominion):** these WMT sites use `/roster/season/YYYY/player/slug` addresses and text-only roster tables. Take photos from each player's bio page `.roster-bio-photo img` (the imgproxy URL on the school's own domain).
- **Name corrections:** Ryan approved (2026-12-10) showing the official roster name when a box-score name is clearly garbled, abbreviated or misspelled, e.g. "Sweatt. Aidan" → Aidan Sweatt and "C. Duke" → Caden Duke. Apply it as a single-ID `merges` entry with `display_name`, an `approval` note and an `evidence_url` (the official roster bio), not as a `display_aliases` entry, which shows a "Formerly" line. Only correct names when the official roster match is unambiguous.
- **Matcher rule (2026-12-11):** count a roster season only when the player's own name or link is on that roster. Feature and news blocks on later roster pages can link a player who has left, with an action photo or graphic (Sean Keys at Bucknell, Ryan Piech's "16x9.png" at Xavier).
- **Win/loss/save credits:** renamed or merged rows keep `original_game_player_name`, so a game's official decision names, which use the scorebook spelling, still link to the player (fixed 2026-12-11; all 1,046 decisions match).
- **Always eyeball the contact sheet:** a roster page can attach a feature or action photo to a player's bio link (e.g. Owen Clyne, GMU 2027). Use the newest true headshot instead.
### College baseball photos still missing (as of 2026-12-11)
These players were checked against official rosters and bio pages and have no usable headshot, or are not listed. Add them if Ryan supplies a link.
  - Kennesaw State: Evan Holstein
  - Little Rock: Jack Cline, Zach Henry
  - Loyola Marymount: Brendan Kawaja, Erik Owenson, Joe Murray, Phil Caulfield, Spencer Erdman
  - Mercer: Carter Sanford
  - Nicholls: Cannon Hensarling, Clayton Pourciau, Dawson Richard, Eli Waters, Hudson Mattox, Jaxon Milam, Logan Mallard, Matt Melancon, Owen Schexnaydre, Peyton Lacy, Shaydon Benson, Will Mabry
  - Seattle: N Jekich
  - Villanova: Collin Quint, Michael Whoo
- **Skipped by Ryan's choice (2026-12-11):** Tampa (12; no roster photos, and its bio pages sit behind a human-verification check) and Vanguard (20; the 2021 players have no headshots).
- **On hold:** Notre Dame and UC Riverside.
- **Reusable workflows:** `.github/workflows/college-portrait-fetch.yml` and `college-portrait-verify.yml` run only on `feature/*-portraits` branches, triggered by `tmp/portrait-fetch.json` and `tmp/portrait-verify.json`.
- **Merging:** Ryan approved (2026-12-10) that Claude merges its own PRs after checks and screenshots pass, unless he says "hold".
- **Method used for USC:**
  1. A branch-only workflow saves the official roster pages (all seasons through 2027) into the branch.
  2. Match names locally.
  3. A second branch workflow renders every profile at 1360 and 390 wide and saves a contact sheet for visual review.
  4. Remove the temporary pages and workflows before merging.

## Best Uniform Matchups (added 2026-12-11)

- `uniforms/index.html`: site-wide collection (owner chose site-wide over a per-sport Overview tab). Linked from the homepage Collections menus and list, every collection page's nav (after FOMO Files) and the search index collections list.
- Matchups are **not ranked**: listed in chronological order, oldest first (owner decision 2026-12-11).
- Each matchup card: date, sport · venue, road team then home team, then two photos side by side — **road on the left, home on the right** — each captioned with the uniform's official name and era (e.g. "2000-01–Present Home / White") under a small team-name line. Photos go in `uniforms/photos/`. An HTML comment above the list explains how to add an entry; placeholder cards carry `is-placeholder` and should be removed as real matchups are added. Update the MATCHUPS count in the hero tile.
- First 7 matchups (basketball) added 2026-12-11. Their road/home photos are crops of each game's existing archive photo (the file mapped in `*/data/game_photos.json`, not the filename, which is sometimes mislabeled). 2006-04-16 Lakers home photo still needed. College uniform eras are season-level unless the design's era is documented (e.g. SDSU Nike N7 turquoise, worn one November home game a year since 2014-15).

## FOMO Files scoring (updated 2026-12-12)

- `fomo/index.html`: missed games, ranked by FOMO Index (0-100). Six parts: Talent 30, Performances 15, Rarity 15, Game 15, Excuse 15, Price 10 (owner decision 2026-12-12; Rarity and Excuse were 20 each before, rescaled ×0.75 and rounded).
- Price (owner rule 2026-12-12): scored when ticket cost was one of his reasons for passing, or when the ticket cost over $100 per game (then cost counts as a factor even if he didn't name it). Judge value for that type of game, with hindsight on how it turned out: a dud or blowout lowers the score, unexpected stars or a classic raise it. 10 = bargain, about 5-6 = fair, near 0 = genuinely expensive or not worth it. A session ticket is judged across all the games it covered. Every other game gets a neutral 5, lowered only if the price was unreasonable or the result made it not worth it. Every card's reason paragraph ends with a "Ticket:" line giving the owner-supplied price. Ask the owner for prices; don't research them.
- Already-seen rule (owner request 2026-12-25): Talent and Rarity must account for players he saw in person at any other point, past or future, at any level. Before scoring, look up both teams' key players in `assets/search-index.json` and the sport's player rows (match identity, not just name: namesakes exist across sports). Talent: an important player never seen counts in full; seen in college/at the same level, about half; seen that same week or many times, less than half; seen only briefly, once years apart, or only at another level, a small deduction. Rarity: lower it when he saw the same team or key players around that time, or that team in that building. When a new attended game adds a star from a FOMO game, re-check that FOMO entry.
- Cancelled events get 0 Performances and 0 Game. Ties share a rank (e.g. #6, #6, #8). Keep the hero "Highest FOMO Index" and the scoring note in sync.

## Basketball game page box score layout (2026-12-12; NBA, WNBA, men's + women's college)
- Shared code: `assets/basketball-boxscore.js` (`CABox.upgrade(root, opts)`) + `assets/basketball-boxscore.css`. Each game page renders its sections as before, then calls `CABox.upgrade`, which: puts the game photo first (right under the score header), polishes the period/quarter table, adds Team stats and Game leaders, drops "Standout performers", tidies the player tables, and adds the phone tabs and team switch. Calls live in `nba/game.html`, `college/game.html`, `college-women/game.html` and `wnba/assets/archive.js`.
- Layout (all sizes, since 2026-12-12): score header → scoring by period → photo stay visible; below them a sticky tab bar: Box score (opens first) · Team stats · Leaders (Player of the Game + game leaders: points, rebounds, assists, steals, blocks, threes) · Recap · NBA players (college men only). Tabs with no content are left out. Phones add the team switch inside Box score and a sideways-scrolling tab bar. Tab and team choice are remembered per sport (sessionStorage).
- Team colors: NBA uses the BAR map in nba/game.html; WNBA uses its scorecard colors; college uses `assets/college-team-colors.js` (ESPN team.color/alternateColor by ESPN team id, 87 schools; Brescia, San Diego Christian, Life Pacific, Carolina University have none and fall back to burgundy/navy). When adding a new college opponent, add its ESPN colors there. `CABox.pickColors` swaps a too-light primary for the alternate and changes the home color when both teams look alike; `CABox.accent` picks the score-header stripe.

## College school colors — every college sport (2026-12-12)
- `assets/college-team-colors.js`: `CACollegeColors` (ESPN team id → {color, alt}, 202 schools), `CACollegeColorNames` (archive spellings, nicknames and abbreviations → ESPN id) and `CATeamColors` helpers (lookup, pick, accent). Source: ESPN team API `team.color`/`team.alternateColor`.
- Basketball game pages use it through `CABox`. Football, baseball, soccer and volleyball game pages load `assets/college-colors-apply.js`, which reads the two team names in the score header and colors the header stripes, team section headings, team-stat table columns, team dots in inning/quarter/set tables, and short team labels.
- Owner-picked colors (2026-12-12, no ESPN colors): Dallas Baptist navy, Point Loma green, Lenoir-Rhyne black, Vanguard navy with gold, Barton royal blue (`custom-*` keys). Skipped by owner (default look): Angelo State, Indianapolis, Tampa, Western New Mexico, Brescia, San Diego Christian, Life Pacific, Carolina University.
- New opponent: add its ESPN id + colors to `CACollegeColors` and its archive spelling(s) to `CACollegeColorNames`.


## MLB game page — box score revamp + tabs (2026-12-12)
- (Superseded the same day by the shared baseball module below.) `mlb/assets/pages.js` render() fires `ca:baseball-game`; the shared module rearranges the page; pages.js keeps rendering its own containers (#scoreboard, #gameStats, #gameExtras) and a MutationObserver places later async content (attendance, win probability, Statcast).
- Always visible: score header (loser dimmed, club-color stripes, attendance + duration in the header), line score (scoring innings bold, R set apart, club dots, short names on phones), W/L/S strip with each pitcher's line, photo.
- Tabs: Box score (Batting/Pitching/Fielding sub-toggle; batting totals row + 2B/3B/HR/RBI/SB notes; W/L/S tags on pitchers; phone team switch, short names, 2B/3B hidden on phones) · Team stats (player-line totals with club-color bars) · Scoring (game flow + scoring plays in club colors) · Leaders (Player of the Game + top five) · Statcast (win probability in the home club's color, pitch mix, Statcast summary, home runs) · Recap. Box score opens first; choice remembered (sessionStorage).
- Club colors live in the MLB map at the top of `assets/baseball-boxscore.js` (keyed by team name, incl. Florida Marlins / Cleveland Indians / Athletics).
- QA 2026-12-12: all 131 games at 1440 and 390; batting totals match the line score R and H in every game.
- 2026-12-12 owner preference: game-page tab bars (basketball and MLB) must NOT stay on screen when scrolling; they scroll with the page. Desktop box-score column headers still stick under the site header.

## Shared baseball game layout — MLB, MiLB, college baseball (2026-12-12)
- `assets/baseball-boxscore.js` + `.css`. Each game page calls `CABaseballBox.init({...})` in its head (sport, anchor, source containers, kept containers, tabs, home-run tab, palette) and its renderer fires `ca:baseball-game` with normalized `{g:{id,away,home}, rows, decision}` (null detail = no game selected). Renderers: `mlb/assets/pages.js`, `milb/assets/games.js` (maps ab/h/hr… to MLB keys), `college-baseball/assets/archive.js` (outs → IP; decisions by name).
- Tabs: MLB Box score · Team stats · Scoring · Leaders · Statcast · Recap. MiLB Box score · Team stats · Scoring · Leaders (incl. home runs) · Recap. College Box score · Team stats · Leaders (incl. home runs) · MLB players (future MLB players + draftees) · Recap.
- Colors: MLB club map; college via `CATeamColors` (college-team-colors.js) — `college-colors-apply.js` is no longer loaded on the college baseball game page; MiLB has no color list yet (burgundy/navy defaults).
- College: the tab area sits inside `#cb-game-details` (`inside:true`) so that container still holds the whole game.
- Pre-existing test failures (fail identically on main): MiLB `test_milb_games.py` (old `.mlb-score .side` selector), `test_pitching_decisions.py` (audit count), college `test_college_baseball.py` (draft-pick data assertion), MLB `test_mlb.py` (profile tabs).
- 2026-12-12 owner preference: baseball box score column labels (AB, R, H…) do NOT stick while scrolling down (MLB, MiLB, college). Basketball unchanged unless asked.

## Shared tab layout — NFL, college football, NHL, soccer, college soccer, college volleyball (2026-12-12)
- `assets/game-tabs.js` + `.css`, set up in each `*/game.html` head with `CAGameTabs.init({sport, scope, palette, statsOrder, prosLabel})`. It works from the rendered page (no data hooks): sections are sorted into tabs by heading/id/class; a MutationObserver re-sorts when the page renders another game.
- Always visible: score header (loser dimmed, team-color stripes), the quarter/period/set table, photo. Tabs (Box score opens first, scroll with the page): Box score · Team stats · Scoring · Leaders · Recap · Pros (cfb "NFL players"). Empty tabs are hidden.
- "Team statistics" tables become comparison bars (table hidden, kept in the page). Soccer tables list the home team first (`statsOrder:"home-away"`). Lower-is-better: fouls, turnovers, errors, cards, penalties…; neutral: possession, saves, attempts.
- Colors: NFL/NHL/pro-soccer maps in each page's init (Oakland Roots and San Diego Loyal have none); college sports use `CATeamColors`.
- Pre-existing test failures (identical on main): test_nfl.py (import rows), test_cfb.py (286 identities), test_nfl_alumni.py (five CFB games), test_soccer.py (2026 awards).

## Football extras — NFL + college football (2026-12-12)
- `assets/football-boxscore.js` + `.css` on `nfl/game.html` and `cfb/game.html`; `setGame()` fires `ca:football-game` with the selected game, its player rows and `A.portrait`. Works alongside `game-tabs.js` (which provides `CAGameTabs.colorsFor`).
- Adds: Team stats (#fbTeamStats; totals of player lines — total/passing/rushing yards, completions, rushing attempts, offensive TDs, turnovers, sacks allowed, sacks, TFL, field goals, return yards; skipped for partial box scores), Game leaders (#fbLeaders; passing/rushing/receiving yards, tackles, sacks, interceptions per team), quarter winners in the quarter table, team-color box score captions + phone team switch (#fbTeamSwitch), short names on phones, scoring plays grouped by quarter with team color + bold scoring-team score, Player of the Game as one line on phones.
- Watch out: any repeated DOM write in an observer loop (even setting the same textContent) restarts the game-tabs debounce forever — only write when the value changes.

## Hockey, soccer, volleyball extras (2026-12-12)
- `assets/game-extras.js` + `.css` (also loads football-boxscore.css for the shared leader/team-stat styles) on `nhl/`, `soccer/`, `college-soccer/`, `college-volleyball/` game pages: `CAGameExtras.init({sport})`. It reads the sport's own data file and finds the shown game by the score header's team names + date.
- NHL: Game leaders (goals, assists, points, shots, saves), Team stats tab from official team totals (SOG, power play, faceoffs, hits, blocks, takeaways, giveaways, PIM), period winners, goals grouped by period with team colors, penalty team dots, phone team switch + short names, POTG one-liner on phones.
- Soccer (pro + college): Game leaders (goals and assists from verified match events, own goals excluded; shots from player lines; saves from goalkeepers matched by lineup), lineup badges (goal, own goal, assist, yellow/red card), team colors on goals/timeline, timeline split into first half / second half / extra time.
- Volleyball: per-team Game leaders (kills, assists, digs, total blocks = BS + ½ BA, aces, points) replace the six Standout cards (hidden, kept in page), phone team switch + short names.
- 2026-12-13: soccer + college soccer Box score tab now has a Player stats table per team (#gxPlayerStats, built by game-extras.js): POS, MIN, G, A, SH, SOT, FC, OFF, YC, RC (columns with no data in that sport are dropped). Goals/assists/cards from verified events; other values from player lines; missing = —. Team totals deliberately not summed (sources note provider differences).

## Women's college soccer (2026-12-13)
- New sport: `college-women-soccer/` mirrors `college-soccer/` (same pages, data format and site-wide hooks: homepage bars/menus, calendar, milestones, yearbook, On This Day, colleges, museum, venues, coach history, worst performances, search). The site now has fourteen sports.
- First match: 2026 Women's College Cup final, Vanderbilt vs. Duke, 2–1 Duke (2OT), First Horizon Stadium at WakeMed Soccer Park (new venue-0148). Duke added to Champions.
- Portraits, awards, pro careers, nationalities, coaches and rankings still to do.

## MLB Umpires page (2026-12-20)
- `mlb/umpires.html`, linked as "Umpires" in the MLB section menu (`mlb/assets/archive.js` paths list; `mlb/coaches.html` has its own hardcoded nav, updated too). Deep link: `umpires.html?u=<MLB umpire id>` opens that umpire's game log.
- Data: `mlb/data/umpires.json`. Crews from the MLB StatsAPI box score `officials` (checked against games.json by game_pk and team ids); 131/131 games, 132 umpires at launch. Ejecting umpires from MLB play-by-play; where the feed leaves the name blank or misattributes (2005 Butterfield → Ron Kulpa, 2016 Chip Hale → Brian Knight, 6th inning) Retrosheet `Ejecdata.txt` is used. 7 MLB ejections, matching `ejections/index.html`.
- Sections: crew directory (G, HP, 1B, 2B, 3B, Other = LF/RF in six-man postseason crews, ejections, first/last seen), Behind the plate (3+ plate games: R/G, K/G, BB/G both teams from player_stats.json, avg time from game_details_phase3.json), Ejections you saw.
- After adding MLB games, run the "MLB umpires import" workflow (workflow_dispatch): `mlb/scripts/import_umpires.py` (network) then `mlb/scripts/build_umpire_summary.py` (local data only).
- MLB pages load `archive.js?v=20261220-umpires`; bump it when the nav changes.

## Combined player profiles (2026-12-29)
- Owner decision: a player seen at more than one level (or sport) has **one** profile, `players/index.html?id=<slug>`. It always opens on "All levels". Each level's statistics stay in their own box and are never added together. The photo is from the highest level seen (MLB, then MiLB, then college), falling back a level if it does not load.
- Launched with 47 verified players (96 level profiles), all baseball. Casey Schmitt and Gavin Hollowell are the only three-level players.
- **Identity:** joined only through verified records (`college-baseball/data/mlb_crosswalk.json`, `milb/data/college_links.json`, `milb/data/player_links.json`), plus owner-confirmed pairs in `players/data/manual_links.json` (optional file: `[[["sport","id"],["sport","id"]], ...]`). Never join on a matching name: 34 other names repeat across sections and many are different people (e.g. Adrian Beltré and Adrian Beltré Jr.; Zion Taylor of Austin Peay baseball and Zion Taylor of WKU football).
- **How it works:** each level tab embeds that sport's own `player.html?id=…&embed=1`. `assets/combined-players-links.js` (generated, loaded first on the three baseball player pages) forwards every normal player link to the combined page. The summary paints from `players/data/combined.json`, then refreshes itself from the embedded pages. To view one of these level pages alone (e.g. portrait checks), add `&embed=1`; this hides its header and photo.
- **After adding games, players or identity links:** run `python3 scripts/build_search_index.py`; it runs `scripts/build_combined_players.py` at the end (which can also be run alone) and folds the players into one search result each.
- **Adding another sport** (e.g. college football + NFL): add it to `LEVELS` in the build script, load the links file first on its player page, and extend `players/extract.js` and the embed styles in `players/links-template.js` to that page's markup.
- `college-baseball/scripts/test_college_baseball.py` opens Sam Antonacci's old college page for its draft-tag check; that address now forwards to his combined profile. That script and the other college baseball data checks were already failing before this change.
- **Look (owner request 2026-12-29, second pass):** the combined page is a summary page with the same look as the level profiles. It loads the MLB profile stylesheets in the same order as `mlb/player.html` and uses the same markup: header with photo, flag, position and **all award/career tags from every level**; one headline stat line per level; tabs (Overview, then each level); Overview = best performance per level plus the MLB biography. Full totals live on the level tabs only.
- **"Seen in College + MLB" style tags are retired** (owner request 2026-12-29): removed from the MLB, MiLB and college profile code. The Three-Level Club page keeps its own label. "MLB Alumnus" and "Reached MLB" stay; the combined header shows one of them.
- **Award tags by level (owner request 2026-12-29):** the combined header groups tags into Pro, Minors and College rows by where they were earned (e.g. Chase Meidroth: Silver Slugger under Pro, All-WCC under College). MLB draft tags stay first in the College row; WBC and "MLB Alumnus"/"Reached MLB" go under Pro.

## MLB player photo order (owner decision 2026-12-29)
- **1. ESPN, 2. MLB, 3. other**, on every page and not only during the lockout. `assets/mlb-photos.js` handles every image that asks MLB's photo server for a player: ESPN first, then MLB's big-league headshot, then MLB's minor-league headshot, then the page's own other photo or initials. College photos keep their own rule.
- The file holds 1658 MLB id -> ESPN id pairs, each with a working ESPN photo and matched on name and birth date. A new player needs an entry there (check the birth date); without one he gets MLB's photo.
- During the 2026-27 lockout MLB returns a home-plate graphic for active players; the script recognises it by shape and treats it as no photo.
- Code that needs a photo before placing it uses `CAMlbPhotos.first(id, done)`. The combined-profile builder reads the same list, so rerun `scripts/build_combined_players.py` after changing it.

## Stadium Rankings (started 2026-12-31)
- **Owner decisions:** one overall list of every venue; sort into tiers first, then order within each tier. What counts: atmosphere, architecture and views, seats and sightlines, food, history, uniqueness, parking/access, surrounding area. The order is Ryan's opinion: never fill in or guess a rank.
- Ryan ranks in his private "Stadium sorter" artifact (tiers, order, optional tags and a note, saved in its database, collection `rankings`). Page: `venues/rankings.html` + `rankings.js`/`rankings.css`; data: `venues/data/rankings.json`.
- First published 2026-12-31 with all 147 venues; linked from the homepage, Stadium Passport, venue profiles and search. **To update:** save the artifact's `rankings` collection to a file, run `python3 scripts/build_venue_rankings.py EXPORT DATE`, then check the page.
- **Venue merge (owner decision 2026-12-31):** `venue-0137` (LoanMart Field) was combined into `venue-0131` (Morongo Field at The Epicenter), the same ballpark: 20 games, LoanMart Field kept as an alias. Old `venue-0137` links open `venue-0131` (`mergedVenues` in `venues/venues.js`). Do not recreate `venue-0137`; `milb/scripts/import_2023_sep10.py` is a finished one-time import and must not be rerun. The site now has 147 venues.
- A new venue must also be added to the sorter's `venues.json`.
