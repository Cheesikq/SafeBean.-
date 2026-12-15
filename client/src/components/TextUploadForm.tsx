import { useState, useEffect, useRef, useMemo } from 'react';
import { api } from '../api';
import CodeMirror from '@uiw/react-codemirror';
import { EditorView, keymap } from '@codemirror/view';
import { Compartment } from '@codemirror/state';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { json } from '@codemirror/lang-json';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { rust } from '@codemirror/lang-rust';
import { go } from '@codemirror/lang-go';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { php } from '@codemirror/lang-php';
import { sql } from '@codemirror/lang-sql';

interface Props {
    onSuccess: (shortId: string) => void;
}

const getLanguageExtension = (syntax: string) => {
    switch (syntax) {
        case 'javascript': return javascript();
        case 'typescript': return javascript({ typescript: true });
        case 'python': return python();
        case 'json': return json();
        case 'html': return html();
        case 'css': return css();
        case 'rust': return rust();
        case 'go': return go();
        case 'cpp': return cpp();
        case 'java': return java();
        case 'php': return php();
        case 'sql': return sql();
        default: return [];
    }
};

const myHighlightStyle = HighlightStyle.define([
    { tag: t.keyword, color: '#c678dd' },
    { tag: [t.name, t.deleted, t.character, t.propertyName, t.macroName], color: '#e06c75' },
    { tag: [t.function(t.variableName), t.labelName], color: '#61afef' },
    { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: '#d19a66' },
    { tag: [t.definition(t.name), t.separator], color: '#ffffff' },
    { tag: [t.typeName, t.className, t.number, t.changed, t.annotation, t.modifier, t.self, t.namespace], color: '#e5c07b' },
    { tag: [t.operator, t.operatorKeyword, t.url, t.escape, t.regexp, t.link, t.special(t.string)], color: '#56b6c2' },
    { tag: [t.meta, t.comment], color: '#5c6370', fontStyle: 'italic' },
    { tag: [t.atom, t.bool, t.special(t.variableName)], color: '#d19a66' },
    { tag: [t.processingInstruction, t.string, t.inserted], color: '#98c379' },
]);

// Функция для генерации темы с нужным размером шрифта
const createEditorTheme = (size: number) => EditorView.theme({
    "&": { color: "#ffffff", backgroundColor: "var(--bg-color)", height: "100%", fontSize: `${size}px` },
    ".cm-editor": { height: "100%" },
    ".cm-scroller": { fontFamily: "'Cascadia Mono', monospace", overflow: "auto", height: "100%" },
    ".cm-content": { caretColor: "var(--accent-color)" },
    ".cm-gutters": { backgroundColor: "var(--input-bg)", color: "#5c6370", borderRight: "1px solid var(--border-color)", minWidth: "55px" },
    ".cm-lineNumbers .cm-gutterElement": { padding: "0 15px 0 10px" },
    ".cm-activeLine": { backgroundColor: "rgba(255, 255, 255, 0.03) !important" },
    ".cm-activeLineGutter": { backgroundColor: "rgba(255, 255, 255, 0.05) !important", color: "#fff" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": { backgroundColor: "rgba(255, 140, 0, 0.3) !important" },
    "&.cm-focused": { outline: "none" }
}, { dark: true });

export default function TextUploadForm({ onSuccess }: Props) {
    const [content, setContent] = useState(() => localStorage.getItem('textDraft') || '');
    const [syntax, setSyntax] = useState('text');
    const [status, setStatus] = useState('save');
    const [fontSize, setFontSize] = useState(14);
    const [wrap, setWrap] = useState(true);
    const [showHelp, setShowHelp] = useState(false);

    const viewRef = useRef<EditorView | null>(null);
    const fontSizeCompartment = useMemo(() => new Compartment(), []);

    useEffect(() => {
        localStorage.setItem('textDraft', content);
    }, [content]);

    // Динамически обновляем тему в Compartment при смене размера
    useEffect(() => {
        if (viewRef.current) {
            viewRef.current.dispatch({
                effects: fontSizeCompartment.reconfigure(createEditorTheme(fontSize))
            });
        }
    }, [fontSize, fontSizeCompartment]);

    const handleSave = async () => {
        if (!content) return;
        setStatus('saving...');
        try {
            const res = await api.post('/api/texts', { content, syntax });
            setStatus('done!');
            onSuccess(res.data.text.shortId);
            setTimeout(() => setStatus('save'), 2000);
        } catch (err: any) {
            alert(err.response?.data?.error || 'Ошибка');
            setStatus('save');
        }
    };

    const saveKeymap = keymap.of([{
        key: "Mod-s",
        preventDefault: true,
        run: () => { handleSave(); return true; }
    }]);

    const linesCount = content.split('\n').length;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', position: 'relative' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 15, alignItems: 'center', background: 'var(--panel-top)', padding: '8px 20px', fontSize: 13, borderBottom: '1px solid var(--border-color)', flexShrink: 0 }}>
                <button onClick={() => setContent('')} style={{ background: 'none', border: 'none', color: 'var(--text-color)' }}>[new]</button>
                <button onClick={handleSave} style={{ background: 'none', border: 'none', color: status === 'done!' ? '#a6e3a1' : 'var(--accent-color)' }}>
                    [{status}]
                </button>

                <button onClick={() => setShowHelp(!showHelp)} style={{ background: 'none', border: '1px solid var(--border-color)', color: 'var(--text-color)', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>?</button>

                <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                    <span style={{ opacity: 0.7 }}>[language:</span>
                    <select value={syntax} onChange={(e) => setSyntax(e.target.value)} style={{ background: 'transparent', border: 'none', color: 'var(--accent-color)', outline: 'none' }}>
                        <option value="text" style={{ background: 'var(--bg-color)' }}>plain</option>
                        <option value="javascript" style={{ background: 'var(--bg-color)' }}>js</option>
                        <option value="typescript" style={{ background: 'var(--bg-color)' }}>ts</option>
                        <option value="python" style={{ background: 'var(--bg-color)' }}>python</option>
                        <option value="json" style={{ background: 'var(--bg-color)' }}>json</option>
                        <option value="html" style={{ background: 'var(--bg-color)' }}>html</option>
                        <option value="css" style={{ background: 'var(--bg-color)' }}>css</option>
                        <option value="rust" style={{ background: 'var(--bg-color)' }}>rust</option>
                        <option value="go" style={{ background: 'var(--bg-color)' }}>go</option>
                        <option value="cpp" style={{ background: 'var(--bg-color)' }}>c++</option>
                        <option value="java" style={{ background: 'var(--bg-color)' }}>java</option>
                        <option value="php" style={{ background: 'var(--bg-color)' }}>php</option>
                        <option value="sql" style={{ background: 'var(--bg-color)' }}>sql</option>
                    </select>
                    <span style={{ opacity: 0.7 }}>]</span>
                </div>

                <div style={{ marginLeft: 'auto', display: 'flex', gap: 15, alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        <button onClick={() => setFontSize(f => Math.max(10, f - 2))} style={{ background: 'none', border: 'none', color: 'var(--text-color)' }}>\-/</button>
                        <button onClick={() => setFontSize(f => Math.min(30, f + 2))} style={{ background: 'none', border: 'none', color: 'var(--text-color)' }}>/+\</button>
                    </div>

                    <button onClick={() => setWrap(!wrap)} style={{ background: 'none', border: 'none', color: wrap ? 'var(--accent-color)' : 'var(--text-color)' }}>
                        [wrap:{wrap ? 'on' : 'off'}]
                    </button>
                </div>
            </div>

            {showHelp && (
                <div style={{ position: 'absolute', top: 40, left: 60, background: 'var(--panel-bottom)', border: '1px solid var(--accent-color)', padding: 15, borderRadius: 8, zIndex: 10, boxShadow: '0 4px 15px rgba(0,0,0,0.5)', fontSize: 13 }}>
                    <h4 style={{ margin: '0 0 10px 0', color: '#fff' }}>Горячие клавиши</h4>
                    <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>
                        <li><b>Ctrl + S</b> — Сохранить текст</li>
                        <li><b>Tab</b> — Отступ (4 пробела)</li>
                        <li><b>Ctrl + Z</b> — Отменить действие</li>
                        <li><b>Ctrl + Y</b> — Повторить действие</li>
                        <li><b>Ctrl + F</b> — Поиск по тексту</li>
                    </ul>
                    <button onClick={() => setShowHelp(false)} style={{ marginTop: 10, padding: '4px 8px', fontSize: 12, width: '100%' }}>Понятно</button>
                </div>
            )}

            <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', position: 'relative' }}>
                <CodeMirror
                    value={content}
                    height="100%"
                    style={{ height: '100%' }}
                    theme="none"
                    onCreateEditor={(view) => { viewRef.current = view; }}
                    extensions={[
                        getLanguageExtension(syntax),
                        syntaxHighlighting(myHighlightStyle),
                        saveKeymap,
                        ...(wrap ? [EditorView.lineWrapping] : []),
                        fontSizeCompartment.of(createEditorTheme(fontSize))
                    ]}
                    onChange={(val) => setContent(val)}
                />
            </div>

            <div style={{ display: 'flex', gap: 20, padding: '5px 20px', background: 'var(--panel-bottom)', borderTop: '1px solid var(--border-color)', fontSize: 12, opacity: 0.8, flexShrink: 0 }}>
                <span>Строк: {linesCount}</span>
                <span>Символов: {content.length}</span>
                <span>Язык: {syntax}</span>
                <span style={{ marginLeft: 'auto' }}>SafeBean Editor</span>
            </div>
        </div>
    );
}