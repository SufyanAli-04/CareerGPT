import { Request, Response } from 'express';
import Booking, { ACTIVE_BOOKING_STATUSES, SESSION_TYPES } from '../models/Booking';

// @desc    Create a new booking session
// @route   POST /api/bookings
// @access  Public
export const createBooking = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, company, businessSize, challenges, date, timeSlot } = req.body;
    const sessionType = SESSION_TYPES.includes(req.body.sessionType) ? req.body.sessionType : 'Career Guidance';

    // Plain text only, with sane sizes: an object or a huge string here would otherwise reach the database.
    const plain = (v: unknown, max: number) => v === undefined || v === null || v === '' || (typeof v === 'string' && v.length <= max);
    if (typeof name !== 'string' || !plain(name, 120) || !plain(company, 160) || !plain(businessSize, 60) || !plain(challenges, 2000)) {
      res.status(400).json({ success: false, message: 'Please check the details you entered and try again.' });
      return;
    }
    if (!name || !email || !date || !timeSlot) {
      res.status(400).json({ success: false, message: 'Please fill in Name, Email, Date and Time Slot.' });
      return;
    }

    const SLOTS = ['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '03:00 PM', '04:00 PM'];
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
      return;
    }
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !SLOTS.includes(timeSlot)) {
      res.status(400).json({ success: false, message: 'Please choose a valid date and time slot.' });
      return;
    }
    const day = new Date(`${date}T00:00:00`);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    if (Number.isNaN(day.getTime()) || day < startOfToday || day.getDay() === 0 || day.getDay() === 6) {
      res.status(400).json({ success: false, message: 'Sessions can only be booked on upcoming weekdays.' });
      return;
    }

    // Check if the specific date and timeslot is already booked and active (ongoing)
    const existingBooking = await Booking.findOne({ date, timeSlot, status: { $in: ACTIVE_BOOKING_STATUSES } });
    if (existingBooking) {
      res.status(400).json({ success: false, message: 'This slot is already booked. Please select another slot.' });
      return;
    }

    // Create booking
    const booking = await Booking.create({
      name,
      email,
      company,
      businessSize,
      challenges,
      sessionType,
      date,
      timeSlot,
      status: 'pending'
    });

    res.status(201).json({
      success: true,
      message: 'Your session request is saved.',
      booking
    });
  } catch (error: any) {
    console.error('Create Booking Error:', error);
    res.status(500).json({ success: false, message: 'Server error while booking session.' });
  }
};

// @desc    Get all booked slots to display on the calendar
// @route   GET /api/bookings/booked-dates
// @access  Public
export const getBookedDates = async (req: Request, res: Response): Promise<void> => {
  try {
    // Only return ongoing sessions that are active
    const bookings = await Booking.find({ status: { $in: ACTIVE_BOOKING_STATUSES } }).select('date timeSlot -_id');
    res.json({
      success: true,
      bookedSlots: bookings
    });
  } catch (error: any) {
    console.error('Get Booked Dates Error:', error);
    res.status(500).json({ success: false, message: 'Server error retrieving booked slots.' });
  }
};
