import axios from 'axios'

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: API_BASE_URL
})

export const fetchSources = () =>
  api.get('/api/v1/sources').then(r => r.data)

export const fetchAlerts = () =>
  api.get('/api/v1/alerts').then(r => r.data)

export const injectAlert = (payload) =>
  api.post('/api/v1/alerts', payload).then(r => r.data)

export const submitFeedback = (alertId, verdict) =>
  api.post('/api/v1/feedback', { alert_id: alertId, verdict }).then(r => r.data)

export const checkHealth = () =>
  api.get('/health').then(r => r.data)

export default api