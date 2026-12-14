import 'dotenv/config';
import readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';

/**
 * Administrative CLI utility for provisioning ADMIN accounts securely outside public registration.
 */
async function run() {
  const rl = readline.createInterface({ input, output });
  try {
    await connectDB();

    const name = (process.argv[2] || (await rl.question('Admin Full Name: '))).trim();
    const email = (process.argv[3] || (await rl.question('Admin Email: '))).trim().toLowerCase();
    const phone = (process.argv[4] || (await rl.question('Admin Phone: '))).trim();
    const password = (process.argv[5] || (await rl.question('Admin Password (min 8 chars, mixed case + digit + symbol): '))).trim();

    if (!name || !email || !phone || !password) {
      throw new Error('All admin fields (name, email, phone, password) are required.');
    }

    const existing = await User.findOne({ email });
    if (existing) {
      throw new Error(`Account with email ${email} already exists.`);
    }

    const admin = await User.create({
      name,
      email,
      phone,
      password,
      role: 'ADMIN',
      accountStatus: 'ACTIVE',
    });

    console.log(`[HotelPro] Created ADMIN account: ${admin.email} (ID: ${admin._id})`);
  } catch (err) {
    console.error('[HotelPro] Admin creation failed:', err.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await disconnectDB();
  }
}

run();
