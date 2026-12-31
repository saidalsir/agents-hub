(() => {
  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js').catch(() => {}); }
  const GOOGLE_CLIENT_ID = window.GOOGLE_CLIENT_ID || '';
  const REDIRECT = 'https://saidalsir.github.io/agents-hub/';
  const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const DIR = [
    { id:'gpt-4o', name:'GPT-4o', vendor:'OpenAI', model:'openai/gpt-4o', color:'#10a37f', desc:'نموذج OpenAI القوي في الكتابة والتحليل.' },
    { id:'gpt-4o-mini', name:'GPT-4o mini', vendor:'OpenAI', model:'openai/gpt-4o-mini', color:'#10a37f', desc:'سريع وخفيف.' },
    { id:'claude-3.5', name:'Claude 3.5 Sonnet', vendor:'Anthropic', model:'anthropic/claude-3.5-sonnet', color:'#d97706', desc:'نموذج Anthropic للمهام الطويلة.' },
    { id:'gemini-pro', name:'Gemini 2.5 Pro', vendor:'Google', model:'google/gemini-2.5-pro', color:'#2563eb', desc:'نموذج جوجل.' },
    { id:'grok', name:'Grok', vendor:'xAI', model:'x-ai/grok-2', color:'#111827', desc:'نموذج xAI.' },
    { id:'deepseek-r1', name:'DeepSeek R1', vendor:'DeepSeek', model:'deepseek/deepseek-r1', color:'#0ea5e9', desc:'نموذج DeepSeek للتفكير.' },
    { id:'deepseek-v3', name:'DeepSeek V3', vendor:'DeepSeek', model:'deepseek/deepseek-chat', color:'#0ea5e9', desc:'نموذج DeepSeek للدردشة.' },
    { id:'llama', name:'Llama 3.3 70B', vendor:'Meta', model:'meta-llama/llama-3.3-70b-instruct', color:'#6366f1', desc:'نموذج مفتوح من Meta.' },
    { id:'mistral', name:'Mistral Large', vendor:'Mistral', model:'mistralai/mistral-large', color:'#ea580c', desc:'نموذج Mistral.' },
    { id:'qwen', name:'Qwen 2.5 72B', vendor:'Alibaba', model:'qwen/qwen-2.5-72b-instruct', color:'#7c3aed', desc:'نموذج Qwen.' },
    { id:'cohere', name:'Command R+', vendor:'Cohere', model:'cohere/command-r-plus', color:'#0d9488', desc:'نموذج Cohere.' },
    { id:'perplexity', name:'Sonar Pro', vendor:'Perplexity', model:'perplexity/sonar-pro', color:'#0891b2', desc:'نموذج مع بحث ويب.' },
    { id:'free-llama', name:'Llama مجاني', vendor:'OpenRouter', model:'meta-llama/llama-3.3-70b-instruct:free', color:'#64748b', desc:'يعمل بلا مفتاح.' },
    { id:'free-qwen', name:'Qwen مجاني', vendor:'OpenRouter', model:'qwen/qwen-2.5-72b-instruct:free', color:'#64748b', desc:'يعمل بلا مفتاح.' }
  ];
  const DEFAULT_IDS = ['gpt-4o','claude-3.5','gemini-pro','grok','deepseek-v3','llama'];
  const $ = (id) => document.getElementById(id);
  let profile = JSON.parse(localStorage.getItem('wakala_profile') || 'null');
  let added = JSON.parse(localStorage.getItem('wakala_added') || 'null');
  if (!added || !added.length) { added = DEFAULT_IDS.slice(); localStorage.setItem('wakala_added', JSON.stringify(added)); }
  let keys = JSON.parse(localStorage.getItem('wakala_keys') || '{}');
  let chats = JSON.parse(localStorage.getItem('wakala_chats') || '{}');
  let current = null;
  const save = () => { localStorage.setItem('wakala_added', JSON.stringify(added)); localStorage.setItem('wakala_keys', JSON.stringify(keys)); localStorage.setItem('wakala_chats', JSON.stringify(chats)); };
  const show = (el, on) => { if (el) el.hidden = !on; };
  const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');

  function googleLogin() {
    if (!GOOGLE_CLIENT_ID) { alert('دخول جوجل غير مهيّأ.'); return; }
    const url = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=' + encodeURIComponent(GOOGLE_CLIENT_ID) +
      '&redirect_uri=' + encodeURIComponent(REDIRECT) + '&response_type=token&scope=' + encodeURIComponent('openid email profile') + '&prompt=select_account';
    if (NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser) window.Capacitor.Plugins.Browser.open({ url });
    else window.location.href = url;
  }

  async function startOAuth() {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    localStorage.setItem('wakala_pkce', verifier);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const url = 'https://openrouter.ai/auth?callback_url=' + encodeURIComponent(REDIRECT) +
      '&code_challenge=' + b64url(digest) + '&code_challenge_method=S256';
    if (NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser) window.Capacitor.Plugins.Browser.open({ url });
    else window.location.href = url;
  }

  async function finishOAuth(code) {
    const verifier = localStorage.getItem('wakala_pkce');
    if (!verifier) return false;
    try {
      const r = await fetch('https://openrouter.ai/api/v1/auth/keys', { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify({ code, code_verifier: verifier }) });
      const j = await r.json();
      if (j && j.key) { keys.openrouter = j.key; save(); localStorage.removeItem('wakala_pkce'); return true; }
    } catch (e) {}
    return false;
  }

  function boot() {
    if (!profile) { show($('login'), true); return; }
    show($('login'), false); show($('main'), true);
    if ($('settingsBtn')) $('settingsBtn').hidden = false;
    if ($('userBox')) $('userBox').textContent = profile.email;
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
    const params = new URLSearchParams(window.location.search);
    if (params.get('code')) { finishOAuth(params.get('code')).then(() => { history.replaceState(null, '', location.pathname); boot(); }); }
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
    if ($('backBtn')) $('backBtn').onclick = () => { show($('chatPane'), false); show($('grid'), true); };
    if ($('backBtn2')) $('backBtn2').onclick = () => { show($('taskPane'), false); show($('grid'), true); };
    if ($('backBtn3')) $('backBtn3').onclick = () => { show($('settingsPane'), false); show($('grid'), true); };
    if ($('settingsBtn')) $('settingsBtn').onclick = () => { $('apiKeyInput').value = keys.openrouter || ''; show($('grid'), false); show($('settingsPane'), true); };
    if ($('saveKey')) $('saveKey').onclick = () => { const k = $('apiKeyInput').value.trim(); if (k) keys.openrouter = k; else delete keys.openrouter; save(); show($('settingsPane'), false); show($('grid'), true); renderGrid(); };
    if ($('clearKey')) $('clearKey').onclick = () => { delete keys.openrouter; save(); if ($('apiKeyInput')) $('apiKeyInput').value = ''; renderGrid(); };
    if ($('sendBtn')) $('sendBtn').onclick = sendMsg;
    if ($('runBtn')) $('runBtn').onclick = runAll;
    boot();
  }

  function cardFor(a, linked) {
    const c = document.createElement('div'); c.className = 'card';
    c.innerHTML = `<div class="avatar" style="background:${a.color}">${a.name.slice(0,1)}</div><div class="cname">${a.name}</div><div class="cvend">${a.vendor}</div><div class="cdesc">${a.desc}</div>`;
    const b = document.createElement('button'); b.className = 'btn' + (linked ? '' : ' primary');
    b.textContent = linked ? 'مرتبط ✓' : 'ربط';
    b.onclick = () => { if (linked) openChat(a); else startOAuth(); };
    c.appendChild(b);
    return c;
  }

  function renderGrid() {
    const g = $('grid'); if (!g) return;
    g.innerHTML = '';
    const list = DIR.filter(d => added.includes(d.id));
    if (!list.length) { g.innerHTML = '<p class="hint">ابحث عن وكيل واضغط «إضافة» ليظهر هنا، ثم اضغط «ربط».</p>'; return; }
    const linked = !!keys.openrouter;
    const vendors = [...new Set(list.map(x => x.vendor))];
    vendors.forEach(v => {
      const h = document.createElement('h2'); h.className = 'h2'; h.textContent = v;
      g.appendChild(h);
      const row = document.createElement('div'); row.className = 'grid';
      list.filter(x => x.vendor === v).forEach(a => row.appendChild(cardFor(a, linked)));
      g.appendChild(row);
    });
    const addWrap = document.createElement('div'); addWrap.className = 'card'; addWrap.style.marginTop = '12px';
    addWrap.innerHTML = '<div class="cname">مهمة جماعية</div><div class="cdesc">أرسل مهمة لكل الوكلاء وهم يتعاونون عليها.</div>';
    const tbtn = document.createElement('button'); tbtn.className = 'btn primary'; tbtn.textContent = 'تشغيل';
    tbtn.onclick = () => { show($('grid'), false); show($('taskPane'), true); };
    addWrap.appendChild(tbtn); g.appendChild(addWrap);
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
        b.onclick = () => { added.push(d.id); save(); renderGrid(); doSearch(); };
        r.appendChild(b); box.appendChild(r);
      });
    }, 120);
  }

  function openChat(agent) { current = agent.id; show($('grid'), false); show($('chatPane'), true); if ($('chatTitle')) $('chatTitle').textContent = agent.name; renderMessages(); }

  function renderMessages() {
    const m = $('messages'); if (!m) return; m.innerHTML = '';
    (chats[current] || []).forEach(x => { const d = document.createElement('div'); d.className = 'msg ' + (x.role === 'user' ? 'me' : 'ai'); d.textContent = x.content; m.appendChild(d); });
    m.scrollTop = m.scrollHeight;
  }

  async function ask(model, msgs) {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer ' + keys.openrouter }, body: JSON.stringify({ model, messages: msgs }) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
  }

  async function sendMsg() {
    const t = $('msgInput').value.trim(); if (!t) return;
    if (!keys.openrouter) { alert('اضغط «ربط» أولاً.'); return; }
    const agent = DIR.find(d => d.id === current);
    if (!chats[current]) chats[current] = [];
    chats[current].push({ role:'user', content:t }); save(); renderMessages(); $('msgInput').value = '';
    try { const out = await ask(agent.model, chats[current].slice(-12)); chats[current].push({ role:'assistant', content: out }); save(); renderMessages(); }
    catch (e) { chats[current].push({ role:'assistant', content:'لا يمكن الاتصال بالنموذج: ' + e.message }); save(); renderMessages(); }
  }

  async function runAll() {
    const task = $('taskInput').value.trim(); if (!task) return;
    const log = $('taskLog'); log.innerHTML = '';
    const add = (cls, text) => { const d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = text; log.appendChild(d); log.scrollTop = log.scrollHeight; };
    add('sys', 'المهمة: ' + task);
    const list = DIR.filter(d => added.includes(d.id));
    const history = [{ role:'user', content: task }];
    for (const a of list) {
      add('ai', a.name + ' يكتب...');
      try {
        const prompt = history.map(h => h.content).join('\n\n');
        const out = await ask(a.model, [{ role:'system', content:'أنت وكيل في فريق. اقرأ ما قاله زملاؤك وأكمل عليه دون تكرار.' }, { role:'user', content: prompt }]);
        log.lastChild.remove(); add('ai', a.name + ': ' + out); history.push({ role:'assistant', content: a.name + ': ' + out });
      } catch (e) { log.lastChild.remove(); add('ai', a.name + ': تعذر (' + e.message + ')'); }
    }
  }
  init();
})();
