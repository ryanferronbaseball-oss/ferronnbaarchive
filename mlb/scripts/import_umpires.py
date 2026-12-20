#!/usr/bin/env python3
"""Import the official umpiring crew for every attended MLB game.

Source: MLB StatsAPI box score `officials` list (one entry per umpire with
position). Each game is checked against games.json by game_pk and team ids
before its crew is kept. Missing crews stay missing; nothing is inferred.
Writes mlb/data/umpires.json.
"""
import json, time, urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

D = Path(__file__).resolve().parents[1] / "data"
API = "https://statsapi.mlb.com/api/v1"
games = json.loads((D / "games.json").read_text())
rows = json.loads((D / "player_stats.json").read_text())

# Team ids per game from the stored box score rows, for identity checks.
team_ids = {}
for r in rows:
    team_ids.setdefault(r["game_pk"], {})[r["side"]] = r["team_id"]

POS = {"Home Plate": "HP", "First Base": "1B", "Second Base": "2B",
       "Third Base": "3B", "Left Field": "LF", "Right Field": "RF"}


def request(url):
    for i in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "CourtsideArchive/1.0", "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=35) as r:
                return json.load(r)
        except Exception:
            if i == 3:
                raise
            time.sleep(0.75 * (i + 1))


def crew(g):
    pk = g["game_pk"]
    src = f"{API}/game/{pk}/boxscore"
    out = {"attendance_id": g["attendance_id"], "game_pk": pk, "source": src}
    try:
        box = request(src)
        ids = {s: box["teams"][s]["team"]["id"] for s in ("away", "home")}
        want = team_ids.get(pk)
        if want and any(want.get(s) not in (None, ids[s]) for s in ids):
            raise ValueError(f"team mismatch {ids} vs {want}")
        officials = []
        for o in box.get("officials", []):
            t = o.get("officialType")
            p = o.get("official", {})
            if not p.get("id") or not p.get("fullName"):
                continue
            officials.append({"id": p["id"], "name": p["fullName"], "position": POS.get(t, t)})
        out["officials"] = officials
        out["verified"] = bool(officials)
        # Ejections, as worded in the official play-by-play.
        feed = request(f"https://statsapi.mlb.com/api/v1.1/game/{pk}/feed/live")
        ej = []
        for play in feed.get("liveData", {}).get("plays", {}).get("allPlays", []):
            about = play.get("about", {})
            for ev in play.get("playEvents", []):
                det = ev.get("details", {})
                if det.get("eventType") == "ejection" or "ejected" in (det.get("description") or "").lower():
                    ej.append({"description": det.get("description", ""), "inning": about.get("inning"),
                               "half": about.get("halfInning")})
        if ej:
            out["ejections"] = ej
    except Exception as e:  # keep the gap visible
        out["officials"] = []
        out["verified"] = False
        out["error"] = str(e)[:200]
    return out


def person(pid):
    try:
        p = request(f"{API}/people/{pid}")["people"][0]
    except Exception:
        return pid, {}
    keep = {}
    for k in ("primaryNumber", "birthDate", "birthCity", "birthStateProvince", "birthCountry"):
        if p.get(k):
            keep[k] = p[k]
    return pid, keep


with ThreadPoolExecutor(6) as ex:
    crews = list(ex.map(crew, games))

ump_ids = sorted({o["id"] for c in crews for o in c["officials"]})
with ThreadPoolExecutor(6) as ex:
    bios = dict(ex.map(person, ump_ids))

result = {
    "meta": {
        "source": "MLB StatsAPI box score officials",
        "generated": time.strftime("%Y-%m-%d"),
        "games": len(games),
        "games_with_crew": sum(1 for c in crews if c["verified"]),
        "umpires": len(ump_ids),
        "missing": [c["attendance_id"] for c in crews if not c["verified"]],
    },
    "games": {str(c["attendance_id"]): c for c in sorted(crews, key=lambda c: c["attendance_id"])},
    "umpires": {str(i): bios.get(i, {}) for i in ump_ids},
}
(D / "umpires.json").write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n")
print(json.dumps(result["meta"], indent=1))
