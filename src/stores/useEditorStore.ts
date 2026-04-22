import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { Block, BlockNode, CreateBlockInput, UpdateBlockInput, MoveBlockInput } from '../types/block';
import { Page, CreatePageInput } from '../types/page';
import { BacklinkItem, SearchResult } from '../types/query';

function buildTree(blocks: Block[]): BlockNode[] {
  const childrenMap = new Map<string, Block[]>();
  blocks.forEach((b) => {
    const parentId = b.parentId ?? '';
    if (!childrenMap.has(parentId)) childrenMap.set(parentId, []);
    childrenMap.get(parentId)!.push(b);
  });

  function buildNode(block: Block): BlockNode {
    const children = childrenMap.get(block.id) || [];
    return {
      block,
      children: children
        .sort((a, b) => a.orderKey.localeCompare(b.orderKey))
        .map(buildNode),
    };
  }

  const roots = childrenMap.get('') || [];
  return roots
    .sort((a, b) => a.orderKey.localeCompare(b.orderKey))
    .map(buildNode);
}

function collectDescendantIds(blocks: Block[], blockId: string): Set<string> {
  const result = new Set<string>();
  const children = blocks.filter((b) => b.parentId === blockId);
  for (const child of children) {
    result.add(child.id);
    collectDescendantIds(blocks, child.id).forEach((id) => result.add(id));
  }
  return result;
}

function findLeftSibling(blocks: Block[], blockId: string): Block | null {
  const block = blocks.find((b) => b.id === blockId);
  if (!block) return null;
  const siblings = blocks.filter((b) => b.parentId === block.parentId);
  const idx = siblings.findIndex((b) => b.id === blockId);
  return idx > 0 ? siblings[idx - 1] : null;
}

interface EditorState {
  currentPageId: string | null;
  currentPage: Page | null;
  blocks: Block[];
  tree: BlockNode[];
  editingBlockId: string | null;
  editingContent: string;
  pages: Page[];
  backlinks: BacklinkItem[];
  searchResults: SearchResult[];
  searchQuery: string;
  loading: boolean;
  initialized: boolean;

  initialize: () => Promise<void>;
  createPage: (input: CreatePageInput) => Promise<Page>;
  loadPage: (pageId: string) => Promise<void>;
  createBlock: (input: CreateBlockInput) => Promise<Block | null>;
  updateBlock: (input: UpdateBlockInput) => Promise<void>;
  deleteBlock: (blockId: string) => Promise<void>;
  moveBlock: (input: MoveBlockInput) => Promise<void>;
  startEditing: (blockId: string, content: string) => void;
  setEditingContent: (content: string) => void;
  finishEditing: () => Promise<void>;
  indentBlock: (blockId: string) => Promise<void>;
  outdentBlock: (blockId: string) => Promise<void>;
  queryBacklinks: (pageId: string) => Promise<void>;
  searchBlocks: (query: string) => Promise<void>;
  loadAllPages: () => Promise<void>;
  navigateToPage: (title: string) => Promise<void>;
  setSearchQuery: (q: string) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  currentPageId: null,
  currentPage: null,
  blocks: [],
  tree: [],
  editingBlockId: null,
  editingContent: '',
  pages: [],
  backlinks: [],
  searchResults: [],
  searchQuery: '',
  loading: false,
  initialized: false,

  initialize: async () => {
    try {
      await invoke('init_db');
      const allPages = await invoke<Page[]>('get_all_pages');
      set({ pages: allPages, initialized: true });
    } catch (e) {
      console.error('Init error:', e);
      set({ initialized: true });
    }
  },

  createPage: async (input: CreatePageInput) => {
    const page = await invoke<Page>('create_page', { input });
    set((s) => ({ pages: [...s.pages, page] }));
    return page;
  },

  loadPage: async (pageId: string) => {
    set({ loading: true });
    try {
      const [pageData, pageBlocks] = await Promise.all([
        invoke<Page>('get_page', { id: pageId }),
        invoke<Block[]>('get_page_tree', { pageId }),
      ]);
      set({
        currentPage: pageData,
        currentPageId: pageId,
        blocks: pageBlocks,
        tree: buildTree(pageBlocks),
        backlinks: [],
        loading: false,
      });
      get().queryBacklinks(pageId);
    } catch (e) {
      console.error('Load page error:', e);
      set({ loading: false });
    }
  },

  createBlock: async (input: CreateBlockInput) => {
    try {
      const block = await invoke<Block>('create_block', { input });
      const newBlocks = [...get().blocks, block];
      set({ blocks: newBlocks, tree: buildTree(newBlocks) });
      return block;
    } catch (e) {
      console.error('Create block error:', e);
      return null;
    }
  },

  updateBlock: async (input: UpdateBlockInput) => {
    try {
      const block = await invoke<Block>('update_block', { input });
      const newBlocks = get().blocks.map((b) => (b.id === block.id ? block : b));
      set({ blocks: newBlocks, tree: buildTree(newBlocks) });
    } catch (e) {
      console.error('Update block error:', e);
    }
  },

  deleteBlock: async (blockId: string) => {
    try {
      await invoke('delete_block', { blockId });
      const idsToRemove = collectDescendantIds(get().blocks, blockId);
      idsToRemove.add(blockId);
      const newBlocks = get().blocks.filter((b) => !idsToRemove.has(b.id));
      set({ blocks: newBlocks, tree: buildTree(newBlocks) });
    } catch (e) {
      console.error('Delete block error:', e);
    }
  },

  moveBlock: async (input: MoveBlockInput) => {
    try {
      await invoke('move_block', { input });
      const { currentPageId } = get();
      if (currentPageId) {
        const pageBlocks = await invoke<Block[]>('get_page_tree', { pageId: currentPageId });
        set({ blocks: pageBlocks, tree: buildTree(pageBlocks) });
      }
    } catch (e) {
      console.error('Move block error:', e);
    }
  },

  startEditing: (blockId, content) => {
    set({ editingBlockId: blockId, editingContent: content });
  },

  setEditingContent: (content) => {
    set({ editingContent: content });
  },

  finishEditing: async () => {
    const { editingBlockId, editingContent } = get();
    if (editingBlockId) {
      await get().updateBlock({ id: editingBlockId, content: editingContent });
    }
    set({ editingBlockId: null, editingContent: '' });
  },

  indentBlock: async (blockId: string) => {
    const leftSibling = findLeftSibling(get().blocks, blockId);
    if (!leftSibling) return;
    await get().moveBlock({
      blockId,
      newParentId: leftSibling.id,
      afterOrderKey: undefined,
      asSibling: false,
    });
  },

  outdentBlock: async (blockId: string) => {
    const block = get().blocks.find((b) => b.id === blockId);
    if (!block || !block.parentId) return;
    const parent = get().blocks.find((b) => b.id === block.parentId);
    if (!parent) return;
    await get().moveBlock({
      blockId,
      newParentId: parent.parentId ?? undefined,
      afterOrderKey: parent.orderKey,
      asSibling: true,
    });
  },

  queryBacklinks: async (pageId: string) => {
    try {
      const backlinks = await invoke<BacklinkItem[]>('query_backlinks', { pageId });
      set({ backlinks });
    } catch (e) {
      console.error('Query backlinks error:', e);
    }
  },

  searchBlocks: async (query: string) => {
    set({ searchQuery: query });
    if (!query.trim()) {
      set({ searchResults: [] });
      return;
    }
    try {
      const searchResults = await invoke<SearchResult[]>('search_blocks', { query });
      set({ searchResults });
    } catch (e) {
      console.error('Search error:', e);
    }
  },

  loadAllPages: async () => {
    try {
      const pages = await invoke<Page[]>('get_all_pages');
      set({ pages });
    } catch (e) {
      console.error('Load pages error:', e);
    }
  },

  navigateToPage: async (title: string) => {
    const name = title.trim().toLowerCase().replace(/\s+/g, '-');
    const { pages } = get();
    let page = pages.find((p) => p.name === name);
    if (!page) {
      page = await get().createPage({ title });
    }
    await get().loadPage(page.id);
  },

  setSearchQuery: (q: string) => {
    set({ searchQuery: q });
    if (q.length >= 2) {
      get().searchBlocks(q);
    } else {
      set({ searchResults: [] });
    }
  },
}));
