'use server';

import { PostgresArticleRepository } from '@/src/modules/travel-catalog/infrastructure/PostgresArticleRepository.ts';
import {
  SearchArticlesUseCase,
  SearchArticlesResponse,
} from '@/src/modules/travel-catalog/application/SearchArticlesUseCase.ts';
import {
  GetCatalogOverviewUseCase,
  CatalogOverviewResponse,
} from '@/src/modules/travel-catalog/application/GetCatalogOverviewUseCase.ts';
import { ArticleDTO } from '@/src/modules/travel-catalog/domain/Article.ts';

const postgresArticleRepository = new PostgresArticleRepository();
const searchArticlesUseCase = new SearchArticlesUseCase(postgresArticleRepository);
const catalogOverviewUseCase = new GetCatalogOverviewUseCase(postgresArticleRepository);

export interface SearchActionParams {
  query: string;
  magazineId?: number;
  year?: number;
  tag?: string;
}

export async function searchArticlesAction(
  params: SearchActionParams
): Promise<SearchArticlesResponse> {
  try {
    return await searchArticlesUseCase.execute({
      query: params.query || '',
      magazineId: params.magazineId,
      year: params.year,
      tag: params.tag,
      limit: 30,
    });
  } catch (error) {
    console.error('Failed to execute searchArticlesAction:', error);
    return {
      success: false,
      query: params.query,
      articles: [],
      total: 0,
      matchedDestinations: [],
      isEmpty: true,
    };
  }
}

export async function getCatalogOverviewAction(): Promise<CatalogOverviewResponse> {
  try {
    return await catalogOverviewUseCase.execute();
  } catch (error) {
    console.error('Failed to execute getCatalogOverviewAction:', error);
    return {
      magazines: [],
      featuredArticles: [],
      popularDestinations: [],
      allTags: [],
    };
  }
}

export async function getArticleDetailAction(id: number): Promise<ArticleDTO | null> {
  try {
    const article = await postgresArticleRepository.findById(id);
    return article ? article.toDTO() : null;
  } catch (error) {
    console.error(`Failed to execute getArticleDetailAction for id ${id}:`, error);
    return null;
  }
}
