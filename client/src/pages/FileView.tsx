import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { formatSize } from '../utils/format';

export default function FileView() {
    const { shortId } = useParams<{ shortId: string }>();
    const navigate = useNavigate();
    const [fileInfo, setFileInfo] = useState<any>(null);
    const [error, setError] = useState('');
    const [isVisible, setIsVisible] = useState(false);

    const [password, setPassword] = useState('');
    const [isUnlocked, setIsUnlocked] = useState(false);
    const [passwordError, setPasswordError] = useState('');

    useEffect(() => {
        setTimeout(() => setIsVisible(true), 50);
        api.get(`/api/files/info/${shortId}`)
            .then(res => {
                setFileInfo(res.data.file);
                if (!res.data.file.hasPassword) setIsUnlocked(true);
            })
            .catch(err => setError(err.response?.data?.error || 'Ошибка загрузки'));
    }, [shortId]);

    const handlePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordError('');
        try {
            // Делаем запрос на превью с паролем, чтобы проверить его
            await api.get(`/api/files/preview/${shortId}`, {
                params: { password },
                responseType: 'blob'
            });
            setIsUnlocked(true);
        } catch (err: any) {
            setPasswordError(err.response?.data?.error || 'Неверный пароль');
        }
    };

    if (error) return <div style={{ padding: 20, color: '#f38ba8' }}>{error}</div>;
    if (!fileInfo) return <div style={{ padding: 20 }}>Загрузка...</div>;

    const isImage = fileInfo.mimeType.startsWith('image/');
    const isVideo = fileInfo.mimeType.startsWith('video/');
    const isAudio = fileInfo.mimeType.startsWith('audio/');
    const isText = fileInfo.mimeType.startsWith('text/') || fileInfo.mimeType === 'application/json';

    const baseUrl = api.defaults.baseURL;
    const fileUrl = `${baseUrl}/api/files/${shortId}`;
    const previewUrl = `${baseUrl}/api/files/preview/${shortId}${password ? `?password=${password}` : ''}`;
    const downloadUrl = `${fileUrl}${password ? `?password=${password}` : ''}`;

    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg-color)' }}>
            <div style={{
                width: 600, padding: 20, background: 'var(--card-gradient)', borderRadius: 12, border: '1px solid var(--border-color)',
                boxShadow: '0 10px 30px rgba(0,0,0,0.5)', transform: isVisible ? 'translateY(0)' : 'translateY(20px)', opacity: isVisible ? 1 : 0,
                transition: 'all 0.3s ease'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 15 }}>
                    <h3 style={{ margin: 0, color: '#fff', wordBreak: 'break-all' }}>{fileInfo.originalName}</h3>
                    <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', color: 'var(--text-color)', cursor: 'pointer', fontSize: 20 }}>×</button>
                </div>

                <div style={{ background: 'var(--input-bg)', borderRadius: 8, overflow: 'hidden', minHeight: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20, border: '1px solid var(--border-color)' }}>

                    {!isUnlocked ? (
                        <form onSubmit={handlePasswordSubmit} style={{ padding: 20, textAlign: 'center', width: '100%' }}>
                            <p style={{ marginTop: 0 }}>Файл защищен паролем</p>
                            <input
                                type="password"
                                placeholder="Введите пароль"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                style={{ padding: 10, width: '80%', maxWidth: 300, marginBottom: 10 }}
                            />
                            {passwordError && <div style={{ color: '#f38ba8', fontSize: 12, marginBottom: 10 }}>{passwordError}</div>}
                            <button type="submit" style={{ padding: '8px 20px', background: 'var(--accent-color)', color: '#000', fontWeight: 'bold' }}>Разблокировать</button>
                        </form>
                    ) : isImage ? (
                        <img src={previewUrl} alt="preview" style={{ maxWidth: '100%', maxHeight: 400, objectFit: 'contain' }} />
                    ) : isVideo ? (
                        <video src={previewUrl} controls style={{ maxWidth: '100%', maxHeight: 400 }} />
                    ) : isAudio ? (
                        <audio src={previewUrl} controls style={{ width: '80%' }} />
                    ) : isText ? (
                        <div style={{ padding: 20, width: '100%', height: 300, overflow: 'auto', fontFamily: 'monospace', fontSize: 13, whiteSpace: 'pre-wrap' }}>
                            <iframe src={previewUrl} style={{ width: '100%', height: '100%', border: 'none' }} title="preview" />
                        </div>
                    ) : (
                        <div style={{ fontSize: 48 }}>📄</div>
                    )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, opacity: 0.8, marginBottom: 20 }}>
                    <div>
                        <div>Автор: <span style={{ color: 'var(--accent-color)' }}>{fileInfo.username || 'Неизвестен'}</span></div>
                        <div>Дата: {new Date(fileInfo.createdAt).toLocaleString()}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div>Размер: {formatSize(fileInfo.size)}</div>
                        <div>Формат: {fileInfo.mimeType.split('/')[1] || 'unknown'}</div>
                    </div>
                </div>

                <a href={downloadUrl} target="_blank" rel="noreferrer" style={{ display: 'block', textAlign: 'center', padding: 12, background: 'var(--accent-color)', color: '#000', fontWeight: 'bold', borderRadius: 6, textDecoration: 'none' }}>
                    {isUnlocked ? 'Скачать файл' : 'Скачать (может потребовать пароль)'}
                </a>
            </div>
        </div>
    );
}