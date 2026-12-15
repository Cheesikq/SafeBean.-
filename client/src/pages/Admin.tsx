import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const actionTranslations: Record<string, string> = {
    TEXT_CREATE: 'Создание текста',
    TEXT_VIEW: 'Просмотр текста',
    TEXT_DELETE: 'Удаление текста',
    FAILED_LOGIN: 'Неудачный вход',
    FAILED_2FA: 'Ошибка 2FA',
    FILE_DOWNLOAD: 'Скачивание файла',
    FILE_UPLOAD: 'Загрузка файла',
    FILE_DELETE: 'Удаление файла',
    RATE_LIMIT_LOGIN: 'Блокировка (вход)',
    RATE_LIMIT_UPLOAD: 'Блокировка (загрузка)',
};

export default function Admin() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [tab, setTab] = useState<'dashboard' | 'stats' | 'pending' | 'users' | 'logs'>('dashboard');

    const [analytics, setAnalytics] = useState<any>(null);
    const [prevStats, setPrevStats] = useState({ ram: 0, cpu: 0 });

    const [stats, setStats] = useState<any>(null);
    const [pending, setPending] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);
    const [logs, setLogs] = useState<any[]>([]);
    const [logPage, setLogPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    const fetchData = async () => {
        try {
            if (tab === 'stats') {
                const res = await api.get('/api/admin/stats');
                setStats(res.data);
            } else if (tab === 'pending') {
                const res = await api.get('/api/admin/pending');
                setPending(res.data.pendingUsers);
            } else if (tab === 'users') {
                const res = await api.get('/api/admin/users');
                setUsers(res.data.users);
            } else if (tab === 'logs') {
                const res = await api.get(`/api/admin/logs?page=${logPage}`);
                setLogs(res.data.logs);
                setTotalPages(res.data.totalPages);
            }
        } catch (err) { console.error(err); }
    };

    const fetchSystemMetrics = async () => {
        try {
            const res = await api.get('/api/admin/analytics');
            setAnalytics((prev: any) => {
                if (prev) {
                    setPrevStats({
                        ram: prev.system.memoryUsed,
                        cpu: prev.system.cpuPercent
                    });
                }
                return res.data;
            });
        } catch (err) { console.error(err); }
    };

    useEffect(() => { fetchData(); }, [tab, logPage]);

    useEffect(() => {
        if (tab === 'dashboard') {
            fetchSystemMetrics();
            const interval = setInterval(fetchSystemMetrics, 1000);
            return () => clearInterval(interval);
        }
    }, [tab]);

    const handleApprove = async (id: string) => { await api.post(`/api/admin/approve/${id}`); fetchData(); };
    const handleReject = async (id: string) => { if (confirm('Отклонить?')) { await api.delete(`/api/admin/reject/${id}`); fetchData(); } };
    const handleChangeRole = async (id: string, role: string) => {
        try { await api.patch(`/api/admin/users/${id}/role`, { role }); fetchData(); } catch (err: any) { alert(err.response?.data?.error); }
    };
    const handleDeleteUser = async (id: string) => {
        if (confirm('Удалить?')) { try { await api.delete(`/api/admin/users/${id}`); fetchData(); } catch (err: any) { alert(err.response?.data?.error); } }
    };
    const downloadLogs = async () => {
        try {
            const res = await api.get('/api/admin/logs/download', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            link.setAttribute('download', `logs_${dateStr}.log`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) { alert('Ошибка скачивания'); }
    };

    if (user?.role !== 'admin') return <div style={{ padding: 20, color: '#f38ba8' }}>Доступ запрещен.</div>;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg-color)' }}>
            <header style={{ display: 'flex', alignItems: 'center', padding: '8px 15px', borderBottom: '1px solid var(--border-color)', background: 'var(--panel-top)' }}>
                <h2 style={{ margin: 0, fontSize: 18, color: '#f38ba8' }}>Админ-панель</h2>
                <button onClick={() => navigate('/')} style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: 13 }}>На главную</button>
            </header>

            <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                <div style={{ width: 180, background: 'var(--panel-bottom)', borderRight: '1px solid var(--border-color)', padding: 5, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {(['dashboard', 'stats', 'pending', 'users', 'logs'] as const).map(t => (
                        <button key={t} onClick={() => { setTab(t); setLogPage(1); }} style={{ textAlign: 'left', padding: '8px 10px', background: tab === t ? 'var(--input-bg)' : 'transparent', color: tab === t ? 'var(--accent-color)' : 'var(--text-color)', border: 'none', fontSize: 13, borderRadius: 4 }}>
                            {t === 'dashboard' ? 'Дашборд' : t === 'stats' ? 'Статистика' : t === 'pending' ? 'Заявки' : t === 'users' ? 'Пользователи' : 'Логи'}
                        </button>
                    ))}
                </div>

                <div style={{ flex: 1, padding: 15, overflowY: 'auto' }}>

                    {tab === 'dashboard' && analytics && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
                                <LiveStatCard
                                    title="RAM (Node.js)"
                                    value={`${(analytics.system.memoryUsed / (1024 * 1024)).toFixed(1)} MB`}
                                    delta={(analytics.system.memoryUsed - prevStats.ram) / (1024 * 1024)}
                                    unit="MB"
                                />
                                <LiveStatCard
                                    title="Загрузка CPU"
                                    value={`${analytics.system.cpuPercent.toFixed(1)} %`}
                                    delta={analytics.system.cpuPercent - prevStats.cpu}
                                    unit="%"
                                />
                                <StatCard title="Аптайм сервера" value={`${Math.floor(analytics.system.uptime / 60)} мин`} />
                                <StatCard title="Размер БД" value={`${(analytics.database.sizeBytes / (1024 * 1024)).toFixed(1)} MB`} />
                                <StatCard title="Вес файлов" value={`${(analytics.database.filesSizeBytes / (1024 * 1024)).toFixed(1)} MB`} />
                            </div>

                            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                                <div style={{ flex: '2 1 500px', background: 'var(--panel-top)', padding: 20, borderRadius: 8, border: '1px solid var(--border-color)' }}>
                                    <h3 style={{ marginTop: 0, fontSize: 14, marginBottom: 20 }}>Активность по дням</h3>
                                    <div style={{ height: 250 }}>
                                        <Bar
                                            data={{
                                                labels: analytics.activityByDay.map((a: any) => a.date),
                                                datasets: [{
                                                    label: 'Действия',
                                                    data: analytics.activityByDay.map((a: any) => a.count),
                                                    backgroundColor: 'rgba(255, 140, 0, 0.7)',
                                                    borderColor: '#ff8c00',
                                                    borderWidth: 1,
                                                    borderRadius: 4
                                                }]
                                            }}
                                            options={{
                                                maintainAspectRatio: false,
                                                plugins: { legend: { display: false } },
                                                scales: {
                                                    y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.1)' } },
                                                    x: { grid: { display: false } }
                                                }
                                            }}
                                        />
                                    </div>
                                </div>

                                <div style={{ flex: '1 1 300px', background: 'var(--panel-top)', padding: 20, borderRadius: 8, border: '1px solid var(--border-color)' }}>
                                    <h3 style={{ marginTop: 0, fontSize: 14, marginBottom: 20 }}>Типы действий</h3>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                        {analytics.actions.map((a: any) => (
                                            <div key={a.action} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--input-bg)', borderRadius: 4, fontSize: 13 }}>
                                                <span style={{ color: 'var(--text-color)' }}>{actionTranslations[a.action] || a.action}</span>
                                                <span style={{ color: 'var(--accent-color)', fontWeight: 'bold' }}>{a.count ?? a.value ?? 0}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {tab === 'stats' && stats && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
                            <StatCard title="Пользователи" value={stats.usersCount} />
                            <StatCard title="Файлы" value={stats.filesCount} />
                            <StatCard title="Скачивания" value={stats.totalDownloads} />
                            <StatCard title="Ср. размер файла" value={`${(stats.avgFileSize / 1024).toFixed(1)} KB`} />
                            <StatCard title="Активный юзер" value={stats.topUser} />
                        </div>
                    )}

                    {tab === 'pending' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            {pending.length === 0 ? <p>Нет заявок.</p> : pending.map(u => (
                                <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, background: 'var(--panel-top)', borderRadius: 4, border: '1px solid var(--border-color)', fontSize: 13 }}>
                                    <div><span style={{ color: '#fff' }}>{u.username}</span> ({u.email})</div>
                                    <div style={{ display: 'flex', gap: 5 }}>
                                        <button onClick={() => handleApprove(u.id)} style={{ padding: '3px 10px', background: '#a6e3a1', color: '#000', fontSize: 12 }}>Одобрить</button>
                                        <button onClick={() => handleReject(u.id)} style={{ padding: '3px 10px', background: '#f38ba8', color: '#000', fontSize: 12 }}>Отклонить</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {tab === 'users' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            {users.map(u => (
                                <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, background: 'var(--panel-top)', borderRadius: 4, border: '1px solid var(--border-color)', fontSize: 13 }}>
                                    <div>
                                        <span style={{ color: '#fff' }}>{u.username}</span>
                                        <span style={{ color: u.role === 'admin' ? '#f38ba8' : 'var(--accent-color)', marginLeft: 8, fontSize: 11 }}>[{u.role}]</span>
                                        {!u.isApproved && <span style={{ color: 'orange', marginLeft: 5 }}>[Ожидает]</span>}
                                    </div>
                                    <div style={{ display: 'flex', gap: 5 }}>
                                        {u.isApproved && u.id !== user.id && (
                                            <button onClick={() => handleChangeRole(u.id, u.role === 'admin' ? 'user' : 'admin')} style={{ padding: '3px 10px', fontSize: 12 }}>
                                                {u.role === 'admin' ? 'Снять админа' : 'Сделать админом'}
                                            </button>
                                        )}
                                        {u.id !== user.id && (
                                            <button onClick={() => handleDeleteUser(u.id)} style={{ padding: '3px 10px', fontSize: 12, background: '#f38ba8', color: '#000' }}>Удалить</button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {tab === 'logs' && (
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                                <button onClick={downloadLogs} style={{ padding: '5px 15px', background: 'var(--accent-color)', color: '#000', fontSize: 13 }}>Скачать логи (.log)</button>
                                <div style={{ display: 'flex', gap: 10 }}>
                                    <button disabled={logPage === 1} onClick={() => setLogPage(p => p - 1)}>Назад</button>
                                    <span style={{ display: 'flex', alignItems: 'center' }}>Стр. {logPage} из {totalPages}</span>
                                    <button disabled={logPage >= totalPages} onClick={() => setLogPage(p => p + 1)}>Вперед</button>
                                </div>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                {logs.map(l => (
                                    <div key={l.id} style={{ padding: 8, background: 'var(--panel-top)', borderRadius: 4, border: '1px solid var(--border-color)', fontSize: 12, display: 'flex', gap: 15, alignItems: 'center' }}>
                                        <span style={{ color: '#f38ba8', minWidth: 130 }}>{l.action}</span>
                                        <span style={{ color: 'var(--accent-color)', minWidth: 100 }}>{l.ipAddress}</span>
                                        <span style={{ minWidth: 150 }}>{l.username || 'Unknown'} ({l.email || 'N/A'})</span>
                                        <span style={{ flex: 1 }}>{l.details}</span>
                                        <span style={{ opacity: 0.5, fontSize: 11, minWidth: 130, textAlign: 'right' }}>{new Date(l.createdAt).toLocaleString()}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function StatCard({ title, value }: { title: string, value: any }) {
    return (
        <div style={{ background: 'var(--panel-top)', padding: 15, borderRadius: 6, border: '1px solid var(--border-color)' }}>
            <h4 style={{ margin: '0 0 5px 0', color: 'var(--text-color)', fontSize: 12, opacity: 0.8 }}>{title}</h4>
            <p style={{ fontSize: 18, margin: 0, color: '#fff', fontWeight: 'bold' }}>{value}</p>
        </div>
    );
}

function LiveStatCard({ title, value, delta, unit }: { title: string, value: any, delta: number, unit: string }) {
    const isPositive = delta > 0;
    const isZero = Math.abs(delta) < 0.1;

    return (
        <div style={{ background: 'var(--panel-top)', padding: 15, borderRadius: 6, border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
                <h4 style={{ margin: '0 0 5px 0', color: 'var(--text-color)', fontSize: 12, opacity: 0.8 }}>{title}</h4>
                <p style={{ fontSize: 18, margin: 0, color: '#fff', fontWeight: 'bold' }}>{value}</p>
            </div>
            {!isZero && (
                <div style={{ fontSize: 12, color: isPositive ? '#f38ba8' : '#a6e3a1', background: 'var(--input-bg)', padding: '4px 8px', borderRadius: 4 }}>
                    {isPositive ? '▲' : '▼'} {Math.abs(delta).toFixed(1)} {unit}
                </div>
            )}
        </div>
    );
}