import api from './api';

export const resumeService = {
  upload: (formData: FormData) =>
    api.post('/resume/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),

  analyze: (formData: FormData) =>
    api.post('/resume/analyze', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),

  updateSkills: (skills: string[]) => api.put('/resume/skills', { skills }),

  getAll: () => api.get('/resume'),

  getById: (id: string) => api.get(`/resume/${id}`),

  matchJob: (id: string, data: { jobTitle: string; company: string; jobDescription: string }) =>
    api.post(`/resume/${id}/match`, data),

  delete: (id: string) => api.delete(`/resume/${id}`),
};
