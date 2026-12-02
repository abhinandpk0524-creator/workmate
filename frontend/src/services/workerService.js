import API from './api';

export const getWorkerProfile = async () => (await API.get('workers/my-profile/')).data;

export const getWorkerBookings = async () => (await API.get('bookings/my/')).data;

export const updateWorkerLocation = async (latitude, longitude) =>
  (await API.post('workers/location/', { latitude, longitude })).data;

export const updateWorkerAvailability = async (is_available) =>
  (await API.post('workers/availability/', { is_available })).data;

export const respondToBooking = async (id, action) =>
  (await API.post(`bookings/${id}/respond/`, { action })).data;

export const startWorkerJourney = async (id) =>
  (await API.post(`bookings/${id}/journey/`)).data;

export const startWorkerJob = async (id) =>
  (await API.post(`bookings/${id}/start/`)).data;

export const completeWorkerJob = async (id, payload = {}) =>
  (await API.post(`bookings/${id}/complete/`, payload)).data;

export const cancelWorkerBooking = async (id) =>
  (await API.post(`bookings/${id}/cancel/`)).data;

export const updateWorkerProfile = async (payload) =>
  (await API.patch('auth/worker/profile/', payload)).data;

export const getMyReviews = async () =>
  (await API.get('bookings/reviews/my/')).data;

export const getWorkerEarnings = async () =>
  (await API.get('workers/earnings/')).data;

export const getWorkerComplaints = async () =>
  (await API.get('bookings/complaints/')).data;

export const getCategories = async () =>
  (await API.get('services/')).data;
