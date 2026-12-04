// Refresh the exact C++ source shown by every code panel. Run: node embed-cpp.js
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const pagePath = path.join(__dirname, 'index.html');
const source = fs.readFileSync(path.join(__dirname, '..', 'main.cpp'), 'utf8').replace(/\r\n/g, '\n').trimEnd();
if (/<\/script/i.test(source)) throw new Error('The C++ source contains a closing script tag.');
const page = fs.readFileSync(pagePath, 'utf8');
const block = /(<script type="text\/plain" id="cpp-src">)[\s\S]*?(<\/script>)/;
if (!block.test(page)) throw new Error('Missing cpp-src block.');
fs.writeFileSync(pagePath, page.replace(block, (_, a, b) => a + '\n' + source + '\n' + b));
console.log('Embedded ' + source.split('\n').length + ' lines from main.cpp.');
