document.addEventListener('DOMContentLoaded', () => {
    const courseDetails = document.getElementById('course-details');
    const materialsContainer = document.getElementById('materials-container');
    const breadcrumbCurrent = document.getElementById('breadcrumb-current');

    const urlParams = new URLSearchParams(window.location.search);
    const courseId = urlParams.get('id');

    if (!courseId) {
        courseDetails.innerHTML =
            '<p class="error-text">No course selected. Go back to Courses and pick one.</p>';
        return;
    }

    const findCourse = (list) =>
        (list || []).find((c) => c.courseCode === courseId || c.code === courseId);

    const loadFromJson = () => {
        const userRole = localStorage.getItem('userRole') || 'candidate';
        const dataUrl =
            userRole === 'student' ? 'data/subjects_students.json' : 'data/subjects_candidates.json';
        const otherUrl =
            userRole === 'student' ? 'data/subjects_candidates.json' : 'data/subjects_students.json';
        const otherLabel = userRole === 'student' ? 'Admission' : 'University';

        return fetch(dataUrl)
            .then((response) => response.json())
            .then((data) => {
                const courses = userRole === 'student' ? data.students : data.candidates;
                const course = findCourse(courses);

                if (course) {
                    renderCourse(course);
                    return;
                }

                return fetch(otherUrl)
                    .then((response) => response.json())
                    .then((otherData) => {
                        const otherCourses =
                            userRole === 'student' ? otherData.candidates : otherData.students;
                        if (findCourse(otherCourses)) {
                            courseDetails.innerHTML = `<p class="info-text">This course is in the ${otherLabel} view. Switch Candidate / Student in the header.</p>`;
                            materialsContainer.innerHTML = '';
                            return;
                        }
                        courseDetails.innerHTML = `<p class="error-text">Course ${courseId} was not found.</p>`;
                        materialsContainer.innerHTML = '';
                    });
            });
    };

    const loadCourse = async () => {
        try {
            if (window.NoteLabData && window.NoteLabData.fetchCourseByCode) {
                const course = await window.NoteLabData.fetchCourseByCode(courseId);
                if (course) {
                    const userRole = localStorage.getItem('userRole') || 'candidate';
                    if (course.role && course.role !== userRole) {
                        const otherLabel = userRole === 'student' ? 'Admission' : 'University';
                        courseDetails.innerHTML = `<p class="info-text">This course is in the ${otherLabel} view. Switch Candidate / Student in the header.</p>`;
                        materialsContainer.innerHTML = '';
                        return;
                    }
                    renderCourse(course);
                    return;
                }
            }
        } catch (err) {
            console.warn('Appwrite course load failed, using JSON', err);
        }

        try {
            await loadFromJson();
        } catch (error) {
            console.error('Error fetching course data:', error);
            courseDetails.innerHTML =
                '<p class="error-text">Unable to load this course. Try again later.</p>';
        }
    };

    loadCourse();
    window.addEventListener('roleChanged', loadCourse);

    function sandboxUrl(material) {
        if (material.id) {
            return `/app/#/viewer?material=${encodeURIComponent(material.id)}`;
        }
        if (material.url) {
            return `download-buffer.html?url=${encodeURIComponent(material.url)}`;
        }
        return '#';
    }

    function renderCourse(course) {
        const courseCode = course.courseCode || course.code;
        const pageTitle = `${courseCode} Notes & Study Materials | NoteLab`;
        const pageDesc = `Free ${courseCode} lecture notes and study materials for ${course.title}. Notes, PDFs, and videos on NoteLab for Bangladesh students.`;

        document.title = pageTitle;
        const metaDesc = document.getElementById('meta-description');
        if (metaDesc) metaDesc.setAttribute('content', pageDesc);

        breadcrumbCurrent.textContent = course.title;

        courseDetails.innerHTML = `
            <div class="course-header">
                <span class="course-code-badge">${courseCode}</span>
                <h1 class="course-title">${course.title}</h1>
                <div class="course-long-description">
                    ${
                        course.longDescription ||
                        'Covers essential topics for ' +
                            course.subject +
                            '. Open the notes, textbooks, and video series below.'
                    }
                </div>
                <p class="course-contrib-link"><a href="/app/#/contribute">Contribute a resource</a></p>
            </div>
        `;

        if (!course.materials || course.materials.length === 0) {
            materialsContainer.innerHTML =
                '<p class="info-text">No materials available for this course yet.</p>';
            return;
        }

        let materialsHTML = '<ul class="material-list">';
        course.materials.forEach((material) => {
            let icon = 'fas fa-file';
            let label = material.title || 'Resource';

            if (material.type === 'youtube' || material.type === 'youtube_playlist')
                icon = 'fab fa-youtube';
            else if (material.type === 'pdf') icon = 'fas fa-file-pdf';
            else if (material.type === 'link') icon = 'fas fa-external-link-alt';
            else if (material.type === 'text') icon = 'fas fa-info-circle';
            else if (material.type === 'drive') icon = 'fab fa-google-drive';

            if (material.type === 'youtube' || material.type === 'youtube_playlist') {
                const pid = material.youtubePlaylistId || material.youtubeId || '';
                let videoIdForThumb = '';
                if (pid.includes('&list=')) videoIdForThumb = pid.split('&list=')[0];
                else if (pid.includes('?list=')) videoIdForThumb = pid.split('?list=')[0];
                else if (pid.length === 11) videoIdForThumb = pid;

                const isComingSoon = !pid || pid.trim() === '';

                if (isComingSoon) {
                    materialsHTML += `
                        <li class="video-item">
                            <div class="youtube-thumbnail coming-soon">
                                <div class="thumbnail-placeholder">
                                    <div class="coming-soon-badge"><i class="fas fa-clock"></i> Coming soon</div>
                                    <p class="course-title-elegant">${course.title}</p>
                                </div>
                            </div>
                            <span class="material-title">${label}</span>
                        </li>`;
                } else if (material.id) {
                    materialsHTML += `
                        <li class="video-item">
                            <a href="${sandboxUrl(material)}" class="youtube-thumbnail-link">
                                <div class="youtube-thumbnail">
                                    <img src="https://img.youtube.com/vi/${videoIdForThumb}/maxresdefault.jpg"
                                         onerror="this.src='https://img.youtube.com/vi/${videoIdForThumb}/mqdefault.jpg'" alt="${label}">
                                    <div class="play-overlay">
                                        <div class="play-button"><i class="fas fa-play"></i></div>
                                        <p class="click-text">Open in sandbox</p>
                                    </div>
                                </div>
                            </a>
                            <span class="material-title">${label}</span>
                        </li>`;
                } else {
                    materialsHTML += `
                        <li class="video-item">
                            <div class="youtube-thumbnail" data-playlist-id="${pid}">
                                <img src="https://img.youtube.com/vi/${videoIdForThumb}/maxresdefault.jpg"
                                     onerror="this.src='https://img.youtube.com/vi/${videoIdForThumb}/mqdefault.jpg'" alt="${label}">
                                <div class="play-overlay">
                                    <div class="play-button"><i class="fas fa-play"></i></div>
                                    <p class="click-text">Play series</p>
                                </div>
                            </div>
                            <span class="material-title">${label}</span>
                        </li>`;
                }
            } else {
                const url = sandboxUrl(material);

                materialsHTML += `
                    <li>
                        <a href="${url}">
                            <i class="${icon}"></i>
                            <span>${label}</span>
                        </a>
                    </li>`;
            }
        });
        materialsHTML += '</ul>';
        materialsContainer.innerHTML = materialsHTML;

        initVideoPlayers();
    }

    function initVideoPlayers() {
        const thumbnails = document.querySelectorAll(
            '.youtube-thumbnail:not(.coming-soon)[data-playlist-id]'
        );
        thumbnails.forEach((thumb) => {
            thumb.addEventListener('click', () => {
                const playlistId = thumb.dataset.playlistId;
                const iframe = document.createElement('iframe');
                iframe.width = '100%';
                iframe.height = '100%';
                iframe.src = `https://www.youtube.com/embed/videoseries?list=${playlistId}&autoplay=1`;
                iframe.title = 'YouTube video player';
                iframe.frameBorder = '0';
                iframe.allow =
                    'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
                iframe.allowFullscreen = true;

                thumb.innerHTML = '';
                thumb.appendChild(iframe);
                thumb.classList.add('playing');
            });
        });
    }
});
