import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'presentation/dist/**/*', 'node_modules/**/*', 'application/**/*', 'domain/**/*', 'infrastructure/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
