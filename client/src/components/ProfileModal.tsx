import { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

interface Props {
    onClose: () => void;
}

export default function ProfileModal({ onClose }: Props) {
    const { user, logout, updateUser } = useAuth();
    const [tab, setTab] = useState<'general' | '2fa' | 'stats'>('general');

    const [username, setUsername] = useState(user?.username || '');
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [msg, setMsg] = useState({ text: '', isError: false });

    const fileInputRef = useRef<HTMLInputElement>(null);

    const [is2FAEnabled, setIs2FAEnabled] = useState(false);
    const [qrCode, setQrCode] = useState('');
    const [secret, setSecret] = useState('');
    const [twoFaCode, setTwoFaCode] = useState('');

    const [stats, setStats] = useState<any>(null);
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        setTimeout(() => setIsVisible(true), 10);
        if (tab === 'stats') {
            api.get('/api/users/stats').then(res => setStats(res.data)).catch(() => {});
        }
        if (tab === '2fa') {
            api.get('/api/2fa/status').then(res => setIs2FAEnabled(res.data.enabled)).catch(() => {});
        }
    }, [tab]);

    const handleClose = () => {
        setIsVisible(false);
        setTimeout(onClose, 200);
    };

    const handleUpdateUsername = async () => {
        try {
            setMsg({ text: '', isError: false });
            await api.patch('/api/users/profile', { username });
            updateUser({ username });
            setMsg({ text: 'Никнейм обновлен!', isError: false });
        } catch (err: any) {
            setMsg({ text: err.response?.data?.error || 'Ошибка', isError: true });
        }
    };

    const handleChangePassword = async () => {
        if (newPassword !== confirmPassword) {
            return setMsg({ text: 'Пароли не совпадают', isError: true });
        }
        try {
            setMsg({ text: '', isError: false });
            await api.patch('/api/users/profile', { oldPassword, newPassword });
            setMsg({ text: 'Пароль изменен!', isError: false });
            setOldPassword(''); setNewPassword(''); setConfirmPassword('');
        } catch (err: any) {
            setMsg({ text: err.response?.data?.error || 'Ошибка', isError: true });
        }
    };

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const formData = new FormData();
        formData.append('file', file);
        try {
            const res = await api.post('/api/users/avatar', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
            updateUser({ avatarUrl: res.data.avatarUrl });
            setMsg({ text: 'Аватарка обновлена!', isError: false });
        } catch (err: any) {
            setMsg({ text: err.response?.data?.error || 'Ошибка', isError: true });
        } finally {
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleSetup2FA = async () => {
        try {
            const res = await api.post('/api/2fa/setup');
            setQrCode(res.data.qrCodeDataUrl);
            setSecret(res.data.secret);
        } catch (err: any) {
            setMsg({ text: err.response?.data?.error || 'Ошибка', isError: true });
        }
    };

    const handleVerify2FA = async () => {
        try {
            await api.post('/api/2fa/verify', { code: twoFaCode });
            setIs2FAEnabled(true);
            setQrCode('');
            setMsg({ text: '2FA успешно включена!', isError: false });
        } catch (err: any) {
            setMsg({ text: 'Неверный код', isError: true });
        }
    };

    const handleDisable2FA = async () => {
        if (!confirm('Отключить двухфакторную аутентификацию?')) return;
        try {
            await api.post('/api/2fa/disable');
            setIs2FAEnabled(false);
            setMsg({ text: '2FA отключена', isError: false });
        } catch (err) {
            setMsg({ text: 'Ошибка отключения', isError: true });
        }
    };

    const handleDeleteAccount = async () => {
        const doubleCheck = prompt('Введите ваш никнейм для подтверждения удаления:');
        if (doubleCheck === user?.username) {
            await api.delete('/api/users/profile');
            logout();
        } else if (doubleCheck !== null) {
            alert('Никнейм не совпадает. Удаление отменено.');
        }
    };

    return (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: isVisible ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, transition: 'background 0.2s ease' }}>
            <div style={{ background: 'var(--panel-top)', width: 500, height: 650, borderRadius: 8, border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', transform: isVisible ? 'scale(1)' : 'scale(0.95)', opacity: isVisible ? 1 : 0, transition: 'all 0.2s ease' }}>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: 15, borderBottom: '1px solid var(--border-color)' }}>
                    <h3 style={{ margin: 0, color: '#fff' }}>Личный кабинет</h3>
                    <button onClick={handleClose} style={{ background: 'none', border: 'none', color: 'var(--text-color)', fontSize: 20, cursor: 'pointer' }}>×</button>
                </div>

                <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)' }}>
                    <button onClick={() => setTab('general')} style={{ flex: 1, padding: 10, background: tab === 'general' ? 'var(--panel-bottom)' : 'transparent', border: 'none', color: tab === 'general' ? 'var(--accent-color)' : 'var(--text-color)', cursor: 'pointer' }}>Основное</button>
                    <button onClick={() => setTab('2fa')} style={{ flex: 1, padding: 10, background: tab === '2fa' ? 'var(--panel-bottom)' : 'transparent', border: 'none', color: tab === '2fa' ? 'var(--accent-color)' : 'var(--text-color)', cursor: 'pointer' }}>2FA</button>
                    <button onClick={() => setTab('stats')} style={{ flex: 1, padding: 10, background: tab === 'stats' ? 'var(--panel-bottom)' : 'transparent', border: 'none', color: tab === 'stats' ? 'var(--accent-color)' : 'var(--text-color)', cursor: 'pointer' }}>Статистика</button>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>

                    {tab === 'general' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 10 }}>
                                <div style={{ width: 100, height: 100, borderRadius: 12, background: 'var(--input-bg)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                                    {user?.avatarUrl ? (
                                        <img src={`http://127.0.0.1:3000${user.avatarUrl}`} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : '👤'}
                                </div>
                                <div>
                                    <button onClick={() => fileInputRef.current?.click()} style={{ padding: '6px 12px', fontSize: 13 }}>Сменить аватарку</button>
                                    <div style={{ fontSize: 11, opacity: 0.6, marginTop: 6, lineHeight: 1.4 }}>
                                        Форматы: JPG, PNG, WEBP, GIF<br/>
                                        Разрешение: до 256x256<br/>
                                        Вес: до 5 МБ
                                    </div>
                                    <input type="file" ref={fileInputRef} onChange={handleAvatarUpload} style={{ display: 'none' }} accept="image/*" />
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', marginBottom: 5, fontSize: 13 }}>Никнейм</label>
                                <div style={{ display: 'flex', gap: 10 }}>
                                    <input type="text" value={username} onChange={e => setUsername(e.target.value)} style={{ flex: 1, padding: 8 }} />
                                    <button onClick={handleUpdateUsername} style={{ padding: '0 15px' }}>Сохранить</button>
                                </div>
                            </div>

                            <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '10px 0' }} />

                            <div>
                                <label style={{ display: 'block', marginBottom: 5, fontSize: 13 }}>Текущий пароль</label>
                                <input type="password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} style={{ width: '100%', padding: 8 }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: 5, fontSize: 13 }}>Новый пароль</label>
                                <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} style={{ width: '100%', padding: 8 }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: 5, fontSize: 13 }}>Подтвердите пароль</label>
                                <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} style={{ width: '100%', padding: 8 }} />
                            </div>
                            <button onClick={handleChangePassword} style={{ padding: 10, background: 'var(--accent-color)', color: '#000', fontWeight: 'bold' }}>Сменить пароль</button>

                            {msg.text && <div style={{ color: msg.isError ? '#f38ba8' : '#a6e3a1', textAlign: 'center', marginTop: 10 }}>{msg.text}</div>}

                            <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', marginTop: 'auto' }} />
                            <button onClick={handleDeleteAccount} style={{ padding: 10, background: 'transparent', color: '#f38ba8', border: '1px solid #f38ba8', marginTop: 10 }}>Удалить аккаунт</button>
                        </div>
                    )}

                    {tab === '2fa' && (
                        <div style={{ textAlign: 'center' }}>
                            {is2FAEnabled ? (
                                <div style={{ padding: 20 }}>
                                    <h4 style={{ color: '#a6e3a1' }}>2FA включена</h4>
                                    <p style={{ opacity: 0.8 }}>Ваш аккаунт защищен двухфакторной аутентификацией.</p>
                                    <button onClick={handleDisable2FA} style={{ padding: 10, background: 'transparent', color: '#f38ba8', border: '1px solid #f38ba8', marginTop: 20 }}>Отключить 2FA</button>
                                </div>
                            ) : qrCode ? (
                                <>
                                    <p>Отсканируйте QR-код в мобильном аутентификаторе:</p>
                                    <img src={qrCode} alt="QR" style={{ width: 200, height: 200, background: '#fff', padding: 10, borderRadius: 8 }} />
                                    <p style={{ fontSize: 12, opacity: 0.7 }}>Или введите код вручную: {secret}</p>
                                    <input type="text" placeholder="Введите 6-значный код" value={twoFaCode} onChange={e => setTwoFaCode(e.target.value)} style={{ padding: 8, width: '100%', marginBottom: 10 }} />
                                    <button onClick={handleVerify2FA} style={{ padding: 10, width: '100%', background: 'var(--accent-color)', color: '#000' }}>Подтвердить</button>
                                </>
                            ) : (
                                <>
                                    <p>Защитите свой аккаунт с помощью двухфакторной аутентификации.</p>
                                    <button onClick={handleSetup2FA} style={{ padding: 10, background: 'var(--accent-color)', color: '#000' }}>Включить 2FA</button>
                                </>
                            )}
                            {msg.text && <div style={{ color: msg.isError ? '#f38ba8' : '#a6e3a1', textAlign: 'center', marginTop: 10 }}>{msg.text}</div>}
                        </div>
                    )}

                    {tab === 'stats' && stats && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: 10, background: 'var(--panel-bottom)', borderRadius: 4 }}>
                                <span>Всего файлов:</span> <span>{stats.filesCount}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: 10, background: 'var(--panel-bottom)', borderRadius: 4 }}>
                                <span>Всего скачиваний:</span> <span>{stats.totalDownloads}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: 10, background: 'var(--panel-bottom)', borderRadius: 4 }}>
                                <span>Занято места:</span> <span>{(stats.totalSizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: 10, background: 'var(--panel-bottom)', borderRadius: 4 }}>
                                <span>Создано текстов:</span> <span>{stats.textsCount}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: 10, background: 'var(--panel-bottom)', borderRadius: 4 }}>
                                <span>Символов напечатано:</span> <span>{stats.totalChars}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: 10, background: 'var(--panel-bottom)', borderRadius: 4 }}>
                                <span>Любимый язык:</span> <span style={{ color: 'var(--accent-color)' }}>{stats.favoriteLanguage}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: 10, background: 'var(--panel-bottom)', borderRadius: 4 }}>
                                <span>Частый формат:</span> <span style={{ color: 'var(--accent-color)' }}>{stats.favoriteFormat}</span>
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
}