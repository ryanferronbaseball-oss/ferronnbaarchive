#!/usr/bin/env python3
"""Verify men's college basketball starters without changing player statistics."""
import csv
import json
import re
import unicodedata
from collections import defaultdict, Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from import_espn import get_json

DATA = Path(__file__).resolve().parents[1] / "data"
OUT = DATA / "starter_audit.json"

def norm(value):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", str(value or "")).encode("ascii", "ignore").decode().lower())

def starters_from_bucket(bucket):
    selected = {}
    explicit_bench = set()
    for group in bucket.get("statistics") or []:
        label = str(group.get("name") or group.get("displayName") or "").strip().lower()
        for entry in group.get("athletes") or []:
            a = entry.get("athlete") or {}
            if not a.get("id"):
                continue
            pid = "espn:" + str(a["id"])
            flag = entry.get("starter")
            if flag is True or (flag is not False and label in {"starters", "starting lineup", "starting five"}):
                if entry.get("didNotPlay") is True:
                    raise ValueError("Starter marked did not play")
                selected[pid] = a.get("displayName") or a.get("fullName") or ""
            elif flag is False or label in {"bench", "reserves"}:
                explicit_bench.add(pid)
    if len(selected) != 5 or set(selected) & explicit_bench:
        raise ValueError(f"Source supplies {len(selected)} unambiguous starter designations, expected five")
    return selected

def verify_game(game, rows):
    gid, eid = game["id"], game["espn_event_id"]
    teams = {game[s+"_team_id"]: s for s in ("away", "home")}
    result = {}
    for tid, side in teams.items():
        team_rows = rows.get((gid, tid), [])
        result[gid+"|"+tid] = {
            "game_id": gid, "event_id": eid, "date": game["date"],
            "team": game[side], "opponent": game["home" if side == "away" else "away"],
            "team_id": tid, "status": "unresolved",
            "previous_first_five": [p["player"] for p in team_rows[:5]],
            "source": "https://www.espn.com/mens-college-basketball/boxscore/_/gameId/"+eid
        }
    try:
        if not eid or len(teams) != 2:
            raise ValueError("Missing event ID or team identities")
        summary = get_json("/summary", {"event": eid})
        header = summary.get("header") or {}
        comps = header.get("competitions") or []
        if len(comps) != 1 or str(header.get("id") or comps[0].get("id")) != eid:
            raise ValueError("Event identity mismatch")
        comp = comps[0]
        if abs((date.fromisoformat(str(comp.get("date") or "")[:10]) - date.fromisoformat(game["date"])).days) > 1:
            raise ValueError("Event date mismatch")
        scores = {str(c["team"]["id"]): str(c.get("score")) for c in comp.get("competitors", [])}
        if scores != {tid: str(game[side+"_score"]) for tid,side in teams.items()}:
            raise ValueError("Source team IDs or final scores do not match archive")
        buckets = defaultdict(list)
        for b in (summary.get("boxscore") or {}).get("players") or []:
            buckets[str((b.get("team") or {}).get("id"))].append(b)
    except Exception as e:
        for item in result.values():
            item["reason"] = str(e)[:500]
        return result
    for tid in teams:
        item = result[gid+"|"+tid]
        try:
            if len(buckets[tid]) != 1:
                raise ValueError("Missing or ambiguous team box score")
            source_starters = starters_from_bucket(buckets[tid][0])
            team_rows = rows.get((gid, tid), [])
            matched = []
            for pid, name in source_starters.items():
                exact = [p for p in team_rows if p["player_id"] == pid]
                if not exact and tid == "238" and norm(name) == "aceglass":
                    exact = [p for p in team_rows if p["player_id"] == "official:vanderbilt:ace-glass-iii"]
                if not exact and norm(name):
                    exact = [p for p in team_rows if p["player_id"].startswith("official:") and norm(p["player"]) == norm(name)]
                if len(exact) != 1:
                    raise ValueError("Starter not uniquely mapped to archived player: "+name)
                matched.append(exact[0])
            ids = [p["player_id"] for p in matched]
            if len(set(ids)) != 5:
                raise ValueError("Duplicate matched starter")
            original_ids = {p["player_id"] for p in team_rows[:5]}
            item.update(status="verified", starter_ids=ids, starter_names=[p["player"] for p in matched],
                        source_starters=source_starters, changed=set(ids)!=original_ids,
                        removed=[p["player"] for p in team_rows[:5] if p["player_id"] not in ids],
                        added=[p["player"] for p in matched if p["player_id"] not in original_ids],
                        evidence="ESPN explicit starter flag or explicitly labeled starting group")
        except Exception as e:
            item["reason"] = str(e)[:500]
    return result

def main():
    with (DATA/"games.csv").open(newline="", encoding="utf-8-sig") as f:
        games = list(csv.DictReader(f))
    players = json.loads((DATA/"player_boxscores_espn.json").read_text())
    rows = defaultdict(list)
    for p in players:
        rows[(str(p["game_id"]), str(p["team_id"]))].append(p)
    lineups = {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        for result in pool.map(lambda g: verify_game(g, rows), games):
            lineups.update(result)
    # Preserve source-verified recovery lineups across future ESPN audits.
    manual_path = DATA / "starter_overrides.json"
    if manual_path.exists():
        for key, override in json.loads(manual_path.read_text()).items():
            item = lineups.get(key)
            if not item or str(item["event_id"]) != str(override["event_id"]):
                continue
            team_rows = rows[(item["game_id"], item["team_id"])]
            ids = override["starter_ids"]
            index = {p["player_id"]: p for p in team_rows}
            if len(ids) != 5 or len(set(ids)) != 5 or any(pid not in index for pid in ids):
                continue
            old_ids = {p["player_id"] for p in team_rows[:5]}
            item.update(status="verified", starter_ids=ids,
                        starter_names=[index[pid]["player"] for pid in ids],
                        source=override["source"], evidence=override["evidence"],
                        changed=set(ids)!=old_ids,
                        removed=[p["player"] for p in team_rows[:5] if p["player_id"] not in ids],
                        added=[index[pid]["player"] for pid in ids if pid not in old_ids])
            item.pop("reason", None)
    assert len(lineups) == 2 * len(games), "Expected two lineups per game"
    verified = [x for x in lineups.values() if x["status"]=="verified"]
    unresolved = [x for x in lineups.values() if x["status"]!="verified"]
    summary = {"games":len(games), "team_lineups":len(lineups), "verified":len(verified),
               "corrected":sum(x["changed"] for x in verified), "unresolved":len(unresolved),
               "unresolved_games":len({x["game_id"] for x in unresolved})}
    # Do not publish an all-failed run as a successful audit.
    if not verified:
        raise RuntimeError("No lineups verified; ESPN unavailable or source format changed. No data published.")
    OUT.write_text(json.dumps({"summary":summary, "lineups":lineups}, ensure_ascii=False, indent=2)+"\n")
    print(json.dumps(summary, indent=2))
    for x in unresolved:
        print(x["date"], x["team"], "vs", x["opponent"], ":", x.get("reason"))

if __name__ == "__main__":
    main()
