// Role 1 (Muthangi Sidhartha - 252U1R9102): Server Entry Point
require('dotenv').config();
const connectDB = require('./config/db');
const app = require('./app');

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Vehicle Service Center API running on port ${PORT}`);
  });
});
