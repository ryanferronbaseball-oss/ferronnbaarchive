"""Recover official women's college soccer roster portraits (newest photo from the player's school), preserving existing records."""
import concurrent.futures as cf
from collections import defaultdict
import json, re
from bs4 import BeautifulSoup
from audit_player_portraits import load, save
from audit_ncaaw_school_portraits import get, host, named_images, bio_links, bio_images, valid_bio, verify

from urllib.parse import urljoin
from audit_ncaaw_school_portraits import allowed, clean

def meta_images(soup,page,school):
    """Sites without Sidearm markup (e.g. WMT) put the athlete headshot in og:image/twitter:image
    and in images inside bio/headshot containers. Candidates still pass verify() and the duplicate-hash check."""
    out=[]
    for sel in ('meta[property="og:image"]','meta[name="twitter:image"]','meta[property="og:image:secure_url"]'):
        for m in soup.select(sel):
            u=urljoin(page,m.get('content','') or '')
            if allowed(u,school) and clean(u):out.append(u)
    for img in soup.select('[class*=headshot] img,[class*=player-image] img,[class*=roster-photo] img,[class*=bio] img,[class*=profile] img,figure img'):
        if img.find_parent(class_=re.compile(r'gallery|carousel|slider|sponsor|footer|header|nav',re.I)):continue
        for k in ('src','data-src','data-lazy-src'):
            v=img.get(k)
            if isinstance(v,str) and v.strip():
                u=urljoin(page,v.strip())
                if allowed(u,school) and clean(u):out.append(u)
    return list(dict.fromkeys(out))

def debug_page(soup,page):
    imgs=[urljoin(page,i.get('src') or i.get('data-src') or '') for i in soup.find_all('img')][:12]
    og=[m.get('content') for m in soup.select('meta[property="og:image"]')]
    h=[x.get_text(' ',strip=True)[:80] for x in soup.select('h1,h2')][:4]
    return {'page':page,'og':og,'headings':h,'imgs':imgs}

def fetch_page(url):
    r=get(url);r.raise_for_status()
    if host(r.url)!=host(url):raise ValueError('Off-school redirect')
    return BeautifulSoup(r.text,'html.parser'),r.url

def main():
    targets=load('college-women-soccer/data/school_portrait_targets.json',{})
    reg=load('college-women-soccer/data/player_portraits.json',{})
    inventory=load('college-women-soccer/data/portrait_inventory.json',{})
    for pid,entry in list(reg.items()):
        if re.search(r'person[-_]?default|dummy-data|placeholder|silhouette|no[-_]?image',entry.get('url',''),re.I):del reg[pid]
    pages={};errors={}
    pdf_added=[]
    for url in sorted({u for t in targets.values() for u in t['rosters']}):
        try:pages[url]=fetch_page(url)
        except Exception as e:errors[url]=str(e)
    debug={}
    def find(t):
        school=t['host'];names=t['names'];tested=set();links_seen=set()
        def attempt(urls,source):
            for u in urls:
                if u in tested or re.search(r'person[-_]?default|dummy-data|placeholder|silhouette|no[-_]?image',u,re.I):continue
                tested.add(u)
                got=verify(u,school)
                if got:return got[0],source,got[1]
        if t.get('bio'):
            try:
                bs,bp=fetch_page(t['bio'])
                if valid_bio(bs,names):
                    got=attempt(t.get('direct_candidates',[]),bp)
                    if got:return got,None
                    got=attempt(bio_images(bs,bp,names,school),bp)
                    if got:return got,None
            except Exception:pass
        for roster in t['rosters']:
            if roster not in pages:continue
            soup,page=pages[roster]
            got=attempt(named_images(soup,page,names,school),page)
            if got:return got,None
            for bio in bio_links(soup,page,names,school):
                if bio in links_seen:continue
                links_seen.add(bio)
                try:
                    bs,bp=fetch_page(bio)
                    ok=valid_bio(bs,names)
                    debug[names[0]]={**debug_page(bs,bp),'valid_bio':ok}
                    if not ok:continue
                    got=attempt(bio_images(bs,bp,names,school),bp)
                    if got:return got,None
                    got=attempt(meta_images(bs,bp,school),bp)
                    if got:return got,None
                except Exception as ex:
                    debug[names[0]]={'page':bio,'error':str(ex)}
                    continue
        return None,f'No verified named portrait; {len(links_seen)} bios, {len(tested)} image candidates'
    report={'targeted':len(targets),'inventory_total':len(inventory),'added':pdf_added,'preserved':[],'missing':[],'roster_errors':errors}
    found={}
    with cf.ThreadPoolExecutor(max_workers=6) as pool:
        jobs={}
        for pid,t in targets.items():
            if pid in reg:report['preserved'].append(pid)
            else:jobs[pool.submit(find,t)]=pid
        for f in cf.as_completed(jobs):
            pid=jobs[f]
            try:
                got,reason=f.result()
                if got:found[pid]=got
                else:report['missing'].append({'id':pid,'name':targets[pid]['names'][0],'reason':reason,'debug':debug.get(targets[pid]['names'][0])})
            except Exception as e:report['missing'].append({'id':pid,'name':targets[pid]['names'][0],'reason':str(e)})
    hashes=defaultdict(list)
    for pid,(_,_,h) in found.items():hashes[h].append(pid)
    used_urls={v.get('url') for v in reg.values() if isinstance(v,dict)}
    for pid,(url,source,h) in found.items():
        if len(hashes[h])>1 or url in used_urls:
            report['missing'].append({'id':pid,'name':targets[pid]['names'][0],'reason':'Duplicate portrait'});continue
        reg[pid]={'url':url,'source':source,'provider':'official','school':targets[pid]['school'],'sha256':h}
        used_urls.add(url)
        report['added'].append({'id':pid,'name':targets[pid]['names'][0],'url':url,'source':source})
    report['verified_total']=sum(pid in reg for pid in targets)
    report['archive_verified_total']=sum(pid in reg for pid in inventory)
    save('college-women-soccer/data/player_portraits.json',reg)
    save('college-women-soccer/reports/school_portrait_audit.json',report)
    print(json.dumps(report,indent=2))
if __name__=='__main__':main()
