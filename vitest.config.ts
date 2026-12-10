import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	define: {
		__BCS_USE_MOCK_API__: 'true',
		__BCS_ENABLE_DEV_HELPERS__: 'true'
	},
	resolve: {
		alias: {
			$lib: path.resolve(import.meta.dirname, 'src/lib')
		}
	},
	test: {
		environment: 'node',
		include: ['src/**/*.test.ts']
	}
});
