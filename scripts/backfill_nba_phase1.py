#!/usr/bin/env python3
"""Recover explicit ESPN starter flags, verified plus/minus and line scores.
Never replace core player statistics or conflicting existing verified values."""
import json
import re
import time
from collections import defaultdict, Counter
from pathlib import Path
from backfill_nba_fouls import request_summary, verified_personal_fouls, ESPN

ROOT = Path(__file__).resolve().parents[1]
PLAYERS = ROOT / "data/player_boxscores_espn.json"
PERIODS = ROOT / "data/nba_period_scores.json"
REPORT = ROOT / "data/nba_phase1_source_recovery.json"

def integer(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value) if value == int(value) else None
    s = str(value).strip()
    return int(s) if re.fullmatch(r"[+-]?\d+", s) else None

def candidates(doc):
    result = defaultdict(list)
    for team in (doc.get("boxscore") or {}).get("players") or []:
        tid = str((team.get("team") or {}).get("id") or "")
        for group in team.get("statistics") or []:
            labels = [str(x).strip().upper() for x in group.get("labels") or []]
            for entry in group.get("athletes") or []:
                aid = (entry.get("athlete") or {}).get("id")
                stats = entry.get("stats") or []
                if aid and labels and len(labels) == len(stats):
                    result[(tid, "espn:" + str(aid))].append((entry, dict(zip(labels, stats))))
    return result

def period_line(doc, event, totals):
    comps = [c for c in (doc.get("header") or {}).get("competitions") or [] if str(c.get("id")) == event]
    if len(comps) != 1:
        return None
    result = {}
    for t in comps[0].get("competitors") or []:
        tid = str((t.get("team") or {}).get("id") or t.get("id") or "")
        if tid not in totals or tid in result:
            return None
        values = [integer(x.get("value", x.get("displayValue"))) if isinstance(x, dict) else integer(x) for x in t.get("linescores") or []]
        if len(values) < 4 or any(n is None or n < 0 for n in values) or sum(values) != totals[tid] or integer(t.get("score")) != totals[tid]:
            return None
        result[tid] = values
    return result if set(result) == set(totals) and len(result) == 2 and len({len(v) for v in result.values()}) == 1 else None

def main():
    data = json.loads(PLAYERS.read_text(encoding="utf-8"))
    by_event = defaultdict(list)
    for row in data:
        by_event[str(row["espn_event_id"])].append(row)
    line_scores = json.loads(PERIODS.read_text()) if PERIODS.exists() else {}
    original_core = [{k:v for k,v in p.items() if k not in ("starter","plus_minus")} for p in data]
    report = {"source": ESPN, "events": {}, "starter_rows_new": 0, "plus_minus_rows_new": 0, "period_games_new": 0}
    for event, rows in sorted(by_event.items()):
        issues = Counter()
        verified = {}
        totals = defaultdict(int)
        for p in rows:
            totals[str(p["team_id"])] += p["pts"]
        try:
            doc = request_summary(event)
            matches = candidates(doc)
            for p in rows:
                key = (str(p["team_id"]), str(p["player_id"]))
                match = matches.get(key, [])
                if len(match) != 1:
                    issues["missing_or_ambiguous_athlete"] += 1
                    continue
                entry, stats = match[0]
                _, problem = verified_personal_fouls(p, key[0], stats)
                if problem:
                    issues[problem] += 1
                    continue
                verified[key] = entry, stats
            for tid in totals:
                team_rows = [p for p in rows if str(p["team_id"]) == tid]
                source_rows = [verified.get((tid, str(p["player_id"])), ({}, {})) for p in team_rows]
                flags = [entry.get("starter") for entry, _ in source_rows]
                if all(type(x) is bool for x in flags) and sum(flags) == 5 and all(p.get("starter") is None or p["starter"] == flag for p, flag in zip(team_rows, flags)):
                    for p, flag in zip(team_rows, flags):
                        if p.get("starter") is None:
                            p["starter"] = flag
                            report["starter_rows_new"] += 1
                else:
                    issues["team_starters_unavailable_or_conflicting"] += 1
                values = [integer(next((stats[k] for k in ("+/-", "PLUSMINUS", "PLUS/MINUS") if k in stats), None)) for _, stats in source_rows]
                opponent = next((t for t in totals if t != tid), None)
                # Historical ESPN pages can show zero placeholders. Reject entire
                # team unless every played row reconciles to five times the margin.
                if opponent and all(v is not None for v in values) and sum(values) == 5*(totals[tid]-totals[opponent]) and all(p.get("plus_minus") is None or p["plus_minus"] == v for p,v in zip(team_rows,values)):
                    for p,v in zip(team_rows,values):
                        if p.get("plus_minus") is None:
                            p["plus_minus"] = v
                            report["plus_minus_rows_new"] += 1
                else:
                    issues["team_plus_minus_unavailable_or_nonreconciling"] += 1
            line = period_line(doc, event, totals)
            if line is not None and (event not in line_scores or line_scores[event] == line):
                if event not in line_scores:
                    line_scores[event] = line
                    report["period_games_new"] += 1
            else:
                issues["period_scores_unavailable_or_conflicting"] += 1
        except Exception as exc:
            issues["source_error: " + str(exc)[:160]] += 1
        report["events"][event] = {"date": rows[0]["date"], "issues": dict(issues), "source_url": ESPN + event}
        print(event, dict(issues), flush=True)
        time.sleep(.3)
    assert original_core == [{k:v for k,v in p.items() if k not in ("starter","plus_minus")} for p in data]
    report["starter_rows_total"] = sum(type(p.get("starter")) is bool for p in data)
    report["plus_minus_rows_total"] = sum(p.get("plus_minus") is not None for p in data)
    report["period_games_total"] = len(line_scores)
    REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    if report["starter_rows_new"] or report["plus_minus_rows_new"]:
        PLAYERS.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    if report["period_games_new"]:
        PERIODS.write_text(json.dumps(line_scores, indent=2) + "\n", encoding="utf-8")
    print({k:v for k,v in report.items() if k.endswith(("_new","_total"))})

if __name__ == "__main__":
    main()
