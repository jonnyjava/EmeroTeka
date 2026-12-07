import { Article } from './Article.ts';

export interface SearchArticlesFilter {
  query: string;
  magazineId?: number;
  year?: number;
  tag?: string;
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  articles: Article[];
  totalCount: number;
}

export interface MagazineSummary {
  id: number;
  name: string;
  publisher?: string;
  country?: string;
  themeName?: string;
  themeIcon?: string;
  issuesCount: number;
  articlesCount: number;
}

export interface IArticleRepository {
  searchArticles(filter: SearchArticlesFilter): Promise<SearchResult>;
  findById(id: number): Promise<Article | null>;
  findFeatured(limit?: number): Promise<Article[]>;
  getMagazines(): Promise<MagazineSummary[]>;
  getPopularDestinations(): Promise<string[]>;
  listAllTags?: () => Promise<string[]>;
}
