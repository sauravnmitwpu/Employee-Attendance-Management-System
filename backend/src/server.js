import mongoose from 'mongoose';
import dotenv from 'dotenv';
import app from './app.js';

dotenv.config();

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/employee_attendance';

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('[Database] Connected successfully to MongoDB');

    app.listen(PORT, () => {
      console.log(`[Backend Server] Running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('[Database] MongoDB connection failed:', error.message);
    process.exit(1);
  }
}

startServer();
