/* Compact external source links in game recap panels across every archive. */
(function(){
"use strict";
const panels=".game-recap,.mlb-game-recap,.cb-game-recap,.nhl-game-recap,#gameRecap,#cb-game-recap,#curatedRecap";
const urlPattern=/https?:\/\/[^\s<>"“”]+/gi;
const publishers={
 "espn.com":"ESPN","espn.go.com":"ESPN","cbssports.com":"CBS Sports","sports-reference.com":"Sports Reference",
 "basketball-reference.com":"Basketball Reference","baseball-reference.com":"Baseball Reference","pro-football-reference.com":"Pro Football Reference","hockey-reference.com":"Hockey Reference",
 "mlb.com":"MLB","milb.com":"MiLB","nba.com":"NBA","nfl.com":"NFL","nhl.com":"NHL","mlssoccer.com":"MLS","fifa.com":"FIFA","ncaa.com":"NCAA",
 "usdtoreros.com":"San Diego Athletics","portlandpilots.com":"Portland Athletics","ksl.com":"KSL","goaztecs.com":"San Diego State Athletics","utahstateaggies.com":"Utah State Athletics",
 "utsports.com":"Tennessee Athletics","vucommodores.com":"Vanderbilt Athletics","nashvillesc.com":"Nashville SC","fccincinnati.com":"FC Cincinnati",
 "colts.com":"Indianapolis Colts","tennesseetitans.com":"Tennessee Titans","apnews.com":"Associated Press","reuters.com":"Reuters","denverstiffs.com":"Denver Stiffs"
};
function splitTail(value){
 let url=value,tail="";
 while(url){
  const last=url.slice(-1),pair={")":"(","]":"[","}":"{"}[last];
  const unmatched=pair&&url.split(last).length>url.split(pair).length;
  if(!/[.,;:!?]/.test(last)&&!unmatched)break;
  tail=last+tail;url=url.slice(0,-1);
 }
 return {url,tail};
}
function sourceInfo(raw){
 try{
  const u=new URL(raw);
  if(!/^https?:$/.test(u.protocol)||!u.hostname||u.username||u.password)return null;
  let host=u.hostname.replace(/^www\./i,"").toLowerCase();
  const school=u.pathname.match(/sidearm(?:\.nextgen)?\.sites\/([^/]+)/i);
  const publisherHost=school?school[1].toLowerCase():host;
  const match=Object.keys(publishers).find(k=>publisherHost===k||publisherHost.endsWith("."+k));
  const publisher=match?publishers[match]:publisherHost;
  const path=u.pathname.toLowerCase();
  const type=/\.pdf$/.test(path)?"PDF":/boxscores?|box-score|\/boxscore\//.test(path)?"box score":/recap|game-story/.test(path)?"recap":/gamebook/.test(path)?"gamebook":"source";
  return {href:raw,label:publisher+" "+type};
 }catch(e){return null}
}
function makeLink(info){
 const a=document.createElement("a");
 a.href=info.href;a.textContent=info.label;a.title=info.href;
 a.target="_blank";a.rel="noopener noreferrer";a.className="ca-recap-source";
 return a;
}
function linkText(node){
 const text=node.nodeValue;if(!text||!text.match(/https?:\/\//i))return;
 const frag=document.createDocumentFragment();let cursor=0,changed=false;
 for(const m of text.matchAll(urlPattern)){
  const {url,tail}=splitTail(m[0]),info=sourceInfo(url);
  if(!info)continue;
  frag.append(document.createTextNode(text.slice(cursor,m.index)),makeLink(info),document.createTextNode(tail));
  cursor=m.index+m[0].length;changed=true;
 }
 if(changed){frag.append(document.createTextNode(text.slice(cursor)));node.replaceWith(frag)}
}
function format(panel){
 for(const a of panel.querySelectorAll("a[href]")){
  const raw=a.textContent.trim();
  if(!/^https?:\/\/\S+$/i.test(raw))continue;
  const info=sourceInfo(raw);
  if(!info||a.href!==new URL(info.href).href)continue;
  a.textContent=info.label;a.title=info.href;a.target="_blank";a.rel="noopener noreferrer";a.classList.add("ca-recap-source");
 }
 const walker=document.createTreeWalker(panel,NodeFilter.SHOW_TEXT,{
  acceptNode:n=>n.parentElement&&!n.parentElement.closest("a,script,style,code,pre")&&/https?:\/\//i.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT
 });
 const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 nodes.forEach(linkText);
}
function start(){
 const root=document.querySelector("main")||document.body;
 if(!root)return;
 const style=document.createElement("style");
 style.textContent=".ca-recap-source{text-decoration:underline!important;text-underline-offset:2px;overflow-wrap:anywhere}";
 document.head.append(style);
 const scan=()=>root.querySelectorAll(panels).forEach(format);
 scan();
 new MutationObserver(scan).observe(root,{childList:true,subtree:true,characterData:true});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();