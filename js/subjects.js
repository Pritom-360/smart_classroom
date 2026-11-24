document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('subjects-container');
    const searchInput = document.getElementById('subject-search');
    let allSubjectsData = [];

    const createYouTubePlayer = (element, playlistId) => {
        const iframe = document.createElement('iframe');
        iframe.width = "560";
        iframe.height = "315";
        iframe.src = `https://www.youtube.com/embed/videoseries?list=${playlistId}`;
        iframe.title = "YouTube video player";
        iframe.frameborder = "0";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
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
        }

        span.onclick = function () {
            modal.classList.remove('show');
        }

        window.onclick = function (event) {
            if (event.target == modal) {
                modal.classList.remove('show');
            }
        }
    };

    initializeInstructionModal();

    Promise.all([
        fetch('data/subjects.json').then(r => r.json()),
        fetch('data/subjects_students.json').then(r => r.json()).catch(() => ({ students: [] })),
        fetch('data/subjects_candidates.json').then(r => r.json()).catch(() => ({ candidates: [] })),
    ])
        .then(([_subjectsData, studentsData, candidatesData]) => {

            const studentCourses = studentsData.students || [];
            const candidateCourses = candidatesData.candidates || [];

            const buildStructure = (roleCourses) => {
                const grouped = {};

                roleCourses.forEach(roleCourse => {
                    const subjectName = roleCourse.subject || 'Other Subjects';
                    const title = roleCourse.title || roleCourse.courseCode;

                    if (!grouped[subjectName]) {
                        grouped[subjectName] = { name: subjectName, courses: [] };
                    }

                    grouped[subjectName].courses.push({
                        code: roleCourse.courseCode,
                        title: title,
                        materials: roleCourse.materials || []
                    });
                });

                return Object.values(grouped);
            };

            const studentStructure = buildStructure(studentCourses);
            const candidateStructure = buildStructure(candidateCourses);

            allSubjectsData = {
                student: studentStructure,
                candidate: candidateStructure
            };

            const renderCurrentRole = () => {
                const userRole = localStorage.getItem('userRole') || 'candidate';
                const dataToRender = (userRole === 'student') ? allSubjectsData.student : allSubjectsData.candidate;
                renderNormalizedSubjects(dataToRender);
            };

            const renderNormalizedSubjects = (data) => {
                if (!data || data.length === 0) {
                    container.innerHTML = '<p class="info-text">No courses available for your selected role.</p>';
                    return;
                }
                container.innerHTML = '';

                data.forEach(item => {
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
                document.querySelectorAll('.youtube-thumbnail').forEach(thumb => {
                    if (!thumb.classList.contains('coming-soon')) {
                        thumb.addEventListener('click', () => createYouTubePlayer(thumb, thumb.dataset.playlistId));
                    }
                });
            };

            window.renderFinal = (data) => {
                renderNormalizedSubjects(data);
                bindEvents();
            };
            window.allDataFinal = allSubjectsData;

            renderCurrentRole();
            window.addEventListener('roleChanged', renderCurrentRole);
        })
        .catch(error => {
            container.innerHTML = '<p class="error-text">Error loading subjects data.</p>';
            console.error(error);
        });

    searchInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase().trim();
        const userRole = localStorage.getItem('userRole') || 'candidate';
        const currentData = (userRole === 'student') ? allSubjectsData.student : allSubjectsData.candidate;

        if (!currentData) return;

        if (!searchTerm) {
            window.renderFinal(currentData);
            return;
        }

        const filteredData = currentData.map(subject => {
            const subjectMatch = subject.name.toLowerCase().includes(searchTerm);
            if (subjectMatch) {
                return subject;
            }

            const filteredCourses = subject.courses.filter(course =>
                (course.title.toLowerCase().includes(searchTerm)) ||
                (course.code.toLowerCase().includes(searchTerm))
            );

            if (filteredCourses.length > 0) {
                return { ...subject, courses: filteredCourses };
            }
            return null;
        }).filter(s => s !== null);

        window.renderFinal(filteredData);
    });
});
