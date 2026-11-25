import fs from 'fs';

const files = [
  'js/sample-data.js',
  'js/parser.js',
  'js/workflow-engine.js',
  'js/validation.js',
  'js/ambiguity.js',
  'js/testing-engine.js',
  'js/canvas.js',
  'js/audit.js',
  'js/rbac.js',
  'js/exporter.js',
  'js/app.js'
];

let bundleCode = '(function() {\n  "use strict";\n\n';

for (const f of files) {
  let content = fs.readFileSync(f, 'utf8');
  // Strip import statements
  content = content.replace(/^import\s+.*?from\s+['"].*?['"];?\s*$/gm, '');
  // Strip export statements
  content = content.replace(/^export\s+(class|const|let|var|function)\s+/gm, '$1 ');
  content = content.replace(/^export\s+default\s+/gm, '');
  bundleCode += `// ==========================================\n// Module: ${f}\n// ==========================================\n${content}\n\n`;
}

bundleCode += '})();\n';

fs.writeFileSync('js/bundle.js', bundleCode, 'utf8');
console.log(`Bundle generated successfully: js/bundle.js (${bundleCode.length} bytes)`);
