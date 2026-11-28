'use client';

import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { Check, Copy, Eye, Sparkles, Wrench, Zap } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  onCodeAction?: (action: 'explain' | 'debug' | 'optimize', code: string, lang: string) => void;
}

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    const props = (node as { props?: { children?: ReactNode } }).props;
    return extractText(props?.children);
  }
  return '';
}

function CodeBlock({
  className,
  children,
  onCodeAction,
}: {
  className?: string;
  children: ReactNode;
  onCodeAction?: MarkdownRendererProps['onCodeAction'];
}) {
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const langMatch = className?.match(/language-([a-z0-9_-]+)/i);
  const lang = langMatch?.[1]?.toLowerCase() ?? 'text';
  const rawCode = extractText(children).replace(/\n$/, '');
  const canPreview = lang === 'html' || lang === 'svg';

  return (
    <div className="zd-intel-code-wrap">
      <div className="zd-intel-code-bar">
        <span>{lang}</span>
        <div className="zd-intel-code-actions">
          <button
            type="button"
            className="zd-intel-mini-btn"
            onClick={() => {
              void navigator.clipboard?.writeText(rawCode);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          {onCodeAction && (
            <>
              <button
                type="button"
                className="zd-intel-mini-btn"
                onClick={() => onCodeAction('explain', rawCode, lang)}
              >
                <Sparkles size={11} />
                <span>Explain</span>
              </button>
              <button
                type="button"
                className="zd-intel-mini-btn"
                onClick={() => onCodeAction('debug', rawCode, lang)}
              >
                <Wrench size={11} />
                <span>Debug</span>
              </button>
              <button
                type="button"
                className="zd-intel-mini-btn"
                onClick={() => onCodeAction('optimize', rawCode, lang)}
              >
                <Zap size={11} />
                <span>Optimize</span>
              </button>
            </>
          )}
          {canPreview && (
            <button
              type="button"
              className="zd-intel-mini-btn"
              onClick={() => setPreviewOpen((p) => !p)}
            >
              <Eye size={11} />
              <span>{previewOpen ? 'Hide Preview' : 'Live Preview'}</span>
            </button>
          )}
        </div>
      </div>

      <pre>
        <code className={className}>{children}</code>
      </pre>

      {/* Safeguard 3: Strict sandbox="allow-scripts" (no allow-same-origin) */}
      {canPreview && previewOpen && (
        <div style={{ padding: 10, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <iframe
            className="zd-intel-iframe"
            sandbox="allow-scripts"
            srcDoc={rawCode}
            title={`Live ${lang.toUpperCase()} preview`}
          />
        </div>
      )}
    </div>
  );
}

export default function MarkdownRenderer({ content, onCodeAction }: MarkdownRendererProps) {
  return (
    <div className="zd-intel-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children, ...rest }) {
            const isBlock = Boolean(className) || extractText(children).includes('\n');
            if (!isBlock) {
              return <code {...rest}>{children}</code>;
            }
            return (
              <CodeBlock className={className} onCodeAction={onCodeAction}>
                {children}
              </CodeBlock>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
