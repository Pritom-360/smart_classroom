(function () {
  const path = location.pathname;
  const file = (path.split('/').pop() || '').toLowerCase();
  let page = '';
  if (!file || file === 'index.html') page = 'home';
  else if (path.includes('subjects')) page = 'subjects';
  else if (path.includes('course')) page = 'course';
  else if (path.includes('simulators')) page = 'labs';
  else if (path.includes('competition')) page = 'compete';
  else if (file === 'about' || file === 'about.html') page = 'about';
  if (!page) return;
  const params = new URLSearchParams(location.search);
  const code = params.get('id');
  const key = page === 'course' && code ? `course:${code}` : page;

  const apply = (entry) => {
    if (!entry) return;
    if (entry.title) document.title = entry.title;
    const desc = document.querySelector('meta[name="description"]');
    if (desc && entry.description) desc.setAttribute('content', entry.description);
    let keywords = document.querySelector('meta[name="keywords"]');
    if (!keywords) {
      keywords = document.createElement('meta');
      keywords.setAttribute('name', 'keywords');
      document.head.appendChild(keywords);
    }
    if (entry.keywords) keywords.setAttribute('content', entry.keywords);
    const slot = document.querySelector('[data-seo-keywords]');
    if (slot && entry.keywords) {
      slot.hidden = false;
      slot.textContent = entry.keywords;
    }
  };

  const load = (name) =>
    fetch(`/api/seo?page=${encodeURIComponent(name)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data?.entry || null);

  load(key)
    .then((entry) => entry || (key !== page ? load(page) : null))
    .then(apply)
    .catch(() => {});
})();
