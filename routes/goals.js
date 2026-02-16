// backend/routes/goals.js
const express = require('express');
const router = express.Router();
const pool = require('../models/db'); // Adjust path to your db connection
const authMiddleware = require('../middleware/auth'); // Adjust path

// Apply auth middleware to all goal routes
router.use(authMiddleware);

// Get all goals for the authenticated user
router.get('/', async (req, res) => {
  try {
    console.log('Getting goals for user:', req.user.userId);
    
    const goals = await pool.query(
      `SELECT 
        goal_id,
        user_id,
        goal_type,
        target_value,
        COALESCE(current_value, 0) as current_value,
        deadline,
        is_completed,
        frequency,
        reminder_enabled,
        reminder_time,
        created_at,
        updated_at
      FROM goals 
      WHERE user_id = $1 
      ORDER BY created_at DESC`,
      [req.user.userId]
    );
    
    res.json(goals.rows);
  } catch (err) {
    console.error('Error getting goals:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add a new goal
router.post('/', async (req, res) => {
  try {
    const { userId } = req.user;
    const {
      goal_type,
      target_value,
      deadline,
      frequency,
      reminder_enabled = false,
      reminder_time
    } = req.body;

    // Validate required fields
    if (!goal_type || !target_value) {
      return res.status(400).json({ error: 'Goal type and target value are required' });
    }

    // Validate goal_type
    const validGoalTypes = ['distance', 'time', 'calories'];
    if (!validGoalTypes.includes(goal_type)) {
      return res.status(400).json({ error: `Invalid goal type. Must be one of: ${validGoalTypes.join(',')}` });
    }

    // Validate frequency
    const validFrequencies = ['daily', 'weekly', 'monthly'];
    if (!validFrequencies.includes(frequency)) {
      return res.status(400).json({ error: `Invalid frequency. Must be one of: ${validFrequencies.join(', ')}` });
    }

    const newGoal = await pool.query(
      `INSERT INTO goals 
       (user_id, goal_type, target_value, deadline, frequency, reminder_enabled, reminder_time) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) 
       RETURNING *`,
      [userId, goal_type, target_value, deadline, frequency, reminder_enabled, reminder_time]
    );

    res.json(newGoal.rows[0]);
  } catch (err) {
    console.error('Error adding goal:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update a goal
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.user;
    const {
      goal_type,
      target_value,
      current_value,
      deadline,
      is_completed,
      frequency,
      reminder_enabled,
      reminder_time
    } = req.body;

    // Check if the goal belongs to the user
    const goalCheck = await pool.query(
      'SELECT * FROM goals WHERE goal_id = $1 AND user_id = $2',
      [id, userId]
    );

    if (goalCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Goal not found' });
    }

    const updateGoal = await pool.query(
      `UPDATE goals 
       SET goal_type = COALESCE($1, goal_type),
           target_value = COALESCE($2, target_value),
           current_value = COALESCE($3, current_value),
           deadline = COALESCE($4, deadline),
           is_completed = COALESCE($5, is_completed),
           frequency = COALESCE($6, frequency),
           reminder_enabled = COALESCE($7, reminder_enabled),
           reminder_time = COALESCE($8, reminder_time),
           updated_at = CURRENT_TIMESTAMP
       WHERE goal_id = $9 AND user_id = $10 
       RETURNING *`,
      [goal_type, target_value, current_value, deadline, is_completed, 
       frequency, reminder_enabled, reminder_time, id, userId]
    );

    res.json(updateGoal.rows[0]);
  } catch (err) {
    console.error('Error updating goal:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete a goal
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.user;

    const deleteGoal = await pool.query(
      'DELETE FROM goals WHERE goal_id = $1 AND user_id = $2 RETURNING *',
      [id, userId]
    );

    if (deleteGoal.rows.length === 0) {
      return res.status(404).json({ error: 'Goal not found' });
    }

    res.json({ message: 'Goal deleted successfully' });
  } catch (err) {
    console.error('Error deleting goal:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update goal progress (current value)
router.patch('/:id/progress', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.user;
    const { current_value } = req.body;

    if (current_value === undefined) {
      return res.status(400).json({ error: 'Current value is required' });
    }

    // Check if the goal belongs to the user
    const goalCheck = await pool.query(
      'SELECT * FROM goals WHERE goal_id = $1 AND user_id = $2',
      [id, userId]
    );

    if (goalCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Goal not found' });
    }

    const updateGoal = await pool.query(
      `UPDATE goals 
       SET current_value = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE goal_id = $2 AND user_id = $3 
       RETURNING *`,
      [current_value, id, userId]
    );

    res.json(updateGoal.rows[0]);
  } catch (err) {
    console.error('Error updating goal progress:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;



// const express = require('express');
// const pool = require('../models/db');
// const authenticateToken = require('../middleware/auth');
// const router = express.Router();

// // Get all goals for user
// router.get('/', authenticateToken, async (req, res) => {
//   try {
//     const result = await pool.query(
//       'SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at DESC',
//       [req.user.user_id]
//     );
    
//     res.json(result.rows);
//   } catch (error) {
//     console.error('Get goals error:', error);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

// // Create a new goal
// router.post('/', authenticateToken, async (req, res) => {
//   try {
//     const { goal_type, target_value, frequency, deadline } = req.body;
    
//     // Validate input
//     if (!goal_type || !target_value || !frequency) {
//       return res.status(400).json({ error: 'Goal type, target value, and frequency are required' });
//     }
    
//     // Validate goal type
//     const validGoalTypes = ['distance', 'time', 'calories', 'frequency'];
//     if (!validGoalTypes.includes(goal_type)) {
//       return res.status(400).json({ error: 'Invalid goal type' });
//     }
    
//     // Validate frequency
//     const validFrequencies = ['daily', 'weekly', 'monthly'];
//     if (!validFrequencies.includes(frequency)) {
//       return res.status(400).json({ error: 'Invalid frequency' });
//     }
    
//     // Validate target value
//     if (isNaN(target_value) || target_value <= 0) {
//       return res.status(400).json({ error: 'Target value must be a positive number' });
//     }
    
//     // Insert goal
//     const result = await pool.query(
//       `INSERT INTO goals (user_id, goal_type, target_value, frequency, deadline) 
//        VALUES ($1, $2, $3, $4, $5) 
//        RETURNING *`,
//       [req.user.user_id, goal_type, target_value, frequency, deadline || null]
//     );
    
//     res.status(201).json(result.rows[0]);
//   } catch (error) {
//     console.error('Create goal error:', error);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

// // Update a goal
// router.put('/:goalId', authenticateToken, async (req, res) => {
//   try {
//     const { goalId } = req.params;
//     const { target_value, frequency, completed, deadline } = req.body;
    
//     // Check if goal exists and belongs to user
//     const goalCheck = await pool.query(
//       'SELECT * FROM goals WHERE goal_id = $1 AND user_id = $2',
//       [goalId, req.user.user_id]
//     );
    
//     if (goalCheck.rows.length === 0) {
//       return res.status(404).json({ error: 'Goal not found' });
//     }
    
//     // Update goal
//     const result = await pool.query(
//       `UPDATE goals 
//        SET target_value = $1, frequency = $2, completed = $3, deadline = $4
//        WHERE goal_id = $5 
//        RETURNING *`,
//       [target_value, frequency, completed || false, deadline || null, goalId]
//     );
    
//     res.json(result.rows[0]);
//   } catch (error) {
//     console.error('Update goal error:', error);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

// // Delete a goal
// router.delete('/:goalId', authenticateToken, async (req, res) => {
//   try {
//     const { goalId } = req.params;
    
//     // Check if goal exists and belongs to user
//     const goalCheck = await pool.query(
//       'SELECT * FROM goals WHERE goal_id = $1 AND user_id = $2',
//       [goalId, req.user.user_id]
//     );
    
//     if (goalCheck.rows.length === 0) {
//       return res.status(404).json({ error: 'Goal not found' });
//     }
    
//     // Delete goal
//     await pool.query(
//       'DELETE FROM goals WHERE goal_id = $1',
//       [goalId]
//     );
    
//     res.json({ message: 'Goal deleted successfully' });
//   } catch (error) {
//     console.error('Delete goal error:', error);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

// module.exports = router;