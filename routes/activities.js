const express = require('express');
const authenticateToken = require('../middleware/auth');
const activityController = require('../controllers/activityController');
const router = express.Router();

// Get all activities
router.get('/', authenticateToken, activityController.getUserActivities);

// Get activity summary/statistics
router.get('/summary', authenticateToken, activityController.getActivitySummary);

// Get specific activity
router.get('/:id', authenticateToken, activityController.getActivityById);

// Log new activity
router.post('/', authenticateToken, activityController.logActivity);

// Update activity
router.put('/:id', authenticateToken, activityController.updateActivity);

// Delete activity
router.delete('/:id', authenticateToken, activityController.deleteActivity);

module.exports = router;


// const express = require('express');
// const pool = require('../models/db');
// const authenticateToken = require('../middleware/auth');
// const router = express.Router();

// // Get all activities for user
// router.get('/', authenticateToken, async (req, res) => {
//   try {
//     const result = await pool.query(
//       'SELECT * FROM activity_log WHERE user_id = $1 ORDER BY activity_date DESC',
//       [req.user.user_id]
//     );
    
//     res.json(result.rows);
//   } catch (error) {
//     console.error('Get activities error:', error);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

// // Log a new activity
// router.post('/', authenticateToken, async (req, res) => {
//   try {
//     const { activity_type, duration, calories_burned, distance, notes } = req.body;
    
//     // Validate input
//     if (!activity_type || !duration) {
//       return res.status(400).json({ error: 'Activity type and duration are required' });
//     }
    
//     // Insert activity
//     const result = await pool.query(
//       `INSERT INTO activity_log (user_id, activity_type, duration, calories_burned, distance, notes) 
//        VALUES ($1, $2, $3, $4, $5, $6) 
//        RETURNING *`,
//       [req.user.user_id, activity_type, duration, calories_burned || null, distance || null, notes || null]
//     );
    
//     res.status(201).json(result.rows[0]);
//   } catch (error) {
//     console.error('Log activity error:', error);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

// module.exports = router;