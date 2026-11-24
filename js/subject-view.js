document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('course-list-container');
    const subjectTitle = document.getElementById('subject-title');

    const urlParams = new URLSearchParams(window.location.search);
    const selectedSubject = urlParams.get('subject');

    if (!selectedSubject) {
        container.innerHTML = '<p class="error-text">No subject selected. Return to the subjects page.</p>';
        return;
    }

    const newTitle = `${selectedSubject} Study Materials & Courses - Smart Classroom`;
    const newDesc = `Access the best study materials, lecture notes, and video tutorials for ${selectedSubject}. Free resources for university students and candidates.`;

    document.title = newTitle;
    const metaDesc = document.getElementById('meta-description');
    if (metaDesc) metaDesc.setAttribute('content', newDesc);

    subjectTitle.textContent = selectedSubject + ' courses';

    const userRole = localStorage.getItem('userRole') || 'candidate';
    const dataUrl = (userRole === 'student') ? 'data/subjects_students.json' : 'data/subjects_candidates.json';

    fetch(dataUrl)
        .then(r => r.json())
        .then(data => {
            const allCourses = (userRole === 'student') ? data.students : data.candidates;
            const filteredCourses = allCourses.filter(c => c.subject === selectedSubject);

            if (filteredCourses.length === 0) {
                container.innerHTML = '<p class="info-text">No courses found for this subject under your current role.</p>';
                return;
            }

            renderCourses(filteredCourses);
        })
        .catch(err => {
            console.error(err);
            container.innerHTML = '<p class="error-text">Error loading courses.</p>';
        });

    function renderCourses(courses) {
        container.innerHTML = '';

        courses.forEach(course => {
            const card = document.createElement('div');
            card.className = 'course-card';
            const code = course.code || course.courseCode;
            const materialCount = course.materials ? course.materials.length : 0;
            card.innerHTML = `
                <h4>
                    <a href="course.html?id=${code}" class="course-link">
                        <span class="course-id">${code}</span>
                        <span class="course-title-text">${course.title}</span>
                        <i class="fas fa-arrow-right"></i>
                    </a>
                </h4>
                <p style="margin: 8px 0 0; font-size: 14px; color: var(--text-secondary); line-height: 20px;">
                    ${course.longDescription ? course.longDescription.substring(0, 120) + '...' : `${materialCount} study ${materialCount === 1 ? 'resource' : 'resources'} available`}
                </p>
            `;
            container.appendChild(card);
        });
    }
});
