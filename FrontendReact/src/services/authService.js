const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

const handleResponse = async (response) => {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.message || 'Ocurrió un error en la petición');
    error.status = response.status;
    error.errors = data?.errors || [];
    throw error;
  }

  return data;
};

export const authService = {
  // Iniciar Sesión (POST /api/v1/auth/login)
  login: async (credentials) => {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });

    const result = await handleResponse(response);

    if (result?.data?.token) {
      localStorage.setItem('token', result.data.token);
      localStorage.setItem('user', JSON.stringify(result.data.user));
    }

    return result.data;
  },

  // Registrar Usuario (POST /api/v1/users)
  register: async (userData) => {
    const response = await fetch(`${API_URL}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });

    const result = await handleResponse(response);
    return result.data;
  },

  // Cerrar Sesión
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  // Obtener Token
  getToken: () => localStorage.getItem('token'),

  // Obtener Usuario Actual
  getCurrentUser: () => {
    const userStr = localStorage.getItem('user');
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  }
};