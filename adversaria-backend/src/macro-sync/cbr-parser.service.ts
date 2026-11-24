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
        attributeNamePrefix: "@_",
        parseTagValue: false,
        trimValues: true,
    });

    // parseCurrencyDynamicXml(
    //     xml: string,
    //     currency
    // )
}

