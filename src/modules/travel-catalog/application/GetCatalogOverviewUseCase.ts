import { IArticleRepository, MagazineSummary } from '../domain/IArticleRepository.ts';
import { ArticleDTO } from '../domain/Article.ts';

export interface CatalogOverviewResponse {
  magazines: MagazineSummary[];
  featuredArticles: ArticleDTO[];
  popularDestinations: string[];
  allTags?: string[];
}

export class GetCatalogOverviewUseCase {
  constructor(private readonly articleRepository: IArticleRepository) {}

  public async execute(): Promise<CatalogOverviewResponse> {
    const [magazines, featuredArticlesEntities, destinations, tags] = await Promise.all([
      this.articleRepository.getMagazines(),
      this.articleRepository.findFeatured(8),
      this.articleRepository.getPopularDestinations(),
      this.articleRepository.listAllTags ? this.articleRepository.listAllTags() : Promise.resolve([]),
    ]);

    return {
      magazines,
      featuredArticles: featuredArticlesEntities.map((article) => article.toDTO()),
      popularDestinations: destinations,
      allTags: tags,
    };
  }
}
