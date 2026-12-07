
const express = require('express');
const router = express.Router();

const commentController = require('../controllers/commentController');
const authMiddleware = require('../middleware/authMiddleware');

// All comment routes require JWT authentication
router.use(authMiddleware);

// Add comment
router.post('/', commentController.addComment);

// Get task comments
router.get('/task/:taskId', commentController.getTaskComments);

// Delete comment
router.delete('/:id', commentController.deleteComment);

module.exports = router;
