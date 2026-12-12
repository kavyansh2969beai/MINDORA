const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '')

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000'

export default API_BASE_URL