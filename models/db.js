//Database Connection (models/db.js)
const { Pool } = require('pg');
require('dotenv').config();


const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});
// Test db connection
pool.connect((err, client, release) => {
  if (err) {
    return console.error('Error acquiring client', err.stacks);
  }
  console.log('Connected to PostgreSQL db');
  release();
});

module.exports = pool;


