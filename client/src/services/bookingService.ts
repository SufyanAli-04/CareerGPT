import api from './api';

export interface BookingInput {
  name: string;
  email: string;
  company?: string;
  sessionType?: string;
  businessSize?: string;
  challenges?: string;
  date: string;
  timeSlot: string;
}

export const bookingService = {
  createBooking: async (data: BookingInput) => {
    return api.post('/bookings', data);
  },

  getBookedDates: async () => {
    return api.get('/bookings/booked-dates');
  }
};
