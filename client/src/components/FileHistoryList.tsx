import { useState } from 'react';
import type { FileItem } from '../api/files';
import FileCard from './FileCard';

interface Props {
    history: FileItem[];
}

export default function FileHistoryList({ history }: Props) {
    const [sortType, setSortType] = useState('newest');

    const sortedHistory = [...history].sort((a, b) => {
        switch (sortType) {
            case 'newest': return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
            case 'oldest': return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
            case 'largest': return b.size - a.size;
            case 'smallest': return a.size - b.size;
            case 'ext': return a.originalName.localeCompare(b.originalName);
            default: return 0;
        }
    });

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
                <select
                    value={sortType}
                    onChange={(e) => setSortType(e.target.value)}
                    style={{ padding: '5px 10px', fontSize: 13 }}
                >
                    <option value="newest">Сначала новые</option>
                    <option value="oldest">Сначала старые</option>
                    <option value="largest">Сначала тяжелые</option>
                    <option value="smallest">Сначала легкие</option>
                    <option value="ext">По расширению</option>
                </select>
            </div>

            {sortedHistory.length === 0 ? (
                <p>У вас пока нет загруженных файлов.</p>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {sortedHistory.map((item) => (
                        <FileCard key={item.id} item={item} />
                    ))}
                </div>
            )}
        </div>
    );
}