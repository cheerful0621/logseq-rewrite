import { useState, useEffect } from 'react';
import { LeftSidebar } from './components/LeftSidebar';
import { RightSidebar } from './components/RightSidebar';
import { Header } from './components/Header';
import { BlockEditor } from './components/Editor/BlockEditor';
import { useEditorStore } from './stores/useEditorStore';
import './index.css';

function App() {
  const [showLeftSidebar, setShowLeftSidebar] = useState(true);
  const [showRightSidebar, setShowRightSidebar] = useState(false);
  const currentPageId = useEditorStore((s) => s.currentPageId);
  const loadPage = useEditorStore((s) => s.loadPage);
  const initialized = useEditorStore((s) => s.initialized);
  const initialize = useEditorStore((s) => s.initialize);
  const navigateToPage = useEditorStore((s) => s.navigateToPage);
  const createPage = useEditorStore((s) => s.createPage);

  useEffect(() => {
    if (!initialized) {
      initialize().then(() => {
        const { pages, currentPageId } = useEditorStore.getState();
        if (pages.length > 0 && !currentPageId) {
          loadPage(pages[0].id);
        }
      });
    }
  }, [initialized, initialize, loadPage]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        const searchInput = document.querySelector('input[placeholder*="Search"]') as HTMLInputElement;
        searchInput?.focus();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault();
        setShowRightSidebar((v) => !v);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        setShowLeftSidebar((v) => !v);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleBlockRefClick = async (uuid: string) => {
    try {
      const block = await useEditorStore.getState().blocks.find((b) => b.id === uuid);
      if (block) {
        await loadPage(block.pageId);
      }
    } catch (e) {
      console.error('Block ref click error:', e);
    }
  };

  const handlePageRefClick = async (pageName: string) => {
    await navigateToPage(pageName);
  };

  const handleTagClick = async (tag: string) => {
    await navigateToPage('#' + tag);
  };

  return (
    <div className="app flex flex-col h-screen">
      <Header
        onToggleLeftSidebar={() => setShowLeftSidebar((v) => !v)}
        onToggleRightSidebar={() => setShowRightSidebar((v) => !v)}
        showRightSidebar={showRightSidebar}
      />

      <div className="flex flex-1 overflow-hidden">
        {showLeftSidebar && (
          <LeftSidebar
            onNewPage={async () => {
              const title = prompt('Page title:');
              if (title) {
                const page = await createPage({ title });
                await loadPage(page.id);
              }
            }}
          />
        )}

        <main className="flex-1 overflow-y-auto p-8 bg-white dark:bg-gray-900">
          <div className="max-w-4xl mx-auto">
            {currentPageId ? (
              <>
                <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-100 mb-6 pb-2 border-b border-gray-200 dark:border-gray-700">
                  {useEditorStore.getState().currentPage?.title || ''}
                </h1>
                <BlockEditor
                  onBlockRefClick={handleBlockRefClick}
                  onPageRefClick={handlePageRefClick}
                  onTagClick={handleTagClick}
                />
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-96 text-gray-400">
                <div className="text-6xl mb-4">Logseq</div>
                <div className="text-lg mb-2">Rewrite with Rust + Tauri</div>
                <div className="text-sm">
                  Select a page from the sidebar or create a new one
                </div>
                <button
                  className="mt-6 px-4 py-2 bg-indigo-500 text-white rounded hover:bg-indigo-600 transition-colors"
                  onClick={async () => {
                    const title = prompt('Page title:');
                    if (title) {
                      const page = await createPage({ title });
                      await loadPage(page.id);
                    }
                  }}
                >
                  Create Your First Page
                </button>
              </div>
            )}
          </div>
        </main>

        {showRightSidebar && <RightSidebar onClose={() => setShowRightSidebar(false)} />}
      </div>
    </div>
  );
}

export default App;
