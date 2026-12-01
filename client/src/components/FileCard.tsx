import { useEffect, useState } from 'react';
import type { FileItem } from '../api/files';
import { formatSize } from '../utils/format';
import { api } from '../api';
import CopyButton from './CopyButton';

export default function FileCard({ item }: { item: FileItem }) {
    const [thumbnail, setThumbnail] = useState<string | null>(null);
    const [syncTime] = useState(() => Date.now());

    useEffect(() => {
        if (item.mimeType.startsWith('image/') && !item.hasPassword) {
            api.get(`/api/files/${item.shortId}/preview`, { responseType: 'blob' })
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

    const fileUrl = `http://127.0.0.1:3000/api/files/${item.shortId}`;

    return (
        <div style={{ display: 'flex', gap: 15, padding: 15, border: '1px solid var(--border-color)', borderRadius: 8, background: 'var(--panel-top)', alignItems: 'center', marginBottom: 10, transition: 'all 0.2s ease', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
            <a href={`/file/${item.shortId}`} target="_blank" rel="noreferrer" style={{ width: 60, height: 60, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-color)', borderRadius: 4, overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                {thumbnail ? (
                    <img src={thumbnail} alt="thumb" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                    <span style={{ fontSize: 24 }}>{item.mimeType.startsWith('image/') ? '🖼️' : '📄'}</span>
                )}
            </a>

            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#fff', fontSize: 15 }}>
                    {item.originalName}
                </div>
                <div style={{ fontSize: 12, opacity: 0.7, whiteSpace: 'nowrap' }}>
                    {formatSize(item.size)} | {new Date(item.createdAt).toLocaleDateString()}
                </div>
                <div style={{ fontSize: 12, display: 'flex', gap: 10, color: 'var(--accent-color)' }}>
                    <span>[{item.accessType === 'public' ? 'Публичный' : 'По авторизации'}]</span>
                    <span>[Пароль: {item.hasPassword ? 'Да' : 'Нет'}]</span>
                </div>
                <div style={{ marginTop: 4 }}>
                    <CopyButton text={fileUrl} />
                </div>
            </div>

            <div style={{ textAlign: 'right', fontSize: 12, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div>Скачиваний: <span style={{ color: '#fff' }}>{getRemainingDownloads()}</span></div>
                <div>Срок жизни файла: <span style={{ color: '#fff' }}>{getRemainingTime()}</span></div>
                <a href={fileUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 4, color: 'var(--accent-color)' }}>
                    [Скачать]
                </a>
            </div>
        </div>
    );
}