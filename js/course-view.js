document.addEventListener('DOMContentLoaded', () => {
    const courseDetails = document.getElementById('course-details');
    const materialsContainer = document.getElementById('materials-container');
    const breadcrumbCurrent = document.getElementById('breadcrumb-current');

    const urlParams = new URLSearchParams(window.location.search);
    const courseId = urlParams.get('id');

    if (!courseId) {
        courseDetails.innerHTML = '<p class="error-text">No course ID provided. Select a course from the subjects page.</p>';
        return;
    }

    const userRole = localStorage.getItem('userRole') || 'candidate';
    const dataUrl = (userRole === 'student') ? 'data/subjects_students.json' : 'data/subjects_candidates.json';

    fetch(dataUrl)
        .then(response => response.json())
        .then(data => {
            const courses = (userRole === 'student') ? data.students : data.candidates;
            const course = courses.find(c => (c.courseCode === courseId || c.code === courseId));

            if (!course) {
                courseDetails.innerHTML = `<p class="error-text">Course ${courseId} not found for your current role (${userRole}).</p>`;
                return;
            }

            renderCourse(course);
        })
        .catch(error => {
            console.error('Error fetching course data:', error);
            courseDetails.innerHTML = '<p class="error-text">Unable to load course data. Try again later.</p>';
        });

    function renderCourse(course) {
        const courseCode = course.courseCode || course.code;
        const pageTitle = `${courseCode} Study Materials & Notes - Smart Classroom`;
        const pageDesc = `Detailed study materials for ${courseCode}: ${course.title}. Includes lecture notes, PDFs, and video tutorials.`;

        document.title = pageTitle;
        const metaDesc = document.getElementById('meta-description');
        if (metaDesc) metaDesc.setAttribute('content', pageDesc);

        breadcrumbCurrent.textContent = course.title;

        courseDetails.innerHTML = `
            <div class="course-header">
                <span class="course-code-badge">${courseCode}</span>
                <h1 class="course-title">${course.title}</h1>
                <div class="course-long-description">
                    ${course.longDescription || "Covers essential topics for " + course.subject + ". Open the notes, textbooks, and video series below."}
                </div>
            </div>
        `;

        if (!course.materials || course.materials.length === 0) {
            materialsContainer.innerHTML = '<p class="info-text">No materials available for this course yet.</p>';
            return;
        }

        let materialsHTML = '<ul class="material-list">';
        course.materials.forEach(material => {
            let icon = 'fas fa-file';
            let label = material.title || 'Resource';

            if (material.type === 'youtube' || material.type === 'youtube_playlist') icon = 'fab fa-youtube';
            else if (material.type === 'pdf') icon = 'fas fa-file-pdf';
            else if (material.type === 'link') icon = 'fas fa-external-link-alt';
            else if (material.type === 'text') icon = 'fas fa-info-circle';

            if (material.type === 'youtube' || material.type === 'youtube_playlist') {
                const pid = material.youtubePlaylistId || '';
                let videoIdForThumb = '';
                if (pid.includes('&list=')) videoIdForThumb = pid.split('&list=')[0];
                else if (pid.includes('?list=')) videoIdForThumb = pid.split('?list=')[0];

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
                let url = material.url || '#';
                if (url !== '#') {
                    url = `download-buffer.html?url=${encodeURIComponent(url)}`;
                }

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
        const thumbnails = document.querySelectorAll('.youtube-thumbnail:not(.coming-soon)');
        thumbnails.forEach(thumb => {
            thumb.addEventListener('click', () => {
                const playlistId = thumb.dataset.playlistId;
                const iframe = document.createElement('iframe');
                iframe.width = "100%";
                iframe.height = "100%";
                iframe.src = `https://www.youtube.com/embed/videoseries?list=${playlistId}&autoplay=1`;
                iframe.title = "YouTube video player";
                iframe.frameBorder = "0";
                iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
                iframe.allowFullscreen = true;

                thumb.innerHTML = '';
                thumb.appendChild(iframe);
                thumb.classList.add('playing');
            });
        });
    }
});
