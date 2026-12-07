
const token = localStorage.getItem('token');

// If the user is not logged in, open login page
if (!token) {
    window.location.href = 'login.html';
}

// Load all projects
async function loadProjects() {
    const projectList = document.getElementById('projectList');

    try {
        const response = await fetch(`${API_URL}/projects`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Unable to load projects');
        }

        const projects = Array.isArray(data) ? data : data.projects;

        if (!Array.isArray(projects) || projects.length === 0) {
            projectList.innerHTML = '<p>No projects found. Create your first project!</p>';
            return;
        }

        projectList.innerHTML = '';

        projects.forEach(project => {
            projectList.innerHTML += `
                <div class="col-md-4 mb-3">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">
                            <h5 class="card-title">${project.name}</h5>
                            <p class="card-text">
                                ${project.description || 'No description'}
                            </p>
                            <button class="btn btn-primary btn-sm"
                                onclick="openProject(${project.id})">
                                View Project
                            </button>
                        </div>
                    </div>
                </div>
            `;
        });

    } catch (error) {
        projectList.innerHTML =
            `<p class="text-danger">${error.message}</p>`;
    }
}

// Create a new project
document.getElementById('projectForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const name = document.getElementById('projectName').value;
    const description = document.getElementById('projectDescription').value;

    try {
        const response = await fetch(`${API_URL}/projects`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ name, description })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Project creation failed');
        }

        document.getElementById('message').innerHTML =
            '<div class="alert alert-success">Project created successfully!</div>';

        this.reset();

        bootstrap.Modal.getInstance(
            document.getElementById('projectModal')
        ).hide();

        loadProjects();

    } catch (error) {
        document.getElementById('message').innerHTML =
            `<div class="alert alert-danger">${error.message}</div>`;
    }
});

// Open project
function openProject(projectId) {
    window.location.href = `project.html?id=${projectId}`;
}

// Logout
function logout() {
    localStorage.removeItem('token');
    window.location.href = 'login.html';
}

// Load projects when dashboard opens
loadProjects();
