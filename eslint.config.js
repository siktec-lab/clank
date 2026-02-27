import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import stylistic from '@stylistic/eslint-plugin';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: ["dist/**/*", "node_modules/**/*", "eslint.config.js", "**/*.js"]
  },
  {
    files: ["tests/build/**/*.cjs"],
    languageOptions: {
      sourceType: "commonjs",
      globals: {
        require: "readonly",
        __dirname: "readonly",
        process: "readonly",
        console: "readonly",
        module: "readonly"
      }
    },
    rules: {
      "@typescript-eslint/no-require-imports": "off"
    }
  },
  {
    plugins: {
      '@stylistic': stylistic
    },
    rules: {
      "indent": "off",
      "@stylistic/indent": ["warn", 4, {
          "SwitchCase": 1
      }],
      "semi": ["warn", "always"],
      "no-multiple-empty-lines": ["warn", { "max": 1, "maxEOF": 1, "maxBOF": 0 }],
      "no-multi-spaces": ["warn", { "ignoreEOLComments": false }],
      "no-trailing-spaces": "warn",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/ban-ts-comment": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { 
        "argsIgnorePattern": "^_",
        "varsIgnorePattern": "^_",
        "caughtErrorsIgnorePattern": "^_"
      }],
      "no-control-regex": "off",
      "no-fallthrough": "off",
      "no-async-promise-executor": "off"
    }
  }
);
