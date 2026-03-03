const Goal = require('../models/Goal');

exports.createGoal = async (req, res) => {
  try {
    const { goal_type, target_value, frequency, description, reminder_enabled, reminder_time } = req.body;
    const newGoal = await Goal.create({
      user_id: req.user.user_id,
      goal_type,
      target_value,
      frequency,
      description,
      reminder_enabled,
      reminder_time
    });

    res.status(201).json(newGoal);
  } catch (error) {
    console.error('Create goal error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getUserGoals = async (req, res) => {
  try {
    const goals = await Goal.findByUserId(req.user.user_id);
    res.json(goals);
  } catch (error) {
    console.error('Get goals error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};