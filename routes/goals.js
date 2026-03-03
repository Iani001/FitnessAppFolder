// backend/routes/goals.js
const express = require('express');
const router = express.Router();
const pool = require('../models/db');
const authMiddleware = require('../middleware/auth');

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
        description,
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
      description,
      reminder_enabled = false,
      reminder_time
    } = req.body;

    // Validate required fields
    if (!goal_type || !target_value) {
      return res.status(400).json({ error: 'Goal type and target value are required' });
    }

    // Validate goal_type
    const validGoalTypes = ['distance', 'endurance', 'calorie_burn', 'weight_loss', 'strength_gain'];
if (!validGoalTypes.includes(goal_type)) {
  return res.status(400).json({ error: `Invalid goal type. Must be one of: ${validGoalTypes.join(', ')}` });
}

    // Validate frequency
    const validFrequencies = ['daily', 'weekly', 'monthly'];
    if (!validFrequencies.includes(frequency)) {
      return res.status(400).json({ error: `Invalid frequency. Must be one of: ${validFrequencies.join(', ')}` });
    }

    // Provide defaults for optional fields
const reminderEnabled = req.body.reminder_enabled ?? false;
const reminderTime = req.body.reminder_time || null;

const newGoal = await pool.query(
  `INSERT INTO goals 
   (user_id, goal_type, target_value, deadline, frequency, description, reminder_enabled, reminder_time) 
   VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
   RETURNING *`,
  [userId, goal_type, target_value, deadline, frequency, description, reminderEnabled, reminderTime]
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
       frequency,reminder_enabled, reminder_time, id, userId]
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

    if (current_value === undefined || isNaN(current_value)) {
      return res.status(400).json({ error: 'Valid current value is required' });
    }

    // First, fetch the goal to get its target_value
    const goalCheck = await pool.query(
      'SELECT target_value, is_completed FROM goals WHERE goal_id = $1 AND user_id = $2',
      [id, userId]
    );

    if (goalCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Goal not found' });
    }

    const target = parseFloat(goalCheck.rows[0].target_value);
    const newCurrent = parseFloat(current_value);
    const existingCurrent = parseFloat(goalCheck.rows[0].current_value || 0);
    const completed = newCurrent >= target;

     // 🔒 Prevent decreasing progress
    if (newCurrent < existingCurrent) {
      return res.status(400).json({ error: 'Progress cannot decrease' });
    }

    const updateProgress = await pool.query(
      `UPDATE goals 
       SET current_value = $1,
           is_completed = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE goal_id = $3 AND user_id = $4 
       RETURNING *`,
      [newCurrent, completed, id, userId]
    );

    res.json(updateProgress.rows[0]);
  } catch (err) {
    console.error('Error updating goal progress:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

    // Update a goal (full edit)
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.user;
    const {
      goal_type,
      target_value,
      description,
      deadline,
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

    // Validate goal_type if provided
    if (goal_type) {
      const validGoalTypes = ['distance', 'endurance', 'calorie_burn', 'weight_loss', 'strength_gain'];
      if (!validGoalTypes.includes(goal_type)) {
        return res.status(400).json({ error: `Invalid goal type. Must be one of: ${validGoalTypes.join(', ')}` });
      }
    }

    // Validate frequency if provided
    if (frequency) {
      const validFrequencies = ['daily', 'weekly', 'monthly'];
      if (!validFrequencies.includes(frequency)) {
        return res.status(400).json({ error: `Invalid frequency. Must be one of: ${validFrequencies.join(', ')}` });
      }
    }

    // Update only provided fields 
    const updateGoal = await pool.query(
      `UPDATE goals 
       SET goal_type = COALESCE($1, goal_type),
           target_value = COALESCE($2, target_value),
           description = COALESCE($3, description),
           deadline = COALESCE($4, deadline),
           frequency = COALESCE($5, frequency),
           reminder_enabled = COALESCE($6, reminder_enabled),
           reminder_time = COALESCE($7, reminder_time),
           updated_at = CURRENT_TIMESTAMP
       WHERE goal_id = $8 AND user_id = $9 
       RETURNING *`,
      [goal_type, target_value, description, deadline, frequency, reminder_enabled, reminder_time, id, userId]
    );

    res.json(updateGoal.rows[0]);
  } catch (err) {
    console.error('Error updating goal:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
