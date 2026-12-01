import { useState } from 'react';

export default function CopyButton({ text }: { text: string }) {
    const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
    const [isCooldown, setIsCooldown] = useState(false);

    const handleCopy = () => {
        if (isCooldown) return;

        navigator.clipboard.writeText(text)
            .then(() => {
                setStatus('copied');
                setIsCooldown(true);
                setTimeout(() => setStatus('idle'), 2000);
                setTimeout(() => setIsCooldown(false), 2000); // Защита от спама
            })
            .catch(() => {
                setStatus('error');
                setTimeout(() => setStatus('idle'), 2000);
            });
    };

    return (
        <button
            onClick={handleCopy}
            disabled={isCooldown}
            style={{
                padding: '4px 10px',
                fontSize: 12,
                background: status === 'copied' ? '#a6e3a1' : 'var(--input-bg)',
                color: status === 'copied' ? '#000' : 'var(--text-color)',
                border: '1px solid var(--border-color)',
                transition: 'all 0.3s ease'
            }}
        >
            {status === 'copied' ? 'Скопировано!' : status === 'error' ? 'Ошибка' : 'Копировать ссылку'}
        </button>
    );
}