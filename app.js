(function(){
  "use strict";
  const $ = s => document.querySelector(s);
  const form = $("#form"), q = $("#q"), results = $("#results"), chips = $("#chips");

  const SUGGESTIONS = ["الذكاء الاصطناعي", "تاريخ الجزيرة العربية", "SpaceX", "تعلم البرمجة", "السيارات الكهربائية", "كأس العالم 2034"];
  chips.innerHTML = SUGGESTIONS.map(s => `<button class="chip" type="button" data-q="${esc(s)}">${esc(s)}</button>`).join("");
  chips.addEventListener("click", e => {
    const b = e.target.closest(".chip"); if(!b) return;
    q.value = b.dataset.q; doSearch(b.dataset.q);
  });

  document.addEventListener("keydown", e => {
    if(e.key === "/" && document.activeElement !== q){ e.preventDefault(); q.focus(); }
  });

  form.addEventListener("submit", e => { e.preventDefault(); const v = q.value.trim(); if(v) doSearch(v); });

  function esc(s){ return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  const isArabic = s => /[؀-ۿ]/.test(s);

  const ICON_GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"/></svg>';
  const ICON_BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zm0 0A2.5 2.5 0 0 0 6.5 22H20v-3"/></svg>';
  const ICON_SPARK = '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/></svg>';
  const ICON_LINK = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>';
  const ICON_COMPASS = '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>';
  const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="4"/><path d="M10 9.5v5l4.5-2.5z"/></svg>';
  const ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/></svg>';

  function favicon(url){
    try{
      const host = new URL(url).hostname;
      return `<img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" alt="" loading="lazy" onerror="this.outerHTML=window.__globe">`;
    }catch(e){ return ICON_GLOBE; }
  }
  window.__globe = ICON_GLOBE;

  async function doSearch(query){
    document.body.classList.add("searched");
    window.scrollTo({top:0, behavior:"smooth"});
    results.innerHTML = `<div class="loading"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>`;
    const t0 = performance.now();
    const ar = isArabic(query);
    const wikiHost = ar ? "ar.wikipedia.org" : "en.wikipedia.org";

    const ddgUrl = "https://api.duckduckgo.com/?format=json&no_html=1&skip_disambig=1&no_redirect=1&q=" + encodeURIComponent(query);
    const wikiUrl = "https://" + wikiHost + "/w/api.php?action=query&format=json&origin=*&prop=extracts|pageimages&exintro=1&explaintext=1&exchars=260&pithumbsize=160&generator=search&gsrlimit=8&gsrsearch=" + encodeURIComponent(query);

    let ddg = null, wiki = null, tavily = null, failed = [];
    await Promise.all([
      fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Tavily-Access-Mode": "keyless" },
        body: JSON.stringify({ query: query, max_results: 8, include_favicon: true })
      }).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => tavily = j).catch(() => failed.push("Tavily")),
      fetch(ddgUrl).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => ddg = j).catch(() => failed.push("DuckDuckGo")),
      fetch(wikiUrl).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => wiki = j).catch(() => failed.push(ar ? "ويكيبيديا" : "Wikipedia"))
    ]);
    const dt = ((performance.now() - t0)/1000).toFixed(1);

    const items = [];
    let answer = null;

    if(ddg){
      if(ddg.AbstractText){
        answer = { title: ddg.Heading || query, text: ddg.AbstractText, url: ddg.AbstractURL, src: ddg.AbstractSource, img: ddg.Image ? ("https://duckduckgo.com" + ddg.Image) : null };
      }
      const flat = [];
      (ddg.Results||[]).forEach(r => { if(r.FirstURL && r.Text) flat.push(r); });
      (ddg.RelatedTopics||[]).forEach(t => {
        if(t.Topics) t.Topics.forEach(x => { if(x.FirstURL && x.Text) flat.push(x); });
        else if(t.FirstURL && t.Text) flat.push(t);
      });
      flat.slice(0,5).forEach(r => {
        const parts = r.Text.split(" - ");
        items.push({ title: parts[0], snippet: parts.slice(1).join(" - ") || r.Text, url: r.FirstURL, kind: "web" });
      });
    }

    if(tavily && Array.isArray(tavily.results)){
      tavily.results.slice(0,8).forEach(r => {
        if(r.url && r.title) items.unshift({ title: r.title, snippet: (r.content || "").slice(0, 280), url: r.url, kind: "web", fav: r.favicon });
      });
    }

    if(wiki && wiki.query && wiki.query.pages){
      Object.values(wiki.query.pages)
        .sort((a,b) => (a.index||99)-(b.index||99))
        .slice(0,6)
        .forEach(p => items.push({
          title: p.title,
          snippet: p.extract || "",
          url: "https://" + wikiHost + "/wiki/" + encodeURIComponent(p.title.replace(/ /g,"_")),
          kind: "wiki",
          thumb: p.thumbnail && p.thumbnail.source
        }));
    }

    let html = `<div class="meta-line">${ICON_SPARK}<span>نتائج «${esc(query)}» · ${dt} ثانية</span></div>`;

    if(answer){
      html += `<article class="answer-card">
        <span class="label">${ICON_SPARK} إجابة فورية</span>
        ${answer.img ? `<img src="${esc(answer.img)}" alt="" onerror="this.remove()">` : ""}
        <h2>${esc(answer.title)}</h2>
        <p>${esc(answer.text)}</p>
        ${answer.url ? `<a class="src" href="${esc(answer.url)}" target="_blank" rel="noopener">${esc(answer.src || "المصدر")} ${ICON_LINK}</a>` : ""}
      </article>`;
    }

    const seen = new Set();
    let n = 0;
    items.forEach((it, i) => {
      try{ const u = new URL(it.url); if(seen.has(u.href)) return; seen.add(u.href); }catch(e){ return; }
      n++;
      html += `<a class="card" href="${esc(it.url)}" target="_blank" rel="noopener" style="animation-delay:${Math.min(i*45,360)}ms">
        <div class="row">
          <span class="fav">${it.kind === "wiki" ? ICON_BOOK : (it.fav ? `<img src="${esc(it.fav)}" alt="" loading="lazy" onerror="this.outerHTML=window.__globe">` : favicon(it.url))}</span>
          <span>
            <h3>${esc(it.title)}</h3>
            ${it.snippet ? `<p>${esc(it.snippet)}</p>` : ""}
            <span class="url">${ICON_LINK} ${esc(safeHost(it.url))}</span>
          </span>
        </div>
      </a>`;
    });

    if(!answer && n === 0){
      html += `<div class="empty">${ICON_COMPASS}<br>لا توجد نتائج فورية لهذا البحث.<br>جرّب صياغة أخرى، أو تابع البحث في أحد محركات البحث أدناه.</div>`;
    }

    const eq = encodeURIComponent(query);
    html += `<div class="ext-title">${ICON_COMPASS} تابع البحث في</div>
    <div class="ext-grid">
      <a class="ext" target="_blank" rel="noopener" href="https://www.google.com/search?q=${eq}">${ICON_SEARCH} Google</a>
      <a class="ext" target="_blank" rel="noopener" href="https://duckduckgo.com/?q=${eq}">${ICON_SEARCH} DuckDuckGo</a>
      <a class="ext" target="_blank" rel="noopener" href="https://www.bing.com/search?q=${eq}">${ICON_SEARCH} Bing</a>
      <a class="ext" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${eq}">${ICON_PLAY} YouTube</a>
      <a class="ext" target="_blank" rel="noopener" href="https://${wikiHost}/w/index.php?search=${eq}">${ICON_BOOK} ويكيبيديا</a>
    </div>`;

    if(failed.length === 3){
      html = `<div class="error-box">تعذّر الوصول إلى مصادر البحث الآن. تحقق من الاتصال بالإنترنت وحاول مجددًا.</div>` + html;
    }

    results.innerHTML = html;
  }

  function safeHost(u){ try{ return new URL(u).hostname.replace(/^www\./,""); }catch(e){ return u; } }

  // deep link: ?q=...
  const initial = new URLSearchParams(location.search).get("q");
  if(initial){ q.value = initial; doSearch(initial); }
})();
