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
            if (p === '/index.html') p = '/';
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

    // --- Initialize All Header-Dependent Scripts ---
    const initializeHeaderControls = () => {
        initializeNavSlider();
        handleRoleSwitch();
        handleThemeToggle();
        updateCartCount();
        setActiveLink();
        handleStickyHeader(); // Add this
    };

    // --- Initialize Non-Header Scripts ---
    initializeInstructionModal();
    handleScrollAnimations();

    // Ensure header-dependent controls are initialized on pages that include the
    // header inline (instead of using a placeholder). This guarantees the
    // role switch (which reads from localStorage) is applied immediately on
    // load so the student view doesn't disappear after a refresh.
    initializeHeaderControls();
});


