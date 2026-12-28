// API Configuration
// Change this to your deployed backend URL
// export const API_BASE_URL = 'https://fintracker-xo80.onrender.com/api';
// export const API_BASE_URL = 'http://localhost:8080/api';

//Azure App Service
export const API_BASE_URL = 'https://wealthtracker-backend-app-243.azurewebsites.net/api';

import { getAuthTokenCookie } from '@/utils/authCookies';

// Helper to get auth token from cookie
export const getAuthToken = () => getAuthTokenCookie();

// Helper to set auth headers
export const getAuthHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${getAuthToken()}`
});
