(function () {
  if (sessionStorage.getItem('announcement_shown')) return;
  const text = (value) => document.createTextNode(String(value || ''));
  fetch('/api/announcements')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const item = data?.announcement;
      if (!item) return;
      const wrap = document.createElement('div');
      wrap.setAttribute('role', 'dialog');
      wrap.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px;';
      const card = document.createElement('div');
      card.style.cssText = 'max-width:32rem;width:100%;background:#FDFBF7;color:#1F1B16;border-radius:16px;overflow:hidden;';
      if (item.imageUrl && /^https:\/\//.test(item.imageUrl)) {
        const img = document.createElement('img');
        img.alt = '';
        img.src = item.imageUrl;
        img.style.cssText = 'width:100%;aspect-ratio:16/9;object-fit:cover';
        card.appendChild(img);
      }
      const body = document.createElement('div');
      body.style.padding = '20px';
      const kicker = document.createElement('p');
      kicker.textContent = 'Announcement';
      kicker.style.cssText = 'font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#0F766E';
      const title = document.createElement('h2');
      title.style.cssText = 'font-size:28px;margin:8px 0';
      title.appendChild(text(item.title));
      const message = document.createElement('p');
      message.style.whiteSpace = 'pre-wrap';
      message.appendChild(text(item.message));
      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;gap:8px;margin-top:12px';
      if (item.actionUrl && /^https?:\/\//.test(item.actionUrl)) {
        const link = document.createElement('a');
        link.href = item.actionUrl;
        link.textContent = 'Learn more';
        actions.appendChild(link);
      }
      const dismiss = document.createElement('button');
      dismiss.type = 'button';
      dismiss.textContent = 'Dismiss';
      actions.append(dismiss);
      body.append(kicker, title, message, actions);
      card.appendChild(body);
      wrap.appendChild(card);
      const close = () => {
        sessionStorage.setItem('announcement_shown', 'true');
        wrap.remove();
      };
      dismiss.addEventListener('click', close);
      wrap.addEventListener('click', (event) => {
        if (event.target === wrap) close();
      });
      document.body.appendChild(wrap);
    })
    .catch(() => {});
})();
