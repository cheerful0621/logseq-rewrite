import React from 'react';
import { ExtractedRefs } from '../types/block';

const BLOCK_REF_REGEX = /\(\(([a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12})\)\)/g;
const PAGE_REF_REGEX = /\[\[([^\[\]]+)\]\]/g;
const TAG_REGEX = /#([a-zA-Z][a-zA-Z0-9_-]*)/g;

export function extractRefs(content: string): ExtractedRefs {
  const blockRefs: string[] = [];
  const pageRefs: string[] = [];
  const tags: string[] = [];

  let match: RegExpExecArray | null;

  const tempContent = content;

  while ((match = BLOCK_REF_REGEX.exec(tempContent)) !== null) {
    blockRefs.push(match[1].toLowerCase());
  }

  while ((match = PAGE_REF_REGEX.exec(tempContent)) !== null) {
    pageRefs.push(normalizePageName(match[1]));
  }

  while ((match = TAG_REGEX.exec(tempContent)) !== null) {
    tags.push(match[1].toLowerCase());
  }

  return { blockRefs, pageRefs, tags };
}

export function normalizePageName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^\w\-\s_]/g, (c) => (/[a-zA-Z0-9]/.test(c) ? c : '-'))
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

export function renderContentWithRefs(
  content: string,
  onBlockRefClick: (uuid: string) => void,
  onPageRefClick: (pageName: string) => void
): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  const combinedRe = /\(\([a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}\)\)|\[\[[^\[\]]+\]\]/g;

  let match: RegExpExecArray | null;
  const tempContent = content;

  while ((match = combinedRe.exec(tempContent)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span key={key++}>{tempContent.slice(lastIndex, match.index)}</span>
      );
    }

    const matched = match[0];
    if (matched.startsWith('((')) {
      const uuid = matched.slice(2, -2);
      parts.push(
        <span
          key={key++}
          className="block-ref"
          onClick={() => onBlockRefClick(uuid)}
        >
          {matched}
        </span>
      );
    } else if (matched.startsWith('[[')) {
      const pageName = matched.slice(2, -2);
      parts.push(
        <span
          key={key++}
          className="page-ref"
          onClick={() => onPageRefClick(pageName)}
        >
          {matched}
        </span>
      );
    }

    lastIndex = match.index + matched.length;
  }

  if (lastIndex < content.length) {
    parts.push(<span key={key++}>{content.slice(lastIndex)}</span>);
  }

  return parts.length > 0 ? parts : [<span key={0}>{content}</span>];
}

export function renderTags(content: string, onTagClick: (tag: string) => void): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  const tagRe = /#([a-zA-Z][a-zA-Z0-9_-]*)/g;
  let match: RegExpExecArray | null;
  const tempContent = content;

  while ((match = tagRe.exec(tempContent)) !== null) {
    if (match.index > lastIndex) {
      parts.push(<span key={key++}>{tempContent.slice(lastIndex, match.index)}</span>);
    }
    const tagName = match[1];
    parts.push(
      <span key={key++} className="tag" onClick={() => onTagClick(tagName)}>
        #{tagName}
      </span>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    parts.push(<span key={key++}>{content.slice(lastIndex)}</span>);
  }

  return parts.length > 0 ? parts : [<span key={0}>{content}</span>];
}
