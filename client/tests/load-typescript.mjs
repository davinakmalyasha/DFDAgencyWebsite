import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const tscPath = join(dirname(require.resolve('typescript/package.json')), 'bin', 'tsc');
const modules = new Map();

/** Compile dependency-free TypeScript utilities with the repo's existing compiler. */
export async function loadTypeScript(relativePath) {
    const sourceUrl = new URL(relativePath, import.meta.url);
    if (!modules.has(sourceUrl.href)) {
        const sourcePath = fileURLToPath(sourceUrl);
        const outputDirectory = mkdtempSync(join(tmpdir(), 'dfd-unit-'));
        try {
            const configPath = join(outputDirectory, 'tsconfig.json');
            writeFileSync(configPath, JSON.stringify({
                compilerOptions: {
                    target: 'ES2022',
                    module: 'ES2022',
                    moduleResolution: 'Bundler',
                    skipLibCheck: true,
                    types: [],
                    rootDir: dirname(sourcePath),
                    outDir: '.',
                },
                files: [sourcePath],
            }));
            execFileSync(process.execPath, [tscPath, '--project', configPath], { stdio: 'pipe' });
            writeFileSync(join(outputDirectory, 'package.json'), '{"type":"module"}\n');
            const outputPath = join(outputDirectory, `${basename(sourcePath, '.ts')}.js`);
            // Await the import BEFORE cleanup: import() is lazy, and
            // deleting the temp dir first races the module load
            // (ENOENT on Linux CI; Windows timing usually hid it).
            modules.set(sourceUrl.href, import(pathToFileURL(outputPath).href));
            await modules.get(sourceUrl.href);
        } finally {
            rmSync(outputDirectory, { recursive: true, force: true });
        }
    }
    return modules.get(sourceUrl.href);
}
