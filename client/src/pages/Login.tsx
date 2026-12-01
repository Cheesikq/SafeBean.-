import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [needCode, setNeedCode] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const { login } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault(); // Защита от перезагрузки страницы
        setError('');
        setLoading(true);

        try {
            await login(email, password, code.trim() || undefined);
            navigate('/');
        } catch (err: any) {
            const msg = err.response?.data?.error;

            // Если сервер запрашивает код 2FA, показываем поле
            if (msg === 'Требуется код 2FA') {
                setNeedCode(true);
            } else {
                setError(msg || 'Ошибка входа');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-color)' }}>
            <div style={{ width: 400, padding: 30, background: 'var(--panel-top)', borderRadius: 8, border: '1px solid var(--border-color)', boxShadow: '0 10px 30px rgba(0,0,0,0.3)' }}>
                <h2 style={{ textAlign: 'center', color: '#fff', marginTop: 0, marginBottom: 20 }}>
                    SafeBean <span>🫘</span>
                </h2>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
                    <div>
                        <label style={{ display: 'block', marginBottom: 5, fontSize: 13 }}>Email</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            disabled={needCode}
                            style={{ width: '100%', padding: 10 }}
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: 5, fontSize: 13 }}>Пароль</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            disabled={needCode}
                            style={{ width: '100%', padding: 10 }}
                        />
                    </div>

                    {needCode && (
                        <div>
                            <label style={{ display: 'block', marginBottom: 5, fontSize: 13, color: 'var(--accent-color)' }}>Код 2FA из приложения</label>
                            <input
                                type="text"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                placeholder="000000"
                                required
                                autoFocus
                                maxLength={6}
                                style={{ width: '100%', padding: 10, letterSpacing: 5, textAlign: 'center', fontSize: 18 }}
                            />
                        </div>
                    )}

                    {error && <div style={{ color: '#f38ba8', textAlign: 'center', fontSize: 13 }}>{error}</div>}

                    <button type="submit" disabled={loading} style={{ padding: 12, background: 'var(--accent-color)', color: '#000', fontWeight: 'bold', fontSize: 16, marginTop: 10 }}>
                        {loading ? 'Вход...' : needCode ? 'Подтвердить код' : 'Войти'}
                    </button>
                </form>
            </div>
        </div>
    );
}