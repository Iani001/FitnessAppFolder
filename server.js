require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('./models/db');
const errorHandler = require('./middleware/errorHandler');
const router = express.Router();

// Import routes
const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const goalsRoutes = require('./routes/goals');
const activitiesRoutes = require('./routes/activities');
const analyticsRoutes = require('./routes/analytics');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: true, // Allow all origins for now
  credentials: true
}));
app.use(helmet());
app.use(express.json());
app.use(morgan('dev'));
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/auth', authRoutes);
app.use('/profile', profileRoutes);
app.use('/goals', goalsRoutes);
app.use('/activities', activitiesRoutes);
app.use('/analytics', analyticsRoutes);


// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
};
// Registration endpoint
app.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password, age, gender } = req.body;
    
    // Validate required fields
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    // Check if user already exists
    const userExists = await pool.query(
      'SELECT user_id FROM users WHERE email = $1',
      [email]
    );

    if (userExists.rows.length > 0) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    // Validate age and gender constraints
    if (age && (age < 13 || age > 120)) {
      return res.status(400).json({ error: 'Age must be between 13 and 120' });
    }

    if (gender && !['male', 'female', 'other'].includes(gender.toLowerCase())) {
      return res.status(400).json({ error: 'Gender must be male, female, or other' });
    }

    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Insert user into database
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, age, gender) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING user_id, name, email, age, gender, created_at`,
      [name, email, hashedPassword, age || null, gender || null]
    );

    const user = result.rows[0];
    
    // Generate JWT token
    const token = jwt.sign(
      { userId: user.user_id }, 
      process.env.JWT_SECRET, 
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User created successfully',
      token,
      user: {
        user_id: user.user_id,
        name: user.name,
        email: user.email,
        age: user.age,
        gender: user.gender,
        created_at: user.created_at
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    
    // Handle specific database errors
    if (error.code === '23505') { // Unique violation
      return res.status(409).json({ error: 'User with this email already exists' });
    }
    
    res.status(500).json({ error: 'Internal server error' });
  }
});

// // Login endpoint
// app.post('/auth/login', async (req, res) => {
//   try {
  
//     //validate to ensure req.body exists
//     if (!req.body  || Object.keys(req.body).length === 0) {
//       return res.status(400).json({ error: 'Request body is missing' });
//     }

//      const { email, password } = req.body;

//      // Validate required fields
//     if (!email || !password) {
//       return res.status(400).json({ error: 'Email and password are required' });
//     }

//     // Find user by email
//     const result = await pool.query(
//       'SELECT * FROM users WHERE email = $1',
//       [email]
//     );

//     if (result.rows.length === 0) {
//       return res.status(401).json({ error: 'Invalid email or password' });
//     }

//     const user = result.rows[0];

//     // Check password
//     const validPassword = await bcrypt.compare(password, user.password);
//     if (!validPassword) {
//       return res.status(401).json({ error: 'Invalid email or password' });
//     }

//     // Generate JWT token
//     const token = jwt.sign(
//       { userId: user.user_id }, 
//       process.env.JWT_SECRET, 
//       { expiresIn: '7d' }
//     );

//     // Return user data (without password)
//     res.json({
//       message: 'Login successful',
//       token,
//       user: {
//         user_id: user.user_id,
//         name: user.name,
//         email: user.email,
//         age: user.age,
//         gender: user.gender,
//         created_at: user.created_at
//       }
//     });
//   } catch (error) {
//     console.error('Login error:', error);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// });

// Dashboard endpoint (protected)
app.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const userData = await pool.query(
      'SELECT user_id, name, email, age, gender FROM users WHERE user_id = $1',
      [req.user.userId]
    );
    const userGoals = await pool.query(
      'SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.userId]
    );
    res.json({
      message: `Welcome, ${userData.rows[0].name}!`,
      user: userData.rows[0],
      goals: userGoals.rows
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
    try {
    // Test database connection
    // await pool.query('SELECT NOW()');

  res.status(200).json({ 
    status: 'OK',
    database: process.env.DB_NAME,
    time: new Date().toISOString()
  });
}
catch (err) {
    console.error(err.message);
    res.status(500).send('Errorr error');
  }});




// // Goals endpoints (all protected) a start
// // Get all goals for the authenticated user
// router.get('/goals', authRoutes, async (req, res) => {
//   try {
//     const { user_id } = req.user;
//     const goals = await pool.query(
//       'SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at DESC',
//       [user_id]
//     );
//     res.json(goals.rows);
//   } catch (err) {
//     console.error(err.message);
//     res.status(500).send('Server error');
//   }
// });

// // Add a new goal
// router.post('/goals', goalsRoutes, async (req, res) => {
//   try {
//     const { user_id } = req.user;
//     const {
//       goal_type,
//       target_value,
//       deadline,
//       frequency,
//       reminder_enabled,
//       reminder_time
//     } = req.body;

//      const newGoal = await pool.query(
//       `INSERT INTO goals 
//        (user_id, goal_type, target_value, deadline, frequency, reminder_enabled, reminder_time) 
//        VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
//       [user_id, goal_type, target_value, deadline, frequency, reminder_enabled, reminder_time]
//     );

//     res.json(newGoal.rows[0]);
//   } catch (err) {
//     console.error(err.message);
//     res.status(500).send('Server error');
//   }
// });

// // Update a goal
// router.put('/goals/:id', goalsRoutes, async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { user_id } = req.user;
//     const {
//       goal_type,
//       target_value,
//       deadline,
//       is_completed,
//       frequency,
//       reminder_enabled,
//       reminder_time
//     } = req.body;

//      // Check if the goal belongs to the user
//     const goalCheck = await pool.query(
//       'SELECT * FROM goals WHERE goal_id = $1 AND user_id = $2',
//       [id, user_id]
//     );

//     if (goalCheck.rows.length === 0) {
//       return res.status(404).json({ message: 'Goal not found' });
//     }

//     const updateGoal = await pool.query(
//       `UPDATE goals 
//        SET goal_type = $1, target_value = $2, deadline = $3, is_completed = $4, 
//            frequency = $5, reminder_enabled = $6, reminder_time = $7
//        WHERE goal_id = $8 AND user_id = $9 RETURNING *`,
//       [goal_type, target_value, deadline, is_completed, frequency, 
//        reminder_enabled, reminder_time, id, user_id]
//     );

//     res.json(updateGoal.rows[0]);
//   } catch (err) {
//     console.error(err.message);
//     res.status(500).send('Server error');
//   }
// });

// // Delete a goal
// router.delete('/goals/:id', goalsRoutes, async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { user_id } = req.user;

//     const deleteGoal = await pool.query(
//       'DELETE FROM goals WHERE goal_id = $1 AND user_id = $2 RETURNING *',
//       [id, user_id]
//     );

//     if (deleteGoal.rows.length === 0) {
//       return res.status(404).json({ message: 'Goal not found' });
//     }

//     res.json({ message: 'Goal deleted' });
//   } catch (err) {
//     console.error(err.message);
//     res.status(500).send('Server error');
//   }ooo
// });



// Update user profile
router.put('/profile', authRoutes, async (req, res) => {
  try {
    const { user_id } = req.user;
    const { name, email, age, gender } = req.body;
     const updateUser = await pool.query(
      `UPDATE users 
       SET name = $1, email = $2, age = $4, gender = $5
       WHERE user_id = $6 RETURNING user_id, name, email, age, gender`,
      [name, email, age, gender, user_id]
    );

    res.json(updateUser.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// Record progress for a goal
router.post('/progress/:goal_id', activitiesRoutes, async (req, res) => {
  try {
    const { goal_id } = req.params;
    const { value } = req.body;
    const { user_id } = req.user;

    // Check if the goal belongs to the user
    const goalCheck = await pool.query(
      'SELECT * FROM goals WHERE goal_id = $1 AND user_id = $2',
      [goal_id, user_id]
    );

    if (goalCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Goal not found' });
       }

    // Record progress
    const newProgress = await pool.query(
      'INSERT INTO progress (goal_id, value) VALUES ($1, $2) RETURNING *',
      [goal_id, value]
    );

    // Update current value in goals table
    const updateGoal = await pool.query(
      'UPDATE goals SET current_value = $1 WHERE goal_id = $2 RETURNING *',
      [value, goal_id]
    );

    res.json({
      progress: newProgress.rows[0],
      goal: updateGoal.rows[0]
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// Get progress history for a goal
router.get('/progress/:goal_id', activitiesRoutes, async (req, res) => {
 try {
    const { goal_id } = req.params;
    const { user_id } = req.user;

    // Check if the goal belongs to the user
    const goalCheck = await pool.query(
      'SELECT * FROM goals WHERE goal_id = $1 AND user_id = $2',
      [goal_id, user_id]
    );

    if (goalCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    const progress = await pool.query(
      'SELECT * FROM progress WHERE goal_id = $1 ORDER BY recorded_at DESC',
      [goal_id]
    );

    res.json(progress.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});
// Generate report
router.get('/report', activitiesRoutes, async (req, res) => {
  try {
    const { user_id } = req.user;
    const { format } = req.query; // 'excel' or 'pdf'

    // Get user data
    const userData = await pool.query(
      'SELECT * FROM users WHERE user_id = $1',
      [user_id]
    );

    // Get goals and progress
    const goals = await pool.query(
      `SELECT g.*, 
              (SELECT json_agg(p) FROM progress p WHERE p.goal_id = g.goal_id) as progress
       FROM goals g 
       WHERE g.user_id = $1`,
      [user_id]
    );

    // Use libraries  exceljs or pdfkit
    
    if (format === 'excel') {
        // Generate Excel report
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=user-report.xlsx');
      // Add code to generate Excel file using exceljs
      res.send(generateExcelReport(userData.rows[0], goals.rows));
    } else if (format === 'pdf') {
      // Generate PDF report
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename=user-report.pdf');
      // Add code to generate PDF using pdfkit
      res.send(generatePdfReport(userData.rows[0], goals.rows));
    } else {
      res.status(400).json({ message: 'Invalid format specified' });
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

module.exports = router

// Base route
app.get('/', (req, res) => {
  res.json({
    status: 'success',
    message: 'Fitness Tracker API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler
app.use(errorHandler);

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on port ${PORT} - accessible from phone at http://192.168.215.3:${PORT}`);
});