import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { User, Attendance, Leave, Announcement } from './models/index.ts';
import { getBusinessToday } from './utils/date.ts';

let memoryServer: MongoMemoryServer | null = null;
let connectionMode: 'mongodb_uri' | 'in_memory_mongodb' = 'in_memory_mongodb';

export function getDatabaseStatus() {
  return {
    connected: mongoose.connection.readyState === 1,
    mode: connectionMode,
    engine: 'MongoDB + Mongoose ODM',
    mongooseVersion: mongoose.version,
    dbName: mongoose.connection.name || 'chronicle_attendance',
  };
}

function dateOffsetString(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function isWeekend(dateStr: string): boolean {
  const day = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

export async function seedDatabaseIfEmpty(): Promise<void> {
  const userCount = await User.countDocuments();
  if (userCount > 0) return;

  console.log('[MongoDB Seed] Populating initial academic & enterprise dataset...');

  const adminHash = await bcrypt.hash('admin123', 10);
  const empHash = await bcrypt.hash('emp123', 10);

  const [admin, sarah, alex, priya, david, maya] = await User.insertMany([
    {
      name: 'Dr. Rohan Kulkarni',
      email: 'admin@company.com',
      passwordHash: adminHash,
      department: 'Operations',
      jobTitle: 'Director of People Operations',
      role: 'admin',
      active: true,
      phone: '+91 98230 10041',
      avatarUrl: '/src/assets/images/avatar_admin_director_1798687204232.jpg',
      leaveQuotas: { annual: 20, sick: 10, personal: 6 },
    },
    {
      name: 'Sarah Jenkins',
      email: 'sarah@company.com',
      passwordHash: empHash,
      department: 'Engineering',
      jobTitle: 'Senior Systems Engineer',
      role: 'employee',
      active: true,
      phone: '+91 98230 22014',
      avatarUrl: '/src/assets/images/avatar_emp_sarah_1798687205215.jpg',
      leaveQuotas: { annual: 18, sick: 10, personal: 5 },
    },
    {
      name: 'Alex Rivera',
      email: 'alex@company.com',
      passwordHash: empHash,
      department: 'Design',
      jobTitle: 'Lead Product Designer',
      role: 'employee',
      active: true,
      phone: '+91 98230 33019',
      avatarUrl: '/src/assets/images/avatar_emp_alex_1798687204236.jpg',
      leaveQuotas: { annual: 18, sick: 10, personal: 5 },
    },
    {
      name: 'Priya Nair',
      email: 'priya@company.com',
      passwordHash: empHash,
      department: 'Engineering',
      jobTitle: 'Cloud Infrastructure Engineer',
      role: 'employee',
      active: true,
      phone: '+91 98230 44102',
      leaveQuotas: { annual: 18, sick: 10, personal: 5 },
    },
    {
      name: 'David Chen',
      email: 'david@company.com',
      passwordHash: empHash,
      department: 'Analytics',
      jobTitle: 'Workforce Data Analyst',
      role: 'employee',
      active: true,
      phone: '+91 98230 55920',
      leaveQuotas: { annual: 18, sick: 10, personal: 5 },
    },
    {
      name: 'Maya Deshmukh',
      email: 'maya@company.com',
      passwordHash: empHash,
      department: 'Operations',
      jobTitle: 'Compliance Coordinator',
      role: 'employee',
      active: true,
      phone: '+91 98230 66284',
      leaveQuotas: { annual: 18, sick: 10, personal: 5 },
    },
  ]);

  const employees = [sarah, alex, priya, david, maya];
  const attendanceDocs: Array<Record<string, any>> = [];
  const today = getBusinessToday();

  // Seed 14 days of realistic weekday attendance with subtle late and overtime patterns
  for (let daysAgo = 14; daysAgo >= 1; daysAgo--) {
    const dateStr = dateOffsetString(daysAgo);
    if (isWeekend(dateStr)) continue;

    employees.forEach((emp, idx) => {
      // Simulate realistic occasional absence on David (day 3) and Maya (day 7)
      if ((idx === 3 && daysAgo === 3) || (idx === 4 && daysAgo === 7)) return;

      // Subtle late arrivals cluster for Engineering/Design to make AI anomalies authentic
      const isLateCase = (idx === 0 && daysAgo % 3 === 0) || (idx === 1 && daysAgo % 2 === 0);
      const inHour = isLateCase ? 9 : 8;
      const inMinute = isLateCase ? 42 + (idx * 7 + daysAgo) % 18 : 48 + (idx * 3) % 10;
      const checkIn = new Date(`${dateStr}T${String(inHour).padStart(2, '0')}:${String(inMinute).padStart(2, '0')}:00.000Z`);

      const isOvertimeCase = idx === 2 && daysAgo <= 6; // Priya sustained overtime
      const shiftHours = isOvertimeCase ? 10.2 : idx === 0 && daysAgo <= 4 ? 9.1 : 8.1 + (idx % 2) * 0.3;
      const checkOut = new Date(checkIn.getTime() + shiftHours * 3600 * 1000);
      const workingHours = Number(shiftHours.toFixed(2));
      const overtimeHours = Number(Math.max(0, workingHours - 8).toFixed(2));
      const lateMinutes = isLateCase ? Math.max(0, (inHour - 9) * 60 + (inMinute - 30)) : 0;

      const needsRegularization = idx === 3 && daysAgo === 2;

      attendanceDocs.push({
        employee: emp._id,
        date: dateStr,
        checkIn,
        checkOut: needsRegularization ? null : checkOut,
        workingHours: needsRegularization ? 0 : workingHours,
        overtimeHours: needsRegularization ? 0 : overtimeHours,
        isLate: isLateCase,
        lateMinutes,
        status: needsRegularization ? 'present' : 'completed',
        ...(needsRegularization
          ? {
              regularization: {
                requested: true,
                reason: 'Forgot to punch out after client analytics briefing at 6:15 PM.',
                requestedCheckIn: checkIn,
                requestedCheckOut: new Date(`${dateStr}T18:15:00.000Z`),
                status: 'pending',
                requestedAt: new Date(Date.now() - 18 * 3600 * 1000),
              },
            }
          : {}),
      });
    });
  }

  // Seed today's live active attendance (leave Sarah ready or checked in so evaluators can test check-out/in)
  const todayBase = new Date(`${today}T09:02:00.000Z`);
  attendanceDocs.push(
    {
      employee: alex._id,
      date: today,
      checkIn: new Date(`${today}T09:47:00.000Z`),
      checkOut: null,
      workingHours: 0,
      overtimeHours: 0,
      isLate: true,
      lateMinutes: 17,
      status: 'present',
    },
    {
      employee: priya._id,
      date: today,
      checkIn: new Date(todayBase.getTime() - 14 * 60 * 1000),
      checkOut: null,
      workingHours: 0,
      overtimeHours: 0,
      isLate: false,
      lateMinutes: 0,
      status: 'present',
    },
    {
      employee: maya._id,
      date: today,
      checkIn: new Date(todayBase.getTime() - 25 * 60 * 1000),
      checkOut: new Date(`${today}T17:15:00.000Z`),
      workingHours: 8.6,
      overtimeHours: 0.6,
      isLate: false,
      lateMinutes: 0,
      status: 'completed',
    }
  );

  await Attendance.insertMany(attendanceDocs, { ordered: false });

  await Leave.insertMany([
    {
      employee: sarah._id,
      startDate: dateOffsetString(-4),
      endDate: dateOffsetString(-2),
      leaveType: 'annual',
      reason: 'Scheduled family travel and annual rest break. Sprint handoff notes prepared for Priya.',
      daysCount: 3,
      status: 'pending',
      reviewerComment: '',
    },
    {
      employee: david._id,
      startDate: dateOffsetString(-1),
      endDate: dateOffsetString(-1),
      leaveType: 'personal',
      reason: 'University convocation ceremony attendance for younger sibling.',
      daysCount: 1,
      status: 'pending',
      reviewerComment: '',
    },
    {
      employee: alex._id,
      startDate: dateOffsetString(10),
      endDate: dateOffsetString(9),
      leaveType: 'sick',
      reason: 'Seasonal flu recovery and doctor consultation.',
      daysCount: 2,
      status: 'approved',
      reviewedBy: admin._id,
      reviewedAt: new Date(Date.now() - 10 * 86400000),
      reviewerComment: 'Approved. Hope you feel better soon.',
    },
    {
      employee: priya._id,
      startDate: dateOffsetString(22),
      endDate: dateOffsetString(20),
      leaveType: 'annual',
      reason: 'Planned mountain retreat.',
      daysCount: 3,
      status: 'approved',
      reviewedBy: admin._id,
      reviewedAt: new Date(Date.now() - 24 * 86400000),
      reviewerComment: 'Approved well ahead of sprint freeze.',
    },
    {
      employee: maya._id,
      startDate: dateOffsetString(5),
      endDate: dateOffsetString(5),
      leaveType: 'personal',
      reason: 'Personal banking documentation visit.',
      daysCount: 1,
      status: 'rejected',
      reviewedBy: admin._id,
      reviewedAt: new Date(Date.now() - 6 * 86400000),
      reviewerComment: 'Please reschedule after quarterly compliance submission window.',
    },
  ]);

  await Announcement.insertMany([
    {
      title: 'Hybrid Attendance & Grace Window Policy',
      message:
        'Standard morning check-in begins at 09:00 UTC with a 30-minute grace window until 09:30. Missed check-outs must be regularized within 48 hours via the Attendance Ledger.',
      priority: 'important',
      author: admin._id,
      authorName: admin.name,
    },
    {
      title: 'Q4 Cloud Infrastructure Maintenance Window',
      message:
        'Scheduled MongoDB Atlas backup verification will run this Sunday from 02:00 to 03:30 UTC. Routine weekday check-ins remain unaffected.',
      priority: 'normal',
      author: admin._id,
      authorName: admin.name,
    },
    {
      title: 'Year-End Leave Balance Carryover Reminder',
      message:
        'Employees may carry over up to 6 unused annual leave days into the next academic/fiscal cycle. Submit planned requests before the 25th for timely review.',
      priority: 'urgent',
      author: admin._id,
      authorName: admin.name,
    },
  ]);

  console.log(`[MongoDB Seed] Seeded ${employees.length + 1} users, ${attendanceDocs.length} attendance records, 5 leaves, and 3 notices.`);
}

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  const externalUri = process.env.MONGODB_URI?.trim();

  if (externalUri) {
    connectionMode = 'mongodb_uri';
    console.log('[Database] Connecting Mongoose to external MONGODB_URI...');
    await mongoose.connect(externalUri, {
      serverSelectionTimeoutMS: 10000,
    });
  } else {
    connectionMode = 'in_memory_mongodb';
    console.log('[Database] MONGODB_URI not set — launching in-memory MongoDB server via mongodb-memory-server...');
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'chronicle_attendance',
      },
    });
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    console.log('[Database] Connected Mongoose to in-memory MongoDB instance.');
  }

  // Ensure compound unique indexes are built before accepting traffic
  await Promise.all([
    User.syncIndexes(),
    Attendance.syncIndexes(),
    Leave.syncIndexes(),
    Announcement.syncIndexes(),
  ]);

  await seedDatabaseIfEmpty();
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
