export interface Author {
  name: string;
  handle: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface PostSummary {
  id: string;
  slug: string | null;
  title: string;
  tags: string[];
  publishedAt: string | null;
  updatedAt: string;
  author: Author;
  commentCount: number;
}

export interface PostSource {
  id: string;
  slug: string | null;
  title: string;
  body: string;
  tags: string[];
  publishedAt: string | null;
  updatedAt: string;
}

export interface MarginComment {
  id: string;
  blockId: string | null;
  quote: string;
  body: string;
  createdAt: string;
  author: Author;
  canDelete: boolean;
}

export interface Post extends Omit<PostSummary, 'commentCount'> {
  blocks: { id: string; html: string; commentable: boolean }[];
  comments: MarginComment[];
}
