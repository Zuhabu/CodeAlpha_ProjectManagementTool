
const db = require('../config/db');

// ======================================
// 1. ADD COMMENT
// POST /api/comments
// ======================================

exports.addComment = (req, res) => {
    const { task_id, comment } = req.body;
    const user_id = req.user.id;

    if (!task_id || !comment || !comment.trim()) {
        return res.status(400).json({
            success: false,
            message: 'Task ID and comment are required.'
        });
    }

    // Check whether task exists and user is a project member
    const sql = `
        SELECT t.id
        FROM tasks t
        INNER JOIN project_members pm
            ON t.project_id = pm.project_id
        WHERE t.id = ? AND pm.user_id = ?
    `;

    db.query(sql, [task_id, user_id], (err, results) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Database error.',
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(403).json({
                success: false,
                message: 'Task not found or you are not a member of this project.'
            });
        }

        // Insert comment
        db.query(
            'INSERT INTO comments (task_id, user_id, comment) VALUES (?, ?, ?)',
            [task_id, user_id, comment.trim()],
            (insertErr, result) => {
                if (insertErr) {
                    return res.status(500).json({
                        success: false,
                        message: 'Failed to add comment.',
                        error: insertErr.message
                    });
                }

                res.status(201).json({
                    success: true,
                    message: 'Comment added successfully.',
                    comment_id: result.insertId
                });
            }
        );
    });
};


// ======================================
// 2. GET ALL COMMENTS FOR A TASK
// GET /api/comments/task/:taskId
// ======================================

exports.getTaskComments = (req, res) => {
    const taskId = req.params.taskId;
    const userId = req.user.id;

    // Check project membership
    const checkSql = `
        SELECT t.id
        FROM tasks t
        INNER JOIN project_members pm
            ON t.project_id = pm.project_id
        WHERE t.id = ? AND pm.user_id = ?
    `;

    db.query(checkSql, [taskId, userId], (err, results) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Database error.'
            });
        }

        if (results.length === 0) {
            return res.status(403).json({
                success: false,
                message: 'Task not found or access denied.'
            });
        }

        const commentSql = `
            SELECT
                c.id,
                c.task_id,
                c.user_id,
                c.comment,
                c.created_at,
                u.name AS user_name
            FROM comments c
            INNER JOIN users u ON c.user_id = u.id
            WHERE c.task_id = ?
            ORDER BY c.created_at ASC
        `;

        db.query(commentSql, [taskId], (commentErr, comments) => {
            if (commentErr) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to retrieve comments.'
                });
            }

            res.json({
                success: true,
                count: comments.length,
                comments
            });
        });
    });
};


// ======================================
// 3. DELETE YOUR OWN COMMENT
// DELETE /api/comments/:id
// ======================================

exports.deleteComment = (req, res) => {
    const commentId = req.params.id;
    const userId = req.user.id;

    const sql = `
        DELETE FROM comments
        WHERE id = ? AND user_id = ?
    `;

    db.query(sql, [commentId, userId], (err, result) => {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Failed to delete comment.',
                error: err.message
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Comment not found or you cannot delete this comment.'
            });
        }

        res.json({
            success: true,
            message: 'Comment deleted successfully.'
        });
    });
};
