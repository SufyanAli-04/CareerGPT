import '../helpers/testEnv';
import { test } from 'node:test';
import { runTests } from '../deriveResumeJobProfile.test';

// The original resume-profile checks, run as part of the same suite.
test('resume job-profile derivation', () => {
  runTests();
});
