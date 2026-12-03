import { Injectable, Logger } from '@nestjs/common';

export type CbrCharset = 'utf-8' | 'windows-1251';

export interface FetchRequestOptions {
  charset?: CbrCharset;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

@Injectable()
export class CbrClientService {
  private readonly logger = new Logger(CbrClientService.name);

  private readonly defaultTimeoutMs = 12_000;
  private readonly defaultRetries = 2;
  private readonly defaultRetryDelayMs = 700;

  private readonly urls = {
    dailyCurrencyXml: 'https://www.cbr.ru/scripts/XML_daily.asp',
    dynamicCurrencyXml: 'https://www.cbr.ru/scripts/XML_dynamic.asp',
    metallXml: 'https://www.cbr.ru/scripts/xml_metall.asp',
    dailyInfoSoap: 'https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx',
    secInfoSoap: 'https://www.cbr.ru/secinfo/secinfo.asmx',
    dataServiceRest: 'https://cbr.ru/dataservice/dataEx',
    zcycBaseUrl: 'https://www.cbr.ru/hd_base/zcyc_params/',
    inflationBaseUrl: 'https://www.cbr.ru/hd_base/infl/',
  } as const;

  private readonly soapNamespaces = {
    web: 'http://web.cbr.ru/',
    keyRateAction: 'http://web.cbr.ru/KeyRateXML',
  } as const;

  async fetchDailyCurrencyXml(date?: Date): Promise<string> {
    const url = new URL(this.urls.dailyCurrencyXml);
    if (date) {
      url.searchParams.set('date_req', this.formatCbrDate(date));
    }

    return this.requestText(url.toString(), {
      method: 'GET',
      charset: 'windows-1251',
    });
  }

  async fetchCurrencyDynamicXml(
    fromDate: Date,
    toDate: Date,
    valutaCode: string,
  ): Promise<string> {
    const url = new URL(this.urls.dynamicCurrencyXml);
    url.searchParams.set('date_req1', this.formatCbrDate(fromDate));
    url.searchParams.set('date_req2', this.formatCbrDate(toDate));
    url.searchParams.set('VAL_NM_RQ', valutaCode);

    return this.requestText(url.toString(), {
      method: 'GET',
      charset: 'windows-1251',
    });
  }

  async fetchMetallXml(fromDate: Date, toDate: Date): Promise<string> {
    const url = new URL(this.urls.metallXml);
    url.searchParams.set('date_req1', this.formatCbrDate(fromDate));
    url.searchParams.set('date_req2', this.formatCbrDate(toDate));

    return this.requestText(url.toString(), {
      method: 'GET',
      charset: 'windows-1251',
    });
  }

  async fetchKeyRateSoapXml(fromDate: Date, toDate: Date): Promise<string> {
    const fromIso = this.formatIsoDate(fromDate);
    const toIso = this.formatIsoDate(toDate);

    const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?>
<soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                 xmlns:xsd="http://www.w3.org/2001/XMLSchema"
                 xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">
  <soap12:Body>
    <KeyRateXML xmlns="${this.soapNamespaces.web}">
      <fromDate>${fromIso}</fromDate>
      <ToDate>${toIso}</ToDate>
    </KeyRateXML>
  </soap12:Body>
</soap12:Envelope>`;

    return this.requestText(this.urls.dailyInfoSoap, {
      method: 'POST',
      charset: 'utf-8',
      headers: {
        'Content-Type': 'application/soap+xml; charset=utf-8',
        SOAPAction: `"${this.soapNamespaces.keyRateAction}"`,
      },
      body: soapEnvelope,
    });
  }

  async fetchInflationHtml(fromDate: Date, toDate: Date): Promise<string> {
    const url = new URL(this.urls.inflationBaseUrl);
    url.searchParams.set('UniDbQuery.Posted', 'True');
    url.searchParams.set('UniDbQuery.From', this.formatDotDate(fromDate));
    url.searchParams.set('UniDbQuery.To', this.formatDotDate(toDate));

    return this.requestText(url.toString(), {
      method: 'GET',
      charset: 'utf-8',
      headers: {
        Accept: 'text/html,application/xhtml+xml,*/*',
      },
    });
  }

  async fetchZcycHtml(fromDate: Date, toDate: Date): Promise<string> {
    const url = new URL(this.urls.zcycBaseUrl);
    url.searchParams.set('UniDbQuery.Posted', 'True');
    url.searchParams.set('UniDbQuery.From', this.formatDotDate(fromDate));
    url.searchParams.set('UniDbQuery.To', this.formatDotDate(toDate));

    return this.requestText(url.toString(), {
      method: 'GET',
      charset: 'utf-8',
      headers: {
        Accept: 'text/html,application/xhtml+xml,*/*',
      },
    });
  }

  async fetchMarketRatesJson(
    publicationId: number,
    datasetId: number,
    measureId: number,
    fromYear: number,
    toYear: number,
  ): Promise<string> {
    const url = new URL(this.urls.dataServiceRest);
    url.searchParams.set('y1', String(fromYear));
    url.searchParams.set('y2', String(toYear));
    url.searchParams.set('publicationId', String(publicationId));
    url.searchParams.set('datasetId', String(datasetId));
    url.searchParams.set('m1_ids', String(measureId));

    return this.requestText(url.toString(), {
      method: 'GET',
      charset: 'utf-8',
      headers: {
        Accept: 'application/json',
      },
    });
  }

  private async requestText(
    url: string,
    params: FetchRequestOptions & {
      method: 'GET' | 'POST';
      headers?: Record<string, string>;
      body?: string;
    },
  ): Promise<string> {
    const charset = params.charset ?? 'UTF-8';
    const timeoutMs = params.timeoutMs ?? this.defaultTimeoutMs;
    const retries = params.retries ?? this.defaultRetries;
    const retryDelayMs = params.retryDelayMs ?? this.defaultRetryDelayMs;

    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await fetch(url, {
          method: params.method,
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; AdversariaMacroSync/1.0)',
            Accept: 'application/xml, text/xml, */*',
            ...params.headers,
          },
          body: params.body,
        });
        if (!response.ok) {
          const isRetryableStatus =
            response.status === 429 || response.status === 500;
          const error = new Error(
            `CBR HTTP ${response.status} (${response.statusText}) for ${url}`,
          );

          if (isRetryableStatus && attempt < retries) {
            lastError = error;
            await this.sleep(retryDelayMs * (attempt + 1));
            continue;
          }

          throw error;
        }

        const buffer = await response.arrayBuffer();
        const text = new TextDecoder(charset, { fatal: false }).decode(buffer);

        if (!text.trim()) {
          throw new Error(`CBR returned empty response body for ${url}`);
        }

        return text;
      } catch (error) {
        lastError = error;

        const isTimeoutOrAbort =
          error instanceof Error &&
          (error.name === 'TimeoutError' || error.name === 'AbortError');
        const isNetworkError = error instanceof TypeError;

        if ((isTimeoutOrAbort || isNetworkError) && attempt < retries) {
          this.logger.warn(
            `Попытка ${attempt + 1}/${retries + 1} не удалась для ${url}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
          await this.sleep(retryDelayMs * (attempt + 1));
          continue;
        }

        break;
      }
    }
    const message =
      lastError instanceof Error ? lastError.message : String(lastError);
    this.logger.error(
      `Не удалось получить данные от ЦБ РФ (${url}): ${message}`,
    );
    throw lastError instanceof Error ? lastError : new Error(message);
  }

  private formatCbrDate(date: Date): string {
    const day = String(date.getUTCDate()).padStart(2, '0');
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const year = date.getUTCFullYear();
    return `${day}/${month}/${year}`;
  }

  private formatIsoDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private formatDotDate(date: Date): string {
    const day = String(date.getUTCDate()).padStart(2, '0');
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const year = date.getUTCFullYear();
    return `${day}.${month}.${year}`;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
