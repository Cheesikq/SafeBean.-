import type { FileItem } from '../api/files';
import FileCard from './FileCard';

interface Props {
    history: FileItem[];
}

export default function FileHistoryList({ history }: Props) {
    if (history.length === 0) {
        return <p>У вас пока нет загруженных файлов.</p>;
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {history.map((item) => (
                <FileCard key={item.id} item={item} />
            ))}
        </div>
    );
}