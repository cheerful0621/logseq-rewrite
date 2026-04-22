import { useEditorStore } from '../stores/useEditorStore';

interface HeaderProps {
  onToggleLeftSidebar: () => void;
  onToggleRightSidebar: () => void;
  showRightSidebar: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleLeftSidebar,
  onToggleRightSidebar,
  showRightSidebar,
}) => {
  const currentPage = useEditorStore((s) => s.currentPage);
  const searchQuery = useEditorStore((s) => s.searchQuery);
  const setSearchQuery = useEditorStore((s) => s.setSearchQuery);
  const searchBlocks = useEditorStore((s) => s.searchBlocks);

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      searchBlocks(searchQuery);
    }
  };

  return (
    <header className="header h-12 border-b border-gray-200 dark:border-gray-700 flex items-center px-4 gap-4 bg-white dark:bg-gray-900">
      <button
        onClick={onToggleLeftSidebar}
        className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 text-lg font-bold"
        title="Toggle sidebar"
      >
        [=]
      </button>

      <div className="flex-1">
        <input
          type="text"
          className="w-full max-w-md px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100"
          placeholder="Search all blocks... (Ctrl+K)"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={handleSearchKeyDown}
        />
      </div>

      <div className="text-sm font-medium text-gray-700 dark:text-gray-300 truncate max-w-xs">
        {currentPage ? currentPage.title : 'Logseq Rewrite'}
      </div>

      <button
        onClick={onToggleRightSidebar}
        className={`text-sm px-2 py-1 rounded ${
          showRightSidebar
            ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300'
            : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
        }`}
        title="Toggle backlinks"
      >
        Backlinks
      </button>
    </header>
  );
};
