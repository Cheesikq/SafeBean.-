import axios from 'axios';

export const api = axios.create({
    baseURL: 'http://127.0.0.1:3000',
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        // Проверяем, не является ли ошибка попыткой входа
        const isLoginRequest = error.config && error.config.url && error.config.url.includes('/api/auth/login');

        // Если токен протух (401) и это НЕ запрос на вход, тогда выкидываем на логин
        if (error.response && error.response.status === 401 && !isLoginRequest) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            // Проверка, чтобы не было бесконечного цикла перезагрузок
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);