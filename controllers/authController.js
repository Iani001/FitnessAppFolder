const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../models/db');

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, age, gender } = req.body;
    
    // Check if user exists
    const userExists = await db.query(
      'SELECT * FROM users WHERE email = $1', 
      [email]
    );
    
    if (userExists.rows.length > 0) {
      return res.status(409).json({ error: 'User already exists' });
    }
    
    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    //Create user
    const newUserResult = await db.query(
      `INSERT INTO users (name, email, password_hash, age, gender) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING user_id, name, email, age, gender,  created_at`,
      [name, email, hashedPassword, age, gender]
    );
    const newUser = newUserResult.rows[0];
  
    
    // Generate JWT
    const token = jwt.sign(
      { user_id: newUser.user_id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.status(201).json({
      user: newUser.rows[0],
      token
    });
    
  } catch (error) {
    next(error);
  }
};

exports.login = async (req, res, next) => {
  console.log('Login request:', email);
  try {
    const { email, password } = req.body;
    
    // Find user
    const userResult = await db.query(
      'SELECT * FROM users WHERE email = $1', 
      [email]
    );
    
    const user = userResult.rows[0];
    console.log('User found:', user); 
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials...' });
    }
    
    // Check password
      const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) return res.status(401).json({ error: 'Invalid Password' });
    console.log('Password match:', isMatch); 
    console.log('Hashed password in DB:', user.password_hash);
  
    
    // Generate JWT
    const token = jwt.sign(
      { user_id: user.user_id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({
      user: {
        user_id: user.user_id,
        name: user.name,
        email: user.email
      },
      token
    });
    
  } catch (error) {
    next(error);
  }
};

exports.getUserProfile = async (req, res, next) => {
  console.log('User from DB:', user);
  try {
    const userResult = await db.query(
      'SELECT user_id, name, email, created_at FROM users WHERE user_id = $1',
      [req.user.user_id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json(userResult.rows[0]);
  } catch (error) {
    next(error);
  }
};