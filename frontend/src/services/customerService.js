import API from './api';

export const getCategories = async () => (await API.get('services/')).data;

export const getNearbyWorkers = async (latitude, longitude, radius = 10, service = '') =>
  (await API.get('workers/nearby/', { params: { latitude, longitude, radius, ...(service ? { service } : {}) } })).data;

export const getWorkerDetail = async (workerId) => (await API.get(`workers/${workerId}/`)).data;

export const createBooking = async (payload) => (await API.post('bookings/create/', payload)).data;

export const getMyBookings = async () => (await API.get('bookings/my/')).data;

export const cancelBooking = async (id) => (await API.post(`bookings/${id}/cancel/`)).data;

export const getNotifications = async () => (await API.get('bookings/notifications/')).data;

export const markNotificationRead = async (id) => (await API.post(`bookings/notifications/${id}/read/`)).data;

export const markAllNotificationsRead = async () => (await API.post('bookings/notifications/read-all/')).data;

export const createReview = async (payload) => (await API.post('bookings/reviews/create/', payload)).data;

export const getCustomerProfile = async () => (await API.get('auth/customer/profile/')).data;

export const updateCustomerProfile = async (payload) => (await API.patch('auth/customer/profile/', payload)).data;

export const trackBooking = async (id) => (await API.get(`bookings/${id}/track/`)).data;

export const payBooking = async (id, payload) => (await API.post(`bookings/${id}/pay/`, payload)).data;

export const createComplaint = async (bookingId, payload) =>
  (await API.post(`bookings/${bookingId}/complaint/`, payload)).data;

export const getMyComplaints = async () => (await API.get('bookings/complaints/')).data;
