const db = require('../models/db'); // Your database connection

class User {
  // Create new user
  static async create({ name, email, password_hash, age, gender }) {
    const { rows } = await db.query(
      `INSERT INTO users (name, email, password_hash, age, gender) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING user_id, name, email, age, gender, created_at`,
      [name, email, password_hash, age, gender]
    );
    return rows[0];
  }

  // Find user by email
  static async findByEmail(email) {
    const { rows } = await db.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );
    return rows[0];
  }

  // Find user by ID
  static async findById(userId) {
    const { rows } = await db.query(
      'SELECT user_id, name, email, age, gender, created_at FROM users WHERE user_id = $1',
      [userId]
    );
    return rows[0];
  }

  // Update user profile
  static async updateProfile(userId, updates) {
    const allowedUpdates = ['name', 'email', 'age', 'gender'];
    const updateFields = [];
    const values = [];
    let paramCount = 1;

    // Build the SET clause dynamically based on allowed updates
    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        updateFields.push('${field} = $${paramCount}');
        values.push(updates[field]);
        paramCount++;
      }
    });

    // If no valid updates provided, throw error
    if (updateFields.length === 0) {
      throw new Error('No valid fields to update');
    }

    // Add user ID as the last parameter
    values.push(userId);

    const { rows } = await db.query(
      `UPDATE users 
       SET ${updateFields.join(', ')} 
       WHERE user_id = $${paramCount}
       RETURNING user_id, name, email, age, gender, created_at`,
      values
    );

    if (rows.length === 0) {
      throw new Error('User not found');
    }

    return rows[0];
  }

  // Update user password
  static async updatePassword(userId, passwordHash) {
    const { rows } = await db.query(
      `UPDATE users 
       SET password_hash = $1 
       WHERE user_id = $2
       RETURNING user_id`,
      [passwordHash, userId]
    );

    if (rows.length === 0) {
      throw new Error('User not found');
    }

    return rows[0];
  }
}

module.exports = User;