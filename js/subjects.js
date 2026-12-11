document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('subjects-container');
    const searchInput = document.getElementById('subject-search');
    let allSubjectsData = [];

    const createYouTubePlayer = (element, playlistId) => {
        const iframe = document.createElement('iframe');
        iframe.width = '560';
        iframe.height = '315';
        iframe.src = `https://www.youtube.com/embed/videoseries?list=${playlistId}`;
        iframe.title = 'YouTube video player';
        iframe.frameborder = '0';
        iframe.allow =
            'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        iframe.allowfullscreen = true;
        element.parentNode.replaceChild(iframe, element);
    };

    const initializeInstructionModal = () => {
        const modal = document.getElementById('instruction-modal');
        const btn = document.getElementById('instruction-button');
        const span = document.getElementsByClassName('close-button')[0];

        if (!modal || !btn || !span) return;

        btn.onclick = function () {
            modal.classList.add('show');
        };

        span.onclick = function () {
            modal.classList.remove('show');
        };

        window.onclick = function (event) {
            if (event.target == modal) {
                modal.classList.remove('show');
            }
        };
    };

    initializeInstructionModal();

    const buildStructure = (roleCourses) => {
        const grouped = {};

        roleCourses.forEach((roleCourse) => {
            const subjectName = roleCourse.subject || 'Other Subjects';
            const title = roleCourse.title || roleCourse.courseCode;

            if (!grouped[subjectName]) {
                grouped[subjectName] = { name: subjectName, courses: [] };
            }

            grouped[subjectName].courses.push({
                code: roleCourse.courseCode,
                title: title,
                materials: roleCourse.materials || [],
            });
        });

        return Object.values(grouped);
    };

    const renderSearchResults = (subjects, searchTerm) => {
        const matches = [];
        subjects.forEach((subject) => {
            subject.courses.forEach((course) => {
                const hit =
                    subject.name.toLowerCase().includes(searchTerm) ||
                    course.title.toLowerCase().includes(searchTerm) ||
                    String(course.code).toLowerCase().includes(searchTerm);
                if (hit) matches.push({ subject: subject.name, ...course });
            });
        });

        if (!matches.length) {
            container.innerHTML =
                '<p class="info-text">No courses match that search. Try a code like CSE103, or switch Candidate / Student in the header.</p>';
            return;
        }

        container.innerHTML = '';
        matches.forEach((course) => {
            const card = document.createElement('div');
            card.className = 'subject-picker-card';
            card.innerHTML = `
                <a href="course.html?id=${encodeURIComponent(course.code)}" class="subject-link">
                    <div class="subject-icon">
                        <i class="fas fa-book-open"></i>
                    </div>
                    <div class="subject-info">
                        <h3>${course.code}: ${course.title}</h3>
                        <p>${course.subject}</p>
                    </div>
                    <i class="fas fa-chevron-right"></i>
                </a>
            `;
            container.appendChild(card);
        });
    };

    const renderNormalizedSubjects = (data) => {
        if (!data || data.length === 0) {
            container.innerHTML = '<p class="info-text">No courses available for your selected role.</p>';
            return;
        }
        container.innerHTML = '';

        data.forEach((item) => {
            const count = item.courses ? item.courses.length : 0;
            const subjectCard = document.createElement('div');
            subjectCard.className = 'subject-picker-card';
            subjectCard.innerHTML = `
                <a href="subject-view.html?subject=${encodeURIComponent(item.name)}" class="subject-link">
                    <div class="subject-icon">
                        <i class="fas fa-folder-open"></i>
                    </div>
                    <div class="subject-info">
                        <h3>${item.name}</h3>
                        <p>${count} ${count === 1 ? 'course' : 'courses'}</p>
                    </div>
                    <i class="fas fa-chevron-right"></i>
                </a>
            `;
            container.appendChild(subjectCard);
        });
    };

    const bindEvents = () => {
        document.querySelectorAll('.youtube-thumbnail').forEach((thumb) => {
            if (!thumb.classList.contains('coming-soon')) {
                thumb.addEventListener('click', () =>
                    createYouTubePlayer(thumb, thumb.dataset.playlistId)
                );
            }
        });
    };

    const renderCurrentRole = () => {
        const userRole = localStorage.getItem('userRole') || 'candidate';
        const dataToRender =
            userRole === 'student' ? allSubjectsData.student : allSubjectsData.candidate;
        const searchTerm = (searchInput.value || '').toLowerCase().trim();

        if (!dataToRender) return;

        if (!searchTerm) {
            renderNormalizedSubjects(dataToRender);
            return;
        }

        renderSearchResults(dataToRender, searchTerm);
    };

    const applyBundle = (studentCourses, candidateCourses) => {
        allSubjectsData = {
            student: buildStructure(studentCourses),
            candidate: buildStructure(candidateCourses),
        };

        window.renderFinal = (data) => {
            renderNormalizedSubjects(data);
            bindEvents();
        };
        window.renderSearch = renderSearchResults;
        window.allDataFinal = allSubjectsData;

        renderCurrentRole();
        window.addEventListener('roleChanged', renderCurrentRole);
    };

    const loadFromJson = () =>
        Promise.all([
            fetch('data/subjects_students.json')
                .then((r) => r.json())
                .catch(() => ({ students: [] })),
            fetch('data/subjects_candidates.json')
                .then((r) => r.json())
                .catch(() => ({ candidates: [] })),
        ]).then(([studentsData, candidatesData]) => {
            applyBundle(studentsData.students || [], candidatesData.candidates || []);
        });

    const load = async () => {
        try {
            if (window.NoteLabData && window.NoteLabData.fetchCoursesBundle) {
                const bundle = await window.NoteLabData.fetchCoursesBundle();
                if ((bundle.students || []).length || (bundle.candidates || []).length) {
                    applyBundle(bundle.students || [], bundle.candidates || []);
                    return;
                }
            }
        } catch (err) {
            console.warn('Appwrite courses unavailable, using JSON fallback', err);
        }
        try {
            await loadFromJson();
        } catch (error) {
            container.innerHTML = '<p class="error-text">Error loading subjects data.</p>';
            console.error(error);
        }
    };

    load();

    const params = new URLSearchParams(window.location.search);
    const initialSearch = params.get('search');
    if (initialSearch) searchInput.value = initialSearch;

    const syncSearchUrl = () => {
        const next = new URLSearchParams(window.location.search);
        const value = searchInput.value.trim();
        if (value) next.set('search', value);
        else next.delete('search');
        const query = next.toString();
        const path = query ? `${window.location.pathname}?${query}` : window.location.pathname;
        window.history.replaceState(null, '', path);
    };

    searchInput.addEventListener('input', () => {
        syncSearchUrl();
        if (typeof window.renderFinal === 'function' && window.allDataFinal) {
            const userRole = localStorage.getItem('userRole') || 'candidate';
            const currentData =
                userRole === 'student' ? window.allDataFinal.student : window.allDataFinal.candidate;
            const searchTerm = searchInput.value.toLowerCase().trim();
            if (!currentData) return;
            if (!searchTerm) {
                window.renderFinal(currentData);
                return;
            }
            window.renderSearch(currentData, searchTerm);
        }
    });
});
