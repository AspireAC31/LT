import { config } from '../config';
import { request } from './http';

export type DataType = 'STRING' | 'NUMBER' | 'BOOLEAN' | 'DATE' | 'JSON';

export interface TemplateSummary {
  id: number;
  productCode: string;
  productDescription: string;
  endorsementTypeCode: string;
  endorsementTypeDescription: string;
  version: number;
  description: string | null;
}

export interface ExpectedInputField {
  name: string;
  dataType: DataType;
  isRequired: boolean;
  hasDefault: boolean;
}

export interface TemplateDetail extends TemplateSummary {
  expectedInput: ExpectedInputField[];
}

export interface TokenResponse {
  accessToken: string;
  expiresIn: number;
  scope: string;
}

const base = () => config.endorseApiUrl;

export const endorseApi = {
  token: (clientId: string, clientSecret: string) =>
    request<TokenResponse>(base(), '/api/v1/auth/token', {
      method: 'POST',
      body: { clientId, clientSecret },
      auth: false,
    }),
  templates: () => request<TemplateSummary[]>(base(), '/api/v1/templates'),
  template: (product: string, type: string) =>
    request<TemplateDetail>(base(), `/api/v1/templates/${encodeURIComponent(product)}/${encodeURIComponent(type)}`),
  translate: (payload: Record<string, unknown>) =>
    request<Record<string, unknown>>(base(), '/api/v1/endorse/translate', { method: 'POST', body: payload }),
};
