export const FILES = import.meta.glob('../../../../content/lexicon/*.tsv', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
