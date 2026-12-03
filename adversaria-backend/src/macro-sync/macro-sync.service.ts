import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { lt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '../database/drizzle/schema/schema.js';
import {
  assetQuotes,
  macroIndicators,
  marketRates,
  zcycCurves,
} from '../database/drizzle/schema/schema.js';
import { CbrClientService } from './cbr-client.service.js';
import {
  CbrParserService,
  ParsedMarketRatesRow,
  type ParsedAssetQuoteRow,
  type ParsedMacroIndicatorRow,
  type ParsedZcycCurvesRow,
} from './cbr-parser.service.js';

const CURRENCY_CODES: Array<{ cbrId: string; code: string }> = [
  { cbrId: 'R01235', code: 'USD' },
  { cbrId: 'R01239', code: 'EUR' },
  { cbrId: 'R01375', code: 'CNY' },
];

const BATCH_SIZE = 500;
const RETENTION_YEARS = 10;

@Injectable()
export class MacroSyncService {
  private readonly logger = new Logger(MacroSyncService.name);
  private isRunning = false;

  constructor(
    @Inject('DRIZZLE_PROVIDER')
    private readonly db: NodePgDatabase<typeof schema>,
    private readonly cbrClient: CbrClientService,
    private readonly cbrParser: CbrParserService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async handleDailyCron(): Promise<void> {
    const toDate = new Date();
    const fromDate = new Date(toDate);
    fromDate.setUTCDate(fromDate.getUTCDate() - 7);

    await this.runWithLock('daily-sync', async () => {
      await this.syncRange(fromDate, toDate);
      await this.cleanupOlderThan10Years();
    });
  }

  async syncHistory10Years(): Promise<void> {
    const toDate = new Date();
    const startDate = this.getCutoffDate(RETENTION_YEARS);

    await this.runWithLock('history-10y-sync', async () => {
      this.logger.log(
        `Запуск загрузки истории за ${RETENTION_YEARS} лет: ${this.toIsoDate(startDate)} -> ${this.toIsoDate(toDate)}`,
      );

      let windowStart = new Date(startDate);
      while (windowStart <= toDate) {
        const windowEnd = new Date(windowStart);
        windowEnd.setUTCFullYear(windowEnd.getUTCFullYear() + 1);
        windowEnd.setUTCDate(windowEnd.getUTCDate() - 1);

        const effectiveEnd = windowEnd > toDate ? toDate : windowEnd;
        this.logger.log(
          `Обрабатываем окно: ${this.toIsoDate(windowStart)} — ${this.toIsoDate(effectiveEnd)}`,
        );

        await this.syncRange(windowStart, effectiveEnd);

        windowStart = new Date(effectiveEnd);
        windowStart.setUTCDate(windowStart.getUTCDate() + 1);
        await new Promise((resolve) => setTimeout(resolve, 400));
      }

      await this.cleanupOlderThan10Years();
    });
  }

  async syncRange(fromDate: Date, toDate: Date): Promise<void> {
    await this.syncCurrenciesRange(fromDate, toDate);
    await this.syncMetalsRange(fromDate, toDate);
    await this.syncKeyRateRange(fromDate, toDate);
    await this.syncInflationRange(fromDate, toDate);
    await this.syncZcycRange(fromDate, toDate);
    await this.syncMarketRatesRange(fromDate, toDate);
  }

  async syncCurrenciesRange(fromDate: Date, toDate: Date): Promise<void> {
    const allRows: ParsedAssetQuoteRow[] = [];

    for (const { cbrId, code } of CURRENCY_CODES) {
      const xml = await this.cbrClient.fetchCurrencyDynamicXml(
        fromDate,
        toDate,
        cbrId,
      );
      const parsed = this.cbrParser.parseCurrencyDynamicXml(xml, code);
      allRows.push(...parsed);
    }

    await this.upsertAssetQuotes(allRows);
    this.logger.log(`Валюты синхронизированы: ${allRows.length} записей`);
  }

  async syncMetalsRange(fromDate: Date, toDate: Date): Promise<void> {
    const xml = await this.cbrClient.fetchMetallXml(fromDate, toDate);
    const rows = this.cbrParser.parseMetallXml(xml);

    await this.upsertAssetQuotes(rows);
    this.logger.log(`Драгметаллы синхронизированы: ${rows.length} записей`);
  }

  async syncKeyRateRange(fromDate: Date, toDate: Date): Promise<void> {
    const soapXml = await this.cbrClient.fetchKeyRateSoapXml(fromDate, toDate);
    const rows = this.cbrParser.parseKeyRateSoapXml(soapXml);

    await this.upsertMacroIndicators(rows);
    this.logger.log(`Ключевая ставка синхронизирована: ${rows.length} записей`);
  }

  async syncInflationRange(fromDate: Date, toDate: Date): Promise<void> {
    const html = await this.cbrClient.fetchInflationHtml(fromDate, toDate);
    const rows = this.cbrParser.parseInflationHtml(html);

    await this.upsertMacroIndicators(rows);
    this.logger.log(`Инфляция синхронизирована: ${rows.length} записей`);
  }

  async syncZcycRange(fromDate: Date, toDate: Date): Promise<void> {
    const soapXml = await this.cbrClient.fetchZcycHtml(fromDate, toDate);
    const rows = this.cbrParser.parseZcycHtml(soapXml);

    await this.upsertZcycCurves(rows);
    this.logger.log(`Кривая КБД синхронизирована: ${rows.length} записей`);
  }

  async syncMarketRatesRange(fromDate: Date, toDate: Date): Promise<void> {
    const fromYear = fromDate.getUTCFullYear();
    const toYear = toDate.getUTCFullYear();

    const datasets: Array<{
      publicationId: number;
      datasetId: number;
      measureId: number;
      rateType: 'deposit' | 'credit';
      currency: 'RUB' | 'USD' | 'EUR' | 'CNY';
      indicatorIds?: number[];
    }> = [
      {
        publicationId: 14,
        datasetId: 37,
        measureId: 2,
        rateType: 'credit',
        currency: 'RUB',
        indicatorIds: [27],
      },
      {
        publicationId: 18,
        datasetId: 38,
        measureId: 2,
        rateType: 'deposit',
        currency: 'RUB',
        indicatorIds: [37],
      },
    ];

    const allRows: ParsedMarketRatesRow[] = [];

    for (const ds of datasets) {
      const jsonText = await this.cbrClient.fetchMarketRatesJson(
        ds.publicationId,
        ds.datasetId,
        ds.measureId,
        fromYear,
        toYear,
      );
      const parsed = this.cbrParser.parseMarketRatesJson(
        jsonText,
        ds.rateType,
        ds.currency,
        ds.indicatorIds,
      );
      allRows.push(...parsed);
    }

    const fromIso = this.toIsoDate(fromDate);
    const toIso = this.toIsoDate(toDate);
    const filtered = allRows.filter(
      (r) => r.periodDate >= fromIso && r.periodDate <= toIso,
    );

    await this.upsertMarketRates(filtered);
    this.logger.log(
      `Рыночные ставки синхронизированны: ${filtered.length} записей`,
    );
  }

  private async upsertAssetQuotes(rows: ParsedAssetQuoteRow[]): Promise<void> {
    if (!rows.length) return;

    for (const chunk of this.chunkArray(rows, BATCH_SIZE)) {
      await this.db
        .insert(assetQuotes)
        .values(chunk)
        .onConflictDoUpdate({
          target: [
            assetQuotes.assetType,
            assetQuotes.code,
            assetQuotes.quoteDate,
          ],
          set: {
            value: sql`excluded.value`,
          },
        });
    }
  }

  private async upsertMacroIndicators(
    rows: ParsedMacroIndicatorRow[],
  ): Promise<void> {
    if (!rows.length) return;

    for (const chunk of this.chunkArray(rows, BATCH_SIZE)) {
      await this.db
        .insert(macroIndicators)
        .values(chunk)
        .onConflictDoUpdate({
          target: [
            macroIndicators.indicatorType,
            macroIndicators.effectiveDate,
          ],
          set: {
            value: sql`excluded.value`,
          },
        });
    }
  }

  private async upsertZcycCurves(rows: ParsedZcycCurvesRow[]): Promise<void> {
    if (!rows.length) return;

    for (const chunk of this.chunkArray(rows, BATCH_SIZE)) {
      await this.db
        .insert(zcycCurves)
        .values(chunk)
        .onConflictDoUpdate({
          target: [zcycCurves.curveDate],
          set: {
            points: sql`excluded.points`,
          },
        });
    }
  }

  private async upsertMarketRates(rows: ParsedMarketRatesRow[]): Promise<void> {
    if (!rows.length) return;

    const uniqueMap = new Map<string, ParsedMarketRatesRow>();
    for (const row of rows) {
      const key = `${row.rateType}|${row.termCategory}|${row.currency}|${row.periodDate}`;
      uniqueMap.set(key, row);
    }
    const uniqueRows = [...uniqueMap.values()];

    for (const chunk of this.chunkArray(uniqueRows, BATCH_SIZE)) {
      await this.db
        .insert(marketRates)
        .values(chunk)
        .onConflictDoUpdate({
          target: [
            marketRates.rateType,
            marketRates.termCategory,
            marketRates.currency,
            marketRates.periodDate,
          ],
          set: {
            value: sql`excluded.value`,
          },
        });
    }
  }

  async cleanupOlderThan10Years(): Promise<void> {
    const cutoff = this.toIsoDate(this.getCutoffDate(RETENTION_YEARS));

    await this.db.delete(assetQuotes).where(lt(assetQuotes.quoteDate, cutoff));
    await this.db
      .delete(macroIndicators)
      .where(lt(macroIndicators.effectiveDate, cutoff));
    await this.db.delete(marketRates).where(lt(marketRates.periodDate, cutoff));
    await this.db.delete(zcycCurves).where(lt(zcycCurves.curveDate, cutoff));

    this.logger.log(`Очистка данных старше ${cutoff} выполнена`);
  }

  private async runWithLock(
    taskName: string,
    fn: () => Promise<void>,
  ): Promise<void> {
    if (this.isRunning) {
      this.logger.warn(
        `Задача "${taskName}" пропущена: синхронизация уже выполняется`,
      );
      return;
    }

    this.isRunning = true;
    const startedAt = Date.now();

    try {
      this.logger.log(`Старт задачи "${taskName}"`);
      await fn();
      this.logger.log(
        `Задача "${taskName}" завершена за ${Date.now() - startedAt} мс`,
      );
    } catch (error) {
      this.logger.error(
        `Ошибка в задаче "${taskName}"`,
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.isRunning = false;
    }
  }

  private getCutoffDate(yearsAgo: number): Date {
    const now = new Date();
    return new Date(
      Date.UTC(
        now.getUTCFullYear() - yearsAgo,
        now.getUTCMonth(),
        now.getUTCDate(),
      ),
    );
  }

  private toIsoDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private chunkArray<T>(items: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < items.length; i += size) {
      chunks.push(items.slice(i, i + size));
    }
    return chunks;
  }
}
