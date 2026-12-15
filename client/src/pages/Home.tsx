import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getHistory } from '../api/files';
import type { FileItem } from '../api/files';
import FileUploadForm from '../components/FileUploadForm';
import FileHistoryList from '../components/FileHistoryList';
import TextUploadForm from '../components/TextUploadForm';
import ProfileModal from '../components/ProfileModal';

export default function Home() {
    const { user, logout } = useAuth();
    const [history, setHistory] = useState<FileItem[]>([]);
    const [isProfileOpen, setIsProfileOpen] = useState(false);

    // Инициализация из localStorage
    const [activeTab, setActiveTab] = useState<'file' | 'text'>(() => {
        const saved = localStorage.getItem('activeTab');
        return (saved === 'file' || saved === 'text') ? saved : 'text';
    });

    // Сохранение в localStorage при изменении
    useEffect(() => {
        localStorage.setItem('activeTab', activeTab);
    }, [activeTab]);

    const fetchHistory = async () => {
        try {
            const res = await getHistory();
            setHistory(res.data.history);
        } catch (err) {
            console.error('Ошибка загрузки истории', err);
        }
    };

    useEffect(() => { fetchHistory(); }, []);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <header style={{ display: 'flex', flexWrap: 'wrap', gap: 15, alignItems: 'center', padding: '10px 20px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-color)' }}>
                <h2 style={{ margin: 0, fontSize: 20, display: 'flex', alignItems: 'center', gap: 8, color: '#fff' }}>
                    SafeBean <span>🫘🥫</span>
                </h2>

                <div style={{ display: 'flex', gap: 10 }}>
                    <button onClick={() => setActiveTab('text')} style={{ padding: '5px 15px', background: activeTab === 'text' ? 'var(--accent-color)' : 'transparent', color: activeTab === 'text' ? '#000' : 'var(--text-color)', border: '1px solid var(--border-color)' }}>Текст</button>
                    <button onClick={() => setActiveTab('file')} style={{ padding: '5px 15px', background: activeTab === 'file' ? 'var(--accent-color)' : 'transparent', color: activeTab === 'file' ? '#000' : 'var(--text-color)', border: '1px solid var(--border-color)' }}>Файл</button>
                </div>

                <div style={{ marginLeft: 'auto', display: 'flex', gap: 15, alignItems: 'center' }}>
                    {user?.role === 'admin' && <button onClick={() => window.location.href = '/admin'} style={{ padding: '5px 10px' }}>Админ</button>}
                    <button onClick={() => setIsProfileOpen(true)} style={{ background: 'none', border: 'none', color: 'var(--accent-color)', textDecoration: 'underline', padding: 0 }}>
                        {user?.username}
                    </button>
                    <button onClick={logout} style={{ padding: '5px 10px' }}>Выйти</button>
                </div>
            </header>

            <main style={{ flex: 1, overflow: 'hidden', display: 'flex' }}>
                {activeTab === 'text' ? (
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%' }}>
                        <TextUploadForm onSuccess={(shortId) => navigator.clipboard.writeText(`${window.location.origin}/text/${shortId}`)} />
                    </div>
                ) : (
                    <>
                        <div style={{ flex: '0 0 40%', minWidth: 350, padding: 20, borderRight: '1px solid var(--border-color)', overflowY: 'auto', display: 'flex', flexDirection: 'column', background: 'var(--bg-color)' }}>
                            <h3 style={{ marginTop: 0, color: '#fff' }}>Загрузка файла</h3>
                            <FileUploadForm onSuccess={fetchHistory} />
                        </div>

                        <div style={{ flex: '1 1 60%', padding: 20, overflowY: 'auto', background: 'var(--bg-color)' }}>
                            <h3 style={{ marginTop: 0, borderBottom: '1px solid var(--border-color)', paddingBottom: 10, color: '#fff' }}>История файлов</h3>
                            <FileHistoryList history={history} />
                        </div>
                    </>
                )}
            </main>
            {isProfileOpen && <ProfileModal onClose={() => setIsProfileOpen(false)} />}
        </div>
    );
}