(() => {
  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js').catch(() => {}); }
  const GOOGLE_CLIENT_ID = window.GOOGLE_CLIENT_ID || '';
  const REDIRECT = 'https://saidalsir.github.io/agents-hub/';
  const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const DIR = [
    { id:'gpt-4o', name:'GPT-4o', vendor:'OpenAI', site:'https://chatgpt.com/', color:'#10a37f', desc:'نموذج OpenAI — تكلم معه في صفحته.' },
    { id:'claude-3.5', name:'Claude', vendor:'Anthropic', site:'https://claude.ai/', color:'#d97706', desc:'نموذج Anthropic — في صفحته.' },
    { id:'gemini-pro', name:'Gemini', vendor:'Google', site:'https://gemini.google.com/', color:'#2563eb', desc:'نموذج جوجل — في صفحته.' },
    { id:'grok', name:'Grok', vendor:'xAI', site:'https://grok.com/', color:'#111827', desc:'نموذج xAI — في صفحته.' },
    { id:'deepseek', name:'DeepSeek', vendor:'DeepSeek', site:'https://chat.deepseek.com/', color:'#0ea5e9', desc:'نموذج DeepSeek — في صفحته.' },
    { id:'llama', name:'Llama', vendor:'Meta', site:'https://www.meta.ai/', color:'#6366f1', desc:'نموذج Meta — في صفحته.' },
    { id:'mistral', name:'Mistral', vendor:'Mistral', site:'https://chat.mistral.ai/', color:'#ea580c', desc:'نموذج Mistral — في صفحته.' },
    { id:'qwen', name:'Qwen', vendor:'Alibaba', site:'https://chat.qwen.ai/', color:'#7c3aed', desc:'نموذج Qwen — في صفحته.' },
    { id:'cohere', name:'Cohere', vendor:'Cohere', site:'https://coral.cohere.com/', color:'#0d9488', desc:'نموذج Cohere — في صفحته.' },
    { id:'perplexity', name:'Perplexity', vendor:'Perplexity', site:'https://www.perplexity.ai/', color:'#0891b2', desc:'نموذج مع بحث ويب — في صفحته.' },
    { id:'openrouter', name:'OpenRouter Chat', vendor:'OpenRouter', site:'https://openrouter.ai/chat', color:'#64748b', desc:'كل النماذج بحساب واحد.' }
  ];
  const DEFAULT_IDS = ['gpt-4o','claude-3.5','gemini-pro','grok','deepseek','llama'];
  const $ = (id) => document.getElementById(id);
  let profile = JSON.parse(localStorage.getItem('wakala_profile') || 'null');
  let added = JSON.parse(localStorage.getItem('wakala_added') || 'null');
  if (!added || !added.length) { added = DEFAULT_IDS.slice(); localStorage.setItem('wakala_added', JSON.stringify(added)); }
  added = added.filter(id => DIR.some(d => d.id === id));
  if (!added.length) added = DEFAULT_IDS.slice();

  function googleLogin() {
    if (!GOOGLE_CLIENT_ID) { alert('دخول جوجل غير مهيّأ.'); return; }
    const url = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=' + encodeURIComponent(GOOGLE_CLIENT_ID) +
      '&redirect_uri=' + encodeURIComponent(REDIRECT) + '&response_type=token&scope=' + encodeURIComponent('openid email profile') + '&prompt=select_account';
    if (NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser) window.Capacitor.Plugins.Browser.open({ url });
    else window.location.href = url;
  }

  function openSite(a) {
    if (NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser) window.Capacitor.Plugins.Browser.open({ url: a.site });
    else window.open(a.site, '_blank');
  }

  function boot() {
    if (!profile) { show($('login'), true); return; }
    show($('login'), false); show($('main'), true);
    renderGrid();
  }

  function init() {
    if ($('googleBtn')) $('googleBtn').onclick = googleLogin;
    if (NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
      window.Capacitor.Plugins.App.addListener('appUrlOpen', (ev) => {
        try {
          const u = new URL(ev.url);
          const email = u.searchParams.get('email'), name = u.searchParams.get('name');
          if (email) { profile = { email, name: name || email }; localStorage.setItem('wakala_profile', JSON.stringify(profile)); }
          if (window.Capacitor.Plugins.Browser) window.Capacitor.Plugins.Browser.close();
          boot();
        } catch (e) {}
      });
    }
    const h = window.location.hash || '';
    if (h.indexOf('access_token=') >= 0) {
      const p = new URLSearchParams(h.slice(1));
      fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + p.get('access_token') } })
        .then(r => r.json()).then(u => {
          if (u && u.email) { profile = { email: u.email, name: u.name || u.email }; localStorage.setItem('wakala_profile', JSON.stringify(profile)); history.replaceState(null, '', location.pathname); }
          if (!NATIVE && profile) {
            const a = document.createElement('a');
            a.href = 'wakala://signed-in?email=' + encodeURIComponent(profile.email) + '&name=' + encodeURIComponent(profile.name);
            a.textContent = 'التطبيق يرجع تلقائياً — اضغط هنا إن لم يرجع';
            a.className = 'btn'; a.style.display = 'block'; a.style.textAlign = 'center'; a.style.marginTop = '14px';
            $('login').appendChild(a);
          }
          boot();
        })
        .catch(() => boot());
      return;
    }
    const q = $('q');
    if (q) { q.addEventListener('input', doSearch); q.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); }); }
    if ($('searchBtn')) $('searchBtn').onclick = doSearch;
    boot();
  }

  function cardFor(a) {
    const c = document.createElement('div'); c.className = 'card';
    c.innerHTML = `<div class="avatar" style="background:${a.color}">${a.name.slice(0,1)}</div><div class="cname">${a.name}</div><div class="cvend">${a.vendor}</div><div class="cdesc">${a.desc}</div>`;
    const b = document.createElement('button'); b.className = 'btn primary';
    b.textContent = 'فتح';
    b.onclick = () => openSite(a);
    c.appendChild(b);
    return c;
  }

  function renderGrid() {
    const g = $('grid'); if (!g) return;
    g.innerHTML = '';
    const list = DIR.filter(d => added.includes(d.id));
    const vendors = [...new Set(list.map(x => x.vendor))];
    vendors.forEach(v => {
      const h = document.createElement('h2'); h.className = 'h2'; h.textContent = v;
      g.appendChild(h);
      const row = document.createElement('div'); row.className = 'grid';
      list.filter(x => x.vendor === v).forEach(a => row.appendChild(cardFor(a)));
      g.appendChild(row);
    });
  }

  function doSearch() {
    const box = $('searchResults'); if (!box) return;
    const q = ($('q') ? $('q').value : '').trim().toLowerCase();
    if (!q) { box.innerHTML = ''; return; }
    box.innerHTML = '<p class="hint">جاري البحث…</p>';
    setTimeout(() => {
      const hits = DIR.filter(d => (d.name + ' ' + d.vendor + ' ' + d.desc).toLowerCase().includes(q));
      box.innerHTML = '';
      if (!hits.length) { box.innerHTML = '<p class="hint">لا نتائج — جرّب اسماً آخر.</p>'; return; }
      hits.forEach(d => {
        const r = document.createElement('div'); r.className = 'res';
        r.innerHTML = `<div class="avatar" style="background:${d.color}">${d.name.slice(0,1)}</div><div class="meta"><div class="cname">${d.name}</div><div class="cvend">${d.vendor} — ${d.desc}</div></div>`;
        const b = document.createElement('button'); b.className = 'btn primary'; const has = added.includes(d.id);
        b.textContent = has ? 'مضاف ✓' : 'إضافة'; b.disabled = has;
        b.onclick = () => { added.push(d.id); localStorage.setItem('wakala_added', JSON.stringify(added)); renderGrid(); doSearch(); };
        r.appendChild(b); box.appendChild(r);
      });
    }, 120);
  }

  init();
})();
