'use client';

import { useState } from 'react';

export function CopyCommandBox({
  command,
  id,
}: {
  command: string;
  id?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="cmd-box" id={id}>
      <div className="cmd-box-text">
        <span className="cmd-prompt">$</span>
        <span>{command}</span>
      </div>
      <button
        type="button"
        className="copy-btn"
        data-copied={copied}
        onClick={onCopy}
        aria-label={`Copy command: ${command}`}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
