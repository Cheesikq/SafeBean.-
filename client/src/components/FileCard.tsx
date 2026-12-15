import { useEffect, useState } from 'react';
import type { FileItem } from '../api/files';
import { formatSize } from '../utils/format';
import { api } from '../api';
import CopyButton from './CopyButton';

export default function FileCard({ item }: { item: FileItem }) {
    const [thumbnail, setThumbnail] = useState<string | null>(null);
    const [syncTime] = useState(() => Date.now());
    const [isHovered, setIsHovered] = useState(false);

    useEffect(() => {
        if (item.mimeType.startsWith('image/') && !item.hasPassword) {
            api.get(`/api/files/preview/${item.shortId}`, { responseType: 'blob' })
                .then(res => {
                    const url = URL.createObjectURL(res.data);
                    setThumbnail(`${url}#t=${syncTime}`);
                })
                .catch(() => setThumbnail(null));
        }
    }, [item.shortId, item.mimeType, item.hasPassword, syncTime]);

    const getRemainingTime = () => {
        if (!item.expiresAt) return 'Бессрочно';
        const diff = new Date(item.expiresAt).getTime() - Date.now();
        if (diff < 0) return 'Истек';
        const hours = Math.floor(diff / (1000 * 60 * 60));
        if (hours > 24) return `${Math.floor(hours / 24)} дн.`;
        if (hours > 0) return `${hours} ч.`;
        return 'Меньше часа';
    };

    const getRemainingDownloads = () => {
        if (item.maxDownloads === null) return 'Безлимит';
        const left = item.maxDownloads - item.downloadCount;
        return left > 0 ? left : 'Исчерпан';
    };

    const fileUrl = `${api.defaults.baseURL}/api/files/${item.shortId}`;

    return (
        <div
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            style={{
                display: 'flex', gap: 20, padding: 20,
                border: `1px solid ${isHovered ? 'var(--accent-color)' : 'var(--border-color)'}`,
                borderRadius: 12,
                background: 'var(--card-gradient)',
                alignItems: 'center',
                marginBottom: 15,
                transition: 'all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)',
                boxShadow: isHovered ? '0 10px 30px rgba(255, 140, 0, 0.15)' : '0 4px 15px rgba(0,0,0,0.3)',
                transform: isHovered ? 'translateY(-4px)' : 'translateY(0)'
            }}
        >
            <a href={`/file/${item.shortId}`} target="_blank" rel="noreferrer" style={{ width: 100, height: 100, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--input-bg)', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                {thumbnail ? (
                    <img src={thumbnail} alt="thumb" style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.3s ease', transform: isHovered ? 'scale(1.05)' : 'scale(1)' }} />
                ) : (
                    <span style={{ fontSize: 36 }}>{item.mimeType.startsWith('image/') ? '🖼️' : '📄'}</span>
                )}
            </a>

            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#fff', fontSize: 16 }}>
                    {item.originalName}
                </div>
                <div style={{ fontSize: 13, opacity: 0.7 }}>
                    {formatSize(item.size)} | {new Date(item.createdAt).toLocaleString()}
                </div>
                <div style={{ fontSize: 13, display: 'flex', gap: 10, color: 'var(--accent-color)' }}>
                    <span>[{item.accessType === 'public' ? 'Публичный' : 'По авторизации'}]</span>
                    <span>[Пароль: {item.hasPassword ? 'Да' : 'Нет'}]</span>
                </div>
                <div style={{ marginTop: 8 }}>
                    <CopyButton text={fileUrl} />
                </div>
            </div>

            <div style={{ textAlign: 'right', fontSize: 13, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div>Скачиваний: <span style={{ color: '#fff' }}>{getRemainingDownloads()}</span></div>
                <div>Жизнь: <span style={{ color: '#fff' }}>{getRemainingTime()}</span></div>
                <a href={fileUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 8, color: 'var(--accent-color)', fontWeight: 'bold' }}>
                    [Скачать]
                </a>
            </div>
        </div>
    );
}