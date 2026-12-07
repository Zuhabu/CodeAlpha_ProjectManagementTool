
const db = require('../config/db');

// =====================================
// 1. CREATE PROJECT
// POST /api/projects
// =====================================

exports.createProject = (req, res) => {
    const { name, description } = req.body;
    const owner_id = req.user.id;

    if (!name || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Project name is required'
        });
    }

    db.query(
        'INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)',
        [name.trim(), description || null, owner_id],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to create project',
                    error: err.message
                });
            }

            const projectId = result.insertId;

            // Add project creator as owner member
            db.query(
                `INSERT INTO project_members
                (project_id, user_id, role) VALUES (?, ?, 'owner')`,
                [projectId, owner_id],
                (memberErr) => {
                    if (memberErr) {
                        return res.status(500).json({
                            success: false,
                            message: 'Project created, but owner membership failed'
                        });
                    }

                    res.status(201).json({
                        success: true,
                        message: 'Project created successfully',
                        project: {
                            id: projectId,
                            name: name.trim(),
                            description: description || null,
                            owner_id
                        }
                    });
                }
            );
        }
    );
};


// =====================================
// 2. GET ALL USER PROJECTS
// GET /api/projects
// =====================================

exports.getProjects = (req, res) => {
    const userId = req.user.id;

    const sql = `
        SELECT p.*, pm.role
        FROM projects p
        INNER JOIN project_members pm
        ON p.id = pm.project_id
        WHERE pm.user_id = ?
        ORDER BY p.created_at DESC
    `;

    db.query(sql, [userId], (err, results) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Failed to retrieve projects',
                error: err.message
            });
        }

        res.json({
            success: true,
            count: results.length,
            projects: results
        });
    });
};


// =====================================
// 3. GET SINGLE PROJECT
// GET /api/projects/:id
// =====================================

exports.getProjectById = (req, res) => {
    const projectId = req.params.id;
    const userId = req.user.id;

    const sql = `
        SELECT p.*, pm.role
        FROM projects p
        INNER JOIN project_members pm
        ON p.id = pm.project_id
        WHERE p.id = ? AND pm.user_id = ?
    `;

    db.query(sql, [projectId, userId], (err, results) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Database error',
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Project not found or access denied'
            });
        }

        res.json({
            success: true,
            project: results[0]
        });
    });
};


// =====================================
// 4. UPDATE PROJECT
// PUT /api/projects/:id
// =====================================

exports.updateProject = (req, res) => {
    const { name, description } = req.body;
    const projectId = req.params.id;
    const userId = req.user.id;

    if (!name || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Project name is required'
        });
    }

    const sql = `
        UPDATE projects
        SET name = ?, description = ?
        WHERE id = ? AND owner_id = ?
    `;

    db.query(
        sql,
        [name.trim(), description || null, projectId, userId],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to update project',
                    error: err.message
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Project not found or you are not the owner'
                });
            }

            res.json({
                success: true,
                message: 'Project updated successfully'
            });
        }
    );
};


// =====================================
// 5. DELETE PROJECT
// DELETE /api/projects/:id
// =====================================

exports.deleteProject = (req, res) => {
    const projectId = req.params.id;
    const userId = req.user.id;

    db.query(
        'DELETE FROM projects WHERE id = ? AND owner_id = ?',
        [projectId, userId],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to delete project',
                    error: err.message
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Project not found or you are not the owner'
                });
            }

            res.json({
                success: true,
                message: 'Project deleted successfully'
            });
        }
    );
};


// =====================================
// 6. ADD PROJECT MEMBER
// POST /api/projects/:id/members
// =====================================

exports.addProjectMember = (req, res) => {
    const projectId = req.params.id;
    const ownerId = req.user.id;
    const { user_id } = req.body;

    if (!user_id) {
        return res.status(400).json({
            success: false,
            message: 'User ID is required'
        });
    }

    // Check that the requester owns this project
    db.query(
        'SELECT id FROM projects WHERE id = ? AND owner_id = ?',
        [projectId, ownerId],
        (err, projects) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error'
                });
            }

            if (projects.length === 0) {
                return res.status(403).json({
                    success: false,
                    message: 'Only the project owner can add members'
                });
            }

            // Check whether the user exists
            db.query(
                'SELECT id FROM users WHERE id = ?',
                [user_id],
                (userErr, users) => {
                    if (userErr) {
                        return res.status(500).json({
                            success: false,
                            message: 'Database error'
                        });
                    }

                    if (users.length === 0) {
                        return res.status(404).json({
                            success: false,
                            message: 'User does not exist'
                        });
                    }

                    db.query(
                        `INSERT INTO project_members
                        (project_id, user_id, role)
                        VALUES (?, ?, 'member')`,
                        [projectId, user_id],
                        (insertErr) => {
                            if (insertErr) {
                                if (insertErr.code === 'ER_DUP_ENTRY') {
                                    return res.status(409).json({
                                        success: false,
                                        message: 'User is already a project member'
                                    });
                                }

                                return res.status(500).json({
                                    success: false,
                                    message: 'Failed to add project member',
                                    error: insertErr.message
                                });
                            }

                            res.status(201).json({
                                success: true,
                                message: 'Project member added successfully'
                            });
                        }
                    );
                }
            );
        }
    );
};
