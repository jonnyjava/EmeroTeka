import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { articles, magazineIssues, magazines, tags, themes } from '../../../db/schema.ts';
import {
  IArticleRepository,
  MagazineSummary,
  SearchArticlesFilter,
  SearchResult,
} from '../domain/IArticleRepository.ts';
import { Article } from '../domain/Article.ts';
import { ArticleMapper } from './ArticleMapper.ts';

export class PostgresArticleRepository implements IArticleRepository {
  /**
   * Search articles by title, author, synopsis, tags, or magazine
   */
  public async searchArticles(filter: SearchArticlesFilter): Promise<SearchResult> {
    try {
      const hasAnyFilter = Boolean(
        (filter.query && filter.query.trim()) ||
        filter.magazineId ||
        filter.year ||
        (filter.tag && filter.tag.trim())
      );

      // Requirement 7: If no search query, magazine, year, or tag filter is specified,
      // show by default each magazineIssue only once (featured article or latest added, max 10 issues).
      if (!hasAnyFilter) {
        const issues = await db
          .select()
          .from(magazineIssues)
          .orderBy(desc(magazineIssues.year), desc(magazineIssues.id))
          .limit(10);

        const resolvedRows = [];
        for (const iss of issues) {
          const featuredRows = await db
            .select({
              article: articles,
              issue: magazineIssues,
              magazine: magazines,
            })
            .from(articles)
            .innerJoin(magazineIssues, eq(articles.issueId, magazineIssues.id))
            .innerJoin(magazines, eq(articles.magazineId, magazines.id))
            .where(and(eq(articles.issueId, iss.id), eq(articles.featured, true)))
            .limit(1);

          if (featuredRows.length > 0) {
            resolvedRows.push(featuredRows[0]);
          } else {
            const latestRows = await db
              .select({
                article: articles,
                issue: magazineIssues,
                magazine: magazines,
              })
              .from(articles)
              .innerJoin(magazineIssues, eq(articles.issueId, magazineIssues.id))
              .innerJoin(magazines, eq(articles.magazineId, magazines.id))
              .where(eq(articles.issueId, iss.id))
              .orderBy(desc(articles.id))
              .limit(1);

            if (latestRows.length > 0) {
              resolvedRows.push(latestRows[0]);
            }
          }
        }

        return {
          articles: resolvedRows.map((row) => ArticleMapper.toDomain(row)),
          totalCount: resolvedRows.length,
        };
      }

      const conditions = [];

      if (filter.query && filter.query.trim()) {
        const cleanQuery = filter.query.trim();
        const searchPattern = `%${cleanQuery}%`;

        conditions.push(
          or(
            ilike(articles.title, searchPattern),
            ilike(articles.subtitle, searchPattern),
            ilike(articles.author, searchPattern),
            ilike(articles.synopsis, searchPattern),
            ilike(articles.tags, searchPattern),
            ilike(magazines.name, searchPattern)
          )
        );
      }

      if (filter.magazineId) {
        conditions.push(eq(articles.magazineId, filter.magazineId));
      }

      if (filter.year) {
        conditions.push(eq(magazineIssues.year, filter.year));
      }

      if (filter.tag && filter.tag.trim()) {
        const tagPattern = `%${filter.tag.trim()}%`;
        conditions.push(ilike(articles.tags, tagPattern));
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const rows = await db
        .select({
          article: articles,
          issue: magazineIssues,
          magazine: magazines,
        })
        .from(articles)
        .innerJoin(magazineIssues, eq(articles.issueId, magazineIssues.id))
        .innerJoin(magazines, eq(articles.magazineId, magazines.id))
        .where(whereClause)
        .orderBy(desc(magazineIssues.year), articles.startPage)
        .limit(filter.limit || 30)
        .offset(filter.offset || 0);

      const countResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(articles)
        .innerJoin(magazineIssues, eq(articles.issueId, magazineIssues.id))
        .innerJoin(magazines, eq(articles.magazineId, magazines.id))
        .where(whereClause);

      const totalCount = Number(countResult[0]?.count ?? rows.length);

      return {
        articles: rows.map((row) => ArticleMapper.toDomain(row)),
        totalCount,
      };
    } catch (error) {
      console.error('Error executing searchArticles query:', error);
      throw new Error('Error al consultar el catálogo de artículos.', { cause: error });
    }
  }

  public async findById(id: number): Promise<Article | null> {
    try {
      const rows = await db
        .select({
          article: articles,
          issue: magazineIssues,
          magazine: magazines,
        })
        .from(articles)
        .innerJoin(magazineIssues, eq(articles.issueId, magazineIssues.id))
        .innerJoin(magazines, eq(articles.magazineId, magazines.id))
        .where(eq(articles.id, id))
        .limit(1);

      if (!rows || rows.length === 0) {
        return null;
      }

      return ArticleMapper.toDomain(rows[0]);
    } catch (error) {
      console.error(`Error querying article by ID ${id}:`, error);
      throw new Error(`Error al recuperar el artículo con ID ${id}.`, { cause: error });
    }
  }

  public async findFeatured(limit = 6): Promise<Article[]> {
    try {
      const rows = await db
        .select({
          article: articles,
          issue: magazineIssues,
          magazine: magazines,
        })
        .from(articles)
        .innerJoin(magazineIssues, eq(articles.issueId, magazineIssues.id))
        .innerJoin(magazines, eq(articles.magazineId, magazines.id))
        .where(eq(articles.featured, true))
        .orderBy(desc(magazineIssues.year), desc(articles.id))
        .limit(limit);

      return rows.map((row) => ArticleMapper.toDomain(row));
    } catch (error) {
      console.error('Error querying featured articles:', error);
      throw new Error('Error al recuperar artículos destacados.', { cause: error });
    }
  }

  public async getMagazines(): Promise<MagazineSummary[]> {
    try {
      const allMagazines = await db
        .select({
          magazine: magazines,
          theme: themes,
        })
        .from(magazines)
        .innerJoin(themes, eq(magazines.themeId, themes.id))
        .orderBy(magazines.name);

      const summaries: MagazineSummary[] = [];

      for (const { magazine: mag, theme } of allMagazines) {
        const issuesCountRes = await db
          .select({ count: sql<number>`count(*)` })
          .from(magazineIssues)
          .where(eq(magazineIssues.magazineId, mag.id));

        const articlesCountRes = await db
          .select({ count: sql<number>`count(*)` })
          .from(articles)
          .where(eq(articles.magazineId, mag.id));

        summaries.push({
          id: mag.id,
          name: mag.name,
          publisher: mag.publisher ?? undefined,
          country: mag.country ?? undefined,
          themeName: theme.name,
          themeIcon: theme.icon,
          issuesCount: Number(issuesCountRes[0]?.count ?? 0),
          articlesCount: Number(articlesCountRes[0]?.count ?? 0),
        });
      }

      return summaries;
    } catch (error) {
      console.error('Error fetching magazine summaries:', error);
      throw new Error('Error al consultar el catálogo de revistas.', { cause: error });
    }
  }

  public async getPopularDestinations(): Promise<string[]> {
    try {
      const distinctCountries = await db
        .selectDistinct({
          country: magazines.country,
        })
        .from(magazines)
        .where(sql`${magazines.country} IS NOT NULL AND ${magazines.country} != ''`)
        .orderBy(magazines.country)
        .limit(20);

      return distinctCountries
        .map((r) => r.country)
        .filter((c): c is string => Boolean(c && c.length > 0));
    } catch (error) {
      console.error('Error fetching popular destinations:', error);
      throw new Error('Error al consultar los destinos del catálogo.', { cause: error });
    }
  }

  public async listAllTags(): Promise<string[]> {
    try {
      const rows = await db.select({ name: tags.name }).from(tags).orderBy(tags.name);
      return rows.map((r) => r.name);
    } catch (error) {
      console.error('Error listing all tags:', error);
      return [];
    }
  }
}
