/**
 * API Client
 */

import axios from 'axios'
import { auth } from './firebase'

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
})

// Add auth token to requests
api.interceptors.request.use(async (config) => {
  const user = auth.currentUser
  if (user) {
    try {
      const token = await user.getIdToken()
      config.headers.Authorization = `Bearer ${token}`
    } catch (tokenError) {
      // If token fetch fails, continue without auth (for demo mode)
      console.warn('Failed to get auth token, continuing without auth header:', tokenError)
    }
  } else {
    // For demo users, add a special header to identify them
    // Check if we're in demo mode by checking localStorage or a global flag
    const demoUserId = typeof window !== 'undefined' ? localStorage.getItem('demo_user_id') : null
    if (demoUserId) {
      // Add demo user header so backend can identify demo users
      config.headers['X-Demo-User-Id'] = demoUserId
      // Create a dummy token for demo users (backend will handle this specially)
      config.headers.Authorization = `Bearer demo_${demoUserId}`
    }
  }
  return config
})

// Handle network errors gracefully
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
      console.warn('Backend server may not be running. Some features may not work.')
    }
    return Promise.reject(error)
  }
)

export default api

