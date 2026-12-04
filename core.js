/* Trie model, operation traces, source views, SVG tree and slide engine. No dependencies. */
(function (global) {
  'use strict';
  const hasDOM = typeof document !== 'undefined';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const wordLabel = word => word.length ? word : 'ε';
  const codeWord = word => '<code>' + esc(word.length ? word : '""') + '</code>';
  let source = '', sourceLines = [], blocks = {}, lines = {};

  function configureSource(text) {
    source = text.replace(/\r\n/g, '\n').replace(/^\n/, '').trimEnd();
    sourceLines = source.split('\n');
    const signatures = {
      node: 'class TrieNode {', nodeCtor: 'TrieNode() {', empty: 'bool isEmpty(TrieNode* node)',
      deletion: 'bool deleteWord(TrieNode* node, string word, int depth)', display: 'void displayWords(TrieNode* node, string word)',
      height: 'int findHeight(TrieNode* node)', destroy: 'void destroyTrie(TrieNode* node)',
      ctor: 'Trie() {', insert: 'void insert(string word)', search: 'bool search(string word)',
      prefix: 'bool startsWith(string prefix)', displayPublic: 'void display() {', heightPublic: 'int height() {',
      deletePublic: 'void deleteWord(string word)', destructor: '~Trie() {', main: 'int main() {'
    };
    blocks = {};
    for (const [name, sig] of Object.entries(signatures)) {
      const start = sourceLines.findIndex(s => s.trim().startsWith(sig));
      if (start < 0) throw new Error('Missing C++ source anchor: ' + sig);
      let depth = 0, opened = false, end = start;
      for (; end < sourceLines.length; end++) {
        for (const c of sourceLines[end].replace(/\/\/.*$/, '')) {
          if (c === '{') { depth++; opened = true; }
          if (c === '}') depth--;
        }
        if (opened && depth === 0) break;
      }
      blocks[name] = { start: start + 1, end: end + 1, range: (start + 1) + '-' + (end + 1) };
    }
    const find = (block, phrase, occurrence = 0) => {
      const b = blocks[block];
      const matches = sourceLines.map((s, i) => [s, i + 1]).filter(([s, n]) => n >= b.start && n <= b.end && s.includes(phrase));
      if (!matches[occurrence]) throw new Error('Missing C++ line: ' + block + ' / ' + phrase);
      return matches[occurrence][1];
    };
    lines = {};
    for (const b of ['insert', 'search', 'prefix']) {
      const name = b === 'prefix' ? 'prefix' : 'word';
      lines[b] = { start: blocks[b].start, root: find(b, 'current = root'), loop: find(b, 'for (int i'),
        index: find(b, "- 'a'"), check: find(b, 'children[index] == NULL'), advance: find(b, 'current = current->children[index]') };
      if (b === 'insert') { lines[b].create = find(b, '= new TrieNode()'); lines[b].end = find(b, 'isEnd = true'); }
      else { lines[b].missing = find(b, 'return false'); lines[b].end = find(b, b === 'search' ? 'return current->isEnd' : 'return true'); }
    }
    lines.deletion = { start: blocks.deletion.start, null: find('deletion', 'if (node == NULL)'), nullReturn: find('deletion', 'return false', 0),
      depth: find('deletion', 'depth == word.length()'), terminal: find('deletion', 'node->isEnd == false'), notWord: find('deletion', 'return false', 1),
      clear: find('deletion', 'node->isEnd = false'), empty: find('deletion', 'return isEmpty(node)'), index: find('deletion', "- 'a'"),
      recurse: find('deletion', 'if (deleteWord('), free: find('deletion', 'delete node->children[index]'), disconnect: find('deletion', 'node->children[index] = NULL'),
      safe: find('deletion', 'return (node->isEnd'), keep: find('deletion', 'return false', 2), wrapper: find('deletePublic', 'deleteWord(root') };
    lines.display = { start: blocks.display.start, null: find('display', 'if (node == NULL)'), endCheck: find('display', 'if (node->isEnd'),
      output: find('display', 'cout << word'), loop: find('display', 'for (int i'), child: find('display', 'if (node->children'),
      char: find('display', "char ch = 'a' + i"), recurse: find('display', 'displayWords(node->children'), wrapper: find('displayPublic', 'displayWords(root') };
    lines.height = { start: blocks.height.start, null: find('height', 'if (node == NULL)'), zero: find('height', 'return 0'),
      init: find('height', 'int maxHeight = 0'), recurse: find('height', 'int h = findHeight'), compare: find('height', 'if (h > maxHeight)'),
      update: find('height', 'maxHeight = h'), result: find('height', 'return maxHeight + 1'), wrapper: find('heightPublic', 'return findHeight(root) - 1') };
    lines.destroy = { start: blocks.destroy.start, recurse: find('destroy', 'destroyTrie(node->children'), free: find('destroy', 'delete node;'), wrapper: find('destructor', 'destroyTrie(root)') };
    return { blocks, lines };
  }

  class TrieNode {
    constructor(prefix = '') { this.prefix = prefix; this.children = Array(26).fill(null); this.isEnd = false; this.freed = false; }
  }
  class TrieModel {
    constructor(words = []) { this.root = new TrieNode(); words.forEach(word => this.insert(word)); }
    static validate(word) { if (typeof word !== 'string' || !/^[a-z]*$/.test(word)) throw new Error('Use lowercase letters a–z.'); }
    insert(word) { TrieModel.validate(word); let n = this.root; for (const ch of word) { const i = ch.charCodeAt(0) - 97; if (!n.children[i]) n.children[i] = new TrieNode(n.prefix + ch); n = n.children[i]; } n.isEnd = true; }
    find(word) { TrieModel.validate(word); let n = this.root; for (const ch of word) { n = n.children[ch.charCodeAt(0) - 97]; if (!n) return null; } return n; }
    search(word) { const n = this.find(word); return !!n && n.isEnd; }
    startsWith(word) { return !!this.find(word); }
    words() { const out = []; const walk = n => { if (!n || n.freed) return; if (n.isEnd) out.push(n.prefix); n.children.forEach(walk); }; walk(this.root); return out; }
    snapshot() {
      const nodes = [];
      const walk = (n, parent) => { if (!n || n.freed) return; nodes.push({ id: n.prefix, parent, char: n.prefix.slice(-1), depth: n.prefix.length, isEnd: n.isEnd, children: n.children.filter(c => c && !c.freed).map(c => c.prefix) }); n.children.forEach(c => walk(c, n.prefix)); };
      walk(this.root, null);
      return { nodes, words: nodes.filter(n => n.isEnd).map(n => n.id).sort(), height: Math.max(0, ...nodes.map(n => n.depth)) };
    }
  }

  class Tracer {
    constructor(model) { this.model = model; this.events = []; this.stack = []; this.path = []; this.result = undefined; this.output = []; }
    emit(kind, message, line, extra = {}) {
      const event = { kind, message, line: [].concat(line || []).filter(Boolean), snapshot: this.model.snapshot(), stack: this.stack.slice(), path: this.path.slice(), output: this.output.slice(), ...extra };
      this.events.push(event); return event;
    }
    insert(word) {
      TrieModel.validate(word); const L = lines.insert || {}, existed = this.model.search(word); let current = this.model.root; this.path = [''];
      this.emit('begin', 'Start at the root to insert ' + codeWord(word) + '.', L.root, { active: '', word, cursor: 0 });
      for (let i = 0; i < word.length; i++) {
        const index = word.charCodeAt(i) - 97, ch = word[i], parent = current.prefix, created = !current.children[index];
        this.emit('index', '<code>\'' + ch + "' - 'a' = " + index + '</code>. Inspect this child pointer.', [L.index, L.check], { active: parent, word, cursor: i, badge: 'index = ' + index });
        if (created) { current.children[index] = new TrieNode(current.prefix + ch); this.emit('create', 'The pointer is NULL. Allocate a node for <code>' + ch + '</code>.', L.create, { active: parent, newNodes: [current.children[index].prefix], word, cursor: i }); }
        else this.emit('reuse', 'The <code>' + ch + '</code> node already exists. Reuse the shared path.', L.check, { active: parent, word, cursor: i });
        current = current.children[index]; this.path.push(current.prefix);
        this.emit('advance', (created ? 'Create' : 'Reuse') + ' <code>' + ch + '</code>, then move <code>current</code> to <code>' + current.prefix + '</code>.', [L.index, created ? L.create : L.check, L.advance], { active: current.prefix, newNodes: created ? [current.prefix] : [], word, cursor: i + 1, badge: 'index = ' + index, created });
      }
      current.isEnd = true;
      this.emit('terminal', 'Set <code>isEnd = true</code>. ' + codeWord(word) + (existed ? ' remains one stored word.' : ' is now a complete word.'), L.end, { active: current.prefix, word, cursor: word.length, success: true, badge: 'isEnd = true' });
      this.result = undefined; return this.events;
    }
    lookup(word, prefix = false) {
      TrieModel.validate(word); const L = lines[prefix ? 'prefix' : 'search'] || {}; let current = this.model.root; this.path = [''];
      const name = prefix ? 'startsWith' : 'search';
      this.emit('begin', '<code>' + name + '(' + esc(JSON.stringify(word)) + ')</code> starts at the root.', L.root, { active: '', word, cursor: 0 });
      for (let i = 0; i < word.length; i++) {
        const index = word.charCodeAt(i) - 97;
        this.emit('index', 'For <code>' + word[i] + '</code>, inspect <code>children[' + index + ']</code>.', [L.index, L.check], { active: current.prefix, word, cursor: i, badge: 'index = ' + index });
        if (!current.children[index]) {
          this.result = false;
          this.emit('missing', 'That child is NULL. The path breaks here, so return <code>false</code>.', [L.check, L.missing], { active: current.prefix, word, cursor: i, success: false, badge: 'return false' });
          return this.events;
        }
        current = current.children[index]; this.path.push(current.prefix);
        this.emit('advance', 'Follow <code>' + word[i] + '</code>. The current prefix is <code>' + current.prefix + '</code>.', [L.index, L.advance], { active: current.prefix, word, cursor: i + 1, badge: 'index = ' + index });
      }
      this.result = prefix || current.isEnd;
      this.emit('found', prefix ? 'The entire prefix path exists. Return <code>true</code> without checking <code>isEnd</code>.' : 'The path exists. Return <code>current->isEnd</code>, which is <code>' + this.result + '</code>.', L.end, { active: current.prefix, word, cursor: word.length, success: this.result, badge: 'return ' + this.result });
      return this.events;
    }
    search(word) { return this.lookup(word, false); }
    startsWith(word) { return this.lookup(word, true); }
    display() {
      const L = lines.display || {};
      this.emit('begin', '<code>display()</code> calls <code>displayWords(root, "")</code>.', L.wrapper, { active: '' });
      const walk = node => {
        if (!node) return;
        this.stack.push(wordLabel(node.prefix)); this.path = this.stack.map(p => p === 'ε' ? '' : p);
        this.emit('visit', 'Visit prefix ' + codeWord(node.prefix) + '. Check its end marker.', L.endCheck, { active: node.prefix });
        if (node.isEnd) { this.output.push(node.prefix); this.emit('output', 'This node ends a word. Print ' + codeWord(node.prefix) + '.', L.output, { active: node.prefix, success: true }); }
        for (let i = 0; i < 26; i++) if (node.children[i]) {
          this.emit('descend', '<code>i = ' + i + '</code> gives <code>ch = \'' + String.fromCharCode(97 + i) + "'</code>. Recurse with <code>word + ch</code>.", [L.child, L.char, L.recurse], { active: node.prefix, badge: 'i = ' + i });
          walk(node.children[i]);
        }
        this.stack.pop(); this.path = this.stack.map(p => p === 'ε' ? '' : p);
        if (this.stack.length) this.emit('return', 'Return to prefix ' + codeWord(this.stack.at(-1) === 'ε' ? '' : this.stack.at(-1)) + ' and try its next child.', L.loop, { active: this.stack.at(-1) === 'ε' ? '' : this.stack.at(-1) });
      };
      walk(this.model.root); this.result = this.output.slice();
      this.emit('done', 'The traversal is complete. Child indices 0–25 give alphabetical output.', L.wrapper, { success: true });
      return this.events;
    }
    height() {
      const L = lines.height || {};
      this.emit('begin', '<code>height()</code> asks for <code>findHeight(root) - 1</code>.', L.wrapper, { active: '' });
      const walk = node => {
        if (!node) return 0;
        this.stack.push(wordLabel(node.prefix));
        this.emit('visit', 'At prefix ' + codeWord(node.prefix) + ', start with <code>maxHeight = 0</code>.', L.init, { active: node.prefix, badge: 'maxHeight = 0' });
        let maxHeight = 0;
        for (let i = 0; i < 26; i++) if (node.children[i]) {
          const childHeight = walk(node.children[i]);
          if (childHeight > maxHeight) maxHeight = childHeight;
          this.emit('height', 'Child <code>' + String.fromCharCode(97 + i) + '</code> returned <code>' + childHeight + '</code>. Keep <code>maxHeight = ' + maxHeight + '</code>.', [L.recurse, L.compare, L.update], { active: node.prefix, badge: 'maxHeight = ' + maxHeight });
        }
        this.emit('return', 'NULL children return 0. This node returns <code>' + maxHeight + ' + 1 = ' + (maxHeight + 1) + '</code>.', [L.zero, L.result], { active: node.prefix, badge: 'return ' + (maxHeight + 1), nodeHeight: maxHeight + 1 });
        this.stack.pop(); return maxHeight + 1;
      };
      const raw = walk(this.model.root); this.result = raw - 1;
      this.emit('done', '<code>findHeight(root) = ' + raw + '</code>. Subtract the root level: <code>height() = ' + this.result + '</code> edges.', L.wrapper, { active: '', success: true, badge: 'height = ' + this.result });
      return this.events;
    }
    deleteWord(word) {
      TrieModel.validate(word); const L = lines.deletion || {}, found = this.model.search(word); this.path = [''];
      this.emit('begin', '<code>deleteWord(' + esc(JSON.stringify(word)) + ')</code> calls the helper at depth 0. The root stays allocated.', L.wrapper, { active: '', word, cursor: 0 });
      const walk = (node, depth) => {
        this.stack.push((node ? wordLabel(node.prefix) : 'NULL') + ' / d=' + depth);
        this.path = Array.from({ length: depth + (node ? 1 : 0) }, (_, i) => word.slice(0, i));
        this.emit('call', 'Enter depth <code>' + depth + '</code> at ' + (node ? codeWord(node.prefix) : '<code>NULL</code>') + '.', [L.start, L.null], { active: node ? node.prefix : word.slice(0, depth - 1), word, cursor: depth, badge: 'depth = ' + depth });
        if (!node) { this.emit('missing', 'The node is NULL. Return <code>false</code> and leave the trie unchanged.', L.nullReturn, { word, cursor: depth, success: false, badge: 'prune = false' }); this.stack.pop(); return false; }
        if (depth === word.length) {
          this.emit('inspect', 'All characters are consumed. Check whether this node ends a stored word.', [L.depth, L.terminal], { active: node.prefix, word, cursor: depth });
          if (!node.isEnd) { this.emit('missing', 'This prefix is not a stored word. Return <code>false</code>.', L.notWord, { active: node.prefix, word, cursor: depth, success: false }); this.stack.pop(); return false; }
          node.isEnd = false;
          this.emit('clear', 'Clear <code>isEnd</code> at ' + codeWord(word) + '. The word is removed.', L.clear, { active: node.prefix, word, cursor: depth, badge: 'isEnd = false' });
          const empty = node.children.every(c => c === null);
          this.emit(empty ? 'prunable' : 'keep', '<code>isEmpty(node)</code> returns <code>' + empty + '</code>. ' + (empty ? 'The parent may free this node.' : 'A longer word still uses this node.'), L.empty, { active: node.prefix, word, cursor: depth, badge: 'prune = ' + empty, success: !empty });
          this.stack.pop(); return empty;
        }
        const index = word.charCodeAt(depth) - 97;
        this.emit('index', 'Use character <code>' + word[depth] + '</code> at depth <code>' + depth + '</code>. Its child index is <code>' + index + '</code>.', [L.index, L.recurse], { active: node.prefix, word, cursor: depth, badge: 'index = ' + index });
        const child = node.children[index];
        if (walk(child, depth + 1)) {
          this.path = Array.from({ length: depth + 1 }, (_, i) => word.slice(0, i));
          const removed = child.prefix;
          this.emit('free', 'The child returned true. Free node <code>' + removed + '</code>.', L.free, { active: removed, deleting: [removed], word, cursor: depth });
          node.children[index] = null;
          this.emit('prune', 'Set <code>children[' + index + '] = NULL</code>. The parent no longer points to freed memory.', L.disconnect, { active: node.prefix, removed: [removed], word, cursor: depth });
          const prune = !node.isEnd && node.children.every(c => c === null);
          this.emit(prune ? 'prunable' : 'keep', '<code>!isEnd && isEmpty(node)</code> is <code>' + prune + '</code>. ' + (prune ? 'This node can also be pruned.' : 'Keep this node for a stored word or another branch.'), L.safe, { active: node.prefix, word, cursor: depth, badge: 'prune = ' + prune });
          this.stack.pop(); return prune;
        }
        this.path = Array.from({ length: depth + 1 }, (_, i) => word.slice(0, i));
        this.emit('keep', 'The child returned false. This call also returns false, so pruning stops here.', L.keep, { active: node.prefix, word, cursor: depth, badge: 'prune = false' });
        this.stack.pop(); return false;
      };
      const rootPrunable = walk(this.model.root, 0);
      this.result = { found, rootPrunable, apiReturn: 'void' };
      this.emit('done', found ? codeWord(word) + ' has been removed. The public wrapper ignores the helper Boolean and keeps the root.' : 'The word was absent. Every stored word and node remains unchanged.', L.wrapper, { active: '', word, cursor: word.length, success: found, badge: 'wrapper returns void' });
      return this.events;
    }
    destroy() {
      const L = lines.destroy || {};
      this.emit('begin', '<code>~Trie()</code> calls <code>destroyTrie(root)</code>.', L.wrapper, { active: '' });
      const walk = node => {
        if (!node) return;
        this.stack.push(wordLabel(node.prefix));
        for (let i = 0; i < 26; i++) if (node.children[i]) { this.emit('descend', 'Visit child <code>' + String.fromCharCode(97 + i) + '</code> before deleting its parent.', L.recurse, { active: node.prefix }); walk(node.children[i]); }
        this.emit('free', 'All child calls have returned. Now <code>delete node</code> for ' + codeWord(node.prefix) + '.', L.free, { active: node.prefix, deleting: [node.prefix] });
        node.freed = true; this.stack.pop();
        this.emit('prune', 'Node ' + codeWord(node.prefix) + ' has been freed.', L.free, { removed: [node.prefix] });
      };
      walk(this.model.root); this.emit('done', 'Every allocated node, including the root, has been freed once.', L.wrapper, { success: true });
      return this.events;
    }
  }

  const keywords = new Set('class public private bool int void char string return for if else new delete true false NULL using namespace include'.split(' '));
  function highlight(text) {
    const re = /(\/\/.*$)|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])*')|(\b\d+\b)|([A-Za-z_]\w*)/g;
    let out = '', previous = 0, m;
    while ((m = re.exec(text))) {
      out += esc(text.slice(previous, m.index)); previous = re.lastIndex;
      let cls = m[1] ? 'comment' : m[2] || m[3] ? 'string' : m[4] ? 'number' : keywords.has(m[0]) ? 'keyword' : /^(TrieNode|Trie|cout|endl|std)$/.test(m[0]) ? 'type' : /^\s*\(/.test(text.slice(previous)) ? 'function' : '';
      out += cls ? '<span class="tok-' + cls + '">' + esc(m[0]) + '</span>' : esc(m[0]);
    }
    return out + esc(text.slice(previous));
  }
  function rangeNumbers(spec) {
    if (Array.isArray(spec)) return spec;
    if (blocks[spec]) spec = blocks[spec].range;
    return String(spec || '').split(',').flatMap(p => { const [a, b] = p.trim().split('-').map(Number); return Number.isFinite(a) && a > 0 ? Array.from({ length: Math.max(0, (b || a) - a + 1) }, (_, i) => a + i) : []; });
  }
  class CodeView {
    constructor(element, spec, options = {}) {
      this.element = element; this.rows = new Map();
      const nums = rangeNumbers(spec), nonempty = nums.map(n => sourceLines[n - 1] || '').filter(s => s.trim());
      const cut = options.dedent === false || !nonempty.length ? 0 : Math.min(...nonempty.map(s => s.match(/^ */)[0].length));
      let previous = null;
      element.classList.add('code-view');
      element.innerHTML = '<div class="code-toolbar"><span>main.cpp</span><span class="code-range">' + (nums.length ? nums[0] + '–' + nums.at(-1) : '') + '</span></div><div class="source-lines"></div>';
      this.scroller = $('.source-lines', element);
      nums.forEach(n => {
        if (previous !== null && previous + 1 !== n) this.scroller.insertAdjacentHTML('beforeend', '<div class="source-gap">…</div>');
        const row = document.createElement('div'); row.className = 'source-line'; row.dataset.line = n;
        row.innerHTML = '<span class="line-number">' + n + '</span><span class="line-text">' + highlight((sourceLines[n - 1] || '').slice(cut)) + '</span>';
        this.scroller.appendChild(row); this.rows.set(n, row); previous = n;
      });
    }
    focus(spec, badge) {
      const wanted = new Set(rangeNumbers(spec)); let first;
      this.rows.forEach((row, n) => { row.classList.toggle('highlight', wanted.has(n)); if (wanted.has(n) && !first) first = row; });
      this.element.classList.toggle('has-focus', wanted.size > 0);
      const old = $('.source-badge', this.element); if (old) old.remove();
      if (badge && first) { const b = document.createElement('span'); b.className = 'source-badge'; b.textContent = badge; first.appendChild(b); }
      if (first) {
        const top = first.offsetTop, bottom = top + first.offsetHeight;
        if (top < this.scroller.scrollTop + 12 || bottom > this.scroller.scrollTop + this.scroller.clientHeight - 12) this.scroller.scrollTo({ top: Math.max(0, top - this.scroller.clientHeight * 0.34), behavior: 'smooth' });
      }
    }
  }

  const SVG = 'http://www.w3.org/2000/svg';
  const svgElement = (tag, attrs = {}) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  class TreeView {
    constructor(element, options = {}) {
      this.element = element; this.options = { width: 760, height: 410, ...options }; this.nodeElements = new Map(); this.edgeElements = new Map(); this.last = null;
      this.svg = svgElement('svg', { viewBox: '0 0 ' + this.options.width + ' ' + this.options.height, role: 'img', 'aria-label': 'Trie diagram. A double ring marks a complete word.' });
      this.edges = svgElement('g', { class: 'tree-edges' }); this.nodes = svgElement('g', { class: 'tree-nodes' }); this.svg.append(this.edges, this.nodes); element.appendChild(this.svg);
    }
    positions(snapshot) {
      const { width, height } = this.options, map = new Map(snapshot.nodes.map(n => [n.id, n]));
      if (!map.has('')) return new Map();
      let leafCount = 0; const coords = new Map();
      const walk = id => { const n = map.get(id), childXs = n.children.filter(c => map.has(c)).map(walk); const x = childXs.length ? childXs.reduce((a, b) => a + b, 0) / childXs.length : leafCount++; coords.set(id, { unit: x, depth: n.depth }); return x; };
      walk(''); const maxDepth = Math.max(1, snapshot.height), top = 40, bottom = 52;
      coords.forEach(p => { p.x = leafCount <= 1 ? width / 2 : 70 + p.unit * (width - 140) / (leafCount - 1); p.y = top + p.depth * Math.min(95, (height - top - bottom) / maxDepth); });
      return coords;
    }
    draw(snapshot, event = {}) {
      const positions = this.positions(snapshot), ids = new Set(snapshot.nodes.map(n => n.id));
      const path = new Set(event.path || []), active = event.active, fresh = new Set(event.newNodes || []), deleting = new Set(event.deleting || []);
      this.nodeElements.forEach((e, id) => { if (!ids.has(id)) { e.classList.add('leaving'); this.nodeElements.delete(id); setTimeout(() => e.remove(), 440); } });
      this.edgeElements.forEach((e, id) => { if (!ids.has(id)) { e.classList.add('leaving'); this.edgeElements.delete(id); setTimeout(() => e.remove(), 440); } });
      for (const n of snapshot.nodes) {
        const p = positions.get(n.id); let group = this.nodeElements.get(n.id);
        if (!group) {
          group = svgElement('g'); group.append(svgElement('circle', { class: 'terminal-ring', r: 27 }), svgElement('circle', { class: 'node-disc', r: 21 }), svgElement('text', { class: 'node-letter', 'text-anchor': 'middle', dy: '0.34em' }), svgElement('text', { class: 'node-word', 'text-anchor': 'middle', y: 40 }));
          this.nodes.appendChild(group); this.nodeElements.set(n.id, group);
        }
        group.setAttribute('class', 'tree-node' + (n.id === '' ? ' root-node' : '') + (n.isEnd ? ' terminal' : '') + (path.has(n.id) ? ' visited' : '') + (active === n.id ? ' current' : '') + (fresh.has(n.id) ? ' fresh' : '') + (deleting.has(n.id) ? ' deleting' : '') + (event.success === false && active === n.id ? ' failed' : ''));
        group.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
        group.querySelector('.node-letter').textContent = n.id === '' ? '∅' : n.char;
        group.querySelector('.node-word').textContent = n.isEnd ? wordLabel(n.id) : n.id === '' ? 'root' : '';
        if (n.parent !== null) {
          let edge = this.edgeElements.get(n.id); if (!edge) { edge = svgElement('path'); this.edges.appendChild(edge); this.edgeElements.set(n.id, edge); }
          const parent = positions.get(n.parent), startY = parent.y + 23, endY = p.y - 24;
          edge.setAttribute('d', 'M ' + parent.x + ' ' + startY + ' C ' + parent.x + ' ' + ((startY + endY) / 2) + ', ' + p.x + ' ' + ((startY + endY) / 2) + ', ' + p.x + ' ' + endY);
          edge.setAttribute('class', 'tree-edge' + (path.has(n.id) || active === n.id ? ' visited' : '') + (fresh.has(n.id) ? ' fresh' : ''));
        }
      }
      this.svg.setAttribute('aria-label', 'Trie with ' + snapshot.nodes.length + ' nodes. Stored words: ' + (snapshot.words.join(', ') || 'none') + '. Height ' + snapshot.height + '.');
      this.last = snapshot;
    }
  }

  class DeckEngine {
    constructor(specs) { this.specs = specs; this.index = 0; this.step = 0; this.started = false; this.presenterWindow = null; this.startTime = Date.now(); this.jump = ''; }
    init() {
      this.elements = $$('.slide');
      this.specs.forEach((spec, i) => { spec.element = this.elements[i]; spec.init?.(spec.element); });
      const number = Number(location.hash.slice(1)); this.go(Number.isFinite(number) && number > 0 ? number - 1 : 0, 0);
      $('#previous').onclick = () => this.previous(); $('#next').onclick = () => this.next();
      $('#notes-open').onclick = () => this.toggleNotes(); $('#notes-close').onclick = () => this.toggleNotes(false);
      $('#presenter-open').onclick = () => this.openPresenter(); $('#fullscreen').onclick = () => this.fullscreen();
      $('#overview-open').onclick = $('#slide-counter').onclick = () => this.toggleOverview();
      $('#overview-close').onclick = () => this.toggleOverview(false); $('#help-close').onclick = () => this.toggleHelp(false);
      $('#overview-grid').innerHTML = this.specs.map((s, i) => '<button data-slide="' + i + '"><span>' + String(i + 1).padStart(2, '0') + '</span><b>' + esc(s.shortTitle || s.title.replace(/<[^>]+>/g, '')) + '</b><small>' + esc(s.speaker) + '</small></button>').join('');
      $$('#overview-grid button').forEach(b => b.onclick = () => { this.go(+b.dataset.slide); this.toggleOverview(false); });
      document.addEventListener('keydown', e => this.onKey(e));
      window.addEventListener('resize', () => this.fit()); this.fit();
      document.addEventListener('click', e => { if (e.target.closest('button')) setTimeout(() => document.activeElement?.blur(), 0); });
      let hide; document.addEventListener('pointermove', () => { document.body.classList.add('show-controls'); clearTimeout(hide); hide = setTimeout(() => document.body.classList.remove('show-controls'), 2800); });
      setTimeout(() => $('#startup-hint').classList.add('hide'), 6200);
      this.timer = setInterval(() => this.updatePresenter(), 1000);
    }
    fit() { $('#stage').style.setProperty('--scale', Math.min(innerWidth / 1600, innerHeight / 900)); }
    steps(i = this.index) { const s = this.specs[i]; return typeof s.steps === 'function' ? s.steps() : s.steps || 0; }
    go(index, step = 0) {
      index = clamp(index, 0, this.specs.length - 1); const changed = !this.started || this.index !== index;
      if (changed && this.started) this.specs[this.index].leave?.();
      this.index = index; this.step = clamp(step, 0, this.steps(index)); this.started = true;
      this.elements.forEach((e, i) => { e.classList.toggle('active', i === index); e.classList.toggle('past', i < index); e.setAttribute('aria-hidden', i !== index); e.inert = i !== index; });
      if (changed) this.specs[index].enter?.();
      try { history.replaceState(null, '', '#' + (index + 1)); } catch (_) { /* Embedded previews may restrict history. */ }
      this.apply();
    }
    apply() {
      const spec = this.specs[this.index], element = this.elements[this.index];
      $$('[data-step]', element).forEach(e => { const from = +e.dataset.step, until = e.dataset.until === undefined ? Infinity : +e.dataset.until; e.classList.toggle('revealed', this.step >= from && this.step < until); });
      spec.render?.(this.step, element);
      $('#footer-speaker').textContent = spec.speaker;
      $('#slide-counter').textContent = String(this.index + 1).padStart(2, '0') + ' / ' + this.specs.length;
      $('#progress').style.width = ((this.index + (this.steps() ? this.step / (this.steps() + 1) : 0)) / (this.specs.length - 1) * 100) + '%';
      $('#step-dots').innerHTML = this.steps() ? Array.from({ length: this.steps() + 1 }, (_, n) => '<i class="' + (n <= this.step ? 'complete' : '') + '"></i>').join('') : '';
      $('#step-dots').setAttribute('aria-label', 'Step ' + this.step + ' of ' + this.steps());
      $('#notes-content').innerHTML = '<span class="notes-owner">' + esc(spec.speaker) + '</span><h3>' + (spec.shortTitle || spec.title) + '</h3>' + spec.notes;
      this.updatePresenter();
    }
    next() { if (this.step < this.steps()) { this.step++; this.apply(); } else if (this.index < this.specs.length - 1) this.go(this.index + 1); }
    previous() { if (this.step > 0) { this.step--; this.apply(); } else if (this.index > 0) this.go(this.index - 1, this.steps(this.index - 1)); }
    toggleNotes(value) { const e = $('#notes-drawer'); e.hidden = value === undefined ? !e.hidden : !value; }
    toggleOverview(value) { const e = $('#overview'); e.hidden = value === undefined ? !e.hidden : !value; if (!e.hidden) $$('#overview-grid button').forEach((b, i) => b.classList.toggle('selected', i === this.index)); }
    toggleHelp(value) { const e = $('#help'); e.hidden = value === undefined ? !e.hidden : !value; }
    fullscreen() { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.(); }
    onKey(e) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { if (e.key === 'Escape') e.target.blur(); return; }
      if (e.key === 'Escape') { this.toggleNotes(false); this.toggleOverview(false); this.toggleHelp(false); return; }
      if (!$('#overview').hidden || !$('#help').hidden) return;
      if (e.key === ' ' && e.target.closest('button')) return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); this.next(); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); this.previous(); }
      else if (e.key === 'Home') this.go(0);
      else if (e.key === 'End') this.go(this.specs.length - 1);
      else if (e.key.toLowerCase() === 'f') this.fullscreen();
      else if (e.key.toLowerCase() === 'n') this.toggleNotes();
      else if (e.key.toLowerCase() === 'p') this.openPresenter();
      else if (e.key.toLowerCase() === 'g') this.toggleOverview();
      else if (e.key === '?') this.toggleHelp();
      else if (/^\d$/.test(e.key)) { this.jump += e.key; $('#jump-status').textContent = 'Slide ' + this.jump + ' · Enter'; clearTimeout(this.jumpTimer); this.jumpTimer = setTimeout(() => { this.jump = ''; $('#jump-status').textContent = ''; }, 2200); }
      else if (e.key === 'Enter' && this.jump) { this.go(+this.jump - 1); this.jump = ''; $('#jump-status').textContent = ''; }
    }
    openPresenter() {
      if (this.presenterWindow && !this.presenterWindow.closed) { this.presenterWindow.focus(); return; }
      const w = window.open('', 'trie-presenter', 'width=1020,height=800'); if (!w) { this.toggleNotes(true); return; }
      w.document.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Trie speaker notes</title><style>body{margin:0;background:#f7f1fc;color:#311841;font:20px/1.6 "Segoe UI",sans-serif}header{display:flex;justify-content:space-between;align-items:center;padding:16px 28px;background:#311841;color:white}main{padding:28px 36px}h1{font-size:32px;line-height:1.2}p{margin:0 0 14px}b,code{color:#863ac5}code{font:18px Consolas,monospace}#position,#up-next{color:#7c688b}#who{color:#f6afd3}#time{font:28px Consolas,monospace}button{padding:8px 12px;border:0;border-radius:8px;background:#f3dfef;color:#311841;cursor:pointer}#up-next{border-top:1px solid #d7c4e2;padding-top:18px;margin-top:26px}.hint{font-size:15px;color:#7c688b}</style></head><body><header><span id="position"></span><b id="who"></b><span id="time"></span><button id="reset">Reset timer</button></header><main><h1 id="title"></h1><p id="steps"></p><div id="speaker-notes"></div><div id="up-next"></div><p class="hint">Arrow keys work here too. Keep this window on your own screen.</p></main></body></html>');
      w.document.close(); this.presenterWindow = w; w.document.addEventListener('keydown', e => this.onKey(e)); w.document.getElementById('reset').onclick = () => { this.startTime = Date.now(); this.updatePresenter(); }; this.updatePresenter();
    }
    updatePresenter() {
      const w = this.presenterWindow; if (!w || w.closed) return;
      const d = w.document, s = this.specs[this.index], elapsed = Math.floor((Date.now() - this.startTime) / 1000);
      d.getElementById('position').textContent = 'Slide ' + (this.index + 1) + ' / ' + this.specs.length;
      d.getElementById('who').textContent = s.speaker; d.getElementById('title').textContent = s.shortTitle || s.title.replace(/<[^>]+>/g, '');
      d.getElementById('time').textContent = String(Math.floor(elapsed / 60)).padStart(2, '0') + ':' + String(elapsed % 60).padStart(2, '0');
      d.getElementById('steps').textContent = 'Step ' + this.step + ' of ' + this.steps(); d.getElementById('speaker-notes').innerHTML = s.notes;
      const next = this.specs[this.index + 1]; d.getElementById('up-next').textContent = next ? 'Next: ' + (next.shortTitle || next.title.replace(/<[^>]+>/g, '')) + ' · ' + next.speaker : 'End of presentation';
    }
  }

  const api = { TrieNode, TrieModel, Tracer, CodeView, TreeView, DeckEngine, esc, clamp, wordLabel, codeWord, rangeNumbers, configureSource, get source() { return source; }, get sourceLines() { return sourceLines; }, get blocks() { return blocks; }, get lines() { return lines; } };
  if (hasDOM) configureSource($('#cpp-src').textContent);
  global.TrieCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
