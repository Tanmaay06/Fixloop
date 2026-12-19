import ts from 'typescript';
import { defineConfig, type Plugin } from 'vitest/config';

function tsDecoratorMetadataPlugin(): Plugin {
  return {
    name: 'ts-decorator-metadata',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('.ts') || id.endsWith('.d.ts')) {
        return null;
      }
      const result = ts.transpileModule(code, {
        fileName: id,
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ESNext,
          experimentalDecorators: true,
          emitDecoratorMetadata: true,
          esModuleInterop: true,
          sourceMap: true,
        },
      });
      return {
        code: result.outputText,
        map: result.sourceMapText,
      };
    },
  };
}

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.spec.ts'],
  },
  plugins: [tsDecoratorMetadataPlugin()],
});
