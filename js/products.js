// Products Page - Software Search Functionality with JSON Loading

let allSoftwareData = [];

document.addEventListener('DOMContentLoaded', function () {
    const searchInput = document.getElementById('software-search');
    const clearBtn = document.getElementById('clear-search');
    const softwareCards = document.getElementById('software-cards');
    const softwareCount = document.getElementById('software-count');
    const noResults = document.getElementById('no-results');

    // Load software data from JSON
    loadSoftwareData();

    async function loadSoftwareData() {
        try {
            if (softwareCards) {
                softwareCards.innerHTML =
                    '<div class="loading-message"><i class="fas fa-spinner fa-spin"></i> Loading software...</div>';
            }

            if (window.NoteLabData && window.NoteLabData.fetchSoftware) {
                try {
                    const fromAw = await window.NoteLabData.fetchSoftware();
                    if (fromAw && fromAw.length) {
                        allSoftwareData = fromAw;
                        renderSoftwareCards(allSoftwareData);
                        initializeSearch();
                        return;
                    }
                } catch (awErr) {
                    console.warn('Appwrite software unavailable, using JSON', awErr);
                }
            }

            const response = await fetch('data/software.json');
            if (!response.ok) throw new Error('Failed to load software data');
            const data = await response.json();
            allSoftwareData = data.software;
            renderSoftwareCards(allSoftwareData);
            initializeSearch();
        } catch (error) {
            console.error('Error loading software data:', error);
            if (softwareCards) {
                softwareCards.innerHTML = `
                    <div class="error-message">
                        <i class="fas fa-exclamation-circle"></i>
                        <p>Failed to load software data. Please refresh the page.</p>
                    </div>
                `;
            }
        }
    }

    // Render software cards from data
    function renderSoftwareCards(softwareList) {
        if (!softwareCards) return;

        softwareCards.innerHTML = '';

        softwareList.forEach((software, index) => {
            const card = createSoftwareCard(software, index);
            softwareCards.appendChild(card);
        });

        // Update count
        updateSoftwareCount(softwareList.length);

        // Add scroll animations
        addScrollAnimations();
    }

    // Create a software card element
    function createSoftwareCard(software, index) {
        const card = document.createElement('div');
        card.className = 'product-card software-item';
        card.setAttribute('data-name', software.name.toLowerCase());
        card.setAttribute('data-category', software.category.toLowerCase());
        card.setAttribute('data-description', software.keywords.toLowerCase());
        card.setAttribute('data-id', software.id);

        card.innerHTML = `
            <div class="product-icon"><i class="${software.icon}"></i></div>
            <h4>${software.name}</h4>
            <p>${software.description}</p>
            <span class="product-tag">${software.category}</span>
            ${software.downloadLink !== '#'
                ? `<a href="${software.downloadLink}" class="product-link" target="_blank">Download <i class="fas fa-download"></i></a>`
                : `<span class="product-link">Download <i class="fas fa-download"></i></span>`
            }
        `;

        return card;
    }

    // Initialize search functionality
    function initializeSearch() {
        // Search functionality
        if (searchInput) {
            searchInput.addEventListener('input', function (e) {
                const searchTerm = e.target.value.toLowerCase().trim();

                // Show/Hide clear button
                if (searchTerm.length > 0) {
                    clearBtn.style.display = 'block';
                } else {
                    clearBtn.style.display = 'none';
                }

                filterSoftware(searchTerm);
            });
        }

        // Clear search button
        if (clearBtn) {
            clearBtn.addEventListener('click', function () {
                searchInput.value = '';
                clearBtn.style.display = 'none';
                filterSoftware('');
                searchInput.focus();
            });
        }

        // Add keyboard shortcuts
        document.addEventListener('keydown', function (e) {
            // Ctrl/Cmd + K to focus search
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                if (searchInput) {
                    searchInput.focus();
                }
            }

            // Escape to clear search
            if (e.key === 'Escape' && searchInput === document.activeElement) {
                searchInput.value = '';
                clearBtn.style.display = 'none';
                filterSoftware('');
                searchInput.blur();
            }
        });
    }

    // Filter software based on search term
    function filterSoftware(searchTerm) {
        const softwareItems = document.querySelectorAll('.software-item');
        let visibleCount = 0;

        softwareItems.forEach(item => {
            const name = item.getAttribute('data-name').toLowerCase();
            const category = item.getAttribute('data-category').toLowerCase();
            const description = item.getAttribute('data-description').toLowerCase();

            // Search in name, category, and description
            const matches = name.includes(searchTerm) ||
                category.includes(searchTerm) ||
                description.includes(searchTerm);

            if (matches) {
                item.classList.remove('hidden');
                item.style.display = '';
                visibleCount++;
            } else {
                item.classList.add('hidden');
                item.style.display = 'none';
            }
        });

        // Update count and show/hide no results message
        updateSoftwareCount(visibleCount);

        if (visibleCount === 0 && searchTerm.length > 0) {
            noResults.style.display = 'block';
        } else {
            noResults.style.display = 'none';
        }
    }

    // Update software count display
    function updateSoftwareCount(count) {
        if (!softwareCount) return;

        if (searchInput && searchInput.value.trim().length > 0) {
            softwareCount.textContent = `${count} matching ${count === 1 ? 'package' : 'packages'}`;
        } else {
            softwareCount.textContent = `${count} ${count === 1 ? 'package' : 'packages'} available`;
        }
    }

    // Add scroll animations to software cards
    function addScrollAnimations() {
        const softwareItems = document.querySelectorAll('.software-item');

        const observerOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -30px 0px'
        };

        const observer = new IntersectionObserver(function (entries) {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }
            });
        }, observerOptions);

        softwareItems.forEach((item, index) => {
            const delay = Math.min(index, 5) * 45;
            item.style.opacity = '0';
            item.style.transform = 'translateY(8px)';
            item.style.transition = `opacity 300ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, transform 300ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`;
            observer.observe(item);
        });
    }
});
