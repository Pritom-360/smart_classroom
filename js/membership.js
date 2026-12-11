/**
 * Soft membership prompts + live platform user count.
 * No modals, no blocking — only helpful CTAs.
 */
(function () {
  const AUTH_REGISTER = 'app/#/register';
  const AUTH_LOGIN = 'app/#/login';
  const AUTH_LIBRARY = 'app/#/library';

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
      if (n == null && window.NoteLabData && window.NoteLabData.fetchUserCount) {
        n = await window.NoteLabData.fetchUserCount();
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

  function injectHeaderAuth() {
    document.querySelectorAll('.controls').forEach((controls) => {
      if (controls.querySelector('.auth-actions')) return;
      const wrap = document.createElement('div');
      wrap.className = 'auth-actions';
      wrap.innerHTML = `
        <a class="auth-link" href="${href(AUTH_LOGIN)}">Sign in</a>
        <a class="auth-btn" href="${href(AUTH_REGISTER)}">Join free</a>
      `;
      controls.appendChild(wrap);
    });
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
          <p>Courses and labs stay open without signup. Create a free account only when you want saves, contributions, or competitions.</p>
          <ul class="membership-benefits">
            <li>Save notes and continue where you left off</li>
            <li>Contribute resources (reviewed before publish)</li>
            <li>Register for competitions and download badges</li>
            <li>Get optional weekly digests of new courses and labs</li>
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
    injectHeaderAuth();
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
