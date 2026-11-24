import { Injectable, Logger } from '@nestjs/common';
import { XMLParser } from 'fast-xml-parser';

export interface ParsedAssetQuoteRow {
  assetType: 'currency' | 'metall';
  code: string;
  quoteDate: string;
  value: string;
}

export interface ParsedMacroIndicatorRow {
  indicatorType: 'key_rate' | 'inflation';
  effectiveDate: string;
  value: string;
}

const METALL_CODE_MAP: Record<string, string> = {
  '1': 'AU',
  '2': 'AG',
  '3': 'PT',
  '4': 'PD',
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
      const rawDate = item?.T;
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
}
