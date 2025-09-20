import { create } from 'zustand';
import axios from 'axios';

// Setup API client with backend URL & cookies support
const apiClient = axios.create({
    baseURL: 'http://localhost:8000', // Your backend URL
    withCredentials: true,           // To send/receive cookies
});

const API_URL = '/api/users';

const useAuthStore = create((set) => ({
    isInitialized: false,
    userInfo: null,
    loading: false,
    error: null,

    // Initialize user from localStorage
    initializeApp: () => {
        try {
            const userInfo = JSON.parse(localStorage.getItem('userInfo'));
            if (userInfo) set({ userInfo });
        } catch (err) {
            console.error("Failed to parse user info from localStorage", err);
            localStorage.removeItem('userInfo');
        }
        set({ isInitialized: true });
    },

    clearError: () => set({ error: null }),
    finishLoading: () => set({ loading: false }),

    login: async (email, password) => {
        set({ loading: true, error: null });
        try {
            const { data } = await apiClient.post(`${API_URL}/login`, { email, password });
            localStorage.setItem('userInfo', JSON.stringify(data));
            set({ userInfo: data, loading: false });
        } catch (err) {
            console.error('Login error:', err.response?.data || err.message);
            const message = err.response?.data?.error || 'An unexpected error occurred.';
            set({ error: message, loading: false });
            throw new Error(message);
        }
    },

    register: async (username, email, password, phoneNumber) => {
        set({ loading: true, error: null });

        console.log("📝 Registering user:", { username, email, password, phoneNumber });

        // Validate before sending
        if (!username || !email || !password || !phoneNumber) {
            const message = "All fields are required for registration.";
            set({ error: message, loading: false });
            throw new Error(message);
        }

        try {
            const { data } = await apiClient.post(`${API_URL}/register`, {
                username,
                email,
                password,
                phoneNumber,
            });

            console.log("✅ Registration successful:", data);

            localStorage.setItem('userInfo', JSON.stringify(data));
            set({ userInfo: data, loading: false });
        } catch (err) {
            console.error('Registration error:', err.response?.data || err.message);
            const message = err.response?.data?.error || 'An unexpected error occurred.';
            set({ error: message, loading: false });
            throw new Error(message);
        }
    },

    logout: async () => {
        try {
            await apiClient.post(`${API_URL}/logout`);
        } catch (err) {
            console.error('Logout failed:', err);
        } finally {
            localStorage.removeItem('userInfo');
            set({ userInfo: null });
        }
    },

    forgotPassword: async (email) => {
        set({ loading: true, error: null });
        try {
            await apiClient.post(`${API_URL}/forgotpassword`, { email });
            set({ loading: false });
        } catch (err) {
            console.error('Forgot password error:', err.response?.data || err.message);
            const message = err.response?.data?.error || 'An unexpected error occurred.';
            set({ error: message, loading: false });
            throw new Error(message);
        }
    },

    resetPassword: async (email, otp, password) => {
        set({ loading: true, error: null });
        try {
            await apiClient.put(`${API_URL}/resetpassword`, { email, otp, password });
            set({ loading: false });
        } catch (err) {
            console.error('Reset password error:', err.response?.data || err.message);
            const message = err.response?.data?.error || 'An unexpected error occurred.';
            set({ error: message, loading: false });
            throw new Error(message);
        }
    },
}));

// Initialize once on load
useAuthStore.getState().initializeApp();

export default useAuthStore;
