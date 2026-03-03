const express = require('express');
const db = require('../models/db');
const authenticateToken = require('../middleware/auth');
const activityController = require('../controllers/activityController');
const router = express.Router();

router.use(authenticateToken);
// Get all activities

router.get('/', async (req, res) => {
  const user_id = req.user.id;
  const { from, to, type, limit = 50, offset = 0 } = req.query;

  let query = 'SELECT * FROM activity_log WHERE user_id = $1';
  const values = [user_id];
  let paramIndex = 2;

  if (from) {
    query += ` AND timestamp >= $${paramIndex}`;
    values.push(from);
    paramIndex++;
  }
  if (to) {
    query += ` AND timestamp <= $${paramIndex}`;
    values.push(to);
    paramIndex++;
  }
  if (type) {
    query += ` AND activity_type = $${paramIndex}`;
    values.push(type);
    paramIndex++;
  }

  query += ' ORDER BY timestamp DESC LIMIT $' + paramIndex + ' OFFSET $' + (paramIndex + 1);
  values.push(parseInt(limit), parseInt(offset));

  try {
    const result = await db.query(query, values);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching activities:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});


// Get activity summary/statistics

router.get('/summary', async (req, res) => {
    console.log('✅ Summary route hit!');

  const user_id = req.user.id;
  let { period = 'week', date } = req.query;
  
  const refDate = date ? new Date(date) : new Date();
  let start = new Date(refDate);

  // Compute start of period
  if (period === 'day') {
    start.setHours(0,0,0,0);
  } else if (period === 'week') {
    // Start of week (Monday)
    const day = start.getDay(); // 0 = Sunday, 1 = Monday, ...
    const diff = (day === 0 ? 6 : day - 1); // days to subtract to get Monday
    start.setDate(start.getDate() - diff);
    start.setHours(0,0,0,0);
  } else if (period === 'month') {
    start.setDate(1);
    start.setHours(0,0,0,0);
  } else if (period === 'year') {
    start.setMonth(0, 1);
    start.setHours(0,0,0,0);
  } else {
    return res.status(400).json({ error: 'period must be day, week, month, or year' });
  }

  const end = new Date(start);
  if (period === 'day') end.setDate(end.getDate() + 1);
  else if (period === 'week') end.setDate(end.getDate() + 7);
  else if (period === 'month') end.setMonth(end.getMonth() + 1);
  else if (period === 'year') end.setFullYear(end.getFullYear() + 1);

  const query = `
    SELECT 
      COALESCE(SUM(duration), 0) AS total_duration,
      COALESCE(SUM(distance), 0) AS total_distance,
      COALESCE(SUM(calories_burned), 0) AS total_calories
    FROM activity_log
    WHERE user_id = $1
      AND timestamp >= $2
      AND timestamp < $3;
  `;
  try {
    const result = await db.query(query, [user_id, start, end]);
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error generating summary:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get specific activity
router.get('/:id', authenticateToken, activityController.getActivityById);

// Log new activity

router.post('/', async (req, res) => {
  const { activity_type, duration, distance, calories_burned, description, timestamp } = req.body;
  const user_id = req.user.id; // from auth middleware

  // Basic validation
  if (!activity_type || !duration) {
    return res.status(400).json({ error: 'activity_type and duration are required' });
  }

  try {
    const query = `
      INSERT INTO activity_log 
        (user_id, activity_type, duration, distance, calories_burned, description, timestamp)
      VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, CURRENT_TIMESTAMP))
      RETURNING *;
    `;
    const values = [user_id, activity_type, duration, distance || null, calories_burned || null, description || null, timestamp];
    const result = await db.query(query, values);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error logging activity:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});


// Update activity
router.put('/:id', authenticateToken, activityController.updateActivity);

// Delete activity
router.delete('/:id', authenticateToken, activityController.deleteActivity);

module.exports = router;