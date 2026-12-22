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
        document.body.classList.add('role-student');
        document.body.classList.remove('role-candidate');
        try {
            localStorage.removeItem('userRole');
        } catch {
            /* ignore */
        }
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
            localStorage.setItem('comp_theme', theme);
            document.documentElement.classList.toggle('dark', theme === 'dark');
        };

        // Check for saved theme preference or default to 'light'
        const currentTheme = localStorage.getItem('theme') || localStorage.getItem('comp_theme');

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
            const dead = e.target.closest && e.target.closest('a[href="#"], a[href=""]');
            if (dead && !dead.id) e.preventDefault();
            if (e.target && (e.target.id === 'theme-toggle' || e.target.closest('#theme-toggle') || e.target.closest('[aria-label="Toggle theme"]'))) {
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
        const item = (href, label, attrs = '') => {
            const atSiteRoot = !root || root === './';
            const url = atSiteRoot ? (href === 'index.html' ? '/' : `/${href}`) : `${root}${href}`;
            return `<a href="${url}"${attrs}>${label}</a>`;
        };
        const html = `
            ${item('subjects.html', 'Courses')}
            ${item('simulators.html', 'Labs')}
            ${item('app/#/microjobs', 'Microjobs')}
            ${item('app/#/league', 'League')}
            ${item('app/#/compete', 'Compete')}
            <div class="nav-more">
                <button type="button" class="nav-more-toggle" aria-expanded="false" aria-haspopup="true">More</button>
                <div class="nav-more-panel">
                    ${item('app/#/courses', 'Learn')}
                    ${item('app/#/workshops', 'Workshops')}
                    ${item('app/#/welcome', 'My Plan')}
                    ${item('products.html', 'Tools')}
                    ${item('contributions.html', 'Contributors')}
                    ${item('donation.html', 'Support')}
                    ${item('about.html', 'About')}
                    ${item('contact.html', 'Contact')}
                    <a href="https://ewu-studentsdesk.vercel.app/" target="_blank" rel="noopener noreferrer">EWU Desk</a>
                    ${item('app/#/my-courses', 'My Courses', ' class="nav-signed-in" hidden')}
                    ${item('app/#/library', 'Library', ' class="nav-signed-in" hidden')}
                </div>
            </div>
        `;

        navs.forEach((nav) => {
            nav.setAttribute('aria-label', 'Primary');
            nav.innerHTML = html;
        });
    };

    const ensureHeaderSearch = () => {
        document.querySelectorAll('.controls').forEach((controls) => {
            if (controls.querySelector('.site-search-btn')) return;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'site-search-btn';
            button.setAttribute('aria-label', 'Search SRLeague');
            button.innerHTML = '<i class="fas fa-search" aria-hidden="true"></i><span>Search</span><kbd>Ctrl K</kbd>';
            controls.insertBefore(button, controls.firstChild);
        });
    };

    const bindSiteSearch = () => {
        if (document.body.dataset.siteSearchBound === 'true') return;
        document.body.dataset.siteSearchBound = 'true';

        const openSearch = () => {
            let overlay = document.getElementById('site-search');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.id = 'site-search';
                overlay.className = 'site-search';
                overlay.innerHTML = `
                    <div class="site-search-card" role="dialog" aria-label="Search SRLeague">
                        <input type="search" placeholder="Search notes, labs, Microjobs, League, competitions" />
                        <div class="site-search-results"></div>
                    </div>
                `;
                document.body.appendChild(overlay);
                overlay.addEventListener('click', (event) => {
                    if (event.target === overlay) overlay.classList.remove('open');
                });
                const input = overlay.querySelector('input');
                const results = overlay.querySelector('.site-search-results');
                let timer = 0;
                input.addEventListener('input', () => {
                    clearTimeout(timer);
                    const query = input.value.trim();
                    if (query.length < 2) {
                        results.innerHTML = '';
                        return;
                    }
                    timer = setTimeout(() => {
                        fetch(`/api/search?q=${encodeURIComponent(query)}`)
                            .then((res) => res.json())
                            .then((data) => {
                                const rows = data.results || [];
                                results.innerHTML = rows.length
                                    ? rows.map((item) => {
                                        const href = item.external || /\.html(?:$|\?)/.test(item.href) || item.href.startsWith('http')
                                            ? item.href
                                            : `/app/#${item.href}`;
                                        return `<a href="${escapeHtml(href)}"><span>${escapeHtml(item.title)}</span><em>${escapeHtml(item.kind === 'Gig' ? 'Microjob' : item.kind)}</em></a>`;
                                    }).join('')
                                    : '<p>No matches.</p>';
                            })
                            .catch(() => {
                                results.innerHTML = '<p>Search is unavailable right now.</p>';
                            });
                    }, 180);
                });
            }
            overlay.classList.add('open');
            overlay.querySelector('input')?.focus();
        };

        document.addEventListener('click', (event) => {
            if (event.target.closest('.site-search-btn')) openSearch();
        });
        document.addEventListener('keydown', (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                openSearch();
            }
            if (event.key === 'Escape') document.getElementById('site-search')?.classList.remove('open');
        });
    };

    const renderBottomNav = () => {
        if (document.querySelector('.site-bottom-nav')) return;
        const root = siteRoot();
        const prefix = !root || root === './' ? '/' : root;
        const nav = document.createElement('nav');
        nav.className = 'site-bottom-nav';
        nav.setAttribute('aria-label', 'Mobile');
        nav.innerHTML = `
            <a href="${prefix}subjects.html">Courses</a>
            <a href="${prefix}app/#/microjobs">Microjobs</a>
            <a href="${prefix}app/#/league">League</a>
            <a href="${prefix}app/#/compete">Compete</a>
            <a href="${prefix}app/#/dashboard">Me</a>
        `;
        document.body.appendChild(nav);
        document.body.classList.add('has-bottom-nav');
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
                event.preventDefault();
                event.stopPropagation();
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
        'about': 'About',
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
        const iconRoot = siteRoot();
        document.querySelectorAll('.logo span').forEach((el) => {
            el.classList.add('logo-mark');
            el.textContent = 'SRLeague';
        });
        document.querySelectorAll('.footer-brand h3').forEach((el) => {
            el.textContent = 'SRLeague';
        });
        document.querySelectorAll('.logo img').forEach((img) => {
            img.setAttribute('alt', 'SRLeague');
            img.src = `${iconRoot}assets/icon/srleague.png?v=2`;
        });
        document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((link) => {
            link.href = `${iconRoot}assets/icon/srleague.png?v=2`;
        });
    };

    // --- Initialize All Header-Dependent Scripts ---
    const initializeHeaderControls = () => {
        applyBrandChrome();
        renderSiteNav();
        ensureHeaderSearch();
        bindSiteSearch();
        bindMoreMenu();
        renderBottomNav();
        renderCrumbs();
        document.querySelectorAll('.role-switch').forEach((el) => el.remove());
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
    ensureScript(`${assetRoot}js/membership.js?v=dash2`);
    ensureScript(`${assetRoot}js/broadcast.js`);
    ensureScript(`${assetRoot}js/seo.js`);
    ensureScript(`${assetRoot}js/mentor.js?v=emo5`);
});


