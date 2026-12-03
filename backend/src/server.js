import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');
    app.listen(PORT, () => {
      console.log(`SmartDukaan backend running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start SmartDukaan backend:', err.message);
    process.exit(1);
  }
}

start();
