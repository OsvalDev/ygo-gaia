export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [2, 'always', ['web', 'deck-core', 'card-data', 'engine', 'docs', 'ci', 'repo']],
  },
};
