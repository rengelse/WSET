// Transform source, never execute site scripts. Preserve classic-script global names.
const fs = require('node:fs');
const esbuild = require('esbuild');
const ext = process.argv[2];
if (!['.js','.css'].includes(ext)) process.exit(2);
try {
  const source = fs.readFileSync(0, 'utf8');
  const result = esbuild.transformSync(source, {
    loader: ext === '.css' ? 'css' : 'js', target: 'esnext',
    minifyWhitespace: true, minifyIdentifiers: false, minifySyntax: false,
    legalComments: 'inline', sourcemap: false, logLevel: 'silent', charset: 'utf8'
  });
  process.stdout.write(result.code);
} catch (_) { process.exitCode = 1; }
