const express = require('express');
const pool = require('../models/db');
const authenticateToken = require('../middleware/auth');
const router = express.Router();

// Get analytics data for user
router.get('/', authenticateToken, async (req, res) => {
  try {
    // Get total activities
    const activitiesResult = await pool.query(
      'SELECT COUNT(*) as total_activities FROM activity_log WHERE user_id = $1',
      [req.user.user_id]
    );
    
    // Get total calories burned
    const caloriesResult = await pool.query(
      'SELECT COALESCE(SUM(calories_burned), 0) as total_calories FROM activity_log WHERE user_id = $1',
      [req.user.user_id]
    );
    
    // Get total active minutes
    const minutesResult = await pool.query(
      'SELECT COALESCE(SUM(duration), 0) as total_minutes FROM activity_log WHERE user_id = $1',
      [req.user.user_id]
    );
    
    // Get activities by type
    const activitiesByType = await pool.query(
      `SELECT activity_type, COUNT(*) as count, COALESCE(SUM(duration), 0) as total_duration, 
              COALESCE(SUM(calories_burned), 0) as total_calories 
       FROM activity_log 
       WHERE user_id = $1 
       GROUP BY activity_type`,
      [req.user.user_id]
    );
    
    // Get weekly summary
    const weeklySummary = await pool.query(
      `SELECT DATE_TRUNC('week', activity_date) as week, 
              COUNT(*) as activities_count, 
              COALESCE(SUM(duration), 0) as total_duration,
              COALESCE(SUM(calories_burned), 0) as total_calories
       FROM activity_log 
       WHERE user_id = $1 
       GROUP BY week 
       ORDER BY week DESC 
       LIMIT 4`,
      [req.user.user_id]
    );
    
    res.json({
      total_activities: parseInt(activitiesResult.rows[0].total_activities),
      total_calories: parseInt(caloriesResult.rows[0].total_calories),
      total_minutes: parseInt(minutesResult.rows[0].total_minutes),
      activities_by_type: activitiesByType.rows,
      weekly_summary: weeklySummary.rows
    });
  } catch (error) {
    console.error('Get analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Generate a report
router.post('/reports', authenticateToken, async (req, res) => {
  try {
    const { type } = req.body; // 'weekly' or 'monthly'
    
    if (!type || !['weekly', 'monthly'].includes(type)) {
      return res.status(400).json({ error: 'Report type must be weekly or monthly' });
    }
    
    let dateRange;
    if (type === 'weekly') {
      dateRange = WHERE `activity_date >= CURRENT_DATE - INTERVAL '7 days'`;
    } else {
      dateRange = WHERE `activity_date >= DATE_TRUNC('month', CURRENT_DATE)`;
    }
    
    const reportData = await pool.query(
      `SELECT activity_type, COUNT(*) as count, 
              COALESCE(SUM(duration), 0) as total_duration,
              COALESCE(SUM(calories_burned), 0) as total_calories,
              COALESCE(SUM(distance), 0) as total_distance
       FROM activity_log 
       ${dateRange} AND user_id = $1
       GROUP BY activity_type`,
      [req.user.user_id]
    );
    
    const totalActivities = await pool.query(
      `SELECT COUNT(*) as count, 
              COALESCE(SUM(duration), 0) as total_duration,
              COALESCE(SUM(calories_burned), 0) as total_calories
       FROM activity_log 
       ${dateRange} AND user_id = $1`,
      [req.user.user_id]
    );
    
    res.json({
      report_type: type,
      period: type === 'weekly' ? 'Last 7 days' : 'This month',
      total_activities: parseInt(totalActivities.rows[0].count),
      total_duration: parseInt(totalActivities.rows[0].total_duration),
      total_calories: parseInt(totalActivities.rows[0].total_calories),
      activities: reportData.rows,
      generated_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Generate report error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;