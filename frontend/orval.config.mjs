export default {
  channelApp: {
    input: {
      target: `http://localhost:8000/openapi.json`,
      override: {
        transformer: 'orval.transformer.mjs',
      },
    },
    output: {
      mode: 'tags-split',
      client: 'react-query',
      target: 'src/api/endpoints.ts',
      schemas: 'src/api/schemas',
      httpClient: 'fetch',
      prettier: true,
      override: {
        query: {
          usePrefetch: true,
          useSuspenseQuery: true,
        },
        mutator: {
          path: 'src/lib/mutator.ts',
          name: 'mutator',
        },
      },
    },
    hooks: { afterAllFilesWrite: 'eslint --fix' },
  },
};
