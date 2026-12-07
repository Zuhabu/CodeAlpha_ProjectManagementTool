const db = require('../config/db');

// Check whether a user belongs to a project
function isProjectMember(projectId, userId, callback) {
    const sql = `
        SELECT id
        FROM project_members
        WHERE project_id = ? AND user_id = ?
    `;

    db.query(sql, [projectId, userId], (err, results) => {
        if (err) return callback(err, false);
        callback(null, results.length > 0);
    });
}

// Check whether an assigned user belongs to the project
function checkAssignedMember(projectId, userId, callback) {
    if (!userId) return callback(null, true);

    isProjectMember(projectId, userId, callback);
}

// ======================================
// 1. CREATE TASK
// POST /api/tasks
// ======================================
exports.createTask = (req, res) => {
    const {
        project_id,
        title,
        description,
        assigned_to,
        status,
        priority,
        due_date
    } = req.body;

    if (!project_id || !title || !title.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Project ID and task title are required.'
        });
    }

    isProjectMember(project_id, req.user.id, (err, isMember) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Database error.'
            });
        }

        if (!isMember) {
            return res.status(403).json({
                success: false,
                message: 'You are not a member of this project.'
            });
        }

        checkAssignedMember(project_id, assigned_to, (assignErr, validMember) => {
            if (assignErr) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error while checking assigned user.'
                });
            }

            if (!validMember) {
                return res.status(400).json({
                    success: false,
                    message: 'Assigned user is not a member of this project.'
                });
            }

            const sql = `
                INSERT INTO tasks
                (project_id, title, description, assigned_to, created_by, status, priority, due_date)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `;

            db.query(
                sql,
                [
                    project_id,
                    title.trim(),
                    description || null,
                    assigned_to || null,
                    req.user.id,
                    status || 'pending',
                    priority || 'medium',
                    due_date || null
                ],
                (insertErr, result) => {
                    if (insertErr) {
                        console.error(insertErr);
                        return res.status(500).json({
                            success: false,
                            message: 'Failed to create task.'
                        });
                    }

                    res.status(201).json({
                        success: true,
                        message: 'Task created successfully.',
                        task_id: result.insertId
                    });
                }
            );
        });
    });
};

// ======================================
// 2. GET ALL TASKS IN A PROJECT
// GET /api/tasks/project/:projectId
// ======================================
exports.getProjectTasks = (req, res) => {
    const projectId = req.params.projectId;

    isProjectMember(projectId, req.user.id, (err, isMember) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Database error.'
            });
        }

        if (!isMember) {
            return res.status(403).json({
                success: false,
                message: 'You are not a member of this project.'
            });
        }

        const sql = `
            SELECT
                t.*,
                assigned.name AS assigned_user_name,
                creator.name AS creator_name
            FROM tasks t
            LEFT JOIN users assigned ON t.assigned_to = assigned.id
            LEFT JOIN users creator ON t.created_by = creator.id
            WHERE t.project_id = ?
            ORDER BY t.created_at DESC
        `;

        db.query(sql, [projectId], (queryErr, results) => {
            if (queryErr) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to retrieve tasks.'
                });
            }

            res.json({
                success: true,
                count: results.length,
                tasks: results
            });
        });
    });
};

// ======================================
// 3. GET ONE TASK
// GET /api/tasks/:id
// ======================================
exports.getTaskById = (req, res) => {
    const taskId = req.params.id;

    const sql = `
        SELECT
            t.*,
            assigned.name AS assigned_user_name,
            creator.name AS creator_name
        FROM tasks t
        LEFT JOIN users assigned ON t.assigned_to = assigned.id
        LEFT JOIN users creator ON t.created_by = creator.id
        WHERE t.id = ?
    `;

    db.query(sql, [taskId], (err, results) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Database error.'
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found.'
            });
        }

        const task = results[0];

        isProjectMember(task.project_id, req.user.id, (memberErr, isMember) => {
            if (memberErr) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error.'
                });
            }

            if (!isMember) {
                return res.status(403).json({
                    success: false,
                    message: 'You are not a member of this project.'
                });
            }

            res.json({
                success: true,
                task
            });
        });
    });
};

// ======================================
// 4. UPDATE TASK
// PUT /api/tasks/:id
// ======================================
exports.updateTask = (req, res) => {
    const taskId = req.params.id;
    const {
        title,
        description,
        assigned_to,
        status,
        priority,
        due_date
    } = req.body;

    const findSql = 'SELECT * FROM tasks WHERE id = ?';

    db.query(findSql, [taskId], (err, results) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Database error.'
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found.'
            });
        }

        const task = results[0];

        isProjectMember(task.project_id, req.user.id, (memberErr, isMember) => {
            if (memberErr) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error.'
                });
            }

            if (!isMember) {
                return res.status(403).json({
                    success: false,
                    message: 'You are not a member of this project.'
                });
            }

            if (status && !['pending', 'in_progress', 'completed'].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid status. Use pending, in_progress, or completed.'
                });
            }

            if (priority && !['low', 'medium', 'high'].includes(priority)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid priority. Use low, medium, or high.'
                });
            }

            const newAssignedTo =
                assigned_to === undefined ? task.assigned_to : (assigned_to || null);

            checkAssignedMember(task.project_id, newAssignedTo, (assignErr, validMember) => {
                if (assignErr) {
                    return res.status(500).json({
                        success: false,
                        message: 'Database error while checking assigned user.'
                    });
                }

                if (!validMember) {
                    return res.status(400).json({
                        success: false,
                        message: 'Assigned user is not a member of this project.'
                    });
                }

                const updateSql = `
                    UPDATE tasks
                    SET title = ?,
                        description = ?,
                        assigned_to = ?,
                        status = ?,
                        priority = ?,
                        due_date = ?
                    WHERE id = ?
                `;

                db.query(
                    updateSql,
                    [
                        title === undefined ? task.title : title.trim(),
                        description === undefined ? task.description : description,
                        newAssignedTo,
                        status || task.status,
                        priority || task.priority,
                        due_date === undefined ? task.due_date : (due_date || null),
                        taskId
                    ],
                    (updateErr) => {
                        if (updateErr) {
                            console.error(updateErr);
                            return res.status(500).json({
                                success: false,
                                message: 'Failed to update task.'
                            });
                        }

                        res.json({
                            success: true,
                            message: 'Task updated successfully.'
                        });
                    }
                );
            });
        });
    });
};

// ======================================
// 5. DELETE TASK
// DELETE /api/tasks/:id
// ======================================
exports.deleteTask = (req, res) => {
    const taskId = req.params.id;

    const findSql = `
        SELECT t.id, t.project_id, t.created_by, p.owner_id
        FROM tasks t
        JOIN projects p ON t.project_id = p.id
        WHERE t.id = ?
    `;

    db.query(findSql, [taskId], (err, results) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Database error.'
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found.'
            });
        }

        const task = results[0];

        isProjectMember(task.project_id, req.user.id, (memberErr, isMember) => {
            if (memberErr) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error.'
                });
            }

            if (!isMember) {
                return res.status(403).json({
                    success: false,
                    message: 'You are not a member of this project.'
                });
            }

            // Only the project owner or task creator can delete it
            if (
                req.user.id !== task.owner_id &&
                req.user.id !== task.created_by
            ) {
                return res.status(403).json({
                    success: false,
                    message: 'Only the project owner or task creator can delete this task.'
                });
            }

            db.query('DELETE FROM tasks WHERE id = ?', [taskId], (deleteErr) => {
                if (deleteErr) {
                    return res.status(500).json({
                        success: false,
                        message: 'Failed to delete task.'
                    });
                }

                res.json({
                    success: true,
                    message: 'Task deleted successfully.'
                });
            });
        });
    });
};