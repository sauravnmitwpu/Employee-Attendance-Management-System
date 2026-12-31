import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import User from '../src/models/User.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/employee_attendance';

async function createAdmin() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB.');

    const adminEmail = process.env.ADMIN_EMAIL || 'admin@company.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
    const adminName = process.env.ADMIN_NAME || 'System Administrator';
    const adminDept = process.env.ADMIN_DEPT || 'Management';

    const existingAdmin = await User.findOne({ email: adminEmail.toLowerCase().trim() });
    if (existingAdmin) {
      console.log(`Administrator account already exists for ${adminEmail}. Updating to active admin.`);
      existingAdmin.role = 'admin';
      existingAdmin.active = true;
      await existingAdmin.save();
      console.log('Admin account updated successfully.');
      process.exit(0);
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(adminPassword, salt);

    const admin = await User.create({
      name: adminName,
      email: adminEmail.toLowerCase().trim(),
      passwordHash,
      department: adminDept,
      role: 'admin',
      active: true
    });

    console.log('Administrator created successfully:');
    console.log(`- Email: ${admin.email}`);
    console.log(`- Temporary Password: ${adminPassword}`);
    console.log(`- Role: ${admin.role}`);
    console.log('Please change the default credentials after first login.');

    process.exit(0);
  } catch (error) {
    console.error('Error creating admin user:', error);
    process.exit(1);
  }
}

createAdmin();
