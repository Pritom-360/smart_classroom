(function () {
  if (window.__srlMentor) return;
  window.__srlMentor = true;

  const isAdminSurface = () => {
    const path = String(location.pathname || '');
    const hash = String(location.hash || '');
    return hash.startsWith('#/admin')
      || path === '/admin'
      || path.startsWith('/admin/')
      || Boolean(document.documentElement.getAttribute('data-admin-os'))
      || Boolean(document.querySelector('[data-admin-os]'));
  };

  const style = document.createElement('style');
  style.textContent = `
    .srl-mentor{position:fixed;z-index:70;width:88px;height:88px;border:0;padding:0;background:transparent;cursor:grab;touch-action:none}
    .srl-mentor:active{cursor:grabbing}
    .srl-mentor img{display:block;width:88px;height:88px;object-fit:contain;pointer-events:none;background:transparent}
    .srl-panel{position:fixed;z-index:70;width:min(340px,calc(100vw - 24px));height:min(420px,70vh);background:#FDFBF7;color:#1F1B16;border-radius:16px;box-shadow:0 16px 40px rgba(0,0,0,.18);display:flex;flex-direction:column;overflow:hidden;font:14px/1.45 system-ui,sans-serif}
    .srl-panel header{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#0F766E;color:#fff}
    .srl-panel header button{background:transparent;border:0;color:#fff;font-size:18px;cursor:pointer}
    .srl-log{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
    .srl-log p{margin:0;padding:8px 10px;border-radius:12px;max-width:90%}
    .srl-log .me{align-self:flex-end;background:#E7F4F2}
    .srl-log .bot{align-self:flex-start;background:#fff;border:1px solid #E7E1D6}
    .srl-form{display:flex;gap:6px;padding:10px;border-top:1px solid #E7E1D6}
    .srl-form input{flex:1;border:1px solid #E7E1D6;border-radius:8px;padding:8px;font:inherit}
    .srl-form button{border:0;border-radius:8px;background:#0F766E;color:#fff;padding:0 12px;cursor:pointer}
    html[data-admin-os] .srl-mentor,html[data-admin-os] .srl-panel{display:none!important}
  `;
  document.head.appendChild(style);

  const saved = JSON.parse(localStorage.getItem('srl-mentor-pos') || 'null');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'srl-mentor';
  btn.setAttribute('aria-label', 'EMO, SRLeague assistant');
  const assetRoot = (document.querySelector('script[src*="mentor.js"]')?.getAttribute('src') || '/js/mentor.js').replace(/js\/mentor\.js.*$/, '');
  btn.innerHTML = `<img src="${assetRoot}assets/images/EMO.webp" alt="" width="88" height="88">`;
  const place = (x, y) => {
    btn.style.left = Math.max(8, Math.min(window.innerWidth - 100, x)) + 'px';
    const floor = window.innerWidth < 1024 ? 88 : 16;
    btn.style.top = Math.max(8, Math.min(window.innerHeight - 80 - floor, y)) + 'px';
    btn.style.right = 'auto';
    btn.style.bottom = 'auto';
  };
  if (saved) place(saved.x, saved.y);
  else {
    btn.style.right = '16px';
    btn.style.bottom = window.innerWidth < 1024 ? '80px' : '16px';
  }
  document.body.appendChild(btn);
  let panel = null;
  let drag = null;
  const syncAdminHide = () => {
    const hide = isAdminSurface();
    btn.style.display = hide ? 'none' : '';
    btn.setAttribute('aria-hidden', hide ? 'true' : 'false');
    if (hide && panel) {
      panel.remove();
      panel = null;
    }
  };
  window.addEventListener('resize', () => {
    const box = btn.getBoundingClientRect();
    place(box.left, box.top);
    syncAdminHide();
  });
  window.addEventListener('hashchange', syncAdminHide);
  window.addEventListener('popstate', syncAdminHide);
  const observe = new MutationObserver(syncAdminHide);
  observe.observe(document.documentElement, { attributes: true, attributeFilter: ['data-admin-os'] });
  syncAdminHide();

  btn.addEventListener('pointerdown', (event) => {
    drag = { x: event.clientX, y: event.clientY, left: btn.getBoundingClientRect().left, top: btn.getBoundingClientRect().top, moved: false };
    btn.setPointerCapture(event.pointerId);
  });
  btn.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    if (drag.moved) place(drag.left + dx, drag.top + dy);
  });
  btn.addEventListener('pointerup', () => {
    if (!drag) return;
    if (drag.moved) {
      const box = btn.getBoundingClientRect();
      localStorage.setItem('srl-mentor-pos', JSON.stringify({ x: box.left, y: box.top }));
    } else {
      toggle();
    }
    drag = null;
  });

  const history = [];
  function toggle() {
    if (isAdminSurface()) return;
    if (panel) {
      panel.remove();
      panel = null;
      return;
    }
    const box = btn.getBoundingClientRect();
    panel = document.createElement('section');
    panel.className = 'srl-panel';
    panel.setAttribute('role', 'dialog');
    panel.innerHTML = `<header><strong>EMO</strong><button type="button" aria-label="Close">×</button></header><div class="srl-log"></div><form class="srl-form"><input maxlength="400" placeholder="কী লাগবে?" /><button type="submit">পাঠাও</button></form>`;
    const left = Math.max(8, Math.min(window.innerWidth - 348, box.left - 250));
    const top = Math.max(8, box.top - 430);
    panel.style.left = left + 'px';
    panel.style.top = (top > 8 ? top : box.bottom + 8) + 'px';
    document.body.appendChild(panel);
    const log = panel.querySelector('.srl-log');
    const add = (text, mine) => {
      const p = document.createElement('p');
      p.className = mine ? 'me' : 'bot';
      p.textContent = text;
      log.appendChild(p);
      log.scrollTop = log.scrollHeight;
    };
    fetch('/api/mentor')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.enabled === false) add('মেন্টর এখন বন্ধ আছে।', false);
        else add((data && data.welcome) || 'আমি EMO, আরূপ ভাইয়ের অ্যাসিস্ট্যান্ট। কোন পেজ বা কোর্স কোড লাগবে?', false);
        if (data && data.mentorName) panel.querySelector('strong').textContent = data.mentorName;
      })
      .catch(() => add('আমি EMO, আরূপ ভাইয়ের অ্যাসিস্ট্যান্ট। নোট, ল্যাব, বা কম্পিটিশন — যেটা লাগবে বলো।', false));
    panel.querySelector('header button').onclick = toggle;
    panel.querySelector('form').onsubmit = async (event) => {
      event.preventDefault();
      const input = panel.querySelector('input');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      add(text, true);
      history.push({ role: 'user', content: text });
      const wait = document.createElement('p');
      wait.className = 'bot';
      wait.textContent = '…';
      log.appendChild(wait);
      try {
        const res = await fetch('/api/mentor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: history.slice(-6), page: location.pathname + location.hash }),
        });
        const data = await res.json().catch(() => ({}));
        wait.textContent = data.reply || data.error || 'এই মুহূর্তে উত্তর আসছে না।';
        if (data.reply) history.push({ role: 'assistant', content: data.reply });
      } catch {
        wait.textContent = 'নেটওয়ার্ক ধীর। আরেকবার চেষ্টা করো।';
      }
    };
  }
})();
