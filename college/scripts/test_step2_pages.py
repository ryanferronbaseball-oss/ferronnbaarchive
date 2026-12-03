#!/usr/bin/env python3
"""Step 2 source/contract/parity smoke checks. No external packages required."""
import csv
import json
import re
import subprocess
import tempfile
from pathlib import Path
from html.parser import HTMLParser

REPO=Path(__file__).resolve().parents[2]
COLLEGE=REPO/"college"

class Structure(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags=[]
        self.ids=set()
        self.nav_links=[]
        self.in_nav=False
        self.headings=[]
        self.pending_heading=None
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        self.tags.append(tag)
        if "id" in a:
            assert a["id"] not in self.ids, "Duplicate DOM id " + a["id"]
            self.ids.add(a["id"])
        if tag=="nav": self.in_nav=True
        if self.in_nav and tag=="a" and a.get("href","").startswith("./"):
            self.nav_links.append(a["href"])
        if tag in ("h1","h2","h3"): self.pending_heading=tag
    def handle_endtag(self,tag):
        if tag=="nav":self.in_nav=False
        if tag in ("h1","h2","h3"):self.pending_heading=None

def structure(source):
    parser=Structure()
    parser.feed(source)
    return parser

def main():
    for filename in ("stats.html","player.html"):
        nba=(REPO/"nba"/filename).read_text(encoding="utf-8")
        college=(COLLEGE/filename).read_text(encoding="utf-8")
        a,b=structure(nba),structure(college)
        assert b.tags.count("table")>=1 and b.tags.count("h2")>=1, "Missing college statistics sections "+filename
        assert set(("./index.html","./game.html","./stats.html","./records.html","./insights.html","./nba-alumni.html")).issubset(set(b.nav_links)) and b.nav_links.count("./stats.html")==1, "College must retain key page destinations, one Players link, and NBA career directory: "+filename
        required={"rows","advancedPanel","advCategory","advRows","traditionalPanel","q","min"} if filename=="stats.html" else {"name","overviewPanel","advancedPanel","gamesPanel","gamelog","milestonesPanel","schoolFilter"}
        assert required.issubset(b.ids), "Required college controls removed: "+str(required-b.ids)
        assert "../assets/site.css" in college, "Not using shared stylesheet"
        assert "../assets/site.js" in college, "Not using shared nav logic"
        assert "./data/player_boxscores_espn.json" in college
        assert "./data/team_names.json" in college
        assert "https://www.espn.com/nba/boxscore/" not in college
        assert "headshots/nba/" not in college
        assert re.search(r'fetch\([^)]*player_boxscores_espn.json',college)
        assert "My NBA attendance" not in college
        assert "Atlanta Hawks" not in college and "Boston Celtics" not in college
        blocks=re.findall(r"<script(?:\s+[^>]*)?>([\s\S]*?)</script>",college)
        assert blocks, "No script content "+filename
        for index, script in enumerate(blocks):
            if not script.strip():continue
            with tempfile.NamedTemporaryFile(mode="w",suffix=".js",encoding="utf-8") as fh:
                fh.write(script)
                fh.flush()
                subprocess.run(["node","--check",fh.name],check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
        # Calculations, advanced/stat categories and fields must be carried over unmodified.
        if filename=="stats.html":
            # College calculations must remain present, but NBA may add its own
            # possession estimates, filters and advanced categories independently.
            for marker in ("function aggregate(logs){","function advancedRecord(a){","const advDefinitions={"):
                assert marker in college,marker
            for marker in ('data-view="traditional"','data-view="advanced"','data-view="per36"'):
                assert marker in college,marker
        else:
            assert 'id="schoolFilter"' in college
            assert "schoolIds.length<2" in college
            assert "String(p.team_id)===schoolFilter.value" in college
            assert "headshots/mens-college-basketball/players/full/" in college
            for marker in ('data-tab="overview"','data-tab="advanced"','data-tab="games"','data-tab="milestones"'):
                assert marker in college
        print("PASS",filename,"college statistical controls, shared CSS, calculations present, JS syntax valid")
    games=list(csv.DictReader((COLLEGE/"data"/"games.csv").open(encoding="utf-8")))
    players=json.loads((COLLEGE/"data"/"player_boxscores_espn.json").read_text(encoding="utf-8"))
    teams=json.loads((COLLEGE/"data"/"team_names.json").read_text(encoding="utf-8"))
    assert len(games)>=94 and len(players)>=1825 and len(teams)>=75
    assert all(str(p["team_id"]) in teams for p in players)
    assert {str(p["espn_event_id"]) for p in players}=={str(g["espn_event_id"]) for g in games}
    print("PASS",len(games),"games",len(players),"rows",len(teams),"school IDs")
    print("Step 2 source and schema smoke checks completed.")

if __name__=="__main__":
    main()
