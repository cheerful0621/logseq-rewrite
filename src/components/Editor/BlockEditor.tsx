import React, { useCallback, useRef, useEffect } from 'react';
import { useEditorStore } from '../../stores/useEditorStore';
import { BlockNode } from '../../types/block';
import { BlockView } from './Block';
import { BlockInput } from './BlockInput';

interface BlockEditorProps {
  onBlockRefClick?: (uuid: string) => void;
  onPageRefClick?: (pageName: string) => void;
  onTagClick?: (tag: string) => void;
}

export const BlockEditor: React.FC<BlockEditorProps> = ({
  onBlockRefClick,
  onPageRefClick,
  onTagClick,
}) => {
  const tree = useEditorStore((s) => s.tree);
  const currentPageId = useEditorStore((s) => s.currentPageId);
  const loading = useEditorStore((s) => s.loading);
  const initialized = useEditorStore((s) => s.initialized);
  const initialize = useEditorStore((s) => s.initialize);
  const navigateToPage = useEditorStore((s) => s.navigateToPage);

  useEffect(() => {
    if (!initialized) {
      initialize();
    }
  }, [initialized, initialize]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, blockId: string) => {
      const store = useEditorStore.getState();
      const { blocks } = store;
      const block = blocks.find((b) => b.id === blockId);
      if (!block) return;

      switch (e.key) {
        case 'Enter':
          e.preventDefault();
          if (store.editingBlockId === blockId) {
            const siblings = blocks.filter((b) => b.parentId === block.parentId);
            const idx = siblings.findIndex((b) => b.id === blockId);
            const afterOrderKey = siblings[idx]?.orderKey ?? null;
            store.createBlock({
              pageId: currentPageId!,
              content: '',
              afterOrderKey,
              asSibling: true,
            });
          }
          break;
        case 'Backspace':
          if (e.currentTarget.textContent === '' && block.content === '') {
            e.preventDefault();
            store.deleteBlock(blockId);
          }
          break;
        case 'Tab':
          e.preventDefault();
          if (e.shiftKey) {
            store.outdentBlock(blockId);
          } else {
            store.indentBlock(blockId);
          }
          break;
      }
    },
    [currentPageId]
  );

  if (!initialized) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        Initializing...
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        Loading...
      </div>
    );
  }

  return (
    <div className="block-editor">
      {tree.length === 0 && currentPageId && (
        <div className="text-gray-400 text-sm mb-4">
          Start typing to create your first block...
        </div>
      )}
      {tree.map((node) => (
        <BlockNodeRenderer
          key={node.block.id}
          node={node}
          depth={0}
          onKeyDown={handleKeyDown}
          onBlockRefClick={onBlockRefClick}
          onPageRefClick={onPageRefClick || navigateToPage}
          onTagClick={onTagClick}
        />
      ))}
    </div>
  );
};

interface BlockNodeRendererProps {
  node: BlockNode;
  depth: number;
  onKeyDown: (e: React.KeyboardEvent, blockId: string) => void;
  onBlockRefClick?: (uuid: string) => void;
  onPageRefClick?: (pageName: string) => void;
  onTagClick?: (tag: string) => void;
}

const BlockNodeRenderer: React.FC<BlockNodeRendererProps> = ({
  node,
  depth,
  onKeyDown,
  onBlockRefClick,
  onPageRefClick,
  onTagClick,
}) => {
  const editingBlockId = useEditorStore((s) => s.editingBlockId);
  const editingContent = useEditorStore((s) => s.editingContent);
  const startEditing = useEditorStore((s) => s.startEditing);
  const setEditingContent = useEditorStore((s) => s.setEditingContent);
  const finishEditing = useEditorStore((s) => s.finishEditing);
  const finishEditingRef = useRef(finishEditing);
  finishEditingRef.current = finishEditing;

  const isEditing = editingBlockId === node.block.id;

  const handleBlockClick = useCallback(() => {
    startEditing(node.block.id, node.block.content);
  }, [node.block.id, node.block.content, startEditing]);

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      onKeyDown(e, node.block.id);
    },
    [node.block.id, onKeyDown]
  );

  const handleInputBlur = useCallback(() => {
    finishEditingRef.current();
  }, []);

  return (
    <div className="block-node-wrapper" style={{ marginLeft: depth * 24 }}>
      {isEditing ? (
        <BlockInput
          value={editingContent}
          onChange={setEditingContent}
          onBlur={handleInputBlur}
          onKeyDown={handleInputKeyDown}
          blockId={node.block.id}
          autoFocus
        />
      ) : (
        <BlockView
          block={node.block}
          onClick={handleBlockClick}
          onBlockRefClick={onBlockRefClick}
          onPageRefClick={onPageRefClick}
          onTagClick={onTagClick}
        />
      )}
      {node.children.map((child) => (
        <BlockNodeRenderer
          key={child.block.id}
          node={child}
          depth={depth + 1}
          onKeyDown={onKeyDown}
          onBlockRefClick={onBlockRefClick}
          onPageRefClick={onPageRefClick}
          onTagClick={onTagClick}
        />
      ))}
    </div>
  );
};
