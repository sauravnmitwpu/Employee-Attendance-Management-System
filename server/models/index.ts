import mongoose, { Schema, Document, Types } from 'mongoose';

export type UserRole = 'admin' | 'employee';
export type LeaveType = 'annual' | 'sick' | 'personal' | 'unpaid';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';
export type AnnouncementPriority = 'normal' | 'important' | 'urgent';

export interface IUserDoc extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  department: string;
  role: UserRole;
  active: boolean;
  phone?: string;
  avatarUrl?: string;
  jobTitle?: string;
  leaveQuotas: {
    annual: number;
    sick: number;
    personal: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface IRegularization {
  requested: boolean;
  reason: string;
  requestedCheckIn?: Date | null;
  requestedCheckOut?: Date | null;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: Date;
  reviewedComment?: string;
}

export interface IAttendanceDoc extends Document {
  _id: Types.ObjectId;
  employee: Types.ObjectId | IUserDoc;
  date: string; // YYYY-MM-DD
  checkIn: Date;
  checkOut: Date | null;
  workingHours: number;
  overtimeHours: number;
  isLate: boolean;
  lateMinutes: number;
  status: 'present' | 'completed';
  regularization?: IRegularization;
  createdAt: Date;
  updatedAt: Date;
}

export interface ILeaveDoc extends Document {
  _id: Types.ObjectId;
  employee: Types.ObjectId | IUserDoc;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  leaveType: LeaveType;
  reason: string;
  daysCount: number;
  status: LeaveStatus;
  reviewedBy: Types.ObjectId | IUserDoc | null;
  reviewedAt: Date | null;
  reviewerComment: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAnnouncementDoc extends Document {
  _id: Types.ObjectId;
  title: string;
  message: string;
  priority: AnnouncementPriority;
  author: Types.ObjectId | IUserDoc | null;
  authorName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAiFinding {
  title: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
  department: string;
}

export interface IAiInsightDoc extends Document {
  _id: Types.ObjectId;
  dateKey: string;
  headline: string;
  summary: string;
  findings: IAiFinding[];
  recommendedActions: string[];
  metricsSnapshot: {
    attendanceRate: number;
    lateArrivalsCount: number;
    overtimeHoursTotal: number;
    pendingLeavesCount: number;
  };
  generatedBy: Types.ObjectId | IUserDoc;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAiChatMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  snapshotLabel?: string;
}

export interface IAiChatSessionDoc extends Document {
  _id: Types.ObjectId;
  owner: Types.ObjectId | IUserDoc;
  title: string;
  messages: IAiChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUserDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    department: { type: String, required: true, trim: true, maxlength: 80 },
    jobTitle: { type: String, trim: true, default: '' },
    role: { type: String, enum: ['admin', 'employee'], default: 'employee', index: true },
    active: { type: Boolean, default: true, index: true },
    phone: { type: String, trim: true, default: '' },
    avatarUrl: { type: String, trim: true, default: '' },
    leaveQuotas: {
      annual: { type: Number, default: 18 },
      sick: { type: Number, default: 10 },
      personal: { type: Number, default: 5 },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, any>) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const regularizationSchema = new Schema<IRegularization>(
  {
    requested: { type: Boolean, default: false },
    reason: { type: String, trim: true, default: '' },
    requestedCheckIn: { type: Date, default: null },
    requestedCheckOut: { type: Date, default: null },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    requestedAt: { type: Date, default: Date.now },
    reviewedComment: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const attendanceSchema = new Schema<IAttendanceDoc>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, default: null },
    workingHours: { type: Number, default: 0 },
    overtimeHours: { type: Number, default: 0 },
    isLate: { type: Boolean, default: false },
    lateMinutes: { type: Number, default: 0 },
    status: { type: String, enum: ['present', 'completed'], default: 'present' },
    regularization: { type: regularizationSchema, default: undefined },
  },
  { timestamps: true }
);

// Atomic compound unique index prevents duplicate check-ins for the same employee on the same date.
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

const leaveSchema = new Schema<ILeaveDoc>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    startDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    endDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    leaveType: { type: String, enum: ['annual', 'sick', 'personal', 'unpaid'], required: true },
    reason: { type: String, required: true, trim: true, maxlength: 1500 },
    daysCount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewerComment: { type: String, trim: true, default: '', maxlength: 1000 },
  },
  { timestamps: true }
);

const announcementSchema = new Schema<IAnnouncementDoc>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    priority: { type: String, enum: ['normal', 'important', 'urgent'], default: 'normal' },
    author: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    authorName: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

const aiInsightSchema = new Schema<IAiInsightDoc>(
  {
    dateKey: { type: String, required: true, index: true },
    headline: { type: String, required: true },
    summary: { type: String, required: true },
    findings: [
      {
        title: { type: String, required: true },
        detail: { type: String, required: true },
        severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info' },
        department: { type: String, default: 'Organization' },
      },
    ],
    recommendedActions: [{ type: String }],
    metricsSnapshot: {
      attendanceRate: { type: Number, default: 0 },
      lateArrivalsCount: { type: Number, default: 0 },
      overtimeHoursTotal: { type: Number, default: 0 },
      pendingLeavesCount: { type: Number, default: 0 },
    },
    generatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

const aiChatSessionSchema = new Schema<IAiChatSessionDoc>(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    messages: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        text: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        snapshotLabel: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true }
);

export const User =
  (mongoose.models.User as mongoose.Model<IUserDoc>) || mongoose.model<IUserDoc>('User', userSchema);

export const Attendance =
  (mongoose.models.Attendance as mongoose.Model<IAttendanceDoc>) ||
  mongoose.model<IAttendanceDoc>('Attendance', attendanceSchema);

export const Leave =
  (mongoose.models.Leave as mongoose.Model<ILeaveDoc>) || mongoose.model<ILeaveDoc>('Leave', leaveSchema);

export const Announcement =
  (mongoose.models.Announcement as mongoose.Model<IAnnouncementDoc>) ||
  mongoose.model<IAnnouncementDoc>('Announcement', announcementSchema);

export const AiInsight =
  (mongoose.models.AiInsight as mongoose.Model<IAiInsightDoc>) ||
  mongoose.model<IAiInsightDoc>('AiInsight', aiInsightSchema);

export const AiChatSession =
  (mongoose.models.AiChatSession as mongoose.Model<IAiChatSessionDoc>) ||
  mongoose.model<IAiChatSessionDoc>('AiChatSession', aiChatSessionSchema);
