const db = require('../models/db');

class Goal {
  static async create({ user_id, goal_type, target_value, frequency, description, reminder_enabled, reminder_time }) {
    const { rows } = await db.query(
      `INSERT INTO goals 
       (user_id, goal_type, target_value, frequency, description, reminder_enabled, reminder_time) 
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [user_id, goal_type, target_value, frequency, description, reminder_enabled, reminder_time]
    );
    return rows[0];
  }

  static async findByUserId(user_id) {
    const { rows } = await db.query(
      'SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at DESC',
      [user_id]
    );
    return rows;
  }
}

module.exports = Goal;