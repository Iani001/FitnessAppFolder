// backend/middleware/auth.js
const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  try {
    // Get token from header
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ error: 'No token, authorization denied' });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // This will have { userId: user.user_id }
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(401).json({ error: 'Token is not valid' });
  }
};

module.exports = authMiddleware;






// const jwt = require('jsonwebtoken');
// const pool = require('../models/db');

// const authenticateToken = async (req, res, next) => {
//   const authHeader = req.headers['authorization'];
//   const token = authHeader && authHeader.split(' ')[1];

//   if (!token) {
//     return res.status(401).json({ error: 'Access token required' });
//   }

//   try {
//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
//     const result = await pool.query(
//       'SELECT user_id, name, email, age, gender FROM users WHERE user_id = $1',
//       [decoded.userId]
//     );
    
//     if (result.rows.length === 0) {
//       return res.status(403).json({ error: 'User not found' });
//     }
    
//     req.user = result.rows[0];
//     next();
//   } catch (error) {
//     return res.status(403).json({ error: 'Invalid or expired token' });
//   }
// };

// module.exports = authenticateToken;