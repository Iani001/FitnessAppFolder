const express = require('express');
const pool = require('../models/db');
const authenticateToken = require('../middleware/auth');
const router = express.Router();
const auth = require('../middleware/auth');

// Get user profile
console.log('✅ Profile router loaded'); 
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT user_id, name, email, age, gender, created_at FROM users WHERE user_id = $1',
      [req.user.userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user 

router.put('/', authenticateToken, async (req, res) => {
  console.log('🔥 PUT /profile handler called');
  try {
    const { name, email, age, gender } = req.body;
    
    // Validate input
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }
    
    // Check if email is already taken by another user
    const emailCheck = await pool.query(
      'SELECT user_id FROM users WHERE email = $1 AND user_id != $2',
      [email, req.user.userId]
    );
    
    if (emailCheck.rows.length > 0) {
      return res.status(409).json({ error: 'Email already in use' });
    }
    
    // Update user
    const result = await pool.query(
      `UPDATE users 
       SET name = $1, email = $2, age = $3, gender = $4 
       WHERE user_id = $5 
       RETURNING user_id, name, email, age, gender, created_at`,
      [name, email, age || null, gender || null, req.user.userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json({
      message: 'Profile updated successfully',
      user: result.rows[0]
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;