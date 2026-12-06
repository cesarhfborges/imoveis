// @ts-check
// Configuração "flat" do ESLint 9 (o formato antigo .eslintrc era ignorado e nada era verificado).
// Rodar: npm run lint   (ou npm run lint:fix para corrigir o que é automático)
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const prettier = require('eslint-config-prettier');

module.exports = tseslint.config(
    { ignores: ['dist/**', '.angular/**', 'node_modules/**', 'public/**'] },
    {
        files: ['**/*.ts'],
        extends: [eslint.configs.recommended, ...tseslint.configs.recommended, ...angular.configs.tsRecommended, prettier],
        processor: angular.processInlineTemplates,
        rules: {
            // prefixo do projeto: componentes app-* (elemento ou atributo, ex.: [app-menuitem]) e diretivas appX
            '@angular-eslint/component-selector': ['error', { type: ['element', 'attribute'], prefix: 'app', style: 'kebab-case' }],
            '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'app', style: 'camelCase' }],
            // classes sem sufixo obrigatório (UsuariosPage, AppMenu, Teclado)
            '@angular-eslint/component-class-suffix': ['error', { suffixes: [''] }],
            '@angular-eslint/directive-class-suffix': ['error', { suffixes: [''] }],
            '@angular-eslint/no-output-on-prefix': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/no-inferrable-types': 'off',
            // const { senha, ...resto } = u  →  "senha" existe só para ficar de fora de "resto"
            '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true, argsIgnorePattern: '^_' }],
            'arrow-body-style': ['error', 'as-needed'],
            'no-console': 'off',
            'prefer-const': 'off',
            'padding-line-between-statements': [
                'error',
                { blankLine: 'always', prev: ['const', 'let', 'var'], next: '*' },
                { blankLine: 'any', prev: ['const', 'let', 'var'], next: ['const', 'let', 'var'] },
                { blankLine: 'any', prev: ['case', 'default'], next: 'break' },
                { blankLine: 'any', prev: 'case', next: 'case' },
                { blankLine: 'always', prev: '*', next: 'return' },
                { blankLine: 'always', prev: 'block', next: '*' },
                { blankLine: 'always', prev: '*', next: 'block' },
                { blankLine: 'always', prev: 'block-like', next: '*' },
                { blankLine: 'always', prev: '*', next: 'block-like' },
                { blankLine: 'always', prev: ['import'], next: ['const', 'let', 'var'] }
            ]
        }
    },
    {
        // templates (inline nos .ts e arquivos .html)
        files: ['**/*.html'],
        extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
        rules: {
            '@angular-eslint/template/eqeqeq': ['error', { allowNullOrUndefined: true }],
            // <label> envolvendo um controle do PrimeNG (ou nosso) é associado a ele, como um <input>
            '@angular-eslint/template/label-has-associated-control': [
                'error',
                {
                    controlComponents: ['p-checkbox', 'p-toggleswitch', 'p-radiobutton', 'p-select', 'p-multiselect', 'p-inputnumber', 'p-inputmask', 'p-password', 'p-autocomplete', 'p-datepicker', 'p-rating', 'p-slider', 'app-telefone-input', 'app-campo-cor']
                }
            ]
        }
    },
    {
        files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
        extends: [eslint.configs.recommended],
        languageOptions: { globals: { require: 'readonly', module: 'writable', process: 'readonly', console: 'readonly', __dirname: 'readonly' } }
    }
);
