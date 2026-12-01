import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

export default function TextView() {
    const { shortId } = useParams<{ shortId: string }>();
    const [text, setText] = useState<any>(null);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const [wrap, setWrap] = useState(true);
    const [fontSize, setFontSize] = useState(14);

    useEffect(() => {
        api.get(`/api/texts/${shortId}`)
            .then(res => setText(res.data.text))
            .catch(err => setError(err.response?.data?.error || 'Ошибка загрузки'));
    }, [shortId]);

    const copyToClipboard = () => {
        if (!text) return;
        navigator.clipboard.writeText(text.content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    if (error) return <div style={{ padding: 20, color: 'red' }}>{error}</div>;
    if (!text) return <div style={{ padding: 20 }}>Загрузка...</div>;

    const lines = text.content.split('\n');

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg-color)' }}>
            <div style={{ display: 'flex', gap: 15, alignItems: 'center', background: 'rgb(58 138 0 / 0.1)', padding: '8px 20px', fontSize: 13, borderBottom: '1px solid var(--border-color)' }}>
                <span style={{ fontWeight: 'bold' }}>SafeBean 🫘</span>
                <button onClick={copyToClipboard} style={{ background: 'none', border: 'none', color: copied ? '#a6e3a1' : 'var(--accent-color)' }}>
                    [{copied ? 'copied!' : 'copy'}]
                </button>

                <div style={{ flex: 1, textAlign: 'center', fontSize: 11, opacity: 0.8 }}>
                    Храни бобы в безопасном месте 🥫
                </div>

                <div style={{ display: 'flex', gap: 10, alignItems: 'center', opacity: 0.8 }}>
                    <span>L: {lines.length}</span>
                    <span>C: {text.content.length}</span>
                </div>

                <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                    <span style={{ opacity: 0.7 }}>[language:</span>
                    <span style={{ color: 'var(--accent-color)' }}>{text.syntax}</span>
                    <span style={{ opacity: 0.7 }}>]</span>
                </div>

                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <button onClick={() => setFontSize(f => Math.max(10, f - 2))} style={{ background: 'none', border: 'none', color: 'var(--text-color)' }}>\-/</button>
                    <button onClick={() => setFontSize(f => Math.min(30, f + 2))} style={{ background: 'none', border: 'none', color: 'var(--text-color)' }}>/+\</button>
                </div>

                <button onClick={() => setWrap(!wrap)} style={{ background: 'none', border: 'none', color: wrap ? 'var(--accent-color)' : 'var(--text-color)' }}>
                    [wrap:{wrap ? 'on' : 'off'}]
                </button>
            </div>

            <div style={{ flex: 1, overflow: 'auto', background: 'var(--input-bg)', padding: 15 }}>
                <SyntaxHighlighter
                    language={text.syntax}
                    style={vscDarkPlus}
                    showLineNumbers={true}
                    wrapLongLines={wrap}
                    customStyle={{ margin: 0, background: 'transparent', fontSize: `${fontSize}px`, fontFamily: "'Cascadia Mono', monospace" }}
                >
                    {text.content}
                </SyntaxHighlighter>
            </div>
        </div>
    );
}