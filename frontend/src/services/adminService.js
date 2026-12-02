import API from './api';

export const getAdminStats = async () => (await API.get('admin/dashboard/')).data;

export const getAdminWorkers = async (status = '') =>
  (await API.get('admin/workers/', { params: status ? { status } : {} })).data;

export const verifyWorker = async (id, action) =>
  (await API.post(`admin/workers/${id}/verify/`, { action, verification_status: action })).data;

export const getAdminUsers = async () => (await API.get('admin/users/')).data;

export const updateUserStatus = async (id, is_active) =>
  (await API.post(`admin/users/${id}/status/`, { is_active })).data;

export const getAdminBookings = async (status = '') =>
  (await API.get('admin/bookings/', { params: status ? { status } : {} })).data;

export const cancelAdminBooking = async (id) =>
  (await API.post(`admin/bookings/${id}/cancel/`)).data;

export const getAdminReviews = async () =>
  (await API.get('admin/reviews/')).data;

export const getAdminServices = async () =>
  (await API.get('services/all/')).data;

export const addAdminService = async (payload) =>
  (await API.post('services/add/', payload)).data;

export const updateAdminService = async (id, payload) =>
  (await API.patch(`services/${id}/update/`, payload)).data;

export const deleteAdminService = async (id) =>
  (await API.delete(`services/${id}/delete/`)).data;

export const getAdminComplaints = async () =>
  (await API.get('admin/complaints/')).data;

export const resolveAdminComplaint = async (id, payload) =>
  (await API.post(`bookings/complaints/${id}/resolve/`, payload)).data;
