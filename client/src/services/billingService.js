import api from './api';

export const billingService = {
  status: () => api.get('/billing/status'),
  history: () => api.get('/billing/history'),
  esewaStart: (months) => api.post('/billing/esewa/start', { months }),
  esewaVerify: (data) => api.post('/billing/esewa/verify', { data }),
  khaltiStart: (months) => api.post('/billing/khalti/start', { months }),
  khaltiVerify: (pidx) => api.post('/billing/khalti/verify', { pidx }),
  manual: (body) => api.post('/billing/manual', body),
  adminPending: () => api.get('/billing/admin/pending'),
  adminApprove: (id) => api.post(`/billing/admin/${id}/approve`),
  adminReject: (id, reason) => api.post(`/billing/admin/${id}/reject`, { reason }),
};

// Tells other parts of the app (header chip, POS banner) to reload the plan status.
export const refreshBilling = () => window.dispatchEvent(new Event('billing:refresh'));

export default billingService;
