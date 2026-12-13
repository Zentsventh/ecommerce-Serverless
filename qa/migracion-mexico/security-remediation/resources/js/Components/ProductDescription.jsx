import React from 'react';

/** Convierte descripciones HTML antiguas en texto editable sin etiquetas. */
export function descriptionToPlainText(value = '') {
    if (!value) return '';

    let source = String(value);
    if (typeof document !== 'undefined' && /&(?:#\d+|#x[\da-f]+|[a-z]+);/i.test(source)) {
        const decoder = document.createElement('textarea');
        decoder.innerHTML = source;
        source = decoder.value;
    }

    let text = source
        .replace(/\u00a0/g, ' ')
        .replace(/>\s+</g, '><')
        .replace(/<\s*br\s*\/?\s*>/gi, ' ')
        .replace(/<\s*li\b[^>]*>/gi, '• ')
        .replace(/<\s*\/(?:li|p|div|ul|ol|h[1-6])\s*>/gi, '\n')
        .replace(/<\s*(?:p|div|ul|ol|h[1-6])\b[^>]*>/gi, '\n')
        .replace(/<\s*\/(?:strong|b)\s*>/gi, ': ')
        .replace(/<\/?[a-z][^>]*>/gi, ' ')
        .replace(/:\s*:/g, ':')
        .replace(/\s+:/g, ':')
        .replace(/\r/g, '')
        .replace(/[ \t]+/g, ' ')
        .replace(/•[ \t]*\n[ \t]*/g, '• ')
        .replace(/(^|\n)[ \t]*•[ \t]*(?=\n|$)/g, '$1')
        .replace(/\n[ \t]*/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    return text;
}

/** Presenta texto libre como párrafos, listas y etiquetas seguras. */
export default function ProductDescription({ value = '', className = '' }) {
    const lines = descriptionToPlainText(value).split('\n');
    const content = [];
    let paragraph = [];
    let bullets = [];

    const formatLine = (line, key) => {
        const match = line.match(/^([^:]{2,48}):\s*(.*)$/);
        if (!match) return line;

        return <React.Fragment key={key}><strong>{match[1]}:</strong>{match[2] ? ` ${match[2]}` : ''}</React.Fragment>;
    };

    const flushParagraph = () => {
        if (!paragraph.length) return;
        content.push(<p key={`p-${content.length}`}>{paragraph.map((line, index) => <React.Fragment key={index}>{index > 0 && <br />}{formatLine(line, index)}</React.Fragment>)}</p>);
        paragraph = [];
    };

    const flushBullets = () => {
        if (!bullets.length) return;
        content.push(<ul key={`ul-${content.length}`}>{bullets.map((line, index) => <li key={index}>{formatLine(line, index)}</li>)}</ul>);
        bullets = [];
    };

    lines.forEach((rawLine) => {
        const line = rawLine.trim();
        const bullet = line.match(/^(?:[•*-]|\d+[.)])\s+(.*)$/);
        if (!line) {
            flushParagraph();
            flushBullets();
        } else if (bullet) {
            flushParagraph();
            bullets.push(bullet[1]);
        } else {
            flushBullets();
            paragraph.push(line);
        }
    });

    flushParagraph();
    flushBullets();

    return <div className={className}>{content}</div>;
}
