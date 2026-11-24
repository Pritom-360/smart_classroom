/**
 * Smart Classroom Tutorial System
 * Provides interactive onboarding for first-time users
 * Focuses on Candidate/Student role switcher
 */

class Tutorial {
    constructor() {
        this.currentStep = 0;
        this.hasSeenTutorial = localStorage.getItem('scl_tutorial_completed') === 'true';
        this.isMobile = window.innerWidth <= 1080;

        window.addEventListener('resize', () => {
            this.isMobile = window.innerWidth <= 1080;
        });

        this.steps = [
            {
                target: '.logo',
                title: 'Smart Classroom guide',
                text: 'This quick walkthrough covers navigation and the Candidate / Student role switcher.',
                iconClass: 'fas fa-compass',
                position: 'bottom',
                highlight: true
            },
            {
                target: this.isMobile ? '#menu-toggle' : 'nav',
                title: 'Navigation menu',
                text: this.isMobile
                    ? 'Open the menu to reach Subjects, Simulators, Products, and Competitions.'
                    : 'Use the top navigation bar to switch between Subjects, Simulators, Products, and Competitions.',
                iconClass: 'fas fa-bars',
                position: 'bottom',
                highlight: true
            },
            {
                target: this.isMobile ? '.slider-content .role-switch' : '.desktop-nav .role-switch',
                title: 'Role switcher',
                text: 'Toggle between Candidate (admission prep) and Student (university courses) to filter the entire library.',
                iconClass: 'fas fa-sliders-h',
                position: 'bottom',
                highlight: true,
                highlightText: 'Switch your role before browsing subjects',
                mobileAction: 'openMenu'
            },
            {
                target: this.isMobile ? '.slider-content #role-toggle' : '.desktop-nav #role-toggle',
                title: 'Switch modes anytime',
                text: this.isMobile
                    ? 'Tap this toggle to switch between Candidate and Student views.'
                    : 'Click this toggle to switch between Candidate and Student views.',
                iconClass: 'fas fa-exchange-alt',
                position: 'bottom',
                highlight: true,
                highlightText: 'Your selection is saved in your browser',
                mobileAction: 'keepMenuOpen'
            },
            {
                target: 'nav a[href="subjects.html"]',
                fallbackTarget: '.slider-content nav a[href="subjects.html"]',
                title: 'Subjects and courses',
                text: 'Candidates see admission prep topics; Students see undergraduate lecture notes, videos, and assignments.',
                iconClass: 'fas fa-book-open',
                position: 'bottom',
                highlight: true,
                mobileAction: 'keepMenuOpen'
            },
            {
                target: 'nav a[href="simulators.html"]',
                fallbackTarget: '.slider-content nav a[href="simulators.html"]',
                title: 'Interactive simulators',
                text: 'Run physics, chemistry, biology, and math labs directly in the browser.',
                iconClass: 'fas fa-flask-vial',
                position: 'bottom',
                highlight: true,
                mobileAction: 'keepMenuOpen'
            },
            {
                target: '#instruction-button',
                title: 'Site guide',
                text: 'Open this help button anytime for a quick reference.',
                iconClass: 'fas fa-question',
                position: 'right',
                highlight: true,
                optional: true,
                mobileAction: 'closeMenu'
            }
        ];

        this.init();
    }

    init() {
        if (this.hasSeenTutorial) return;

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.showWelcome());
        } else {
            setTimeout(() => this.showWelcome(), 500);
        }
    }

    showWelcome() {
        this.createOverlay();
        const overlay = document.getElementById('tutorial-overlay');
        if (overlay) {
            overlay.classList.add('active', 'welcome-mode');
        }

        const welcome = document.createElement('div');
        welcome.className = 'tutorial-welcome';
        welcome.innerHTML = `
            <div class="tutorial-welcome-icon">
                <i class="fas fa-graduation-cap"></i>
            </div>
            <h2>Quick tour of Smart Classroom</h2>
            <p>Smart Classroom is an open-access platform for university lecture notes, STEM simulators, and research competitions.</p>
            <p class="tutorial-welcome-meta">Takes about 30 seconds</p>
            <div class="tutorial-welcome-buttons">
                <button class="tutorial-btn tutorial-btn-skip" onclick="tutorial.skipTutorial()">
                    Skip tour
                </button>
                <button class="tutorial-btn tutorial-btn-next" onclick="tutorial.startTutorial()">
                    Start tour
                </button>
            </div>
        `;

        document.body.appendChild(welcome);
    }

    createOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'tutorial-overlay';
        overlay.id = 'tutorial-overlay';
        document.body.appendChild(overlay);
    }

    startTutorial() {
        const welcome = document.querySelector('.tutorial-welcome');
        if (welcome) welcome.remove();

        const overlay = document.getElementById('tutorial-overlay');
        if (overlay) {
            overlay.classList.remove('welcome-mode');
            overlay.classList.add('active');
        }

        this.showStep(0);
    }

    async showStep(stepIndex) {
        this.currentStep = stepIndex;
        const step = this.steps[stepIndex];

        this.clearStep();

        if (this.isMobile) {
            await this.handleMobileActions(step.mobileAction);
        }

        let target = this.findTarget(step);

        if (!target && this.isMobile && (step.mobileAction === 'openMenu' || step.mobileAction === 'keepMenuOpen')) {
            await new Promise(r => setTimeout(r, 350));
            target = this.findTarget(step);
        }

        if (!target) {
            if (stepIndex < this.steps.length - 1) {
                this.showStep(stepIndex + 1);
            } else {
                this.completeTutorial();
            }
            return;
        }

        target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });

        setTimeout(() => {
            if (step.highlight) this.createSpotlight(target);
            this.createTooltip(target, step, stepIndex);
        }, 300);
    }

    findTarget(step) {
        let targets = document.querySelectorAll(step.target);
        for (let t of targets) {
            if (t.offsetParent !== null) return t;
        }

        if (step.fallbackTarget) {
            targets = document.querySelectorAll(step.fallbackTarget);
            for (let t of targets) {
                if (t.offsetParent !== null) return t;
            }
        }
        return null;
    }

    async handleMobileActions(action) {
        const slider = document.getElementById('nav-slider');
        const overlay = document.getElementById('nav-overlay');
        const openBtn = document.getElementById('menu-toggle');
        const closeBtn = document.getElementById('close-nav-button');

        if (!slider || !openBtn) return;

        const isOpen = slider.classList.contains('open');

        if (action === 'openMenu' || action === 'keepMenuOpen') {
            if (!isOpen) {
                openBtn.click();
                await new Promise(r => setTimeout(r, 250));
            }
        } else if (action === 'closeMenu') {
            if (isOpen && closeBtn) {
                closeBtn.click();
                await new Promise(r => setTimeout(r, 250));
            } else if (isOpen && overlay) {
                overlay.click();
                await new Promise(r => setTimeout(r, 250));
            }
        }
    }

    createSpotlight(target) {
        const rect = target.getBoundingClientRect();
        const spotlight = document.createElement('div');
        spotlight.className = 'tutorial-spotlight';

        const padding = target.tagName === 'A' || target.tagName === 'BUTTON' ? 8 : 12;

        spotlight.style.top = `${rect.top + window.scrollY - padding}px`;
        spotlight.style.left = `${rect.left + window.scrollX - padding}px`;
        spotlight.style.width = `${rect.width + (padding * 2)}px`;
        spotlight.style.height = `${rect.height + (padding * 2)}px`;
        document.body.appendChild(spotlight);
    }

    createTooltip(target, step, stepIndex) {
        const tooltip = document.createElement('div');
        tooltip.className = 'tutorial-tooltip';
        tooltip.id = 'tutorial-tooltip';

        const progressDots = this.steps.filter(s => !s.optional).map((_, i) =>
            `<div class="progress-dot ${i === stepIndex ? 'active' : ''}"></div>`
        ).join('');

        tooltip.innerHTML = `
            <div class="tutorial-header">
                <div class="tutorial-icon"><i class="${step.iconClass}"></i></div>
                <h3 class="tutorial-title">${step.title}</h3>
            </div>
            <div class="tutorial-content">
                <p class="tutorial-text">${step.text}</p>
                ${step.highlightText ? `<div class="tutorial-highlight">${step.highlightText}</div>` : ''}
            </div>
            <div class="tutorial-progress">${progressDots}</div>
            <div class="tutorial-buttons">
                <button class="tutorial-btn tutorial-btn-skip" onclick="tutorial.skipTutorial()">
                    Skip
                </button>
                <div style="display: flex; gap: 8px;">
                    <button class="tutorial-btn tutorial-btn-prev"
                            onclick="tutorial.prevStep()"
                            ${stepIndex === 0 ? 'disabled' : ''}>
                        <i class="fas fa-chevron-left"></i>
                    </button>
                    <button class="tutorial-btn ${stepIndex === this.steps.length - 1 ? 'tutorial-btn-finish' : 'tutorial-btn-next'}"
                            onclick="tutorial.nextStep()">
                        ${stepIndex === this.steps.length - 1 ? 'Finish' : 'Next'}
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(tooltip);
        this.positionTooltip(tooltip, target, step.position);
    }

    positionTooltip(tooltip, target, position) {
        const rect = target.getBoundingClientRect();
        const tooltipRect = tooltip.getBoundingClientRect();
        const scrollY = window.scrollY;
        const scrollX = window.scrollX;
        const padding = 16;

        let top, left;

        if (this.isMobile) {
            if (rect.bottom > window.innerHeight - 280) {
                top = rect.top + scrollY - tooltipRect.height - padding;
            } else {
                top = rect.bottom + scrollY + padding;
            }
            left = scrollX + (window.innerWidth - tooltipRect.width) / 2;
        } else {
            switch (position) {
                case 'bottom':
                    top = rect.bottom + scrollY + padding;
                    left = rect.left + scrollX + (rect.width - tooltipRect.width) / 2;
                    break;
                case 'top':
                    top = rect.top + scrollY - tooltipRect.height - padding;
                    left = rect.left + scrollX + (rect.width - tooltipRect.width) / 2;
                    break;
                case 'left':
                    top = rect.top + scrollY + (rect.height - tooltipRect.height) / 2;
                    left = rect.left + scrollX - tooltipRect.width - padding;
                    break;
                case 'right':
                default:
                    top = rect.top + scrollY + (rect.height - tooltipRect.height) / 2;
                    left = rect.right + scrollX + padding;
                    break;
            }
        }

        const safeMargin = 12;
        const maxLeft = window.innerWidth - tooltipRect.width - safeMargin + scrollX;
        const maxTop = window.innerHeight - tooltipRect.height - safeMargin + scrollY;

        left = Math.max(safeMargin + scrollX, Math.min(left, maxLeft));
        top = Math.max(safeMargin + scrollY, Math.min(top, maxTop));

        tooltip.style.top = `${top}px`;
        tooltip.style.left = `${left}px`;
    }

    clearStep() {
        const spotlight = document.querySelector('.tutorial-spotlight');
        if (spotlight) spotlight.remove();

        const tooltip = document.getElementById('tutorial-tooltip');
        if (tooltip) tooltip.remove();
    }

    nextStep() {
        if (this.currentStep < this.steps.length - 1) {
            this.showStep(this.currentStep + 1);
        } else {
            this.completeTutorial();
        }
    }

    prevStep() {
        if (this.currentStep > 0) {
            this.showStep(this.currentStep - 1);
        }
    }

    skipTutorial() {
        this.completeTutorial();
        if (this.isMobile) this.handleMobileActions('closeMenu');
    }

    completeTutorial() {
        this.clearStep();
        if (this.isMobile) this.handleMobileActions('closeMenu');

        const overlay = document.getElementById('tutorial-overlay');
        if (overlay) {
            overlay.classList.remove('active');
            setTimeout(() => overlay.remove(), 200);
        }

        const welcome = document.querySelector('.tutorial-welcome');
        if (welcome) welcome.remove();

        localStorage.setItem('scl_tutorial_completed', 'true');
        this.showCompletionMessage();
    }

    showCompletionMessage() {
        const message = document.createElement('div');
        message.className = 'tutorial-complete-toast';
        message.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <div>
                <h3>Tour complete</h3>
                <p>You can reopen the guide anytime from the help button.</p>
            </div>
        `;

        document.body.appendChild(message);

        setTimeout(() => {
            message.remove();
        }, 2500);
    }

    static resetTutorial() {
        localStorage.removeItem('scl_tutorial_completed');
        location.reload();
    }
}

let tutorial;
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        tutorial = new Tutorial();
    });
} else {
    tutorial = new Tutorial();
}
