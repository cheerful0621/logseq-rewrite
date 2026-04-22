import React from 'react';
import type { Block as BlockType } from '../../types/block';
import { useEditorStore } from '../../stores/useEditorStore';
import { renderContentWithRefs } from '../../utils/refParser';

interface BlockViewProps {
  block: BlockType;
  onClick: () => void;
  onBlockRefClick?: (uuid: string) => void;
  onPageRefClick?: (pageName: string) => void;
  onTagClick?: (tag: string) => void;
}

export const BlockView: React.FC<BlockViewProps> = ({
  block,
  onClick,
  onBlockRefClick,
  onPageRefClick,
}) => {
  const deleteBlock = useEditorStore((s) => s.deleteBlock);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (window.confirm('Delete this block?')) {
      deleteBlock(block.id);
    }
  };

  const renderedContent = renderContentWithRefs(
    block.content,
    (uuid) => {
      if (onBlockRefClick) onBlockRefClick(uuid);
    },
    (pageName) => {
      if (onPageRefClick) onPageRefClick(pageName);
    }
  );

  return (
    <div
      className="block-content cursor-text group relative hover:bg-gray-100 dark:hover:bg-gray-800 rounded px-1 py-0.5 transition-colors"
      onClick={onClick}
      onContextMenu={handleContextMenu}
    >
      <div className="flex items-start gap-1">
        {block.level > 0 && (
          <span className="block-handle opacity-0 group-hover:opacity-30 cursor-grab text-gray-400 select-none w-4 text-center flex-shrink-0 mt-0.5">
            ...
          </span>
        )}
        <div className="flex-1 min-w-0">
          {block.content ? (
            <div className="block-text whitespace-pre-wrap break-words text-base leading-relaxed">
              {renderedContent}
            </div>
          ) : (
            <div className="text-gray-300 dark:text-gray-600 text-base italic">
              Empty block
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
