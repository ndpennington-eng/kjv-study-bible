/* Book of Concord reader core (Concordia Triglotta, 1921, English). No dependencies, no network after the data file is loaded.
   Used by the KJV Study Bible app and by the stand-alone reader. */
(function(root){
"use strict";
var B = {};
function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function strip(h){ return h.replace(/<[^>]+>/g,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&"); }
function blockText(b){ return b.k==="h" ? b.x : b.k==="hr" ? "" : strip(b.h); }
function norm(s){ return s.replace(/[\u2018\u2019\u02bc]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,"-").toLowerCase(); }
B.esc = esc;
B.docById = function(D,id){ for(var i=0;i<D.docs.length;i++) if(D.docs[i].id===id) return D.docs[i]; return null; };
B.docIndex = function(D,id){ for(var i=0;i<D.docs.length;i++) if(D.docs[i].id===id) return i; return -1; };

/* a label for block bi: nearest section heading above it, plus paragraph number */
B.label = function(doc,bi){
  var sec = "", i, n = null;
  for(i=bi;i>=0;i--){ var b = doc.blocks[i]; if(n===null && b.k==="p" && b.n){ n = b.n; } if(b.k==="h" && (b.l===2||b.l===3)){ sec = b.x; break; } }
  var s = doc.short + (sec ? " · " + sec.replace(/\s+/g," ").slice(0,70) : "");
  var own = doc.blocks[bi]; if(own.k==="p" && own.n) s += " ¶" + own.n;
  return s;
};

/* ---- views (return HTML strings; `href(docId, bi)` builds links) ---- */
B.homeHTML = function(D, href, searchHref){
  var h = '<h2 class="boc-h">The Book of Concord</h2><p class="boc-sub">'+esc(D.meta.edition)+'</p>';
  h += '<form class="searchbox boc-sf" id="bocSearchForm" action="#" role="search"><input id="bocQ" type="search" placeholder="Search all documents…" autocomplete="off" autocapitalize="off" enterkeyhint="search" aria-label="Search the Book of Concord"><button type="submit">Search</button></form>';
  h += '<ul class="booklist boc-list">';
  D.docs.forEach(function(d){
    h += '<li><a href="'+href(d.id,-1)+'"><span>'+esc(d.title)+'</span><span class="cnt">'+(d.secs.length>2 ? d.secs.length+' sections' : '')+'</span></a></li>';
  });
  h += '</ul><p class="small muted boc-note">'+esc(D.meta.note_short)+' <a href="'+href("_about",-1)+'">About this text, sources &amp; known gaps</a></p>';
  return h;
};
B.docHTML = function(D, id, href){
  var di = B.docIndex(D,id), d = D.docs[di]; if(!d) return null;
  var h = '<article class="boc-doc" data-doc="'+d.id+'">';
  h += '<p class="boc-crumb"><a href="'+href("",-1)+'">Book of Concord</a> › '+esc(d.short)+'</p>';
  if(d.secs.length > 1){
    h += '<details class="boc-toc"><summary>Contents ('+d.secs.length+' sections)</summary><ol>';
    d.secs.forEach(function(bi){ var b = d.blocks[bi]; h += '<li class="l'+b.l+'"><a href="'+href(d.id,bi)+'" data-bi="'+bi+'">'+esc(b.x.replace(/\s+/g," "))+'</a></li>'; });
    h += '</ol></details>';
  }
  var heads = true;
  d.blocks.forEach(function(b,i){
    if(b.k==="h"){
      if(b.l===1) h += '<h2 class="boc-t1" id="b'+i+'">'+esc(b.x)+'</h2>';
      else h += '<h'+(b.l+1)+' class="boc-t'+b.l+'" id="b'+i+'">'+esc(b.x)+'</h'+(b.l+1)+'>';
    }else if(b.k==="s") h += '<p class="boc-s" id="b'+i+'">'+b.h+'</p>';
    else if(b.k==="hr") h += '<hr>';
    else h += '<p class="boc-p" id="b'+i+'">'+b.h+(b.f?' <span class="boc-flag" title="Greek words in the digital source text are garbled (legacy-font transliteration)">⚠ Greek garbled in source</span>':'')+'</p>';
  });
  var prev = D.docs[di-1], next = D.docs[di+1];
  h += '<nav class="btnrow boc-pn">'+(prev?'<a class="btn" href="'+href(prev.id,-1)+'">← '+esc(prev.short)+'</a>':'')+(next?'<a class="btn primary" href="'+href(next.id,-1)+'">'+esc(next.short)+' →</a>':'')+'</nav></article>';
  return h;
};
B.aboutHTML = function(D, href){
  var m = D.meta, h = '<h2 class="boc-h">About this text</h2><div class="prose boc-about">';
  h += '<p><b>Work.</b> '+esc(m.work)+'</p>';
  h += '<p><b>Public domain.</b> '+esc(m.pd)+'</p>';
  h += '<p><b>Digital text used.</b> '+esc(m.digital)+'</p>';
  h += '<p><b>How it was checked.</b> '+esc(m.verify)+'</p>';
  h += '<p><b>Not used.</b> '+esc(m.notused)+'</p>';
  h += '<h3>Sources</h3><ul>'; m.sources.forEach(function(s){ h += '<li>'+esc(s[0])+' — <span class="boc-url">'+esc(s[1])+'</span></li>'; }); h += '</ul>';
  h += '<h3>Reading the text</h3><p>'+esc(m.reading)+'</p>';
  h += '<h3>Known gaps and text problems</h3><ul>'; m.gaps.forEach(function(s){ h += '<li>'+esc(s)+'</li>'; }); h += '</ul>';
  h += '<h3>Corrections applied</h3><p>'+esc(m.corrections)+'</p>';
  h += '<p class="small muted">'+esc(m.stats)+'</p></div>';
  return h;
};

/* ---- search ---- */
var IDX = null;
function buildIndex(D){
  if(IDX && IDX.D===D) return IDX;
  var items = [];
  D.docs.forEach(function(d,di){
    d.blocks.forEach(function(b,bi){
      if(b.k==="hr") return;
      var t = b.k==="h" ? b.x : strip(b.h.replace(/<b class="n">\d+\]<\/b>\s*/g," ")); if(!t) return;
      var plain = t.replace(/\s+/g," ").replace(/^ /,"");
      items.push({di:di, bi:bi, t:plain, n:norm(plain)});
    });
  });
  IDX = {D:D, items:items}; return IDX;
}
function isW(c){ return /[a-z0-9]/.test(c); }
/* find `t` in n at a word start (so "for" does not match "before"; "justif" still matches "justified") */
function findT(n,t,from){
  var p = from||0, wc = isW(t.charAt(0));
  while((p = n.indexOf(t,p))>=0){ if(!wc || p===0 || !isW(n.charAt(p-1))) return p; p++; }
  return -1;
}
function parseQuery(q){
  var terms = [], re = /"([^"]+)"|(\S+)/g, m;
  q = norm(q);
  while((m = re.exec(q))){ var t = (m[1]||m[2]).replace(/^[^\w]+|[^\w]+$/g,function(x){ return m[1]?x:""; }).trim(); if(t) terms.push(t); }
  return terms;
}
B.search = function(D, q, limit){
  var terms = parseQuery(q); if(!terms.length) return {terms:terms,total:0,hits:[]};
  var ix = buildIndex(D), hits = [], total = 0, i, j;
  for(i=0;i<ix.items.length;i++){
    var it = ix.items[i], ok = true, first = -1, firstLen = 0;
    for(j=0;j<terms.length;j++){ var p = findT(it.n,terms[j],0); if(p<0){ ok=false; break; } if(first<0 || p<first){ first=p; firstLen=terms[j].length; } }
    if(!ok) continue;
    total++;
    if(!limit || hits.length<limit) hits.push({di:it.di, bi:it.bi, t:it.t, n:it.n, first:first});
  }
  return {terms:terms,total:total,hits:hits};
};
function highlight(text, normText, terms){
  // normalisation is length-preserving, so offsets in normText apply to text
  var marks = [];
  terms.forEach(function(t){ var p = 0, k; while((k = findT(normText,t,p))>=0){ marks.push([k,k+t.length]); p = k + t.length; } });
  marks.sort(function(a,b){ return a[0]-b[0]; });
  var out = "", pos = 0;
  marks.forEach(function(m){ if(m[0]<pos){ if(m[1]>pos){ out += "<mark>"+esc(text.slice(pos,m[1]))+"</mark>"; pos = m[1]; } return; } out += esc(text.slice(pos,m[0])) + "<mark>" + esc(text.slice(m[0],m[1])) + "</mark>"; pos = m[1]; });
  return out + esc(text.slice(pos));
}
B.resultsHTML = function(D, res, href, from, to){
  var h = "", i;
  for(i=from;i<Math.min(to,res.hits.length);i++){
    var x = res.hits[i], d = D.docs[x.di];
    var s = Math.max(0, x.first-90), e = Math.min(x.t.length, x.first+170);
    var snip = (s>0?"…":"") + highlight(x.t.slice(s,e), x.n.slice(s,e), res.terms) + (e<x.t.length?"…":"");
    h += '<li><a href="'+href(d.id,x.bi)+'"><div class="ref">'+esc(B.label(d,x.bi))+'</div><div class="txt">'+snip+'</div></a></li>';
  }
  return h;
};
root.BOC = B;
})(window);
