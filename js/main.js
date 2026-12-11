document.addEventListener('DOMContentLoaded', () => {

    // --- Load Header and Footer ---
    const loadHTML = (selector, url) => {
        const target = document.querySelector(selector);
        // If no placeholder exists on the page (header/footer were inlined),
        // skip fetching but ensure header-related initialization still runs.
        if (!target) {
            if (selector === '#header-placeholder') {
                // initialize in next tick so DOM is ready
                setTimeout(() => initializeHeaderControls(), 0);
            }
            return;
        }

        fetch(url)
            .then(response => response.text())
            .then(data => {
                target.innerHTML = data;
                if (selector === '#header-placeholder') {
                    initializeHeaderControls();
                }
            })
            .catch(error => console.error(`Error loading ${url}:`, error));
    };



    // --- Active Nav Link ---
    const setActiveLink = () => {
        const normalizePath = (pathname) => {
            let p = pathname.replace(/\/+$/, '') || '/';
            p = p.replace(/\/index\.html$/, '') || '/';
            return p;
        };
        const currentPath = normalizePath(window.location.pathname);
        const navLinks = document.querySelectorAll('.desktop-nav nav a, .slider-content nav a');
        navLinks.forEach(link => {
            const href = link.getAttribute('href') || '';
            if (!href || href.startsWith('#') || href.startsWith('http://') || href.startsWith('https://')) {
                link.classList.remove('active');
                return;
            }
            const resolved = new URL(href, window.location.href);
            if (resolved.origin !== window.location.origin) {
                link.classList.remove('active');
                return;
            }
            if (normalizePath(resolved.pathname) === currentPath) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });

        document.querySelectorAll('.nav-more').forEach((menu) => {
            menu.classList.toggle('has-active', Boolean(menu.querySelector('a.active')));
        });
    };

    // --- NEW: Off-Canvas Navigation Slider Logic ---
    const initializeNavSlider = () => {
        let slider = document.getElementById('nav-slider');
        let overlay = document.getElementById('nav-overlay');
        const openBtn = document.getElementById('menu-toggle');

        // If there's no menu button on this page, exit early
        if (!openBtn) return;

        // If overlay or slider is missing from the page DOM, dynamically create them
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'nav-overlay';
            overlay.className = 'nav-overlay';
            document.body.appendChild(overlay);
        }

        if (!slider) {
            slider = document.createElement('div');
            slider.id = 'nav-slider';
            slider.className = 'nav-slider';
            slider.innerHTML = `
                <div class="slider-header">
                    <h3>Menu</h3>
                    <button id="close-nav-button" aria-label="Close Menu">&times;</button>
                </div>
                <div class="slider-content"></div>
            `;
            document.body.appendChild(slider);
        }

        const closeBtn = document.getElementById('close-nav-button');
        if (!closeBtn) return;

        // Clone desktop nav and controls into the slider for mobile
        const desktopNav = document.querySelector('.desktop-nav nav');
        const desktopControls = document.querySelector('.desktop-nav .controls');
        const sliderContent = slider.querySelector('.slider-content');

        if (sliderContent) {
            sliderContent.innerHTML = ''; // Clear any existing content
            if (desktopNav) {
                sliderContent.appendChild(desktopNav.cloneNode(true));
            }
            if (desktopControls) {
                sliderContent.appendChild(desktopControls.cloneNode(true));
            }
        }

        const openNav = () => {
            slider.classList.add('open');
            overlay.classList.add('show');
            document.body.classList.add('nav-open');
        };

        const closeNav = () => {
            slider.classList.remove('open');
            overlay.classList.remove('show');
            document.body.classList.remove('nav-open');
        };

        openBtn.addEventListener('click', openNav);
        closeBtn.addEventListener('click', closeNav);
        overlay.addEventListener('click', closeNav);

        // Close slider when a navigation link is clicked
        slider.addEventListener('click', (e) => {
            if (e.target.tagName === 'A') {
                closeNav();
            }
        });
    };

    // --- Role Switch Logic ---
    const handleRoleSwitch = () => {
        const body = document.body;

        const setRole = (role) => {
            if (role === 'student') {
                body.classList.add('role-student');
                body.classList.remove('role-candidate');
            } else {
                body.classList.add('role-candidate');
                body.classList.remove('role-student');
            }
            localStorage.setItem('userRole', role);
            updateRoleToggles(role);
            window.dispatchEvent(new CustomEvent('roleChanged', { detail: { role: role } }));
        };

        const updateRoleToggles = (role) => {
            // Update both desktop and mobile toggles
            const roleToggles = document.querySelectorAll('#role-toggle');
            roleToggles.forEach(toggle => {
                toggle.checked = (role === 'student');
            });
        };

        document.body.addEventListener('change', (e) => {
            if (e.target && e.target.id === 'role-toggle') {
                setRole(e.target.checked ? 'student' : 'candidate');
            }
        });

        const currentRole = localStorage.getItem('userRole') || 'student';
        setRole(currentRole);
    };

    // --- Theme Toggle Logic ---
    const handleThemeToggle = () => {
        const body = document.body;

        const setTheme = (theme) => {
            if (theme === 'dark') {
                body.classList.add('dark-theme');
            } else {
                body.classList.remove('dark-theme');
            }
            localStorage.setItem('theme', theme);
        };

        // Check for saved theme preference or default to 'light'
        const currentTheme = localStorage.getItem('theme');

        if (currentTheme) {
            setTheme(currentTheme);
        } else {
            // Optional: Use system preference
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
                setTheme('dark');
            } else {
                setTheme('light');
            }
        }

        // Listen for theme toggle button clicks
        document.body.addEventListener('click', (e) => {
            if (e.target && (e.target.id === 'theme-toggle' || e.target.closest('#theme-toggle'))) {
                const isDark = body.classList.contains('dark-theme');
                setTheme(isDark ? 'light' : 'dark');
            }
        });

        // Listen for system theme changes
        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
                if (!localStorage.getItem('theme')) {
                    setTheme(e.matches ? 'dark' : 'light');
                }
            });
        }
    };

    // --- Cart Count Update ---
    const updateCartCount = () => {
        const cart = JSON.parse(localStorage.getItem('cart')) || [];
        // Update both desktop and mobile cart icons
        const cartCountEls = document.querySelectorAll('#cart-count');
        cartCountEls.forEach(el => {
            if (el) el.textContent = cart.length;
        });
    };

    // --- Instruction Modal Logic ---
    const initializeInstructionModal = () => {
        const modal = document.getElementById('instruction-modal');
        const btn = document.getElementById('instruction-button');
        const span = document.querySelector('.modal .close-button');

        if (!modal || !btn || !span) return;

        btn.onclick = () => {
            modal.classList.add('show');
        }
        span.onclick = () => {
            modal.classList.remove('show');
        }
        window.onclick = (event) => {
            if (event.target == modal) {
                modal.classList.remove('show');
            }
        }
    };

    // --- Scroll Animations (Intersection Observer) ---
    const handleScrollAnimations = () => {
        const observerOptions = {
            root: null,
            rootMargin: '0px',
            threshold: 0.1
        };

        const observer = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('active');
                    observer.unobserve(entry.target); // Only animate once
                }
            });
        }, observerOptions);

        const elements = document.querySelectorAll('.reveal');
        elements.forEach(el => observer.observe(el));
    };

    // --- Sticky Header Logic ---
    const handleStickyHeader = () => {
        const header = document.querySelector('header');
        if (!header) return;

        const onScroll = () => {
            if (window.scrollY > 10) {
                header.classList.add('scrolled');
            } else {
                header.classList.remove('scrolled');
            }
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        // Check initial state
        onScroll();
    };

    const siteRoot = () => {
        const script = document.querySelector('script[src*="js/main.js"]');
        if (!script) return '';
        return script.getAttribute('src').replace(/js\/main\.js(?:\?.*)?$/, '');
    };

    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));

    // One navigation source for every static page. Primary links stay visible.
    // Secondary pages live under More so the header does not crowd the screen.
    const renderSiteNav = () => {
        const navs = document.querySelectorAll('.desktop-nav nav');
        if (!navs.length) return;

        const root = siteRoot();
        const item = (href, label, attrs = '') => `<a href="${root}${href}"${attrs}>${label}</a>`;
        const html = `
            ${item('index.html', 'Home')}
            ${item('subjects.html', 'Courses')}
            ${item('simulators.html', 'Labs')}
            ${item('app/#/compete', 'Compete')}
            <div class="nav-more">
                <button type="button" class="nav-more-toggle" aria-expanded="false" aria-haspopup="true">More</button>
                <div class="nav-more-panel">
                    ${item('app/#/courses', 'Learn')}
                    ${item('app/#/workshops', 'Workshops')}
                    ${item('products.html', 'Tools')}
                    ${item('donation.html', 'Support')}
                    ${item('about.html', 'About')}
                    ${item('contact.html', 'Contact')}
                    ${item('contributions.html', 'Contributors')}
                    ${item('appreciation.html', 'Feedback')}
                    <a href="https://ewu-studentsdesk.vercel.app/" target="_blank" rel="noopener noreferrer">EWU Desk</a>
                </div>
            </div>
        `;

        navs.forEach((nav) => {
            nav.setAttribute('aria-label', 'Primary');
            nav.innerHTML = html;
        });
    };

    const bindMoreMenu = () => {
        if (document.body.dataset.moreMenuBound === 'true') return;
        document.body.dataset.moreMenuBound = 'true';

        document.addEventListener('click', (event) => {
            const toggle = event.target.closest('.nav-more-toggle');
            if (toggle) {
                const wrap = toggle.closest('.nav-more');
                const willOpen = !wrap.classList.contains('open');
                document.querySelectorAll('.nav-more.open').forEach((openMenu) => {
                    openMenu.classList.remove('open');
                    const openToggle = openMenu.querySelector('.nav-more-toggle');
                    if (openToggle) openToggle.setAttribute('aria-expanded', 'false');
                });
                if (willOpen) {
                    wrap.classList.add('open');
                    toggle.setAttribute('aria-expanded', 'true');
                }
                return;
            }

            if (!event.target.closest('.nav-more')) {
                document.querySelectorAll('.nav-more.open').forEach((openMenu) => {
                    openMenu.classList.remove('open');
                    const openToggle = openMenu.querySelector('.nav-more-toggle');
                    if (openToggle) openToggle.setAttribute('aria-expanded', 'false');
                });
            }
        });

        document.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape') return;
            document.querySelectorAll('.nav-more.open').forEach((openMenu) => {
                openMenu.classList.remove('open');
                const openToggle = openMenu.querySelector('.nav-more-toggle');
                if (openToggle) openToggle.setAttribute('aria-expanded', 'false');
            });
        });
    };

    const CRUMB_LABELS = {
        'subjects.html': 'Courses',
        'simulators.html': 'Labs',
        'products.html': 'Tools',
        'donation.html': 'Support',
        'about.html': 'About',
        'contact.html': 'Contact',
        'contributions.html': 'Contributors',
        'appreciation.html': 'Feedback',
        'privacy.html': 'Privacy',
        'download-buffer.html': 'Download'
    };

    const renderCrumbs = () => {
        if (document.querySelector('.breadcrumb, .site-crumbs')) return;
        const main = document.querySelector('main');
        if (!main) return;

        const file = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
        if (!file || file === 'index.html') return;

        const root = siteRoot();
        const nav = document.createElement('nav');
        nav.className = 'site-crumbs';
        nav.setAttribute('aria-label', 'Breadcrumb');

        if (file === 'subject-view.html') {
            const subject = new URLSearchParams(window.location.search).get('subject') || 'Subject';
            nav.innerHTML = `<a href="${root}index.html">Home</a><span aria-hidden="true">/</span><a href="${root}subjects.html">Courses</a><span aria-hidden="true">/</span><span>${escapeHtml(subject)}</span>`;
        } else if (CRUMB_LABELS[file]) {
            nav.innerHTML = `<a href="${root}index.html">Home</a><span aria-hidden="true">/</span><span>${CRUMB_LABELS[file]}</span>`;
        } else {
            return;
        }

        main.prepend(nav);
    };

    const applyBrandChrome = () => {
        document.querySelectorAll('.logo span').forEach((el) => {
            el.classList.add('logo-mark');
            el.textContent = 'SRLeague';
        });
        document.querySelectorAll('.footer-brand h3').forEach((el) => {
            el.textContent = 'SRLeague';
        });
        document.querySelectorAll('.logo img').forEach((img) => {
            img.setAttribute('alt', 'SRLeague');
            img.src = `${root}assets/icon/srleague.png?v=2`;
        });
        document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((link) => {
            link.href = `${root}assets/icon/srleague.png?v=2`;
        });
    };

    // --- Initialize All Header-Dependent Scripts ---
    const initializeHeaderControls = () => {
        applyBrandChrome();
        renderSiteNav();
        bindMoreMenu();
        renderCrumbs();
        document.querySelectorAll('.role-switch').forEach((el) => {
            el.setAttribute('title', 'Admission prep or university courses');
        });
        initializeNavSlider();
        handleRoleSwitch();
        handleThemeToggle();
        updateCartCount();
        setActiveLink();
        handleStickyHeader();
    };

    // --- Initialize Non-Header Scripts ---
    initializeInstructionModal();
    handleScrollAnimations();

    // Ensure header-dependent controls are initialized on pages that include the
    // header inline (instead of using a placeholder). This guarantees the
    // role switch (which reads from localStorage) is applied immediately on
    // load so the student view doesn't disappear after a refresh.
    initializeHeaderControls();

    // Soft membership CTAs + live user count (non-blocking)
    const ensureScript = (src) => {
        if (document.querySelector(`script[src="${src}"]`)) return;
        const s = document.createElement('script');
        s.src = src;
        s.defer = true;
        document.body.appendChild(s);
    };
    const assetRoot = siteRoot();
    ensureScript(`${assetRoot}js/appwrite-data.js`);
    ensureScript(`${assetRoot}js/membership.js?v=session1`);
    ensureScript(`${assetRoot}js/broadcast.js`);
    ensureScript(`${assetRoot}js/seo.js`);
    ensureScript(`${assetRoot}js/mentor.js?v=emo3`);
});


