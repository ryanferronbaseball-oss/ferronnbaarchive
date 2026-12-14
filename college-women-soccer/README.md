# Women's college soccer

Added 2026-12-13, mirroring the men's college soccer section (`college-soccer/`): same pages (overview, games, leaderboards, records, goals, To the Pros, coach history, player profiles) and the same `matches.json` format, read by `assets/archive.js` and `assets/pages.js`.

One match imported: the 2026 NCAA Women's College Cup final, Vanderbilt vs. Duke (Duke won 2–1 in the second overtime) at First Horizon Stadium at WakeMed Soccer Park, Cary, N.C., from Duke's official box score. Starting XIs, used substitutes, goals with both credited assists, the red card, shots, shots on goal, minutes, positions and goalkeeper lines are complete. Vanderbilt's two yellow cards were team/bench cautions, so no player is named.

Neutral site: Duke is listed as the home team as in the official box score; `neutral_site` is true. `finish` may be `OT` or `2OT`; the score header shows `FINAL · <finish>`.

Added 2026-12-13 (second pass):
- Rankings: Poll 12 (Nov. 3, 2026) IWSOC/United Soccer Coaches Top 25 — Vanderbilt No. 1, Duke No. 5 — plus NCAA seeds (Vanderbilt 1, Duke 3).
- Awards: `individual_honors.json` for 17 players (All-America, All-Region, conference awards and teams, past seasons included), each with a source.
- Pro careers: audited, none yet (all 30 were active college players).
- Coaches: Kieran Hall (Duke) and Darren Ambrose (Vanderbilt) in `coach-history/data/expanded-coach-assignments.json`; Ambrose's SEC Coach of the Year awards in `coach-year-awards.json`.
- Portraits: all 30 from the 2026 official rosters via `.github/workflows/college-women-soccer-portraits.yml` (`scripts/audit_college_women_soccer_portraits.py`, with an og:image fallback for Vanderbilt's non-Sidearm site). Vicky Pugh is the roster name for Victoria Pugh.

Still open: nationalities; the 2026 College Cup all-tournament team once it is published.
