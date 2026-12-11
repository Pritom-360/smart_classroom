document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('course-list-container');
    const subjectTitle = document.getElementById('subject-title');

    const urlParams = new URLSearchParams(window.location.search);
    const selectedSubject = urlParams.get('subject');

    if (!selectedSubject) {
        container.innerHTML =
            '<p class="error-text">No subject selected. Go back to Courses and pick one.</p>';
        return;
    }

    const newTitle = `${selectedSubject} Courses & Notes | NoteLab`;
    const newDesc = `Free ${selectedSubject} lecture notes and course materials for Bangladesh university students on SRLeague.`;

    document.title = newTitle;
    const metaDesc = document.getElementById('meta-description');
    if (metaDesc) metaDesc.setAttribute('content', newDesc);

    subjectTitle.textContent = selectedSubject + ' courses';

    const loadFromJson = () =>
        fetch('data/subjects_students.json')
            .then((r) => r.json())
            .then((data) => {
                const filteredCourses = (data.students || []).filter((c) => c.subject === selectedSubject);
                if (filteredCourses.length === 0) {
                    container.innerHTML = '<p class="info-text">No university courses in this subject yet.</p>';
                    return;
                }
                renderCourses(filteredCourses);
            });

    const loadCourses = async () => {
        try {
            if (window.NoteLabData && window.NoteLabData.fetchCoursesBundle) {
                const bundle = await window.NoteLabData.fetchCoursesBundle();
                const allCourses = bundle.students || [];
                const filteredCourses = allCourses.filter((c) => c.subject === selectedSubject);
                if (filteredCourses.length) {
                    renderCourses(filteredCourses);
                    return;
                }
            }
        } catch (err) {
            console.warn('Appwrite subject view fallback', err);
        }

        try {
            await loadFromJson();
        } catch (err) {
            console.error(err);
            container.innerHTML = '<p class="error-text">Could not load courses.</p>';
        }
    };

    loadCourses();
    window.addEventListener('roleChanged', loadCourses);

    function renderCourses(courses) {
        container.innerHTML = '';

        courses.forEach((course) => {
            const code = course.courseCode || course.code;
            const card = document.createElement('div');
            card.className = 'course-card';
            card.innerHTML = `
                <a href="course.html?id=${encodeURIComponent(code)}" class="course-link">
                    <div class="course-code">${code}</div>
                    <h3>${course.title}</h3>
                </a>
            `;
            container.appendChild(card);
        });
    }
});
