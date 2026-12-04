/* Slide content and presenter-paced controllers. All algorithm states come from core.js. */
(function () {
  'use strict';
  const C = window.TrieCore;
  const { TrieModel, Tracer, TreeView, CodeView, DeckEngine, esc, wordLabel, codeWord } = C;
  const B = C.blocks, L = C.lines;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const SAMPLE = ['car', 'cars', 'cat', 'dog'];
  const TEAM = [
    { name: 'Mavra Nisar', id: 'BSSE 25032', role: 'Introduction' },
    { name: 'Nawal Javed', id: 'BSSE 25025', role: 'Insert, search & prefix' },
    { name: 'Minahil Hammad', id: 'BSSE 25045', role: 'Display, height & deletion' },
    { name: 'Rohma Khursheed', id: 'BSSE 25031', role: 'Deletion & complexities' }
  ];
  const specs = [];
  const ranges = (...keys) => keys.map(k => B[k] ? B[k].range : k).join(',');
  const panelCode = (id, spec, cls = '') => '<div id="' + id + '" class="' + cls + '" data-code="' + ranges(...[].concat(spec)) + '"></div>';
  const words = (items, active) => '<div class="word-row">' + items.map(w => '<span class="word-token' + (w === active ? ' active' : '') + '">' + esc(wordLabel(w)) + '</span>').join('') + '</div>';
  const legend = '<div class="legend"><span><i></i>prefix node</span><span><i class="end"></i>complete word</span><span><i class="current"></i>current node</span></div>';
  const notes = paragraphs => paragraphs.map(p => '<p>' + p + '</p>').join('');
  function add(spec) { specs.push(spec); return spec; }
  function staticSlide(spec) { return add({ steps: 0, ...spec }); }
  function simpleTree(id, seed, options = {}) { const tv = new TreeView($('#' + id), options); tv.draw(new TrieModel(seed).snapshot()); return tv; }
  function cursorHTML(word, cursor) {
    if (word === undefined) return '';
    if (!word.length) return '<span class="consumed">ε</span>';
    return Array.from(word).map((ch, i) => '<span class="' + (i < cursor ? 'consumed' : i === cursor ? 'reading' : '') + '">' + ch + '</span>').join('');
  }
  function traceSlide(o) {
    const id = o.id;
    const spec = {
      id, kicker: o.kicker, title: o.title, shortTitle: o.shortTitle, subtitle: o.subtitle, speaker: o.speaker,
      notes: notes(o.notes), steps: 0,
      body: '<div class="trace-layout"><div class="trace-visual"><div class="trace-topline"><span class="trace-operation">' + o.operationLabel + '</span><div id="' + id + '-cursor" class="word-cursor"></div></div><div id="' + id + '-tree" class="tree trace-tree"></div>' + legend + '<div id="' + id + '-stack" class="frame-stack"></div>' + (o.output ? '<div id="' + id + '-output" class="trace-output">Output will appear here</div>' : '') + '<div id="' + id + '-caption" class="trace-caption"></div><div id="' + id + '-stats" class="trace-stats"></div></div><div class="trace-side">' + panelCode(id + '-code', o.code, o.codeClass || '') + '<p class="trace-hint">' + o.hint + '</p></div></div>',
      init() {
        this.model = new TrieModel(o.seed || []); const before = this.model.snapshot(); this.tracer = new Tracer(this.model);
        this.tracer[o.method](...(o.args || []));
        const events = o.keep ? this.tracer.events.filter(o.keep) : this.tracer.events;
        this.frames = [{ snapshot: before, message: o.initial, line: [], kind: 'initial', word: o.args?.[0], cursor: 0, stack: [], output: [] }, ...events];
        this.steps = this.frames.length - 1;
        this.tree = new TreeView($('#' + id + '-tree'), { width: 740, height: o.treeHeight || 395 });
        this.code = $('#' + id + '-code')._code;
      },
      render(step) {
        const frame = this.frames[step]; this.tree.draw(frame.snapshot, frame); this.code.focus(frame.line, frame.badge);
        const caption = $('#' + id + '-caption'); caption.innerHTML = frame.message;
        caption.className = 'trace-caption' + (frame.success === true ? ' success' : frame.success === false ? ' failure' : '');
        $('#' + id + '-cursor').innerHTML = cursorHTML(frame.word, frame.cursor || 0);
        $('#' + id + '-stack').innerHTML = (frame.stack || []).map(s => '<span>' + esc(s) + '</span>').join('');
        $('#' + id + '-stats').innerHTML = frame.snapshot.nodes.length ? '<span>Nodes <b>' + frame.snapshot.nodes.length + '</b></span><span>Words <b>' + frame.snapshot.words.length + '</b></span><span>Height <b>' + frame.snapshot.height + '</b></span>' : '<span>All allocated nodes have been freed</span>';
        if (o.output) $('#' + id + '-output').textContent = frame.output?.length ? frame.output.map(wordLabel).join('  ·  ') : 'Output will appear here';
      }
    };
    return add(spec);
  }
  const walking = e => ['begin', 'advance', 'terminal', 'found', 'missing'].includes(e.kind);

  // 1. Cover
  add({ id: 'cover', cover: true, speaker: 'Mavra Nisar', title: 'Trie in C++', shortTitle: 'Trie in C++', steps: 0,
    body: '<div class="eyebrow">Data Structures & Algorithms / Semester Project</div><div class="cover-main"><div><h1 class="cover-title">Trie<span>in C++</span></h1><p class="cover-sub">Store words as paths.<br>Share their prefixes.</p><div class="cover-tag"><span class="pill">26 children. One end marker.</span></div></div><div class="cover-art"><div id="cover-tree" class="tree" style="height:440px"></div><div class="cover-art-caption">car &nbsp; cars &nbsp; cat &nbsp; dog</div></div></div><div class="team-grid">' + TEAM.map(p => '<div class="team-member"><strong>' + p.name + '</strong><span>' + p.id + '</span><small>' + p.role + '</small></div>').join('') + '</div>',
    notes: notes(['<b>Mavra:</b> Assalam-o-Alaikum. Our project is a trie written in C++. Our group members are Mavra Nisar, Nawal Javed, Minahil Hammad and Rohma Khursheed.', 'A trie stores characters along paths. Words with the same beginning share the same nodes. We will use the exact words from our main function: car, cars, cat and dog.', 'The double ring means a node ends a complete word. The purple highlight follows a path through the tree.']),
    init() { this.tree = simpleTree('cover-tree', SAMPLE, { width: 720, height: 440 }); this.positions = ['', 'c', 'ca', 'car', 'cars']; this.phase = 0; },
    enter() { clearInterval(this.loop); this.loop = setInterval(() => { this.phase = (this.phase + 1) % this.positions.length; this.tree.draw(new TrieModel(SAMPLE).snapshot(), { active: this.positions[this.phase], path: this.positions.slice(0, this.phase + 1) }); }, 1050); },
    leave() { clearInterval(this.loop); }
  });

  // 2. Presenter ownership
  staticSlide({ id: 'roadmap', kicker: 'Our presentation', title: 'Four presenters, one <em>shared trie</em>', speaker: 'Mavra Nisar',
    subtitle: 'We follow the implementation from its first node to its final delete.',
    body: '<div class="agenda-list"><div class="agenda-item"><b>Mavra Nisar</b><p>Introduction, shared prefixes and the node structure</p><span>01–06</span></div><div class="agenda-item"><b>Nawal Javed</b><p>Insert, exact search and startsWith</p><span>07–13</span></div><div class="agenda-item"><b>Minahil Hammad</b><p>Display, height and deleting a word with descendants</p><span>14–19</span></div><div class="agenda-item"><b>Rohma Khursheed</b><p>Recursive pruning, memory and complexities</p><span>20–24</span></div></div><p class="takeaway" style="margin-top:22px;font-size:23px">We finish together with the <b>C++ output</b>, an interactive playground and questions.</p>',
    notes: notes(['I will introduce the structure. Nawal will explain how we insert, search and check a prefix. Minahil will cover displaying words, finding height and the first deletion example.', 'Rohma will continue with recursive deletion, memory management and complexities. We will finish with the program output and a live demonstration.']) });

  // 3. Motivation
  staticSlide({ id: 'why-trie', kicker: 'Mavra / Introduction', title: 'How do we find words starting with <em>ca</em>?', speaker: 'Mavra Nisar', steps: 2,
    body: '<div class="two-col wide-left"><div class="column" style="justify-content:center;gap:30px"><p class="lead">Our words already have something in common.</p>' + '<div class="word-row"><span class="word-token"><span class="shared">ca</span>r</span><span class="word-token"><span class="shared">ca</span>rs</span><span class="word-token"><span class="shared">ca</span>t</span><span class="word-token">dog</span></div><div class="panel rose" data-step="1"><h3>Use the characters as directions</h3><p>Follow <code>c</code>, then <code>a</code>. Every word below that node begins with <code>ca</code>.</p></div><p class="takeaway" data-step="2">A trie organizes words by their <b>prefixes</b>.</p></div><div class="column"><div id="why-tree" class="tree" style="height:490px"></div>' + legend + '</div></div>',
    notes: notes(['Suppose we want to find whether any word begins with ca. Our words car, cars and cat share those first two characters.', '<b>Next:</b> in a trie, the characters guide us. We follow c and then a. We have now reached the whole ca group.', '<b>Next:</b> this is a prefix tree. It is useful when the beginnings of words matter. Our startsWith function answers whether such a path exists. It does not list suggestions itself.']),
    init() { this.tree = simpleTree('why-tree', SAMPLE, { height: 490 }); },
    render(step) { this.tree.draw(new TrieModel(SAMPLE).snapshot(), step ? { active: 'ca', path: ['', 'c', 'ca'] } : {}); }
  });

  // 4. Path and terminal semantics
  staticSlide({ id: 'shared-prefixes', kicker: 'Mavra / Structure', title: 'The path gives the prefix. <em>isEnd</em> gives the word.', speaker: 'Mavra Nisar', steps: 3,
    body: '<div class="two-col wide-left"><div class="column"><div id="shared-tree" class="tree" style="height:470px"></div>' + legend + '</div><div class="column" style="justify-content:center"><div class="panel" data-step="1"><h3>One shared beginning</h3><p><code>car</code>, <code>cars</code> and <code>cat</code> reuse the same <code>c</code> and <code>a</code> nodes.</p></div><div class="panel rose" data-step="2"><h3>A path can stop before a word ends</h3><p><code>ca</code> exists as a path. Its <code>isEnd</code> is false, so exact search returns false.</p></div><div class="panel soft" data-step="3"><h3>A word can also be a prefix</h3><p><code>car</code> has <code>isEnd = true</code> and an <code>s</code> child for <code>cars</code>.</p></div></div></div>',
    notes: notes(['The root represents the empty prefix. Each edge follows one character. Our example contains nine nodes including the root.', '<b>Next:</b> car, cars and cat share c and a. These nodes are stored once.', '<b>Next:</b> ca is a valid path but not one of our inserted words. We need isEnd to distinguish the two.', '<b>Next:</b> car is a complete word and is also the beginning of cars. A terminal node is allowed to have children.']),
    init() { this.tree = simpleTree('shared-tree', SAMPLE, { height: 470 }); },
    render(step) { const p = step === 3 ? 'car' : step ? 'ca' : undefined; this.tree.draw(new TrieModel(SAMPLE).snapshot(), { active: p, path: p ? ['', 'c', 'ca', ...(p === 'car' ? ['car'] : [])] : [] }); }
  });

  // 5. Node construction
  staticSlide({ id: 'node', kicker: 'Mavra / The code', title: 'Each node has <em>26 child pointers</em>', speaker: 'Mavra Nisar', steps: 3,
    body: '<div class="two-col"><div class="column">' + panelCode('node-code', 'node', 'code-lg') + '</div><div class="column"><div class="node-record"><div class="record-title">TrieNode</div><div class="record-row"><span>children[26]</span><strong>all NULL</strong></div><div class="record-row"><span>isEnd</span><strong>false</strong></div></div><div class="panel" data-step="1"><h3>Character to index</h3><p class="formula" style="font-size:28px">index = character - \'a\'</p><div class="alphabet">' + Array.from({ length: 26 }, (_, i) => '<span class="' + ([0, 2, 17, 18, 19].includes(i) ? 'featured' : '') + '">' + String.fromCharCode(97 + i) + '<small>' + i + '</small></span>').join('') + '</div></div><p class="takeaway" data-step="2" style="font-size:23px">The constructor initializes every pointer before any traversal uses it.</p><p class="small" data-step="3">This implementation accepts lowercase English letters <code>a</code> to <code>z</code>.</p></div></div>',
    notes: notes(['This is the actual TrieNode class from our code. It has an array of 26 pointers and one Boolean end marker.', '<b>Next:</b> subtracting a maps a to zero, c to two, and z to 25.', '<b>Next:</b> the constructor sets all pointers to NULL and isEnd to false. Without initialization, a traversal could follow an invalid pointer.', '<b>Next:</b> the supplied code assumes lowercase a to z. Uppercase letters, spaces and punctuation need validation or a different index mapping.']),
    render(step) { $('#node-code')._code.focus(step === 0 ? [B.node.start + 2, B.node.start + 3] : step === 1 ? [] : [B.nodeCtor.start + 1, B.nodeCtor.start + 3, B.nodeCtor.start + 4]); }
  });

  // 6. Class overview and handoff
  staticSlide({ id: 'class', kicker: 'Mavra / Inside Trie', title: 'One root connects the <em>whole structure</em>', speaker: 'Mavra Nisar', steps: 2,
    body: '<div class="two-col wide-right"><div class="column">' + panelCode('constructor-code', ['ctor', 'destructor'], 'code-lg') + '<div class="panel rose" data-step="1"><h3>The root is always present</h3><p>An empty trie still owns one root node. It represents the empty prefix.</p></div><p class="takeaway" data-step="2" style="font-size:24px">Nawal will now trace how a word grows from that root.</p></div><div class="column"><div class="call-map"><div><b>insert()</b><p>Creates missing nodes and sets isEnd</p></div><div><b>search()</b><p>Follows a path and checks isEnd</p></div><div><b>startsWith()</b><p>Checks only the prefix path</p></div><div><b>display()</b><p>Calls displayWords(root, "")</p></div><div><b>height()</b><p>Calls findHeight(root) − 1</p></div><div><b>deleteWord()</b><p>Calls the recursive helper</p></div><div><b>~Trie()</b><p>Calls destroyTrie(root)</p></div><div><b>isEmpty()</b><p>Checks all 26 child pointers</p></div></div></div></div>',
    notes: notes(['The Trie constructor allocates a single root. The public methods work from this root. Display, height, deletion and destruction use recursive helpers.', '<b>Next:</b> deleting all words does not delete the root through the public deletion wrapper. An empty trie still has height zero.', '<b>Next:</b> I will hand over to Nawal for insert, search and startsWith.']),
    render(step) { $('#constructor-code')._code.focus(step < 2 ? [B.ctor.start + 1] : []); }
  });

  // 7. Insert overview
  staticSlide({ id: 'insert-code', kicker: 'Nawal / Insert', title: 'Insert creates the <em>missing part of a path</em>', speaker: 'Nawal Javed', steps: 4,
    body: '<div class="two-col"><div class="column">' + panelCode('insert-overview-code', 'insert', 'code-lg') + '</div><div class="column" style="justify-content:center;gap:20px"><div class="panel" data-step="1"><h3>Start at root</h3><p><code>current</code> begins at the empty prefix.</p></div><div class="panel" data-step="2"><h3>Read one character</h3><p>Compute its child index using <code>word[i] - \'a\'</code>.</p></div><div class="panel rose" data-step="3"><h3>Allocate only when needed</h3><p>A NULL pointer needs a new node. An existing node is reused. Then advance <code>current</code>.</p></div><div class="panel soft" data-step="4"><h3>Mark the final node</h3><p><code>current->isEnd = true</code> records the complete word.</p></div></div></div>',
    notes: notes(['<b>Nawal:</b> insert starts at the root and handles one character per loop iteration.', '<b>Next:</b> current points to root. <b>Next:</b> compute the index of the current character.', '<b>Next:</b> allocate only if the child pointer is NULL, then follow that pointer. Shared prefixes do not require duplicate nodes.', '<b>Next:</b> after all characters, set isEnd to true. Inserting the same word again simply leaves this marker true. The function returns void.']),
    render(step) { const map = [[], [L.insert.root], [L.insert.loop, L.insert.index], [L.insert.check, L.insert.create, L.insert.advance], [L.insert.end]]; $('#insert-overview-code')._code.focus(map[step]); }
  });

  // 8. Insert car
  traceSlide({ id: 'insert-car', kicker: 'Nawal / Trace insert', title: 'Build <em>car</em>, one character at a time', speaker: 'Nawal Javed', code: 'insert', codeClass: 'code-lg', seed: [], method: 'insert', args: ['car'], keep: walking,
    operationLabel: 'insert("car")', initial: 'An empty trie has only its root. Follow the word to create its path.', hint: 'The code and diagram share the same operation trace. A double ring appears only when isEnd becomes true.',
    notes: ['We start with only the root. <b>Next:</b> current points to root.', '<b>Next:</b> c minus a is index two. That pointer is NULL, so allocate c and move current there. <b>Next:</b> a uses index zero. <b>Next:</b> r uses index seventeen.', '<b>Next:</b> all letters have been consumed. Mark r as the end of car. The root and the c and a nodes remain nonterminal.'] });

  // 9. Shared insertion
  traceSlide({ id: 'insert-cars', kicker: 'Nawal / Shared prefixes', title: 'Adding <em>cars</em> reuses the path for car', speaker: 'Nawal Javed', code: 'insert', codeClass: 'code-lg', seed: ['car'], method: 'insert', args: ['cars'], keep: walking,
    operationLabel: 'insert("cars")', initial: 'car already exists. Its r node must keep isEnd = true.', hint: 'Only the s node is new. Both r and s end a stored word after this insertion.',
    notes: ['Now car already exists and we insert cars.', '<b>Next through the letters:</b> c, a and r already exist, so the code reuses all three nodes. It allocates only s.', 'The code does not clear the r marker. Car stays a complete word, and setting the s marker adds cars. Cat would reuse c and a, then create t. Dog starts a different branch at the root.'] });

  // 10. Exact search
  traceSlide({ id: 'search-car', kicker: 'Nawal / Search', title: 'Search follows the path and checks <em>isEnd</em>', speaker: 'Nawal Javed', code: 'search', codeClass: 'code-lg', seed: SAMPLE, method: 'search', args: ['car'], keep: walking,
    operationLabel: 'search("car")', initial: 'The trie stores car, cars, cat and dog. Search never allocates a node.', hint: 'A missing child returns false immediately. If the full path exists, the last node decides the result.',
    notes: ['Search has the same character-to-index calculation as insert, but it never allocates a node.', '<b>Next through the path:</b> follow c, a and r. A missing pointer would return false immediately.', 'At r, the loop ends and the function returns current->isEnd. It is true because we inserted car.'] });

  // 11. Exact search for a prefix
  traceSlide({ id: 'search-ca', kicker: 'Nawal / Exact word or prefix?', title: 'The path <em>ca</em> exists, but search returns false', speaker: 'Nawal Javed', code: 'search', codeClass: 'code-lg', seed: SAMPLE, method: 'search', args: ['ca'], keep: walking,
    operationLabel: 'search("ca")', initial: 'ca is the beginning of three stored words. It has not been inserted as a word.', hint: 'Reaching a node is enough to find a prefix. Exact search also requires the end marker.',
    notes: ['This distinction is the most important part of search. Ca is a path, but we did not insert ca itself.', '<b>Next through c and a:</b> neither pointer is missing. We reach the a node successfully.', 'Its isEnd is false, so search returns false. The code is checking for a complete stored word.'] });

  // 12. startsWith
  traceSlide({ id: 'prefix-ca', kicker: 'Nawal / startsWith', title: 'startsWith needs only the <em>prefix path</em>', speaker: 'Nawal Javed', code: 'prefix', codeClass: 'code-lg', seed: SAMPLE, method: 'startsWith', args: ['ca'], keep: walking,
    operationLabel: 'startsWith("ca")', initial: 'Follow the same two characters again, this time as a prefix query.', hint: 'The final statement is return true. startsWith does not read current->isEnd.',
    notes: ['StartsWith follows the same path as search and returns false if a pointer is missing.', '<b>Next:</b> follow c and a. After every prefix character succeeds, this function simply returns true.', 'It does not test isEnd. So startsWith ca is true while search ca is false. The empty prefix also returns true because its loop has zero iterations.'] });

  // 13. Comparison and handoff
  staticSlide({ id: 'lookup-results', kicker: 'Nawal / Compare the results', title: 'Three queries, <em>three reasons</em>', speaker: 'Nawal Javed', steps: 3,
    body: '<div class="column" style="gap:30px"><div class="result-cards"><div class="result-card" data-step="1"><h3>search("car")</h3><div class="answer">true</div><p>The full path exists and <code>r.isEnd</code> is true.</p></div><div class="result-card" data-step="2"><h3>search("ca")</h3><div class="answer" style="color:var(--bad)">false</div><p>The path exists, but <code>a.isEnd</code> is false.</p></div><div class="result-card" data-step="3"><h3>startsWith("ca")</h3><div class="answer">true</div><p>The prefix path exists. No end marker is required.</p></div></div><div class="panel" style="margin-top:20px"><table class="comparison"><tr><th>Function</th><th>Creates nodes?</th><th>Uses the final isEnd?</th></tr><tr><td><code>insert</code></td><td>Only when missing</td><td>Sets it to true</td></tr><tr><td><code>search</code></td><td>No</td><td>Returns it</td></tr><tr><td><code>startsWith</code></td><td>No</td><td>No</td></tr></table></div></div>',
    notes: notes(['<b>Reveal each query:</b> car is a word, ca is only a prefix, and startsWith ca is true.', 'If we tried search cow, the path would break at the missing o child under c and return false.', 'That finishes insert, search and startsWith. Minahil will now show how we display all stored words and calculate height.']) });

  // 14. Display code
  staticSlide({ id: 'display-code', kicker: 'Minahil / Display', title: 'Print words with <em>depth-first traversal</em>', speaker: 'Minahil Hammad', steps: 3,
    body: '<div class="two-col"><div class="column">' + panelCode('display-overview-code', ['display', 'displayPublic']) + '</div><div class="column" style="justify-content:center"><div class="panel" data-step="1"><h3>Carry the prefix</h3><p><code>word</code> contains the characters on the current path. The first call uses an empty string.</p></div><div class="panel rose" data-step="2"><h3>Print at every end marker</h3><p>Print <code>car</code> at r, then continue downward to print <code>cars</code>.</p></div><div class="panel soft" data-step="3"><h3>Visit child indices in order</h3><p>The loop tries 0 through 25, so lowercase words appear alphabetically.</p></div></div></div>',
    notes: notes(['<b>Minahil:</b> display calls the recursive helper with root and an empty string.', '<b>Next:</b> the word argument carries the current prefix. Each child call appends one character.', '<b>Next:</b> if isEnd is true, print that prefix. The function continues into children, so it prints both car and cars.', '<b>Next:</b> children are visited from a to z. That makes the output alphabetical for this lowercase alphabet.']),
    render(step) { $('#display-overview-code')._code.focus([[], [L.display.wrapper, L.display.recurse], [L.display.endCheck, L.display.output], [L.display.loop, L.display.char]][step]); }
  });

  // 15. Display trace
  traceSlide({ id: 'display-trace', kicker: 'Minahil / Trace display', title: 'Visit a branch, print, then <em>backtrack</em>', speaker: 'Minahil Hammad', code: ['display', 'displayPublic'], seed: SAMPLE, method: 'display', output: true,
    keep: e => ['begin', 'output', 'descend', 'done'].includes(e.kind), operationLabel: 'display()', initial: 'Start at the empty prefix. The output follows the actual a-to-z child loop.',
    hint: 'Only terminal nodes print. A word appears before its longer extensions.',
    notes: ['Watch the current prefix and the output strip. From root we visit c before d. Under ca, r comes before t.', 'The r end marker prints car. We then visit s and print cars. Backtracking brings us to a, where t prints cat. The d branch finally prints dog.', 'The a node is not terminal, so ca is never printed. The animation groups loop iterations for NULL children.'] });

  // 16. Height code
  staticSlide({ id: 'height-code', kicker: 'Minahil / Height', title: 'A node returns one plus its <em>tallest child</em>', speaker: 'Minahil Hammad', steps: 3,
    body: '<div class="two-col"><div class="column">' + panelCode('height-overview-code', ['height', 'heightPublic']) + '</div><div class="column" style="justify-content:center"><div class="panel" data-step="1"><h3>Base case</h3><p class="formula" style="font-size:29px">findHeight(NULL) = 0</p></div><div class="panel rose" data-step="2"><h3>Recursive case</h3><p class="formula" style="font-size:27px">1 + max(child heights)</p><p class="small">A leaf node returns 1.</p></div><div class="panel soft" data-step="3"><h3>The public height counts edges</h3><p class="formula" style="font-size:27px">findHeight(root) − 1</p><p class="small">The empty root has helper height 1 and public height 0.</p></div></div></div>',
    notes: notes(['The helper measures a path in nodes. The public height function converts that result to edges by subtracting one.', '<b>Next:</b> NULL has height zero. <b>Next:</b> a real node returns one plus its largest child height. A leaf therefore returns one.', '<b>Next:</b> we exclude the root level. An empty trie still has a root, so findHeight root is one and height is zero. Height depends on the deepest allocated path, including paths that end in longer words.']),
    render(step) { $('#height-overview-code')._code.focus([[], [L.height.null, L.height.zero], [L.height.recurse, L.height.compare, L.height.update, L.height.result], [L.height.wrapper]][step]); }
  });

  // 17. Height trace
  traceSlide({ id: 'height-trace', kicker: 'Minahil / Trace height', title: 'The longest word, <em>cars</em>, gives height 4', speaker: 'Minahil Hammad', code: ['height', 'heightPublic'], seed: SAMPLE, method: 'height',
    keep: e => ['begin', 'return', 'done'].includes(e.kind), operationLabel: 'height()', initial: 'cars uses four edges from the root. Watch the return values rise from the leaves.',
    hint: 'The helper returns 5 at the root. height() subtracts 1 and returns 4. NULL child calls are grouped in this animation.',
    notes: ['We calculate the height from the leaves upward. The s, t and g leaves each return one.', 'The r node sees the s child and returns two. The a node keeps the larger result from r and t, so it returns three. C returns four, and root returns five.', 'The public function subtracts one, giving height four. Deleting only the car marker will leave cars intact, so that deletion will not reduce the height.'] });

  // 18. Deletion cases
  staticSlide({ id: 'delete-cases', kicker: 'Minahil / Delete', title: 'Deleting a word can mean <em>three different things</em>', speaker: 'Minahil Hammad', steps: 3,
    body: '<div class="column" style="gap:30px"><div class="result-cards"><div class="result-card" data-step="1"><h3>Word has a descendant</h3><div class="answer" style="font-size:32px">car + cars</div><p>Delete <code>car</code> by clearing its end marker. Keep the path for <code>cars</code>.</p></div><div class="result-card" data-step="2"><h3>Unused suffix</h3><div class="answer" style="font-size:32px">cars + cat</div><p>Delete <code>cars</code>. Prune unused nodes, then stop at the shared <code>ca</code> branch.</p></div><div class="result-card" data-step="3"><h3>Word is absent</h3><div class="answer" style="font-size:32px">cow</div><p>A missing child returns false. Every existing path stays unchanged.</p></div></div><div class="takeaway" style="margin-top:34px">A node is safe to prune only when <b>isEnd is false</b> and it has <b>no children</b>.</div></div>',
    notes: notes(['Deleting a word is different from deleting every node on its path.', '<b>Next:</b> car has a descendant, cars. We clear the car marker and preserve the nodes.', '<b>Next:</b> when a suffix is no longer useful, recursion can free it. The first shared branch or end marker stops pruning.', '<b>Next:</b> if the word is absent, nothing changes. We will start with the exact deletion from our main function.']) });

  // 19. The deletion in main()
  traceSlide({ id: 'delete-car', kicker: 'Minahil / Delete car', title: 'Delete <em>car</em> while preserving cars', speaker: 'Minahil Hammad', code: ['deletion', 'deletePublic'], seed: SAMPLE, method: 'deleteWord', args: ['car'],
    keep: e => ['begin', 'call', 'clear', 'keep', 'done'].includes(e.kind), operationLabel: 'deleteWord("car")', initial: 'Both car and cars are stored. Removing car must preserve the s child.',
    hint: 'The r node loses its end marker and keeps its s child. No node is freed in this example.',
    notes: ['This is the deletion our actual main function performs. We reach r at depth three.', 'At the end of the word, the helper clears isEnd. Car has now been removed.', 'isEmpty r is false because r still has the s child. The helper returns false, so its callers do not delete anything.', 'The word cars remains, and the height stays four. Rohma will explain what the helper Boolean means and how unused nodes are pruned.'] });

  // 20. Boolean meaning, with the real lines
  staticSlide({ id: 'delete-boolean', kicker: 'Rohma / Recursive deletion', title: 'The helper returns <em>permission to prune</em>', speaker: 'Rohma Khursheed', steps: 3,
    body: '<div class="two-col"><div class="column">' + panelCode('delete-meaning-code', [L.deletion.depth + '-' + L.deletion.empty, L.deletion.recurse + '-' + L.deletion.safe, 'deletePublic'], 'code-lg') + '</div><div class="column" style="justify-content:center"><div class="panel rose" data-step="1"><h3>true</h3><p>The current node ends no stored word and has no children. Its parent may delete it.</p></div><div class="panel" data-step="2"><h3>false</h3><p>Keep this node, or the requested word was absent. Deleting <code>car</code> can succeed while this Boolean is false.</p></div><div class="panel soft" data-step="3"><h3>The public function returns void</h3><p>It ignores the root result. The root remains allocated even after the last word is removed.</p></div></div></div>',
    notes: notes(['<b>Rohma:</b> the recursive helper does not return whether deletion succeeded. It returns whether the caller may prune this node.', '<b>Next:</b> true means the node is unused. <b>Next:</b> false can mean we must keep the node, even after removing a word. We just saw that with car and cars.', '<b>Next:</b> the public function returns void and ignores the helper result for root. So the root is retained. We can now trace a case where pruning really happens.']),
    render(step) { $('#delete-meaning-code')._code.focus([[], [L.deletion.empty, L.deletion.safe], [L.deletion.clear, L.deletion.empty], [L.deletion.wrapper]][step]); }
  });

  // 21. Unwinding recursion
  traceSlide({ id: 'delete-cars', kicker: 'Rohma / Prune an unused suffix', title: 'Unwind from <em>s</em>, then stop at the shared branch', speaker: 'Rohma Khursheed', code: ['deletion', 'empty', 'deletePublic'], seed: ['cars', 'cat', 'dog'], method: 'deleteWord', args: ['cars'],
    keep: e => ['begin', 'call', 'clear', 'prunable', 'prune', 'keep', 'done'].includes(e.kind), operationLabel: 'deleteWord("cars")', initial: 'car has already been removed. The remaining words are cars, cat and dog.',
    hint: 'First remove s, then r. The a node still has t for cat, so pruning stops there.',
    notes: ['Start with cars, cat and dog, after the previous removal of car.', 'At s, clear isEnd. S is now childless, so it returns true. Its parent r deletes s and sets that pointer to NULL.', 'R also has no end marker and no children, so it returns true. A deletes r. But a still has t for cat. It returns false, and the rest of the shared path stays.', 'The remaining words are cat and dog. The deepest remaining words have three characters, so height becomes three.'] });

  // 22. Edge cases in pruning
  staticSlide({ id: 'delete-guards', kicker: 'Rohma / Deletion guards', title: 'A branch or an end marker <em>stops pruning</em>', speaker: 'Rohma Khursheed', steps: 3,
    body: '<div class="two-col wide-left"><div class="column"><div id="guard-tree" class="tree" style="height:445px"></div>' + legend + '<div id="guard-caption" class="trace-caption">Start with car, cars, cat and dog.</div></div><div class="column">' + panelCode('guard-code', [L.deletion.null + '-' + L.deletion.nullReturn, L.deletion.terminal + '-' + L.deletion.notWord, L.deletion.safe]) + '<div class="panel" data-step="1"><h3>Delete cars while car remains</h3><p class="small">The r end marker keeps the car node alive.</p></div><div class="panel" data-step="2"><h3>Delete cow</h3><p class="small">A NULL child leaves the trie unchanged.</p></div><div class="panel" data-step="3"><h3>Delete ca</h3><p class="small">The ca path is not a stored word. Keep all its descendants.</p></div></div></div>',
    notes: notes(['These three independent examples all start with the original four words.', '<b>Next:</b> delete cars while car is still stored. Only s disappears. R has isEnd true, so it remains.', '<b>Next:</b> deleting cow reaches a NULL child. Nothing changes.', '<b>Next:</b> deleting ca reaches the a node, but its isEnd is false. The helper returns false without removing car, cars or cat.']),
    init() {
      this.tree = new TreeView($('#guard-tree'), { height: 445 }); this.cases = [null, 'cars', 'cow', 'ca'].map(word => { const model = new TrieModel(SAMPLE); let tracer; if (word) { tracer = new Tracer(model); tracer.deleteWord(word); } return { snapshot: model.snapshot(), tracer }; });
    },
    render(step) { this.tree.draw(this.cases[step].snapshot, { active: step === 1 ? 'car' : step === 3 ? 'ca' : undefined }); $('#guard-caption').innerHTML = ['Start with car, cars, cat and dog.', 'Delete cars: the <code>s</code> node is freed. <code>r.isEnd = true</code> preserves car.', 'Delete cow: a child pointer is NULL. Every word remains.', 'Delete ca: <code>isEnd = false</code> means ca was never a stored word. Every word remains.'][step]; $('#guard-code')._code.focus([[], [L.deletion.safe], [L.deletion.null, L.deletion.nullReturn], [L.deletion.terminal, L.deletion.notWord]][step]); }
  });

  // 23. Destructor
  traceSlide({ id: 'destroy', kicker: 'Rohma / Memory management', title: 'Free children <em>before their parent</em>', speaker: 'Rohma Khursheed', code: ['destroy', 'destructor'], codeClass: 'code-lg', seed: ['car', 'cat'], method: 'destroy',
    keep: e => ['begin', 'free', 'prune', 'done'].includes(e.kind), operationLabel: '~Trie()', initial: 'A small trie stores car and cat. The destructor must free every allocated node.',
    hint: 'Postorder: r and t, then a, then c, then root. NULL child calls return immediately.',
    notes: ['The destructor runs automatically when our local Trie object leaves scope at the end of main.', 'DestroyTrie first recurses through all child pointers. NULL immediately returns. After all children are handled, it deletes the current node.', 'For this small tree the order is r, t, a, c and root. Every node is freed once. Unlike public word deletion, destruction also frees the root.'] });

  // 24. Complexity, including actual by-value string behavior
  staticSlide({ id: 'complexities', kicker: 'Rohma / Analysis', title: 'Complexity follows the <em>path and the traversal</em>', speaker: 'Rohma Khursheed', steps: 3,
    subtitle: 'L = input length, N = allocated nodes, H = height, S = characters printed. The alphabet has 26 letters.',
    body: '<div class="column" style="gap:22px"><table class="comparison compact"><tr><th style="width:310px">Operation</th><th style="width:230px">Traversal</th><th>Detail in this exact C++ code</th></tr><tr data-step="1"><td><code>insert / search / startsWith</code></td><td><code>O(L)</code></td><td>A direct child-array lookup per character</td></tr><tr data-step="1"><td><code>deleteWord</code></td><td><code>O(L)</code></td><td>Recursive <code>string word</code> copies add <b>O(L²)</b> time</td></tr><tr data-step="2"><td><code>display</code></td><td>Visits all nodes</td><td>Prefix construction and copying give an <code>O(NH + S)</code> upper bound</td></tr><tr data-step="2"><td><code>height / destroyTrie</code></td><td><code>O(26N) = O(N)</code></td><td>Checks every child slot at every real node</td></tr></table><div class="two-col" style="height:auto;gap:26px"><div class="panel soft" data-step="3"><h3>Stored structure: O(26N) = O(N)</h3><p class="small">Each node owns 26 pointers and one Boolean. Shared prefixes reuse nodes.</p></div><div class="panel rose" data-step="3"><h3>Recursion depth: O(H)</h3><p class="small">Height and destruction use O(H) stack space. By-value strings add temporary storage in display and deletion.</p></div></div><p class="small" data-step="3">Passing recursive string arguments as <code>const string&amp;</code> can remove repeated full-word copies in deletion. The supplied source is preserved.</p></div>',
    notes: notes(['Character-array access is constant time, so inserting or looking up L characters takes O(L). The public by-value copy also takes O(L) and does not change that bound.', '<b>Next:</b> standard trie deletion walks O(L) nodes, but this helper passes the entire string word by value at every recursive level. Up to L copies of a length-L string add O(L squared) time. Its recursive emptiness checks cost at most 26L, which is linear for a fixed alphabet.', '<b>Next:</b> display visits nodes and builds prefixes using word plus ch. Prefix construction and copies can sum to O(NH), plus the output S. Height and destruction check 26 children per node, so both are O(N).', '<b>Next:</b> the persistent structure uses 26 pointers per node, or O(N) with a fixed alphabet. Recursion has O(H) frames. Display can retain prefixes totaling O(H squared) characters on one path. Deletion can retain O(L squared) copied characters. Passing the deletion word as a const reference is a possible improvement, not a change made to this source.']) });

  // 25. Exact output of the supplied main function
  const mainLine = (phrase, occurrence = 0) => C.sourceLines.map((text, i) => [text, i + 1]).filter(([text, n]) => n >= B.main.start && n <= B.main.end && text.includes(phrase))[occurrence][1];
  staticSlide({ id: 'program', kicker: 'Group demo / The C++ program', title: 'The output of our <em>actual main()</em>', speaker: 'Minahil Hammad', steps: 4,
    body: '<div class="two-col"><div class="terminal-window"><div class="terminal-title">C++ program output</div><pre><span data-step="1"><span class="out-pink">Search car:</span> 1\n<span class="out-pink">Prefix ca:</span> 1\n</span><span data-step="2">\nAll words:\n<span class="out-green">car\ncars\ncat\ndog</span>\n</span><span data-step="3">\n<span class="out-pink">Height:</span> 4\n</span><span data-step="4">\nAfter deleting car:\n<span class="out-green">cars\ncat\ndog</span></span></pre></div><div class="column">' + panelCode('program-code', 'main') + '<p class="code-caption">Without boolalpha, cout prints a true Boolean as 1.</p></div></div>',
    notes: notes(['This slide uses the exact main function supplied for the project. It first inserts car, cars, cat and dog.', '<b>Next:</b> search car and prefix ca both return true. Cout prints each as one because boolalpha is not enabled.', '<b>Next:</b> display prints car, cars, cat and dog in alphabetical order.', '<b>Next:</b> height is four. <b>Next:</b> deleting car clears its end marker, so the final output still includes cars, cat and dog. The longest path still has four edges.']),
    render(step) {
      const map = [[mainLine('t.insert("car")'), mainLine('t.insert("cars")'), mainLine('t.insert("cat")'), mainLine('t.insert("dog")')], [mainLine('t.search('), mainLine('t.startsWith(')], [mainLine('t.display()', 0)], [mainLine('t.height()')], [mainLine('t.deleteWord('), mainLine('t.display()', 1)]];
      $('#program-code')._code.focus(map[step]);
    }
  });

  // 26. Full operation playground
  const operationBlocks = { insert: ['insert'], search: ['search'], startsWith: ['prefix'], deleteWord: ['deletion', 'empty', 'deletePublic'], display: ['display', 'displayPublic'], height: ['height', 'heightPublic'] };
  class Playground {
    constructor() {
      this.tree = new TreeView($('#lab-tree'), { width: 800, height: 360 });
      this.code = $('#lab-source')._code; this.frames = []; this.position = 0; this.delay = 600; this.playing = false;
      $$('[data-lab-operation]').forEach(b => b.onclick = () => this.run(b.dataset.labOperation));
      $$('#lab-quick button').forEach(b => b.onclick = () => { $('#lab-word').value = b.dataset.word; });
      $('#lab-word').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.run('insert'); } });
      $('#lab-sample').onclick = () => this.reset(true); $('#lab-clear').onclick = () => this.reset(false);
      $('#lab-back').onclick = () => { this.pause(); this.show(Math.max(0, this.position - 1)); };
      $('#lab-step').onclick = () => { this.pause(); this.show(Math.min(this.frames.length - 1, this.position + 1)); };
      $('#lab-play').onclick = () => this.playing ? this.pause() : this.play();
      $('#lab-replay').onclick = () => { this.pause(); if (this.frames.length) { this.show(0); this.play(); } };
      $('#lab-speed').onchange = e => { this.delay = Number(e.target.value); };
      this.reset(true);
    }
    pause() { clearTimeout(this.timer); this.playing = false; $('#lab-play').textContent = 'Play'; }
    reset(sample) {
      this.pause(); this.model = new TrieModel(sample ? SAMPLE : []); this.frames = []; this.position = 0;
      this.tree.draw(this.model.snapshot()); this.updateStats(this.model.snapshot());
      this.setCode('insert'); this.code.focus([]); $('#lab-result').className = 'lab-result';
      $('#lab-result').textContent = sample ? 'Stored: car, cars, cat, dog' : 'Empty trie. The root is still allocated.';
      $('#lab-caption').innerHTML = sample ? 'Choose a word and an operation. The diagram and code advance through the same trace.' : 'Start from the root. Insert a lowercase word to build a path.';
      $('#lab-cursor').innerHTML = ''; $('#lab-position').textContent = '0 / 0'; this.updateButtons();
    }
    setCode(operation) {
      this.code = new CodeView($('#lab-source'), ranges(...operationBlocks[operation]));
      $('#lab-code-label').textContent = operation === 'deleteWord' ? 'Recursive helper and public wrapper' : operation + '()';
    }
    run(operation, explicitWord) {
      this.pause(); if (this.frames.length) this.show(this.frames.length - 1);
      const word = explicitWord === undefined ? $('#lab-word').value : explicitWord;
      if (!['display', 'height'].includes(operation)) {
        try { TrieModel.validate(word); } catch (_) {
          $('#lab-result').className = 'lab-result bad'; $('#lab-result').textContent = 'Use lowercase a–z. The C++ code uses 26 fixed child indices.'; return false;
        }
      }
      const before = this.model.snapshot(), tracer = new Tracer(this.model);
      tracer[operation](...(['display', 'height'].includes(operation) ? [] : [word]));
      this.frames = [{ snapshot: before, kind: 'initial', message: 'Start ' + '<code>' + operation + '(' + (['display', 'height'].includes(operation) ? '' : esc(JSON.stringify(word))) + ')</code>.', line: [], word: ['display', 'height'].includes(operation) ? undefined : word, cursor: 0 }, ...tracer.events];
      this.operation = operation; this.result = tracer.result; this.setCode(operation);
      this.finalResult = operation === 'display' ? 'Words: ' + (tracer.result.length ? tracer.result.map(wordLabel).join(', ') : '(none)') : operation === 'height' ? 'height() = ' + tracer.result : operation === 'search' || operation === 'startsWith' ? operation + '(' + JSON.stringify(word) + ') = ' + tracer.result : operation === 'deleteWord' ? (tracer.result.found ? 'Removed ' + JSON.stringify(word) + '.' : 'No stored word changed.') + ' Public return: void.' : 'insert(' + JSON.stringify(word) + ') complete. Public return: void.';
      $('#lab-result').className = 'lab-result'; $('#lab-result').textContent = 'Tracing ' + operation + '()';
      this.show(0); this.play(); return true;
    }
    show(position) {
      if (!this.frames.length || position < 0) return;
      this.position = Math.max(0, Math.min(this.frames.length - 1, position)); const frame = this.frames[this.position];
      this.tree.draw(frame.snapshot, frame); this.code.focus(frame.line, frame.badge); this.updateStats(frame.snapshot);
      $('#lab-caption').innerHTML = frame.message; $('#lab-caption').className = 'trace-caption lab-caption' + (frame.success === false ? ' failure' : frame.success === true ? ' success' : '');
      $('#lab-cursor').innerHTML = cursorHTML(frame.word, frame.cursor || 0);
      $('#lab-position').textContent = this.position + ' / ' + (this.frames.length - 1);
      if (this.position === this.frames.length - 1) { $('#lab-result').textContent = this.finalResult; this.pause(); }
      else if (this.operation === 'display' && frame.output?.length) $('#lab-result').textContent = 'Output: ' + frame.output.map(wordLabel).join(', ');
      else $('#lab-result').textContent = 'Tracing ' + this.operation + '()';
      this.updateButtons();
    }
    play() {
      if (!this.frames.length || this.position >= this.frames.length - 1) return;
      this.playing = true; $('#lab-play').textContent = 'Pause';
      const advance = () => { if (!this.playing) return; this.show(this.position + 1); if (this.playing) this.timer = setTimeout(advance, this.delay); };
      clearTimeout(this.timer); this.timer = setTimeout(advance, this.delay);
    }
    updateButtons() { $('#lab-back').disabled = !this.frames.length || this.position <= 0; $('#lab-step').disabled = !this.frames.length || this.position >= this.frames.length - 1; $('#lab-play').disabled = !this.frames.length || this.position >= this.frames.length - 1; $('#lab-replay').disabled = !this.frames.length; }
    updateStats(snapshot) { $('#lab-nodes').textContent = snapshot.nodes.length; $('#lab-words').textContent = snapshot.words.length; $('#lab-height').textContent = snapshot.height; }
  }
  add({ id: 'playground', playground: true, kicker: 'Group demo / Live playground', title: 'The trie playground', shortTitle: 'Live playground', speaker: 'Nawal Javed / Group demo', steps: 0,
    customHeader: '<div class="playground-heading"><h2>The trie <em>playground</em></h2><div class="playground-meta"><div><span>Words</span><b id="lab-words">4</b></div><div><span>Nodes</span><b id="lab-nodes">9</b></div><div><span>Height</span><b id="lab-height">4</b></div></div></div>',
    body: '<div class="lab-grid"><div class="lab-main"><div class="trace-topline"><span class="trace-operation">Lowercase words a–z</span><div id="lab-cursor" class="word-cursor"></div></div><div id="lab-tree" class="tree lab-tree"></div><div class="lab-controls"><div class="lab-inputs"><input id="lab-word" type="text" value="car" aria-label="Word or prefix" autocomplete="off" spellcheck="false"><button class="button primary" data-lab-operation="insert">Insert</button><button class="button" data-lab-operation="search">Search</button><button class="button" data-lab-operation="startsWith">Prefix</button><button class="button danger" data-lab-operation="deleteWord">Delete</button></div><div class="lab-secondary"><div id="lab-quick" class="quick-words">' + ['car', 'cars', 'cat', 'dog', 'ca', 'cow'].map(w => '<button data-word="' + w + '">' + w + '</button>').join('') + '</div><button class="button" data-lab-operation="display">Display</button><button class="button" data-lab-operation="height">Height</button><button class="button" id="lab-sample">Sample</button><button class="button" id="lab-clear">Clear</button></div></div><div class="playback"><button class="button" id="lab-back">Back</button><button class="button primary" id="lab-play">Play</button><button class="button" id="lab-step">Step</button><button class="button" id="lab-replay">Replay</button><span id="lab-position" class="frame-position">0 / 0</span><label for="lab-speed">Speed</label><select id="lab-speed"><option value="1100">Slow</option><option value="600" selected>Normal</option><option value="180">Fast</option></select></div><div id="lab-caption" class="trace-caption lab-caption"></div></div><div class="lab-code"><div id="lab-code-label" class="panel-label">insert()</div>' + panelCode('lab-source', 'insert') + '<div id="lab-result" class="lab-result"></div></div></div>',
    notes: notes(['Suggested demonstration: with the sample loaded, search car, search ca, then prefix ca. Exact search and prefix should differ.', 'Minahil can run Display and Height. Then delete car: cars remains and height stays four.', 'Rohma can delete cars next: r and s are pruned, cat and dog remain, and height becomes three. Try deleting cow to show the missing-word guard.', 'Use Play, Pause, Back and Step to explain individual lines. Sample restores the four words. Clear resets to an empty root. The empty string is allowed, matching the supplied code. A new action begins from the completed state of the previous action.', 'This browser uses a JavaScript port of the provided C++ logic. The displayed source lines come from the exact embedded main.cpp.']),
    init() { this.lab = new Playground(); window.TRIE_LAB = this.lab; }, leave() { this.lab.pause(); }
  });

  // 27. Assumptions and boundaries of the exact source
  staticSlide({ id: 'assumptions', kicker: 'Rohma / Know the implementation', title: 'What this <em>implementation assumes</em>', speaker: 'Rohma Khursheed', steps: 3,
    body: '<div class="two-col"><div class="column"><div class="panel" data-step="1"><h3>Lowercase English letters</h3><p><code>word[i] - \'a\'</code> must produce an index from 0 to 25. The C++ methods do not validate other characters.</p></div><div class="panel rose" data-step="2"><h3>The empty string uses the root</h3><p><code>insert("")</code> marks the root. <code>search("")</code> reads that marker. <code>startsWith("")</code> always returns true.</p></div><div class="panel soft" data-step="3"><h3>One owner for the allocated nodes</h3><p>Use this trie without copying it. A default copy shares the raw root pointer, so both destructors would free the same memory.</p></div></div><div class="column" style="justify-content:center"><div class="node-record"><div class="record-title">Our code, unchanged</div><div class="record-row"><span>Alphabet</span><strong>a…z</strong></div><div class="record-row"><span>Lookup</span><strong>case sensitive</strong></div><div class="record-row"><span>Height of empty trie</span><strong>0</strong></div><div class="record-row"><span>Delete API</span><strong>void</strong></div></div><p class="takeaway" style="margin-top:10px;font-size:25px">The playground validates its input while keeping the <b>supplied C++ source</b> intact.</p></div></div>',
    notes: notes(['These points describe the exact supplied implementation, not extra features added to it.', '<b>Next:</b> use lowercase English letters. An invalid child index in the C++ code can access outside the array. The browser playground rejects such input.', '<b>Next:</b> an empty string performs zero loop iterations. Insert marks root, search reads root isEnd, and startsWith returns true. Public word deletion retains root even when it is unused.', '<b>Next:</b> no copy constructor or assignment operator is defined. A default copy would share the root pointer, so avoid copying these objects. A production version could disable copying or implement a deep copy. Very deep tries also need consideration of recursive stack depth.']) });

  // 28. Closing
  staticSlide({ id: 'summary', kicker: 'Summary', title: 'A shared path, a clear <em>end marker</em>', speaker: 'All presenters',
    body: '<div class="two-col"><div class="column centered summary-list"><ul class="clean-list"><li>Shared prefixes reuse the same character nodes.</li><li><code>isEnd</code> separates a complete word from a prefix.</li><li>Display follows children alphabetically. Height counts edges from the root.</li><li>Deletion clears a marker, then prunes only unused nodes.</li><li>The destructor frees children before their parent.</li></ul></div><div class="closing"><h3>Questions?</h3><p>Thank you for listening.</p><div class="closing-names">' + TEAM.map(p => '<div><strong>' + p.name + '</strong><span>' + p.id + '</span></div>').join('') + '</div></div></div>',
    notes: notes(['<b>Mavra:</b> a trie shares the prefixes of its stored words.', '<b>Nawal:</b> search checks the end marker, while startsWith checks only the path.', '<b>Minahil:</b> display lists the stored words, and height measures the deepest path in edges.', '<b>Rohma:</b> deletion keeps shared nodes and frees only unused suffixes. Thank you. We are ready for questions.', '<b>Likely questions:</b> Can car and cars both exist? Yes, both r and s have isEnd true. Does deleting car remove cars? No. What does the deletion helper return? Whether the parent may prune the current node. Why height minus one? The helper counts the root level. Why alphabetical display? Children are visited from index zero to 25.']) });

  function initialize() {
    $('#slides').innerHTML = specs.map((s, i) => '<section class="slide' + (s.cover ? ' cover' : '') + (s.playground ? ' playground-slide' : '') + '" id="' + s.id + '" aria-label="Slide ' + (i + 1) + ': ' + esc(s.shortTitle || s.title.replace(/<[^>]+>/g, '')) + '">' + (s.cover ? s.body : '<header class="slide-head"><div class="eyebrow">' + s.kicker + '</div>' + (s.customHeader || '<h2>' + s.title + '</h2>' + (s.subtitle ? '<p class="subtitle">' + s.subtitle + '</p>' : '')) + '</header><div class="slide-body">' + s.body + '</div>') + '</section>').join('');
    $$('[data-code]').forEach(e => { e._code = new CodeView(e, e.dataset.code); });
    const deck = new DeckEngine(specs); window.TRIE_SLIDES = specs; window.NAWAL_DECK = deck; deck.init();
  }
  initialize();
})();


