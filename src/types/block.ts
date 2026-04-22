export type BlockFormat = 'markdown' | 'org';

export interface Block {
  id: string;
  parentId: string | null;
  pageId: string;
  content: string;
  format: BlockFormat;
  orderKey: string;
  level: number;
  collapsed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BlockNode {
  block: Block;
  children: BlockNode[];
}

export interface CreateBlockInput {
  parentId?: string;
  pageId: string;
  content: string;
  format?: BlockFormat;
  afterOrderKey?: string;
  asSibling?: boolean;
}

export interface UpdateBlockInput {
  id: string;
  content?: string;
  collapsed?: boolean;
}

export interface MoveBlockInput {
  blockId: string;
  newParentId?: string;
  afterOrderKey?: string;
  asSibling: boolean;
}

export type RefType = 'block' | 'page' | 'tag';

export interface ExtractedRefs {
  blockRefs: string[];
  pageRefs: string[];
  tags: string[];
}
