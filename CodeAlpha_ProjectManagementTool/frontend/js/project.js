
// ======================================
// PROJECT MANAGEMENT TOOL
// PROJECT DETAILS, TASKS AND COMMENTS
// ======================================

const token = localStorage.getItem('token');

const params = new URLSearchParams(window.location.search);
const projectId = params.get('id');

if (!token) {
    window.location.href = 'login.html';
}

if (!projectId || !/^\d+$/.test(projectId)) {
    alert('Invalid project ID');
    window.location.href = 'index.html';
}

// ======================================
// HELPER FUNCTIONS
// ======================================

function safeText(value) {
    const div = document.createElement('div');
    div.textContent = value ?? '';
    return div.innerHTML;
}

function showMessage(message, type = 'success') {
    document.getElementById('message').innerHTML = `
        <div class="alert alert-${type}">
            ${safeText(message)}
        </div>
    `;
}

// ======================================
// LOAD PROJECT DETAILS
// ======================================

async function loadProject() {
    try {
        const response = await fetch(
            `${API_URL}/projects/${projectId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Could not load project');
        }

        const project = data.project;

        document.getElementById('projectName').textContent =
            project.name;

        document.getElementById('projectDescription').textContent =
            project.description || 'No project description';

    } catch (error) {
        showMessage(error.message, 'danger');
    }
}

// ======================================
// LOAD PROJECT TASKS
// ======================================

async function loadTasks() {
    const taskList = document.getElementById('taskList');

    taskList.innerHTML = '<p>Loading tasks...</p>';

    try {
        const response = await fetch(
            `${API_URL}/tasks/project/${projectId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Could not load tasks');
        }

        const tasks = data.tasks || [];

        if (tasks.length === 0) {
            taskList.innerHTML = `
                <div class="col-12">
                    <div class="alert alert-info">
                        No tasks available. Create your first task!
                    </div>
                </div>
            `;
            return;
        }

        taskList.innerHTML = '';

        tasks.forEach(task => {

            const statusOptions = [
                'pending',
                'in_progress',
                'completed'
            ];

            const options = statusOptions.map(status => `
                <option value="${status}"
                    ${task.status === status ? 'selected' : ''}>
                    ${status.replace('_', ' ')}
                </option>
            `).join('');

            taskList.innerHTML += `
                <div class="col-md-6 col-lg-4 mb-3">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">

                            <h5 class="card-title">
                                ${safeText(task.title)}
                            </h5>

                            <p class="text-muted">
                                ${safeText(task.description || 'No description')}
                            </p>

                            <p>
                                <strong>Assigned:</strong>
                                ${safeText(task.assigned_user_name || 'Not assigned')}
                            </p>

                            <p>
                                <strong>Priority:</strong>
                                ${safeText(task.priority)}
                            </p>

                            <p>
                                <strong>Due date:</strong>
                                ${safeText(
                                    task.due_date
                                    ? task.due_date.substring(0, 10)
                                    : 'Not set'
                                )}
                            </p>

                            <label class="form-label">
                                Task Status
                            </label>

                            <select class="form-select mb-3"
                                onchange="updateTaskStatus(${Number(task.id)}, this.value)">
                                ${options}
                            </select>

                            <button class="btn btn-outline-primary btn-sm me-2 mb-2"
                                onclick="openComments(${Number(task.id)})">
                                Comments
                            </button>

                            <button class="btn btn-danger btn-sm mb-2"
                                onclick="deleteTask(${Number(task.id)})">
                                Delete Task
                            </button>

                        </div>
                    </div>
                </div>
            `;
        });

    } catch (error) {
        taskList.innerHTML = `
            <div class="col-12">
                <div class="alert alert-danger">
                    ${safeText(error.message)}
                </div>
            </div>
        `;
    }
}

// ======================================
// CREATE NEW TASK
// ======================================

document.getElementById('taskForm').addEventListener(
    'submit',
    async function(e) {

        e.preventDefault();

        const title = document.getElementById('taskTitle').value.trim();
        const description = document.getElementById('taskDescription').value;
        const assignedValue = document.getElementById('assignedTo').value;
        const priority = document.getElementById('taskPriority').value;
        const due_date = document.getElementById('dueDate').value;

        const assigned_to = assignedValue
            ? Number(assignedValue)
            : null;

        try {
            const response = await fetch(`${API_URL}/tasks`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    project_id: Number(projectId),
                    title,
                    description,
                    assigned_to,
                    priority,
                    due_date: due_date || null
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Task creation failed');
            }

            this.reset();

            const modalElement = document.getElementById('taskModal');

            bootstrap.Modal.getInstance(modalElement)?.hide();

            showMessage('Task created successfully!');

            await loadTasks();

        } catch (error) {
            showMessage(error.message, 'danger');
        }
    }
);

// ======================================
// UPDATE TASK STATUS
// ======================================

async function updateTaskStatus(taskId, status) {

    try {
        const response = await fetch(
            `${API_URL}/tasks/${taskId}`,
            {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ status })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Task update failed');
        }

        showMessage('Task status updated successfully!');

    } catch (error) {
        showMessage(error.message, 'danger');
        await loadTasks();
    }
}

// ======================================
// DELETE TASK
// ======================================

async function deleteTask(taskId) {

    if (!confirm('Are you sure you want to delete this task?')) {
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/tasks/${taskId}`,
            {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Task deletion failed');
        }

        showMessage('Task deleted successfully!');

        await loadTasks();

    } catch (error) {
        showMessage(error.message, 'danger');
    }
}

// ======================================
// TASK COMMENTS
// ======================================

let selectedTaskId = null;

// Open comments modal

async function openComments(taskId) {

    selectedTaskId = taskId;

    document.getElementById('commentsList').innerHTML =
        '<p>Loading comments...</p>';

    document.getElementById('commentInput').value = '';

    document.getElementById('commentMessage').innerHTML = '';

    const modal = bootstrap.Modal.getOrCreateInstance(
        document.getElementById('commentsModal')
    );

    modal.show();

    await loadComments(taskId);
}

// Load comments

async function loadComments(taskId) {

    try {
        const response = await fetch(
            `${API_URL}/comments/task/${taskId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Could not load comments');
        }

        const comments = data.comments || [];

        const commentsList = document.getElementById('commentsList');

        if (comments.length === 0) {
            commentsList.innerHTML =
                '<p class="text-muted">No comments yet.</p>';
            return;
        }

        commentsList.innerHTML = comments.map(comment => `
            <div class="border rounded p-3 mb-2">

                <strong>
                    ${safeText(comment.user_name || 'User')}
                </strong>

                <p class="mb-1">
                    ${safeText(comment.comment)}
                </p>

                <small class="text-muted">
                    ${safeText(comment.created_at || '')}
                </small>

            </div>
        `).join('');

    } catch (error) {

        document.getElementById('commentsList').innerHTML = `
            <div class="alert alert-danger">
                ${safeText(error.message)}
            </div>
        `;
    }
}

// Add comment

document.getElementById('commentForm').addEventListener(
    'submit',
    async function(e) {

        e.preventDefault();

        const comment = document.getElementById('commentInput').value.trim();

        if (!comment || !selectedTaskId) {
            return;
        }

        try {
            const response = await fetch(`${API_URL}/comments`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    task_id: selectedTaskId,
                    comment: comment
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Could not add comment');
            }

            document.getElementById('commentInput').value = '';

            document.getElementById('commentMessage').innerHTML =
                '<div class="text-success">Comment added successfully!</div>';

            await loadComments(selectedTaskId);

        } catch (error) {

            document.getElementById('commentMessage').innerHTML = `
                <div class="text-danger">
                    ${safeText(error.message)}
                </div>
            `;
        }
    }
);

// ======================================
// LOGOUT
// ======================================

function logout() {

    localStorage.removeItem('token');

    window.location.href = 'login.html';
}

// ======================================
// INITIAL PAGE LOADING
// ======================================

loadProject();
loadTasks();
