const db = require('../models/db');

exports.logActivity = async (req, res, next) => {
  try {
    const { activity_type, duration, distance, calories_burned, notes } = req.body;
    const userId = req.user.user_id;
    
    // Validate required fields
    if (!activity_type || !duration) {
      return res.status(400).json({ 
        error: 'Activity type and duration are required' 
      });
    }
    
    const result = await db.query(
      `INSERT INTO activity_log 
        (user_id, activity_type, duration, distance, calories_burned, notes) 
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, activity_type, duration, distance || null, 
       calories_burned || null, notes || null]
    );
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
};

exports.getUserActivities = async (req, res, next) => {
  try {
    const userId = req.user.user_id;
    
    const result = await db.query(
      `SELECT activity_id, activity_type, duration, distance, 
              calories_burned, notes, activity_date 
       FROM activity_log 
       WHERE user_id = $1 
       ORDER BY activity_date DESC`,
      [userId]
    );
    
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

// Add more controller methods as needed
exports.getActivityById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    
    const result = await db.query(
      `SELECT * FROM activity_log 
       WHERE activity_id = $1 AND user_id = $2`,
      [id, userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Activity not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
};

exports.updateActivity = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { activity_type, duration, distance, calories_burned, notes } = req.body;
    const userId = req.user.user_id;
    
    const result = await db.query(
      `UPDATE activity_log 
       SET activity_type = $1, duration = $2, distance = $3, 
           calories_burned = $4, notes = $5, updated_at = NOW()
       WHERE activity_id = $6 AND user_id = $7
       RETURNING *`,
      [activity_type, duration, distance, calories_burned, notes, id, userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Activity not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
};

exports.deleteActivity = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    
    const result = await db.query(
      `DELETE FROM activity_log 
       WHERE activity_id = $1 AND user_id = $2
       RETURNING activity_id`,
      [id, userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Activity not found' });
    }
    
    res.json({ message: 'Activity deleted successfully' });
  } catch (error) {
    next(error);
  }
};

exports.getActivitySummary = async (req, res, next) => {
  try {
    const userId = req.user.user_id;
    const { period = 'week' } = req.query; // week, month, year
    
    let interval = '7 days';
    if (period === 'month') interval = '30 days';
    if (period === 'year') interval = '365 days';
    
    const result = await db.query(
      `SELECT 
        COUNT(*) as total_activities,
        SUM(duration) as total_duration,
        SUM(calories_burned) as total_calories,
        SUM(distance) as total_distance,
        activity_type,
        DATE(activity_date) as date
       FROM activity_log 
       WHERE user_id = $1 
         AND activity_date >= NOW() - INTERVAL '${interval}'
       GROUP BY activity_type, DATE(activity_date)
       ORDER BY date DESC`,
      [userId]
    );
    
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};



// const db = require('../models/db');

// exports.logActivity = async (req, res, next) => {
//   try {
//     const { activity_type, duration, distance, calories_burned } = req.body;
//     const userId = req.user.user_id;
    
//     const result = await db.query(
//       `INSERT INTO activity_log 
//         (user_id, activity_type, duration, distance, calories_burned) 
//        VALUES ($1, $2, $3, $4, $5)
//        RETURNING activity_id, timestamp`,
//       [userId, activity_type, duration, distance || null, calories_burned || null]
//     );
    
//     res.status(201).json({
//       message: 'Activity logged successfully',
//       activity: result.rows[0]
//     });
//   } catch (error) {
//     next(error);
//   }
// };

// exports.getUserActivities = async (req, res, next) => {
//   try {
//     const userId = req.user.user_id;
    
//     const result = await db.query(
//       `SELECT activity_id, activity_type, duration, distance, 
//               calories_burned, timestamp 
//        FROM activity_log 
//        WHERE user_id = $1 
//        ORDER BY timestamp DESC`,
//       [userId]
//     );
    
//     res.json(result.rows);
//   } catch (error) {
//     next(error);
//   }
// };