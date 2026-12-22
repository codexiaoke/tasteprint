// Pure exporter registry. Add a new theme/library format by registering one pure function here.
import { toCss, toTailwind } from '../styles.js';
import { toDtcg } from './dtcg.js';
import { toAntdTheme } from './antd.js';
import { toDesignMd } from './design-md.js';

export const EXPORTERS = {
  json: tokens => JSON.stringify(tokens, null, 2) + '\n',
  css: (tokens, { prefix = 'tp' } = {}) => toCss(tokens, prefix),
  tailwind: (tokens, { prefix = 'tp' } = {}) => toTailwind(tokens, prefix),
  dtcg: tokens => JSON.stringify(toDtcg(tokens), null, 2) + '\n',
  antd: tokens => JSON.stringify(toAntdTheme(tokens), null, 2) + '\n',
  'design-md': (tokens, { name = '项目设计系统', prefix = 'tp' } = {}) => toDesignMd(tokens, { name, prefix })
};

export const EXPORTER_FORMATS = Object.keys(EXPORTERS);

export function exportTokens(format, tokens, options = {}) {
  if (typeof format !== 'string' || !Object.hasOwn(EXPORTERS, format)) {
    throw new TypeError(`输出格式必须是 ${EXPORTER_FORMATS.join('、')} 之一`);
  }
  return EXPORTERS[format](tokens, options);
}
