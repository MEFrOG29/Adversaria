import { Injectable, Logger } from '@nestjs/common';
import { XMLParser } from 'fast-xml-parser';

export interface ParsedMacroIndicatorRow {
  indicatorType: 'key_rate' | 'inflation';
  effectiveDate: string;
  value: string;
}

export interface ParsedAssetQuoteRow {
  assetType: 'currency' | 'metall';
  code: string;
  quoteDate: string;
  value: string;
}

export interface ParsedMarketRatesRow {
  rateType: 'deposit' | 'credit' | string;
  termCategory: string;
  currency: 'RUB' | 'USD' | 'EUR' | 'CNY' | string;
  periodDate: string;
  value: string;
}

export interface ParsedZcycCurvesRow {
  curveDate: string;
  points: Record<string, number>;
}

const METALL_CODE_MAP: Record<string, string> = {
  '1': 'AU',
  '2': 'AG',
  '3': 'PT',
  '4': 'PD',
};

const MARKET_TERM_MAP: Record<number, string> = {
  1: 'demand',
  2: 'up_to_30d_inc_demand',
  3: 'up_to_30d',
  4: '31_to_90d',
  5: '91_to_180d',
  6: '181d_to_1y',
  7: 'up_to_1y_inc_demand',
  8: 'up_to_1y',
  9: '1y_to_3y',
  10: 'over_3y',
  11: 'over_1y',
};

@Injectable()
export class CbrParserService {
  private readonly logger = new Logger(CbrParserService.name);

  private readonly xmlParser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    parseTagValue: false,
    trimValues: true,
  });

  parseCurrencyDynamicXml(
    xml: string,
    currencyCode: string,
  ): ParsedAssetQuoteRow[] {
    const parsed = this.xmlParser.parse(xml);
    const records = this.ensureArray(parsed?.ValCurs?.Record);
    const result: ParsedAssetQuoteRow[] = [];

    for (const record of records) {
      const rawDate = record?.['@_Date'];
      const rawNominal = record?.Nominal;
      const rawValue = record?.Value;

      if (!rawDate || !rawValue) {
        continue;
      }

      const quoteDate = this.parseCbrDateToIso(String(rawDate));
      const nominal = this.parseDecimal(String(rawNominal ?? '1'));
      const value = this.parseDecimal(String(rawValue));

      if (!quoteDate || nominal === null || value === null || nominal === 0) {
        this.logger.warn(
          `Пропущена некорректная запись валюты ${currencyCode}: ${JSON.stringify(record)}`,
        );
        continue;
      }

      const unitPrice = value / nominal;

      result.push({
        assetType: 'currency',
        code: currencyCode.toUpperCase(),
        quoteDate,
        value: unitPrice.toFixed(4),
      });
    }

    return result;
  }

  parseDailyCurrencyXml(xml: string): ParsedAssetQuoteRow[] {
    const parsed = this.xmlParser.parse(xml);
    const valCurs = parsed?.ValCurs;

    const rawDate = valCurs?.['@_Date'];
    const quoteDate = rawDate ? this.parseCbrDateToIso(String(rawDate)) : null;

    if (!quoteDate) {
      this.logger.warn('Не удалось определить дату в ежедневном XML валют');
      return [];
    }

    const valutes = this.ensureArray(valCurs?.Valute);
    const result: ParsedAssetQuoteRow[] = [];

    for (const valute of valutes) {
      const charCode = String(valute?.CharCode ?? '')
        .trim()
        .toUpperCase();
      const rawNominal = valute?.Nominal;
      const rawValue = valute?.Value;

      if (!charCode || !rawValue) {
        continue;
      }

      const nominal = this.parseDecimal(String(rawNominal ?? '1'));
      const value = this.parseDecimal(String(rawValue));

      if (nominal === null || value === null || nominal === 0) {
        this.logger.warn(
          `Пропущена некорректная запись валюты ${charCode}: ${JSON.stringify(valute)}`,
        );
        continue;
      }

      const unitPrice = value / nominal;

      result.push({
        assetType: 'currency',
        code: charCode,
        quoteDate,
        value: unitPrice.toFixed(4),
      });
    }

    return result;
  }

  parseMetallXml(xml: string): ParsedAssetQuoteRow[] {
    const parsed = this.xmlParser.parse(xml);
    const records = this.ensureArray(parsed?.Metall?.Record);
    const result: ParsedAssetQuoteRow[] = [];

    for (const record of records) {
      const rawDate = record?.['@_Date'];
      const rawCode = String(record?.['@_Code'] ?? '').trim();
      const metalCode = METALL_CODE_MAP[rawCode];

      if (!rawDate || !metalCode) {
        continue;
      }

      const quoteDate = this.parseCbrDateToIso(String(rawDate));
      const rawPrice = record?.Buy ?? record?.Sell;
      const price = rawPrice ? this.parseDecimal(String(rawPrice)) : null;

      if (!quoteDate || price === null) {
        this.logger.warn(
          `Пропущена некорректная запись металла (${rawCode}): ${JSON.stringify(record)}`,
        );
        continue;
      }

      result.push({
        assetType: 'metall',
        code: metalCode,
        quoteDate,
        value: price.toFixed(4),
      });
    }

    return result;
  }

  parseKeyRateSoapXml(xml: string): ParsedMacroIndicatorRow[] {
    const parsed = this.xmlParser.parse(xml);

    const keyRateBlock = this.findNodeByKey(parsed, 'KeyRate');
    const items = this.ensureArray(keyRateBlock?.KR);
    const result: ParsedMacroIndicatorRow[] = [];

    for (const item of items) {
      const rawDate = item?.DT ?? item?.T;
      const rawRate = item?.Rate;

      if (!rawDate || rawRate === undefined) {
        continue;
      }

      const effectiveDate = this.parseIsoOrCbrDate(String(rawDate));
      const rate = this.parseDecimal(String(rawRate));

      if (!effectiveDate || rate === null) {
        this.logger.warn(
          `Пропущена некорректная запись ключевой ставки: ${JSON.stringify(item)}`,
        );
        continue;
      }

      result.push({
        indicatorType: 'key_rate',
        effectiveDate,
        value: rate.toFixed(4),
      });
    }

    return result;
  }

  parseZcycHtml(html: string): ParsedZcycCurvesRow[] {
    const tableMatch = html.match(
      /<table[^>]*class="[^"]*\bdata\b[^"]*"[^>]*>([\s\S]*?)<\/table>/i,
    );
    if (!tableMatch) {
      this.logger.warn(
        'Таблица КБД (<table class="data">) не найдена в ответе ЦБ',
      );
      return [];
    }

    const trMatches = [
      ...tableMatch[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi),
    ];
    if (trMatches.length < 3) {
      return [];
    }

    // 1. Читаем сроки из Строки 1 (индекс 1), так как в Строке 0 общий заголовок с rowspan="2"
    const tenors = [
      ...trMatches[1][1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi),
    ].map((m) => {
      const raw = m[1]
        .replace(/<[^>]+>/g, '')
        .replace(',', '.')
        .trim();
      const num = Number(raw);
      return !Number.isNaN(num) && num > 0 ? String(num) : '';
    });

    const result: ParsedZcycCurvesRow[] = [];

    // 2. Читаем данные начиная со Строки 2 (индекс 2)
    for (let i = 2; i < trMatches.length; i++) {
      const cells = [
        ...trMatches[i][1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi),
      ].map((m) => m[1].replace(/<[^>]+>/g, '').trim());

      if (cells.length < 2) continue;

      const curveDate = this.parseCbrDateToIso(cells[0]);
      if (!curveDate) continue;

      const points: Record<string, number> = {};

      // cells[0] — дата, поэтому доходности начинаются с cells[1], а в массиве tenors им соответствует индекс col - 1
      for (let col = 1; col < cells.length; col++) {
        const tenor = tenors[col - 1];
        const val = this.parseDecimal(cells[col]);

        if (tenor && val !== null) {
          points[tenor] = val;
        }
      }

      if (Object.keys(points).length > 0) {
        result.push({ curveDate, points });
      }
    }

    return result;
  }

  parseMarketRatesJson(
    jsonText: string,
    rateType: 'deposit' | 'credit',
    defaultCurrency = 'RUB',
    allowedIndicatorIds?: number[], // Например [27] для физлиц, чтобы не смешивать с юрлицами [25]
  ): ParsedMarketRatesRow[] {
    let payload: any;

    try {
      payload = JSON.parse(jsonText);
    } catch (error) {
      this.logger.error('Не удалось распарсить JSON ставок ЦБ', error);
      return [];
    }

    const rows = this.ensureArray(payload?.RawData);
    const result: ParsedMarketRatesRow[] = [];

    for (const row of rows) {
      if (row?.unit_id !== undefined && Number(row.unit_id) !== 1) {
        continue;
      }

      if (
        allowedIndicatorIds?.length &&
        !allowedIndicatorIds.includes(Number(row?.indicator_id))
      ) {
        continue;
      }

      const rawDate = row?.date ?? row?.dt;
      const rawVal = row?.value ?? row?.obs_val;

      if (!rawDate || rawVal === undefined || rawVal === null) {
        continue;
      }

      const periodDate = this.parseIsoOrCbrDate(String(rawDate));
      const rate = this.parseDecimal(String(rawVal));

      if (!periodDate || rate === null) {
        continue;
      }

      const measure2Id = row?.measure_2_id;
      const termCategory =
        MARKET_TERM_MAP[measure2Id] ??
        (Number.isFinite(measure2Id) ? `term_${measure2Id}` : 'all');

      result.push({
        rateType,
        termCategory,
        currency: defaultCurrency,
        periodDate,
        value: rate.toFixed(4),
      });
    }

    return result;
  }

  private parseDecimal(raw: string): number | null {
    const normalized = raw.replace(/\s+/g, '').replace(',', '.');
    if (!normalized) return null;

    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }

  private parseCbrDateToIso(rawDate: string): string | null {
    const match = rawDate.trim().match(/^(\d{2})[./](\d{2})[./](\d{4})$/);
    if (!match) return null;

    const [, day, month, year] = match;
    return `${year}-${month}-${day}`;
  }

  private parseIsoOrCbrDate(rawDate: string): string | null {
    const trimmed = rawDate.trim();
    const isoPrefixMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoPrefixMatch) {
      return isoPrefixMatch[1];
    }

    return this.parseCbrDateToIso(trimmed);
  }

  private ensureArray<T>(value: T | T[] | undefined | null): T[] {
    if (!value) return [];
    return Array.isArray(value) ? value : [value];
  }

  private findNodeByKey(obj: unknown, targetKey: string): any {
    if (!obj || typeof obj !== 'object') return null;

    const record = obj as Record<string, unknown>;
    if (targetKey in record) {
      return record[targetKey];
    }

    for (const value of Object.values(record)) {
      const found = this.findNodeByKey(value, targetKey);
      if (found) return found;
    }

    return null;
  }

  private normalizeTermCategory(rawName: string): string | null {
    const lower = rawName.toLowerCase();

    if (lower.includes('объем') || lower.includes('оборот')) {
      return null;
    }

    if (lower.includes('до востребования')) return 'demand';
    if (lower.includes('до 30 дней')) return 'up_to_30d';
    if (lower.includes('от 31 до 90')) return '31_to_90d';
    if (lower.includes('от 91 до 180')) return '91_to_180d';
    if (lower.includes('от 181 дня до 1 года')) return '181d_to_1y';
    if (lower.includes('до 1 года')) return 'up_to_1y';
    if (lower.includes('свыше 1 года')) return 'over_1y';
    if (lower.includes('свыше 3 лет')) return 'over_3y';

    return rawName ? rawName.slice(0, 30) : 'all';
  }

  private detectCurrency(rawName: string, fallback: string): string {
    const lower = rawName.toLowerCase();
    if (lower.includes('доллар') || lower.includes('usd')) return 'USD';
    if (lower.includes('евро') || lower.includes('eur')) return 'EUR';
    if (lower.includes('юан') || lower.includes('cny')) return 'CNY';
    if (lower.includes('рубл') || lower.includes('rub')) return 'RUB';
    return fallback;
  }
}
