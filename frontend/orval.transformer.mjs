/**
 * @param {import('openapi-types').OpenAPI.Document} openapi
 * @returns {import('openapi-types').OpenAPI.Document}
 */
export default (openapi) => {
  const allowedPaths = [/^\/api\//];

  const filteredPaths = Object.keys(openapi.paths)
    .filter((path) => allowedPaths.some((regex) => regex.test(path)))
    .reduce((acc, path) => {
      acc[path] = openapi.paths[path];
      return acc;
    }, {});

  openapi.paths = filteredPaths;

  Object.entries(openapi.paths).forEach(([path, methods]) => {
    Object.values(methods).forEach((operation) => {
      if (
        !operation.tags ||
        operation.tags.length === 0 ||
        operation.tags[0] === 'log'
      ) {
        let tag = 'common';
        switch (true) {
          case path.startsWith('/api/flows'):
            tag = 'flows';
            break;
          case path.startsWith('/api/task'):
          case path.startsWith('/api/trigger'):
            tag = 'tasks';
            break;
          case path.startsWith('/api/reports'):
            tag = 'reports';
            break;
          case path.startsWith('/api/dashboard'):
            tag = 'dashboard';
            break;
          case path.startsWith('/api/alarms'):
            tag = 'alarms';
            break;
          case path.startsWith('/api/steps'):
            tag = 'steps';
            break;
          default:
            tag = 'common';
        }
        operation.tags = [tag];
      }
    });
  });

  return openapi;
};
