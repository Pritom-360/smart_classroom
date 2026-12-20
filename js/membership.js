/**
 * Soft membership prompts + live platform user count.
 * No modals, no blocking — only helpful CTAs.
 */
(function () {
  const AUTH_REGISTER = 'app/#/register';
  const AUTH_LOGIN = 'app/#/login';
  const AUTH_LIBRARY = 'app/#/library';
  const AUTH_DASHBOARD = 'app/#/dashboard';
  const AUTH_ADMIN = 'app/#/admin';
  const ENDPOINT = 'https://sgp.cloud.appwrite.io/v1';
  const PROJECT = '6b1be164000c1e461f95';
  const ACCOUNT_KEY = 'srl-account';

  function rootPrefix() {
    const script = document.querySelector('script[src*="js/main.js"], script[src*="js/membership.js"]');
    if (!script) return '';
    const src = script.getAttribute('src') || '';
    return src.replace(/js\/(?:main|membership)\.js(?:\?.*)?$/, '');
  }

  function href(path) {
    return rootPrefix() + path;
  }

  async function loadUserCount() {
    const els = document.querySelectorAll('[data-user-count]');
    if (!els.length) return;
    els.forEach((el) => {
      el.textContent = '…';
    });
    try {
      let n = null;
      try {
        const res = await fetch('/api/stats');
        if (res.ok) {
          const data = await res.json();
          if (typeof data.users === 'number') n = data.users;
        }
      } catch {
        /* static preview has no API */
      }
      const label = typeof n === 'number' && n > 0 ? String(n) : 'growing';
      els.forEach((el) => {
        el.textContent = label;
      });
    } catch {
      els.forEach((el) => {
        el.textContent = 'growing';
      });
    }
  }

  function esc(value) {
    return String(value || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));
  }

  function paintAccount(account) {
    document.querySelectorAll('.controls').forEach((controls) => {
      let wrap = controls.querySelector('.auth-actions');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = 'auth-actions';
        controls.appendChild(wrap);
      }
      document.querySelectorAll('a[href*="#/register"]').forEach((link) => {
        if (account) {
          link.textContent = 'Dashboard';
          link.setAttribute('href', href(AUTH_DASHBOARD));
        }
      });
      document.querySelectorAll('.nav-signed-in').forEach((link) => {
        link.hidden = !account;
      });
      document.querySelectorAll('.site-bottom-nav a[href*="#/dashboard"]').forEach((link) => {
        link.setAttribute('href', href(account ? AUTH_DASHBOARD : AUTH_LOGIN));
        link.textContent = account ? 'Me' : 'Me';
      });
      if (!account) {
        wrap.innerHTML = `
          <a class="auth-link" href="${href(AUTH_LOGIN)}">Sign in</a>
          <a class="auth-btn" href="${href(AUTH_REGISTER)}">Join free</a>
        `;
        return;
      }
      const name = esc(account.name || account.email || 'Student');
      const admin = account.labels?.includes('admin') || account.admin;
      wrap.innerHTML = `
        <span class="auth-name" title="${name}">${name}</span>
        ${admin ? `<a class="auth-link" href="${href(AUTH_ADMIN)}">Admin</a>` : ''}
        <a class="auth-btn" href="${href(AUTH_DASHBOARD)}">Dashboard</a>
        <button type="button" class="auth-link" data-sign-out>Sign out</button>
      `;
    });
  }

  async function restoreAccount() {
    let fallback = '';
    try {
      fallback = localStorage.getItem('cookieFallback') || '';
    } catch {
      paintAccount(null);
      return;
    }
    if (!fallback.includes(`a_session_${PROJECT}`)) {
      try {
        localStorage.removeItem(ACCOUNT_KEY);
      } catch {
        /* ignore */
      }
      paintAccount(null);
      return;
    }
    let showedCache = false;
    try {
      const cached = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null');
      if (cached?.name) {
        paintAccount(cached);
        showedCache = true;
      }
    } catch {
      /* ignore stale cache */
    }
    try {
      const res = await fetch(`${ENDPOINT}/account`, {
        headers: {
          'X-Appwrite-Project': PROJECT,
          'X-Fallback-Cookies': fallback,
        },
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem(ACCOUNT_KEY);
          paintAccount(null);
        }
        return;
      }
      const nextCookie = res.headers.get('X-Fallback-Cookies');
      if (nextCookie) localStorage.setItem('cookieFallback', nextCookie);
      const user = await res.json();
      const saved = {
        id: user.$id,
        name: user.name || user.email || 'Student',
        email: user.email || '',
        admin: Array.isArray(user.labels) && user.labels.includes('admin'),
      };
      localStorage.setItem(ACCOUNT_KEY, JSON.stringify(saved));
      paintAccount(user);
    } catch {
      if (!showedCache) paintAccount(null);
    }
  }

  async function signOut(event) {
    const button = event.target.closest('[data-sign-out]');
    if (!button) return;
    event.preventDefault();
    const fallback = localStorage.getItem('cookieFallback') || '';
    try {
      await fetch(`${ENDPOINT}/account/sessions/current`, {
        method: 'DELETE',
        headers: {
          'X-Appwrite-Project': PROJECT,
          'X-Fallback-Cookies': fallback,
        },
        credentials: 'include',
      });
    } catch {
      /* still clear the local session */
    }
    localStorage.removeItem('cookieFallback');
    localStorage.removeItem(ACCOUNT_KEY);
    paintAccount(null);
  }

  function injectHomeBenefits() {
    const main = document.querySelector('main.container');
    if (!main || document.querySelector('.membership-strip')) return;

    // Prefer inserting after hero on home
    const hero = main.querySelector('.hero-split');
    if (!hero) return;

    const strip = document.createElement('section');
    strip.className = 'membership-strip';
    strip.setAttribute('aria-label', 'NoteLab free account benefits');
    strip.innerHTML = `
      <div class="membership-strip-inner">
        <div class="membership-copy">
          <p class="membership-kicker"><span data-user-count>…</span> learners in SRLeague</p>
          <h2>Free account. Real study benefits.</h2>
          <p>Notes and labs stay open without signup. Create a free account when you want Microjobs, League, a study plan, or competitions.</p>
          <ul class="membership-benefits">
            <li>Save notes and continue in the eye-saver reader</li>
            <li>Browse Microjobs and hire or apply with a League profile</li>
            <li>Join Squads, find teammates, and keep an AI study plan</li>
            <li>Register for competitions, workshops, and certificates</li>
          </ul>
          <div class="membership-actions">
            <a class="btn btn-primary" href="${href(AUTH_REGISTER)}">Create free account</a>
            <a class="btn btn-secondary" href="${href(AUTH_LOGIN)}">Sign in</a>
            <a class="membership-quiet" href="${href('subjects.html')}">Keep browsing free</a>
          </div>
        </div>
      </div>
    `;
    hero.insertAdjacentElement('afterend', strip);
  }

  function injectCourseBenefits() {
    const header = document.querySelector('.course-header, #course-details .course-header, #course-details');
    if (!header || document.querySelector('.course-membership-note')) return;
    if (!location.pathname.includes('course')) return;

    const note = document.createElement('div');
    note.className = 'course-membership-note';
    note.innerHTML = `
      <p><strong>Optional account:</strong> save this course, open materials in the sandbox, and contribute links after a quick review.
      <span class="membership-count-inline"><span data-user-count>…</span> people already use SRLeague.</span>
      <a href="${href(AUTH_REGISTER)}">Join free</a> ·
      <a href="${href(AUTH_LOGIN)}">Sign in</a> ·
      <a href="${href(AUTH_LIBRARY)}">My library</a></p>
    `;
    header.appendChild(note);
  }

  function fixCompeteLinks() {
    document.querySelectorAll('a[href="competition/"], a[href="./competition/"], a[href="/competition/"]').forEach((a) => {
      a.setAttribute('href', href('app/#/compete'));
    });
  }

  function boot() {
    document.addEventListener('click', signOut);
    restoreAccount();
    fixCompeteLinks();
    injectHomeBenefits();
    // Course details render async — retry briefly
    injectCourseBenefits();
    setTimeout(injectCourseBenefits, 800);
    setTimeout(injectCourseBenefits, 2000);
    loadUserCount();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
