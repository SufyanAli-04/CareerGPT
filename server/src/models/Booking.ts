import mongoose, { Document, Schema } from 'mongoose';

export const SESSION_TYPES = ['Career Guidance', 'Resume Review', 'Mock Interview', 'LinkedIn Profile Review'] as const;

// pending: requested, waiting for approval. upcoming: approved. ongoing: kept for bookings made before approvals existed.
export const ACTIVE_BOOKING_STATUSES = ['pending', 'upcoming', 'ongoing'] as const;

export interface IBooking extends Document {
  name: string;
  email: string;
  company?: string;
  businessSize?: string;
  challenges?: string;
  sessionType?: (typeof SESSION_TYPES)[number];
  date: string; // "YYYY-MM-DD"
  timeSlot: string; // e.g. "10:00 AM"
  status: 'pending' | 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  user?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema = new Schema<IBooking>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    company: { type: String, trim: true },
    businessSize: { type: String, trim: true },
    challenges: { type: String, trim: true },
    sessionType: { type: String, enum: SESSION_TYPES, default: 'Career Guidance' },
    date: { type: String, required: true }, // Format "YYYY-MM-DD"
    timeSlot: { type: String, required: true },
    status: { type: String, enum: ['pending', 'upcoming', 'ongoing', 'completed', 'cancelled'], default: 'pending' },
    user: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model<IBooking>('Booking', BookingSchema);
