import React from 'react';
import { useEditorStore } from '../stores/useEditorStore';

interface RightSidebarProps {
  onClose: () => void;
}

export const RightSidebar: React.FC<RightSidebarProps> = ({ onClose }) => {
  const backlinks = useEditorStore((s) => s.backlinks);
  const currentPage = useEditorStore((s) => s.currentPage);
  const navigateToPage = useEditorStore((s) => s.navigateToPage);

  if (!currentPage) return null;

  return (
    <div className="right-sidebar w-72 h-full border-l border-gray-200 dark:border-gray-700 flex flex-col bg-white dark:bg-gray-900">
      <div className="p-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          Backlinks
        </h2>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-lg"
        >
          x
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {backlinks.length === 0 ? (
          <div className="text-sm text-gray-400 text-center py-8">
            No backlinks yet
          </div>
        ) : (
          <div className="space-y-3">
            {backlinks.map((item) => (
              <div
                key={item.blockId}
                className="p-2 bg-gray-50 dark:bg-gray-800 rounded text-sm cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700"
                onClick={() => navigateToPage(item.sourcePage)}
              >
                <div className="font-medium text-indigo-600 dark:text-indigo-400 mb-1">
                  {item.sourcePage}
                </div>
                <div className="text-gray-600 dark:text-gray-400 text-xs line-clamp-3 whitespace-pre-wrap">
                  {item.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 border-t border-gray-200 dark:border-gray-700">
        <div className="text-xs text-gray-400">
          {backlinks.length} backlink{backlinks.length !== 1 ? 's' : ''}
        </div>
      </div>
    </div>
  );
};
