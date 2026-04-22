import React, { useState, useEffect } from 'react';
import { useEditorStore } from '../stores/useEditorStore';

interface LeftSidebarProps {
  onNewPage: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = () => {
  const pages = useEditorStore((s) => s.pages);
  const currentPageId = useEditorStore((s) => s.currentPageId);
  const loadPage = useEditorStore((s) => s.loadPage);
  const searchQuery = useEditorStore((s) => s.searchQuery);
  const setSearchQuery = useEditorStore((s) => s.setSearchQuery);
  const loadAllPages = useEditorStore((s) => s.loadAllPages);

  const [showNewPage, setShowNewPage] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState('');

  useEffect(() => {
    loadAllPages();
  }, [loadAllPages]);

  const handleCreatePage = async () => {
    if (!newPageTitle.trim()) return;
    const store = useEditorStore.getState();
    const page = await store.createPage({ title: newPageTitle });
    await store.loadPage(page.id);
    setNewPageTitle('');
    setShowNewPage(false);
  };

  const filteredPages = pages.filter((p) =>
    p.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="left-sidebar w-64 h-full border-r border-gray-200 dark:border-gray-700 flex flex-col bg-white dark:bg-gray-900">
      <div className="p-3 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
          Pages
        </h2>
        <div className="relative">
          <input
            type="text"
            className="w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
            placeholder="Search pages..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {filteredPages.map((page) => (
          <div
            key={page.id}
            className={`page-item px-2 py-1 rounded cursor-pointer text-sm mb-1 truncate ${
              currentPageId === page.id
                ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 font-medium'
                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
            onClick={() => loadPage(page.id)}
          >
            {page.journalDay ? (
              <span className="text-xs text-gray-400 mr-1">Journal</span>
            ) : null}
            {page.title}
          </div>
        ))}

        {showNewPage && (
          <div className="mt-2">
            <input
              type="text"
              className="w-full px-2 py-1 text-sm border border-indigo-500 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
              placeholder="Page title..."
              value={newPageTitle}
              onChange={(e) => setNewPageTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreatePage();
                if (e.key === 'Escape') setShowNewPage(false);
              }}
              autoFocus
            />
            <div className="flex gap-1 mt-1">
              <button
                className="flex-1 px-2 py-1 text-xs bg-indigo-500 text-white rounded hover:bg-indigo-600"
                onClick={handleCreatePage}
              >
                Create
              </button>
              <button
                className="flex-1 px-2 py-1 text-xs bg-gray-200 dark:bg-gray-700 rounded hover:bg-gray-300 dark:hover:bg-gray-600"
                onClick={() => setShowNewPage(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="p-2 border-t border-gray-200 dark:border-gray-700">
        <button
          className="w-full px-3 py-2 text-sm bg-indigo-500 text-white rounded hover:bg-indigo-600 transition-colors flex items-center justify-center gap-1"
          onClick={() => setShowNewPage(true)}
        >
          <span>+</span> New Page
        </button>
      </div>
    </div>
  );
};
