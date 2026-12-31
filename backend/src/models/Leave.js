import mongoose from 'mongoose';

const leaveSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    startDate: {
      type: String, // YYYY-MM-DD
      required: [true, 'Start date is required']
    },
    endDate: {
      type: String, // YYYY-MM-DD
      required: [true, 'End date is required']
    },
    leaveType: {
      type: String,
      enum: ['annual', 'sick', 'personal', 'unpaid'],
      required: true
    },
    reason: {
      type: String,
      required: [true, 'Reason is required'],
      trim: true
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    reviewedAt: {
      type: Date,
      default: null
    },
    reviewerComment: {
      type: String,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

const Leave = mongoose.model('Leave', leaveSchema);
export default Leave;
