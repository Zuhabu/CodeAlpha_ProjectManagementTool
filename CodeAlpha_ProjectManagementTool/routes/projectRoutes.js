
const express = require('express');
const router = express.Router();

const projectController = require('../controllers/projectController');
const authMiddleware = require('../middleware/authMiddleware');

// All project routes require login
router.use(authMiddleware);

// Create project
router.post('/', projectController.createProject);

// Get all projects
router.get('/', projectController.getProjects);

// Get single project
router.get('/:id', projectController.getProjectById);

// Update project
router.put('/:id', projectController.updateProject);

// Delete project
router.delete('/:id', projectController.deleteProject);

// Add project member
router.post('/:id/members', projectController.addProjectMember);

module.exports = router;
