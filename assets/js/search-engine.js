(function(){
    var C = window.JVDS_CONTENT || {};
    var catColors = {
        'Workshop': { color:'linear-gradient(135deg,#0a1628,#1a2640)', badgeColor:'#c47f00', emoji:'🎓' },
        'Game':     { color:'linear-gradient(135deg,#0a0a1a,#1a1035)', badgeColor:'#e94560', emoji:'🎮' },
        'Tool':     { color:'linear-gradient(135deg,#0a0a0c,#18101e)', badgeColor:'#7c3aed', emoji:'🛠️' },
        'Book':     { color:'linear-gradient(135deg,#2a2838,#3d3952)', badgeColor:'#6b4fa0', emoji:'📚' },
        'Guide':    { color:'linear-gradient(135deg,#0a1a14,#123028)', badgeColor:'#2f855a', emoji:'📖' },
        'Path':     { color:'linear-gradient(135deg,#1a1400,#2a2200)', badgeColor:'#f5c400', emoji:'🗺️' }
    };

    function buildSearchIndex(){
        var items = [];
        (C.workshops||[]).forEach(function(w){
            items.push({
                title:w.title, cat:'Workshop', emoji:'🎓',
                color:catColors.Workshop.color, badge:'Workshop', badgeColor:catColors.Workshop.badgeColor,
                url:w.url, desc:w.desc, tags:[w.engine,w.difficulty,w.ageRange].filter(Boolean),
                keywords:((w.title||'')+' '+(w.desc||'')+' '+(w.tags||[]).join(' ')+' '+(w.engine||'')).toLowerCase(),
                engine:w.engine, difficulty:w.difficulty, ageRange:w.ageRange, cover:w.cover
            });
        });
        (C.games||[]).forEach(function(g){
            items.push({
                title:g.title, cat:'Game', emoji:g.emoji||'🎮',
                color:catColors.Game.color, badge:'Game', badgeColor:catColors.Game.badgeColor,
                url:g.url, desc:g.desc, tags:[g.category,g.kids?'Kids':'',g.age||''].filter(Boolean),
                keywords:((g.title||'')+' '+(g.desc||'')+' '+(g.tag||'')+' '+(g.character||'')).toLowerCase(),
                category:g.category, character:g.character, cover:g.cover
            });
        });
        (C.tools||[]).forEach(function(t){
            items.push({
                title:t.title, cat:'Tool', emoji:'🛠️',
                color:catColors.Tool.color, badge:'Tool', badgeColor:catColors.Tool.badgeColor,
                url:t.url, desc:t.desc, tags:[t.category].concat(t.tags||[]).slice(0,3),
                keywords:((t.title||'')+' '+(t.desc||'')+' '+(t.tags||[]).join(' ')+' '+((t.aliases||[]).join(' '))).toLowerCase(),
                category:t.category
            });
        });
        (C.guides||[]).forEach(function(g){
            items.push({
                title:g.title, cat:'Guide', emoji:'📖',
                color:catColors.Guide.color, badge:'Guide', badgeColor:catColors.Guide.badgeColor,
                url:g.url, desc:g.desc, tags:[g.category].concat(g.tags||[]).slice(0,3),
                keywords:((g.title||'')+' '+(g.desc||'')+' '+(g.tags||[]).join(' ')+' '+(g.category||'')).toLowerCase(),
                category:g.category, engine:g.engine||'', cover:g.cover
            });
        });
        (C.books||[]).forEach(function(b){
            items.push({
                title:b.title, cat:'Book', emoji:b.emoji||'📚',
                color:catColors.Book.color, badge:b.status==='coming-soon'?'Coming Soon':'Book', badgeColor:catColors.Book.badgeColor,
                url:b.url, desc:b.desc, tags:[b.theme,b.ageRange].filter(Boolean),
                keywords:((b.title||'')+' '+(b.desc||'')+' '+(b.theme||'')+' '+(b.character||'')).toLowerCase(),
                character:b.character, cover:b.cover, ageRange:b.ageRange
            });
        });
        return items;
    }

    var ALL = buildSearchIndex();

    var activeType = null, activeEngine = null, activeDifficulty = null, activeAge = null;
    var LAST_COUNT = 0;

    var esc = function(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };

    /* A1769: intent search. A child searches for what they want to do
       ("make a game", "draw a character", "no install"), not for a page
       title. Add plain-language synonyms to each result's searchable text so
       the existing AND ranking keeps working without weaker matches. */
    var STOPWORDS = { a:1, an:1, the:1, to:1, for:1, of:1, my:1, me:1, with:1, and:1, in:1, on:1, how:1, do:1, i:1, can:1, you:1, is:1, it:1, no:1 };
    var LOCKED_DOWN = /school|chromebook|offline|no install|locked.?down/;
    var HOME_LIMIT = 36;
    var RELATED = [
        { re:/pixel|sprite/, words:'art draw drawing character sprite pixel colour color' },
        { re:/art|draw|colour|color/, words:'art draw drawing colour color' },
        { re:/character/, words:'character' },
        { re:/game maker|gdd|game idea|arcade|game design/, words:'make a game game design gdd idea build' },
        { re:/sound|music|audio|sfx|drum|beat/, words:'music sound audio beat song' },
        { re:/3d|model|buildlab|builder|blender/, words:'3d model modelling modeling blender build' },
        { re:/level|map|world|tile/, words:'level map world tile design' },
        { re:/story|narrative|dialogue|comic/, words:'story writing narrative read' },
        { re:/quiz|millionaire|trivia/, words:'quiz trivia questions' },
        { re:/school|chromebook|offline|no install|browser/, words:'school chromebook no install offline' },
        { re:/free|no account/, words:'free no account' },
        { re:/beginner|first|easy|start/, words:'beginner easy first start' },
        { re:/roblox/, words:'roblox lua' },
        { re:/minecraft/, words:'minecraft mod modding' },
        { re:/python/, words:'python pygame code' },
        { re:/unity/, words:'unity c# code' },
        { re:/unreal/, words:'unreal blueprint code' },
        { re:/godot/, words:'godot gdscript code' },
        { re:/scratch/, words:'scratch blocks code' },
        { re:/pico-?8/, words:'pico8 code' },
        { re:/gamemaker|gml/, words:'gamemaker gml code' },
        { re:/gdevelop/, words:'gdevelop code' },
        { re:/java|c\+\+|cpp/, words:'java cpp code' },
        { re:/coding|programming|code/, words:'coding code programming' },
        { re:/workshop|course|lesson|tutorial|learn/, words:'learn course lesson tutorial workshop' },
        { re:/tool|studio|maker|generator|editor|designer/, words:'tool create make build' },
        { re:/book|read/, words:'read book story' }
    ];
    var INTENT_RULES = [
        { re:/pixel|sprite/, cat:'Tool', words:'pixel sprite art' },
        { re:/character|sprite/, cat:'Tool', words:'character draw' },
        { re:/sound|audio|music|sfx|drum|beat/, cat:'Tool', words:'music sound audio beat song' },
        { re:/game maker|gdd|game idea|arcade game maker/, words:'make a game game maker game design' },
        { re:/school|chromebook|no install|offline/, words:'school chromebook no install offline' },
        { re:/roblox/, words:'roblox lua' },
        { re:/minecraft/, words:'minecraft mod modding' },
        { re:/python/, words:'python code' },
        { re:/unity/, words:'unity code' },
        { re:/unreal/, words:'unreal code' },
        { re:/godot/, words:'godot code' },
        { re:/scratch/, words:'scratch code' }
    ];
    function enrichKeywords(item){
        var text = ((item.title||'') + ' ' + (item.desc||'') + ' ' + (item.url||'') + ' ' + (item.tags||[]).join(' ')).toLowerCase();
        var extra = [], intent = [];
        RELATED.forEach(function(r){ if(r.re.test(text)) extra.push(r.words); });
        INTENT_RULES.forEach(function(r){ if(r.re.test(text) && (!r.cat || item.cat === r.cat)) intent.push(r.words); });
        item.keywords = ((item.keywords||'') + ' ' + extra.join(' ')).toLowerCase();
        item.intent = ((item.intent||'') + ' ' + intent.join(' ')).toLowerCase();
        return item;
    }
    ALL.forEach(enrichKeywords);

    function toggleStartHere(show){
        var el = document.getElementById('startHere');
        if(el) el.style.display = show ? '' : 'none';
    }

    /* Recent searches stay on this device only (localStorage). No account, no
       network. The privacy policy names this list. */
    var RECENT_KEY = 'jvds-recent-searches';
    function getRecent(){
        try {
            var v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
            return Array.isArray(v) ? v.filter(function(x){ return typeof x === 'string' && x; }).slice(0, 5) : [];
        } catch(e){ return []; }
    }
    function renderRecent(){
        var row = document.getElementById('recentRow');
        if(!row) return;
        var input = document.getElementById('searchInput');
        var q = input ? input.value : '';
        var list = getRecent();
        row.innerHTML = '';
        if(!list.length || q.trim()){ row.hidden = true; return; }
        var label = document.createElement('span');
        label.className = 'recent-label';
        label.textContent = 'Recent';
        row.appendChild(label);
        list.forEach(function(term){
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'recent-chip';
            b.textContent = term;
            b.addEventListener('click', function(){ quickSearch(term, null); });
            row.appendChild(b);
        });
        var clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'recent-clear';
        clear.textContent = 'Clear';
        clear.setAttribute('aria-label', 'Clear recent searches');
        clear.addEventListener('click', function(){
            try { localStorage.removeItem(RECENT_KEY); } catch(e){}
            renderRecent();
        });
        row.appendChild(clear);
        row.hidden = false;
    }
    function trackSearch(){
        if(window.JVDSFunnel && typeof window.JVDSFunnel.search === 'function'){
            try { window.JVDSFunnel.search({ results: LAST_COUNT }); } catch(e){}
        }
    }
    function saveRecent(term){
        term = (term || '').trim();
        if(term.length < 2) return;
        try {
            var list = getRecent().filter(function(x){ return x.toLowerCase() !== term.toLowerCase(); });
            list.unshift(term);
            localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 5)));
        } catch(e){}
        renderRecent();
        trackSearch();
    }

    /* Typo tolerance: only consulted when a search finds nothing. Suggests the
       nearest real word so a small spelling slip does not dead-end a learner. */
    var VOCAB = null;
    function buildVocab(){
        var set = {};
        ALL.forEach(function(p){
            (String(p.title||'') + ' ' + (p.tags||[]).join(' ')).toLowerCase()
                .replace(/[^a-z0-9]+/g,' ').split(/\s+/).forEach(function(w){
                    if(w.length >= 3) set[w] = 1;
                });
        });
        VOCAB = Object.keys(set);
    }
    function editDistance(a, b){
        var m = a.length, n = b.length;
        if(Math.abs(m-n) > 3) return 99;
        var prev = new Array(n+1), cur = new Array(n+1), i, j;
        for(j=0;j<=n;j++) prev[j] = j;
        for(i=1;i<=m;i++){
            cur[0] = i;
            for(j=1;j<=n;j++){
                var cost = a[i-1] === b[j-1] ? 0 : 1;
                cur[j] = Math.min(prev[j]+1, cur[j-1]+1, prev[j-1]+cost);
            }
            var swap = prev; prev = cur; cur = swap;
        }
        return prev[n];
    }
    function nearestWord(term){
        if(!VOCAB) buildVocab();
        var best = null, bestD = 99, limit = term.length <= 4 ? 1 : 2;
        for(var i=0;i<VOCAB.length;i++){
            var d = editDistance(term, VOCAB[i]);
            if(d < bestD){ bestD = d; best = VOCAB[i]; if(d === 0) break; }
        }
        return bestD <= limit ? best : null;
    }
    function suggestQuery(q){
        var changed = false;
        var out = q.split(/\s+/).map(function(term){
            if(!/^[a-z0-9]+$/.test(term)) return term;
            var near = nearestWord(term);
            if(near && near !== term){ changed = true; return near; }
            return term;
        });
        return changed ? out.join(' ') : '';
    }
    function updateDidYouMean(q){
        var el = document.getElementById('didYouMean');
        if(!el) return;
        el.textContent = '';
        var suggestion = q ? suggestQuery(q) : '';
        if(!suggestion){
            el.style.display = 'none';
            return;
        }
        el.appendChild(document.createTextNode('Did you mean '));
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'did-you-mean-btn';
        btn.textContent = suggestion;
        btn.addEventListener('click', function(){ quickSearch(suggestion, null); });
        el.appendChild(btn);
        el.appendChild(document.createTextNode('?'));
        el.style.display = '';
    }

    /* Live counts on the type filters so learners can see what is available. */
    function updateFilterCounts(){
        var counts = {};
        var pool = window.SITE_INDEX ? ALL.concat(window.SITE_INDEX) : ALL;
        pool.forEach(function(p){ counts[p.cat] = (counts[p.cat] || 0) + 1; });
        document.querySelectorAll('.filter-type-btn').forEach(function(btn){
            var m = (btn.getAttribute('data-on-args')||'').match(/s:([^|]+)/);
            if(!m) return;
            var n = counts[m[1]];
            if(n === undefined) return;
            var span = btn.querySelector('.filter-count');
            if(!span){ span = document.createElement('span'); span.className = 'filter-count'; btn.appendChild(span); }
            span.textContent = n;
        });
    }
    updateFilterCounts();

    function populateSelects(){
        var diffSet = {}, ageSet = {};
        ALL.forEach(function(p){
            if(p.difficulty) diffSet[p.difficulty] = 1;
            if(p.ageRange) ageSet[p.ageRange] = 1;
        });
        var diffSel = document.getElementById('filterDifficulty');
        if(diffSel && diffSel.options.length <= 1){
            Object.keys(diffSet).sort().forEach(function(d){
                var o = document.createElement('option'); o.value = d; o.textContent = d; diffSel.appendChild(o);
            });
        }
        var ageSel = document.getElementById('filterAge');
        if(ageSel && ageSel.options.length <= 1){
            Object.keys(ageSet).sort().forEach(function(a){
                var o = document.createElement('option'); o.value = a; o.textContent = a; ageSel.appendChild(o);
            });
        }
    }
    populateSelects();

    function escRe(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function highlight(text, terms){
        var safe = esc(text == null ? '' : text);
        if(!terms || !terms.length) return safe;
        var parts = terms.filter(Boolean).map(function(t){ return escRe(esc(t)); })
            .sort(function(a,b){ return b.length - a.length; });
        if(!parts.length) return safe;
        try {
            return safe.replace(new RegExp('(' + parts.join('|') + ')', 'gi'), '<mark class="rc-hit">$1</mark>');
        } catch(e){ return safe; }
    }

    function coverUrl(c){
        if(!c) return '';
        c = String(c);
        if(/^https?:\/\//i.test(c)) return c;
        return c.charAt(0) === '/' ? c : '/' + c;
    }

    function buildCard(p, terms){
        var card = document.createElement('a');
        card.href = p.url;
        card.className = 'result-card';
        card.setAttribute('role','listitem');
        var badge = '<span class="rc-badge" style="background:'+esc(p.badgeColor)+';">'+esc(p.badge)+'</span>';
        var thumb;
        if(p.cover){
            thumb = '<div class="rc-thumb rc-thumb--cover" style="background:'+esc(p.color)+';">'+
                        '<span class="rc-emoji">'+esc(p.emoji)+'</span>'+
                        '<img class="rc-thumb-img" src="'+esc(coverUrl(p.cover))+'" alt="" loading="lazy" decoding="async">'+
                        badge+
                    '</div>';
        } else {
            thumb = '<div class="rc-thumb" style="background:'+esc(p.color)+';">'+esc(p.emoji)+badge+'</div>';
        }
        card.innerHTML =
            thumb+
            '<div class="rc-body">'+
                '<div class="rc-cat">'+esc(p.cat)+'</div>'+
                '<div class="rc-title">'+highlight(p.title, terms)+'</div>'+
                '<div class="rc-desc">'+highlight(p.desc, terms)+'</div>'+
                '<div class="rc-tags">'+p.tags.map(function(t){return '<span class="rc-tag">'+esc(t)+'</span>';}).join('')+'</div>'+
                '<span class="rc-cta">Open →</span>'+
            '</div>';
        var img = card.querySelector('.rc-thumb-img');
        if(img){
            img.addEventListener('error', function(){ img.style.display = 'none'; });
        }
        return card;
    }

    function renderAll(list, query){
        var grid = document.getElementById('resultsGrid');
        var empty = document.getElementById('emptyState');
        var countEl = document.getElementById('resultsCount');
        grid.innerHTML = '';
        if(list.length===0){grid.style.display='none';empty.classList.add('show');}
        else{grid.style.display='';empty.classList.remove('show');}
        if(list.length===0) updateDidYouMean(query || '');
        else { var dym = document.getElementById('didYouMean'); if(dym) dym.style.display = 'none'; }
        if(countEl){
            if(query){
                countEl.textContent = '';
                var frag = document.createDocumentFragment();
                frag.appendChild(document.createTextNode('Found '));
                var sp = document.createElement('span'); sp.textContent = list.length; frag.appendChild(sp);
                frag.appendChild(document.createTextNode(' result'+(list.length!==1?'s':'')+' for "'));
                var qEl = document.createElement('strong'); qEl.textContent = query; frag.appendChild(qEl);
                frag.appendChild(document.createTextNode('"'));
                countEl.appendChild(frag);
            } else countEl.innerHTML = 'Showing all <span>'+list.length+'</span> projects';
        }
        var terms = [];
        if(query){
            var lq = String(query).toLowerCase().trim();
            terms = /\bno install/.test(lq)
                ? ['no install']
                : lq.split(/\s+/).filter(function(t){ return t && t.length > 1 && !STOPWORDS[t]; });
            LAST_COUNT = list.length;
        }
        list.forEach(function(p){
            grid.appendChild(buildCard(p, terms));
        });
    }

    /* A3925: /browse shows the three catalogue sections, each entry in one place. */
    function renderBrowseSections(){
        var host = document.getElementById('browseSections');
        if(!host) return;
        var groups = [
            { id:'workshops', cat:'Workshop', label:'Workshops', blurb:'Step-by-step tutorials you build along with.' },
            { id:'tools', cat:'Tool', label:'Tools', blurb:'Browser utilities and sandboxes.' },
            { id:'guides', cat:'Guide', label:'Guides', blurb:'References, cheat sheets, asset packs, planning packs and trackers.' }
        ];
        var seen = {};
        var html = '<h2 id="browseSectionsTitle" class="browse-sections-title">Browse the catalogue</h2><p class="browse-sections-sub">Every entry lives in exactly one section: Workshops, Tools or Guides.</p><div class="browse-sections-grid">';
        groups.forEach(function(g){
            var items = ALL.filter(function(p){ return p.cat === g.cat && !seen[p.url]; });
            items.forEach(function(p){ seen[p.url] = 1; });
            html += '<section class="browse-section" id="browse-' + g.id + '" data-browse-section="' + g.id + '" aria-labelledby="browse-title-' + g.id + '">';
            html += '<div class="browse-section-head"><h3 id="browse-title-' + g.id + '">' + g.label + ' <span class="browse-count">' + items.length + '</span></h3><p>' + g.blurb + '</p></div>';
            html += '<ul class="browse-link-list">' + items.map(function(p){ return '<li><a href="' + esc(p.url) + '">' + esc(p.title) + '</a></li>'; }).join('') + '</ul>';
            html += '</section>';
        });
        html += '</div>';
        host.innerHTML = html;
    }
    renderBrowseSections();

    /* Default view: a short, welcoming shelf rather than 355 cards on a school
       laptop. "Show all" reveals the full set on demand. */
    function renderHome(){
        toggleStartHere(true);
        var browseHost = document.getElementById('browseSections');
        if(browseHost) browseHost.style.display = '';
        renderBrowseSections();
        var resetBtn = document.getElementById('resultsReset');
        if(resetBtn) resetBtn.classList.remove('visible');
        var showAllBtn = document.getElementById('showAllProjectsBtn');
        if(ALL.length > HOME_LIMIT){
            renderAll(ALL.slice(0, HOME_LIMIT), '');
            var countEl = document.getElementById('resultsCount');
            if(countEl) countEl.innerHTML = 'Showing <span>'+HOME_LIMIT+'</span> of '+ALL.length+' projects';
            if(showAllBtn) showAllBtn.style.display = 'inline-flex';
        } else {
            renderAll(ALL, '');
            if(showAllBtn) showAllBtn.style.display = 'none';
        }
    }

    function showAllProjects(){
        var showAllBtn = document.getElementById('showAllProjectsBtn');
        if(showAllBtn) showAllBtn.style.display = 'none';
        renderAll(ALL, '');
    }
    window.showAllProjects = showAllProjects;

    function doSearch(){
        var q = document.getElementById('searchInput').value.toLowerCase().trim();
        document.getElementById('clearBtn').classList.toggle('visible', q.length>0);
        var filtering = !!(q || activeType || activeEngine || activeDifficulty || activeAge);
        var resetBtn = document.getElementById('resultsReset');
        if(resetBtn) resetBtn.classList.toggle('visible', filtering);
        var browseHost = document.getElementById('browseSections');
        if(browseHost) browseHost.style.display = filtering ? 'none' : '';
        toggleStartHere(!filtering);
        var showAllBtn = document.getElementById('showAllProjectsBtn');
        if(showAllBtn) showAllBtn.style.display = 'none';
        var pool = ALL;
        if(window.SITE_INDEX) pool = pool.concat(window.SITE_INDEX);
        if(!filtering){renderHome();return;}
        var terms = /\bno install/.test(q)
            ? ['no install']
            : q.split(/\s+/).filter(function(t){return t && !STOPWORDS[t];});
        var seen = {};
        var scored = [];
        pool.forEach(function(p){
            var u = p.url.replace(/^(\.\.\/)+/,'');
            if(seen[u]) return; seen[u]=1;
            if(activeType && p.cat !== activeType) return;
            if(activeEngine && (!p.engine || p.engine !== activeEngine)) return;
            if(activeDifficulty && p.difficulty !== activeDifficulty) return;
            if(activeAge && p.ageRange !== activeAge) return;
            if(!terms.length){scored.push({p:p,s:0});return;}
            var t = (p.title||'').toLowerCase();
            var d = (p.desc||'').toLowerCase();
            var k = (p.keywords||'').toLowerCase();
            var intent = (p.intent||'').toLowerCase();
            var c = (p.cat||'').toLowerCase();
            var tags = (p.tags||[]).map(function(x){return String(x).toLowerCase();});
            var score = 0;
            for(var i=0;i<terms.length;i++){
                var term = terms[i], hit = 0;
                if(t.indexOf(term)!==-1) hit = 5;
                else if(intent.indexOf(term)!==-1) hit = 4;
                else if(k.indexOf(term)!==-1) hit = 3;
                else if(d.indexOf(term)!==-1) hit = 2;
                else if(tags.some(function(x){return x.indexOf(term)!==-1;})) hit = 2;
                else if(c.indexOf(term)!==-1) hit = 1;
                if(!hit) return;
                score += hit;
                if(intent.indexOf(term)!==-1) score += 3;
                if(t.indexOf(term)===0 || t.indexOf(' '+term)!==-1) score += 2;
            }
            if(q && t.indexOf(q)!==-1) score += 4;
            if(/\bno install/.test(q) && /school|chromebook/.test(t)) score += 6;
            if(/\bmusic\b/.test(q) && /sound|audio|music/.test(t)) score += 5;
            if(/\bdraw\b/.test(q) && /pixel|character|sprite/.test(t)) score += 5;
            /* School / locked-down intent: learners on restricted machines want
               browser guides, not the noisiest workshop by alphabetical luck.
               Send them to the dedicated "works on a locked-down computer" guide,
               then the two other no-install explainers. */
            if(LOCKED_DOWN.test(q)){
                var uu = (p.url||'').toLowerCase();
                var hay = t + ' ' + d + ' ' + uu + ' ' + tags.join(' ');
                if(/make-a-game-on-a-locked-down-computer/.test(uu)) score += 30;
                else if(/learn\/(coding-for-kids|how-to-make-a-game-for-kids)/.test(uu)) score += 16;
                if(/no install|offline|school|chromebook|locked.?down/.test(hay)) score += 4;
                if(p.cat === 'Workshop' || p.cat === 'Tool') score += 2;
            }
            scored.push({p:p,s:score});
        });
        scored.sort(function(a,b){return b.s-a.s;});
        renderAll(scored.map(function(x){return x.p;}), q);
    }

    function quickSearch(term, chip){
        document.querySelectorAll('.tag-chip').forEach(function(c){c.classList.remove('active');});
        if(chip) chip.classList.add('active');
        document.getElementById('searchInput').value = term;
        if(term) saveRecent(term);
        doSearch();
    }

    window.quickSearch = quickSearch;

    function showAllResults(){ quickSearch('',null); document.getElementById('searchInput').value=''; }
    window.showAllResults = showAllResults;

    function filterType(type, btn){
        if(activeType === type){ activeType = null; btn.classList.remove('active'); }
        else {
            document.querySelectorAll('.filter-type-btn').forEach(function(b){b.classList.remove('active');});
            activeType = type;
            btn.classList.add('active');
        }
        doSearch();
    }

    function filterEngine(engine, btn){
        if(activeEngine === engine){ activeEngine = null; btn.classList.remove('active'); }
        else {
            document.querySelectorAll('.filter-engine-btn').forEach(function(b){b.classList.remove('active');});
            activeEngine = engine;
            btn.classList.add('active');
        }
        doSearch();
    }

    window.filterType = filterType;
    window.filterEngine = filterEngine;

    var diffSelect = document.getElementById('filterDifficulty');
    if(diffSelect){
        diffSelect.addEventListener('change', function(){
            activeDifficulty = diffSelect.value || null;
            doSearch();
        });
    }
    var ageSelect = document.getElementById('filterAge');
    if(ageSelect){
        ageSelect.addEventListener('change', function(){
            activeAge = ageSelect.value || null;
            doSearch();
        });
    }

    function clearSearch(){
        document.getElementById('searchInput').value='';
        document.getElementById('clearBtn').classList.remove('visible');
        document.querySelectorAll('.tag-chip,.filter-type-btn,.filter-engine-btn').forEach(function(c){c.classList.remove('active');});
        var resetBtn = document.getElementById('resultsReset');
        if(resetBtn) resetBtn.classList.remove('visible');
        var diffSel = document.getElementById('filterDifficulty');
        if(diffSel) diffSel.value = '';
        var ageSel = document.getElementById('filterAge');
        if(ageSel) ageSel.value = '';
        activeType = null; activeEngine = null; activeDifficulty = null; activeAge = null;
        renderHome();
        syncMini();
    }
    window.clearSearch = clearSearch;

    /* Full-site index augmentation */
    (function(){
        var CAT_STYLE = {
            'games':     { cat:'Game',    emoji:'🎮', color:'linear-gradient(135deg,#0a0a1a,#1a1035)', badgeColor:'#4e7d80' },
            'workshops': { cat:'Workshop',emoji:'🎓', color:'linear-gradient(135deg,#0a1628,#1a2640)', badgeColor:'#c47f00' },
            'books':     { cat:'Book',    emoji:'📚', color:'linear-gradient(135deg,#2a2838,#3d3952)', badgeColor:'#6b4fa0' },
            'guides':    { cat:'Guide',   emoji:'📖', color:'linear-gradient(135deg,#0a1a14,#123028)', badgeColor:'#2f855a' },
            'tools':     { cat:'Tool',    emoji:'🛠️', color:'linear-gradient(135deg,#0a0a0c,#18101e)', badgeColor:'#7c3aed' },
            'pages':     { cat:'Page',    emoji:'📄', color:'linear-gradient(135deg,#1a1a24,#2a2838)', badgeColor:'#5a5449' }
        };
        var norm = function(u){return u.replace(/^(\.\.\/)+/,'').replace(/^\//,'');};
        var known = {};
        ALL.forEach(function(p){known[norm(p.url)]=1;});
        var inferEngine = function(p){
            var haystack = ((p.url||'')+' '+(p.title||'')+' '+(p.desc||'')).toLowerCase();
            if(haystack.indexOf('godot')!==-1||haystack.indexOf('gdscript')!==-1) return 'Godot';
            if(haystack.indexOf('unity')!==-1||haystack.indexOf('c#')!==-1) return 'Unity';
            if(haystack.indexOf('unreal')!==-1||haystack.indexOf('blueprint')!==-1) return 'Unreal';
            if(haystack.indexOf('scratch')!==-1) return 'Scratch';
            if(haystack.indexOf('python')!==-1||haystack.indexOf('pygame')!==-1) return 'Python';
            if(haystack.indexOf('roblox')!==-1||haystack.indexOf('lua')!==-1) return 'Roblox';
            return '';
        };
        window.SITE_INDEX = [];
        fetch('/search-index.json').then(function(r){return r.ok?r.json():Promise.reject();}).then(function(idx){
            window.SITE_INDEX = (idx.pages||[]).filter(function(p){return !known[p.url];}).map(function(p){
                var parts = p.url.split('/');
                var style = CAT_STYLE[parts[0]] || CAT_STYLE['pages'];
                var fileName = (parts[parts.length-1]||'').replace(/\.html$/,'').replace(/-/g,' ');
                var engine = inferEngine(p);
                return {
                    title: p.title || fileName, cat: style.cat, emoji: style.emoji,
                    color: style.color, badge: style.cat, badgeColor: style.badgeColor,
                    url: '/' + p.url, desc: p.desc || 'Part of the free JVDesignStudio collection.',
                    tags: [style.cat, engine].filter(Boolean), keywords: (p.title+' '+p.desc+' '+p.url+' '+((p.aliases||[]).join(' '))).toLowerCase(),
                    engine: engine
                };
            }).map(enrichKeywords);
            updateFilterCounts();
            if(document.getElementById('searchInput').value.trim()) doSearch();
        }).catch(function(){});
    })();

    /* Debounce typing so a school laptop is not re-ranking the whole index on
       every keystroke. Quick chips and filters still call doSearch directly. */
    var searchTimer = null;
    document.getElementById('searchInput').addEventListener('input', function(){
        syncMini();
        renderRecent();
        if(searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(doSearch, 50);
    });
    document.getElementById('searchInput').addEventListener('focus', renderRecent);

    /* Mobile sticky bar: mirrors the main search once the hero scrolls away.
       Uses the real input, so there is only one search box visible at a time. */
    var miniEl = document.getElementById('searchMini');
    var miniInputEl = document.getElementById('searchMiniInput');
    var miniClearEl = document.getElementById('searchMiniClear');
    function syncMini(){
        if(!miniInputEl) return;
        miniInputEl.value = document.getElementById('searchInput').value;
        if(miniClearEl) miniClearEl.hidden = !miniInputEl.value;
    }
    if(miniEl && miniInputEl){
        miniInputEl.addEventListener('input', function(){
            document.getElementById('searchInput').value = miniInputEl.value;
            if(miniClearEl) miniClearEl.hidden = !miniInputEl.value;
            if(searchTimer) clearTimeout(searchTimer);
            searchTimer = setTimeout(doSearch, 50);
        });
        miniInputEl.addEventListener('keydown', function(e){
            if(e.key === 'Enter') saveRecent(miniInputEl.value);
        });
        if(miniClearEl){
            miniClearEl.addEventListener('click', function(){
                clearSearch();
                miniInputEl.value = '';
                miniClearEl.hidden = true;
                miniEl.hidden = true;
                document.getElementById('searchInput').focus();
            });
        }
        var heroBox = document.querySelector('.search-box');
        if(heroBox && 'IntersectionObserver' in window){
            var miniObs = new IntersectionObserver(function(entries){
                var e = entries[0];
                var mobile = window.matchMedia('(max-width: 700px)').matches;
                if(mobile && !e.isIntersecting && e.boundingClientRect.top < 0){
                    syncMini();
                    miniEl.hidden = false;
                } else {
                    miniEl.hidden = true;
                }
            }, { threshold: 0 });
            miniObs.observe(heroBox);
        }
        window.addEventListener('resize', function(){
            if(window.matchMedia('(min-width: 701px)').matches) miniEl.hidden = true;
        });
    }

    /* Keyboard: "/" focuses search, arrows walk results, Escape clears. */
    var searchInputEl = document.getElementById('searchInput');
    var gridEl = document.getElementById('resultsGrid');
    function resultCards(){
        return Array.prototype.slice.call(document.querySelectorAll('#resultsGrid .result-card'));
    }
    searchInputEl.addEventListener('keydown', function(e){
        if(e.key === 'ArrowDown'){
            var first = resultCards()[0];
            if(first){ e.preventDefault(); first.focus(); }
        } else if(e.key === 'Escape'){
            clearSearch();
        } else if(e.key === 'Enter'){
            saveRecent(searchInputEl.value);
        }
    });
    if(gridEl){
        gridEl.addEventListener('click', function(e){
            var card = e.target.closest ? e.target.closest('.result-card') : null;
            if(card) saveRecent(searchInputEl.value);
        });
        gridEl.addEventListener('keydown', function(e){
            var cards = resultCards();
            var i = cards.indexOf(document.activeElement);
            if(i < 0) return;
            if(e.key === 'ArrowDown'){ e.preventDefault(); (cards[i+1] || cards[i]).focus(); }
            else if(e.key === 'ArrowUp'){ e.preventDefault(); if(i === 0) searchInputEl.focus(); else cards[i-1].focus(); }
            else if(e.key === 'Home'){ e.preventDefault(); cards[0].focus(); }
            else if(e.key === 'End'){ e.preventDefault(); cards[cards.length-1].focus(); }
        });
    }
    document.addEventListener('keydown', function(e){
        var tag = (document.activeElement && document.activeElement.tagName) || '';
        if(e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(tag) && !e.metaKey && !e.ctrlKey && !e.altKey){
            e.preventDefault();
            searchInputEl.focus();
        }
    });

    window.addEventListener('DOMContentLoaded', function(){
        var saved = localStorage.getItem('jvds-theme');
        if(saved==='dark'){document.documentElement.setAttribute('data-theme','dark');}
        var revealObs = new IntersectionObserver(function(entries){
            entries.forEach(function(entry){
                if(entry.isIntersecting){entry.target.classList.add('visible');revealObs.unobserve(entry.target);}
            });
        },{threshold:0.06});
        document.querySelectorAll('.reveal').forEach(function(el){revealObs.observe(el);});
        renderHome();
        renderRecent();
        var params = new URLSearchParams(window.location.search);
        var q = params.get('q');
        if(q){document.getElementById('searchInput').value=q;doSearch();}
        else document.getElementById('searchInput').focus();
    });
})();
