import { IArticleRepository, SearchArticlesFilter } from '../domain/IArticleRepository.ts';
import { ArticleDTO } from '../domain/Article.ts';

export interface SearchArticlesRequest {
  query: string;
  magazineId?: number;
  year?: number;
  tag?: string;
  limit?: number;
  offset?: number;
}

export interface SearchArticlesResponse {
  success: boolean;
  query: string;
  articles: ArticleDTO[];
  total: number;
  matchedDestinations: string[];
  isEmpty: boolean;
}

export class SearchArticlesUseCase {
  constructor(private readonly articleRepository: IArticleRepository) {}

  public async execute(request: SearchArticlesRequest): Promise<SearchArticlesResponse> {
    const rawQuery = request.query ? request.query.trim() : '';
    const rawLimit = request.limit !== undefined ? request.limit : 30;
    const limit = Math.min(Math.max(rawLimit, 1), 100);
    const offset = Math.max(request.offset || 0, 0);

    const filter: SearchArticlesFilter = {
      query: rawQuery,
      magazineId: request.magazineId ? Number(request.magazineId) : undefined,
      year: request.year ? Number(request.year) : undefined,
      tag: request.tag ? request.tag.trim() : undefined,
      limit,
      offset,
    };

    const searchResult = await this.articleRepository.searchArticles(filter);

    const articleDTOs = searchResult.articles.map((article) => article.toDTO());

    const destinationSet = new Set<string>();
    for (const item of articleDTOs) {
      if (item.tags) {
        for (const tag of item.tags) {
          destinationSet.add(tag);
        }
      }
    }

    return {
      success: true,
      query: rawQuery,
      articles: articleDTOs,
      total: searchResult.totalCount,
      matchedDestinations: Array.from(destinationSet),
      isEmpty: articleDTOs.length === 0,
    };
  }
}
