#!/usr/bin/env python3
"""Add page-ready fields to mlb/data/umpires.json from archive data (no network).

Per game: final ejection list (MLB play-by-play wording, Retrosheet when the
feed leaves the umpire blank or misattributes) and a plate summary (runs,
strikeouts, walks from stored box-score rows; duration from phase-3 details).
Run after import_umpires.py.
"""
import json, re, unicodedata
from pathlib import Path

D = Path(__file__).resolve().parents[1] / "data"
U = json.loads((D / "umpires.json").read_text())
games = {g["attendance_id"]: g for g in json.loads((D / "games.json").read_text())}
rows = json.loads((D / "player_stats.json").read_text())
details = json.loads((D / "game_details_phase3.json").read_text())["games"]


def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return "".join(ch for ch in s if ch.isalpha() or ch == " ").split()


k = {}; bb = {}
for r in rows:
    b = r.get("batting") or {}
    a = r["attendance_id"]
    k[a] = k.get(a, 0) + (b.get("strikeOuts") or 0)
    bb[a] = bb.get(a, 0) + (b.get("baseOnBalls") or 0)

FEED = re.compile(r"^(?P<who>.*?) ejected by (?P<pos>\S+) umpire (?P<ump>.*?)\.?$")
total_ej = 0
for key, c in U["games"].items():
    a = int(key); g = games[a]
    c["plate"] = {"runs": g["away_score"] + g["home_score"], "strikeouts": k.get(a), "walks": bb.get(a),
                  "duration_minutes": details.get(str(g["game_pk"]), {}).get("duration_minutes")}
    crew = {o["name"]: o for o in c["officials"]}
    final = []
    retro = c.get("retrosheet_ejections", [])
    used = set()
    for e in c.get("ejections", []):
        m = FEED.match(e["description"].strip())
        who = m["who"] if m else e["description"]
        ump = (m["ump"].strip() if m else "")
        # Retrosheet record for the same person (by surname), if any
        rr = next((i for i, r in enumerate(retro) if norm(r["ejected"])[-1:] == norm(who)[-1:]), None)
        if ump and ump in crew:
            o = crew[ump]
            final.append({"who": who, "umpire_id": o["id"], "umpire": o["name"], "position": o["position"],
                          "inning": e["inning"], "half": e["half"], "source": "MLB play-by-play"})
            if rr is not None:
                used.add(rr)
        elif rr is not None or (len(retro) == 1 and 0 not in used):
            rr = 0 if rr is None else rr  # feed misattributed the person; one Retrosheet record that game
            r = retro[rr]; used.add(rr)
            o = next(o for o in c["officials"] if o["id"] == r["umpire_id"])
            side = "home" if r["team"] == r["retrosheet_game"][:3] else "away"
            club = g[side].split()[-1]
            who_txt = who if norm(r["ejected"])[-1:] == norm(who)[-1:] else f'{club} {r["role"].lower()} {r["ejected"]}'
            inn = int(r["inning"]) if str(r["inning"]).lstrip("-").isdigit() and int(r["inning"]) > 0 else e["inning"]
            final.append({"who": who_txt, "umpire_id": o["id"], "umpire": o["name"],
                          "position": o["position"], "inning": inn, "half": e["half"] if inn == e["inning"] else None,
                          "source": "Retrosheet (MLB feed leaves the umpire blank)"})
    if final:
        c["final_ejections"] = final
        total_ej += len(final)

U["meta"]["ejections"] = total_ej
(D / "umpires.json").write_text(json.dumps(U, indent=1, ensure_ascii=False) + "\n")
print(U["meta"])
for key, c in U["games"].items():
    for e in c.get("final_ejections", []):
        print(key, e)
