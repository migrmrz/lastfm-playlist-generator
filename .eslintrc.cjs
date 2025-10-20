module.exports = {
  root: true,
  extends: ['next/core-web-vitals', 'prettier'],
  env: {
    jest: true
  },
  rules: {
    'no-console': ['warn', { allow: ['warn', 'error'] }]
  },
  overrides: [
    {
      files: ['tests/**/*.{ts,tsx}'],
      env: {
        jest: true
      }
    },
    {
      files: ['app/**/page.tsx', 'app/**/layout.tsx'],
      rules: {
        'import/no-default-export': 'off'
      }
    }
  ]
};
