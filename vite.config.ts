import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), 'VITE_');
	const isDev = mode === 'development' || mode === 'test';
	const useMockApi = env.VITE_USE_MOCK_API === 'true' || (env.VITE_USE_MOCK_API !== 'false' && isDev);
	const enableDevHelpers = isDev && useMockApi;

	return {
		define: {
			__BCS_USE_MOCK_API__: JSON.stringify(useMockApi),
			__BCS_ENABLE_DEV_HELPERS__: JSON.stringify(enableDevHelpers)
		},
		plugins: [tailwindcss(), sveltekit()],
		server: {
			port: 5175,
			host: true
		}
	};
});
