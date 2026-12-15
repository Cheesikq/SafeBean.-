import { useState } from 'react';
import { uploadFile } from '../api/files';

interface Props {
    onSuccess: () => void;
}

export default function FileUploadForm({ onSuccess }: Props) {
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);

    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [expiresInMinutes, setExpiresInMinutes] = useState('');
    const [maxDownloads, setMaxDownloads] = useState('');
    const [accessType, setAccessType] = useState('public');

    const [stripExif, setStripExif] = useState(false);
    const [saveHistory, setSaveHistory] = useState(true);
    const [showThumbnail, setShowThumbnail] = useState(true);

    const handleUpload = async () => {
        if (!file) return;
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            if (password) formData.append('password', password);
            if (expiresInMinutes) formData.append('expiresInMinutes', expiresInMinutes);
            if (maxDownloads) formData.append('maxDownloads', maxDownloads);
            formData.append('accessType', accessType);
            formData.append('saveHistory', saveHistory.toString());
            formData.append('showThumbnail', showThumbnail.toString());

            await uploadFile(formData);
            setFile(null);
            setPassword('');
            setExpiresInMinutes('');
            setMaxDownloads('');
            onSuccess();
        } catch (err: any) {
            alert(err.response?.data?.error || 'Ошибка загрузки');
        } finally {
            setUploading(false);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            setFile(e.dataTransfer.files[0]);
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, height: '100%', maxWidth: 600, margin: '0 auto' }}>

            <div style={{ background: 'var(--panel-top)', padding: 15, borderRadius: 8, border: '1px solid var(--border-color)' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: 14, color: '#fff' }}>Настройки файла</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

                    <div style={{ position: 'relative' }}>
                        <input
                            type={showPassword ? "text" : "password"}
                            placeholder="Пароль (от 4 до 15 символов)"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            minLength={4}
                            maxLength={15}
                            style={{ padding: 8, width: '100%', paddingRight: 40 }}
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            style={{ position: 'absolute', right: 5, top: 3, background: 'none', border: 'none', color: 'var(--text-color)', padding: 5 }}
                        >
                            {showPassword ? 'Скрыть' : 'Показать'}
                        </button>
                    </div>

                    <div style={{ display: 'flex', gap: 10 }}>
                        <select value={expiresInMinutes} onChange={e => setExpiresInMinutes(e.target.value)} style={{ padding: 8, flex: 1 }}>
                            <option value="">Бессрочно</option>
                            <option value="1">1 минута</option>
                            <option value="3">3 минуты</option>
                            <option value="5">5 минут</option>
                            <option value="10">10 минут</option>
                            <option value="30">30 минут</option>
                            <option value="60">1 час</option>
                            <option value="180">3 часа</option>
                            <option value="360">6 часов</option>
                            <option value="720">12 часов</option>
                            <option value="1440">24 часа</option>
                            <option value="2880">48 часов</option>
                            <option value="4320">72 часа</option>
                        </select>

                        <select value={maxDownloads} onChange={e => setMaxDownloads(e.target.value)} style={{ padding: 8, flex: 1 }}>
                            <option value="">Безлимит скачиваний</option>
                            <option value="1">1 скачивание</option>
                            <option value="3">3 скачивания</option>
                            <option value="5">5 скачиваний</option>
                            <option value="10">10 скачиваний</option>
                            <option value="50">50 скачиваний</option>
                            <option value="100">100 скачиваний</option>
                        </select>
                    </div>

                    <select value={accessType} onChange={e => setAccessType(e.target.value)} style={{ padding: 8 }}>
                        <option value="public">Доступен всем по ссылке</option>
                        <option value="auth">Только для авторизованных</option>
                    </select>
                </div>
            </div>

            <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                style={{ height: 200, border: `2px dashed ${isDragging ? 'var(--accent-color)' : 'var(--border-color)'}`, borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: isDragging ? 'rgba(122, 162, 247, 0.1)' : 'var(--input-bg)', transition: 'all 0.25s ease', cursor: 'pointer', flexShrink: 0 }}
                onClick={() => document.getElementById('fileInput')?.click()}
            >
                <input id="fileInput" type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} style={{ display: 'none' }} />
                <p style={{ margin: 0, fontSize: 16, color: '#fff' }}>{file ? `Выбран: ${file.name}` : 'Перенесите сюда ваш файл'}</p>
                <p style={{ fontSize: 12, opacity: 0.6, marginTop: 8 }}>или нажмите, чтобы выбрать</p>
            </div>

            <button onClick={handleUpload} disabled={!file || uploading} style={{ padding: '12px', fontSize: 16, background: 'var(--accent-color)', color: '#000', fontWeight: 'bold' }}>
                {uploading ? 'Загрузка...' : 'Загрузить'}
            </button>

            <div style={{ background: 'var(--panel-bottom)', padding: 15, borderRadius: 8, border: '1px solid var(--border-color)' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: 14, color: '#fff' }}>Общие настройки</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                        <input type="checkbox" checked={stripExif} onChange={e => setStripExif(e.target.checked)} /> Удалять EXIF (только для изображений)
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                        <input type="checkbox" checked={saveHistory} onChange={e => setSaveHistory(e.target.checked)} /> Сохранять в историю
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                        <input type="checkbox" checked={showThumbnail} onChange={e => setShowThumbnail(e.target.checked)} /> Показывать миниатюры
                    </label>
                </div>
            </div>

        </div>
    );
}