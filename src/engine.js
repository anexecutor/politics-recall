;(() => {
  'use strict'

  const ignored = /[\s，。、：；？！“”‘’《》〈〉「」『』（）【】…—·.,:;!?"'()[\]{}]/gu
  const normalize = value => String(value ?? '').replace(ignored, '')
  const correct = status => status === 'exact' || status === 'near'

  function occurrences(text, words) {
    const result = []
    for (const answer of new Set(words)) {
      if (!normalize(answer)) continue
      for (let start = text.indexOf(answer); start >= 0; start = text.indexOf(answer, start + 1)) {
        result.push({ start, end: start + answer.length, answer })
      }
    }
    return result
  }

  // Deterministic Fisher–Yates keeps a generated exercise reproducible.
  function shuffle(candidates, seed) {
    let state = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0
    for (let i = candidates.length - 1; i > 0; --i) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      const j = Math.floor((state / 4294967296) * (i + 1))
      const swap = candidates[i]
      candidates[i] = candidates[j]
      candidates[j] = swap
    }
    return candidates
  }

  function generate(item, level = 1, seed = 0, forced = []) {
    const { text, core = [], focus = [], deep = [], skip = [] } = item
    const occupied = occurrences(text, skip)
    const blanks = []
    let covered = 0
    const available = candidate =>
      !occupied.some(b => b.start < candidate.end && candidate.start < b.end)
    const take = candidate => {
      occupied.push(candidate)
      blanks.push(candidate)
      covered += normalize(candidate.answer).length
    }

    // Review a repeated word at its saved location. Older records may only
    // supply the word, or the position may have shifted after a personal edit.
    const requireWord = (word, start) => {
      const positions = occurrences(text, [word])
      const saved = positions.find(b => b.start === start)
      const required = saved || positions.find(b => available(b) ||
        blanks.some(p => p.start === b.start && p.answer === word))
      if (required && available(required)) take(required)
    }
    for (const entry of forced) {
      if (typeof entry === 'string') requireWord(entry)
      else if (entry?.answer) requireWord(entry.answer, entry.start)
    }
    for (const mark of item.fixed || []) requireWord(mark.answer, mark.start)
    for (const word of [...new Set(core)].sort((a, b) => b.length - a.length)) {
      if (!item.fixed?.some(x => x.answer === word && blanks.some(b=>b.answer===word && b.start===x.start))) requireWord(word)
    }

    // Keep sentence-level cues visible in levels 1–3. Masking the exemptions
    // with spaces keeps the original offsets, including repeated sentences.
    const masked = skip.reduce((s, phrase) => s.replaceAll(phrase, ' '.repeat(phrase.length)), text)
    let cursor = 0
    const sentences = splitSentences(masked).map(sentence => {
      const start = masked.indexOf(sentence, cursor)
      cursor = start + sentence.length
      const size = normalize(sentence).length
      let budget = size - (size >= 8 ? 2 : 1)
      for (const b of blanks) {
        if (b.start >= start && b.end <= cursor) budget -= normalize(b.answer).length
      }
      return { start, end: cursor, budget }
    })
    const length = normalize(masked).length
    const variation = (seed >>> 0) % 5 / 100
    const target = length * [0, 0.15, 0.30 + variation, 0.52 + variation][level]
    const limit = Math.ceil(length * [0, 0.2, 0.4, 0.7][level])
    const pools = level === 3 ? [deep, [...focus, ...core]] : [level === 2 ? [...focus, ...core] : core]
    for (const pool of pools) {
      const candidates = occurrences(text, pool).filter(available)
      // Prefer distinct focus words to repeated occurrences of one concept.
      const used = new Set(blanks.map(b => b.answer))
      const primary = [], repeats = []
      for (const candidate of shuffle(candidates, seed)) {
        if (used.has(candidate.answer)) repeats.push(candidate)
        else primary.push(candidate)
        used.add(candidate.answer)
      }
      for (const candidate of [...primary, ...repeats]) {
        if (covered >= target) break
        if (level === 1 && covered >= length / 10 &&
            blanks.filter(b => b.answer === candidate.answer).length >= 2) continue
        const size = normalize(candidate.answer).length
        if (!available(candidate) || covered + size > limit) continue
        const context = sentences.find(s => s.start <= candidate.start && candidate.end <= s.end)
        if (!context || context.budget < size) continue
        context.budget -= size
        take(candidate)
      }
    }
    return blanks.sort((a, b) => a.start - b.start)
  }

  // Match only explicitly approved alternatives, including within an entire
  // sentence. An accepted variant is never fed back into another substitution.
  function matchesAlias(expected, input, aliases) {
    const rules = []
    for (const [key, values] of Object.entries(aliases || {})) {
      const word = normalize(key)
      if (!word || !expected.includes(word) || !Array.isArray(values)) continue
      for (const value of values) {
        const variant = normalize(value)
        if (variant && variant !== word && input.includes(variant)) rules.push([word, variant])
      }
    }
    if (!rules.length) return false
    const positions = new Map()
    function add(i, j) {
      if (!positions.has(i)) positions.set(i, new Set())
      positions.get(i).add(j)
    }
    add(0, 0)
    for (let i = 0; i < expected.length; ++i) {
      if (!positions.has(i)) continue
      for (const j of positions.get(i)) {
        if (expected[i] === input[j]) add(i + 1, j + 1)
        for (const [word, variant] of rules) {
          if (expected.startsWith(word, i) && input.startsWith(variant, j)) {
            // “决定” can become “决定着”, but “决定性” is a separate word.
            if (variant.startsWith(word) && /[了着过性于]/.test(expected[i + word.length] || '')) continue
            add(i + word.length, j + variant.length)
          }
        }
      }
      positions.delete(i)
    }
    return positions.get(expected.length)?.has(input.length) === true
  }

  const opposites = [
    ['事实', '意见'],
    ['具体劳动','抽象劳动'], ['使用价值','价值'], ['必要劳动时间','剩余劳动时间'],
    ['绝对剩余价值','相对剩余价值'], ['个别劳动时间','社会必要劳动时间'],
    ['世界观', '方法论'], ['主要矛盾', '次要矛盾'], ['矛盾', '联系'], ['量变', '质变'],
    ['整体', '部分'], ['真理', '错误'], ['感性认识', '理性认识'], ['价值判断', '价值选择'],
    ['唯物主义', '唯心主义'], ['辩证法', '形而上学'], ['客观实在', '客观存在'],
    ['主观', '客观'], ['决定', '影响'], ['决定', '反映'], ['实践', '认识'],
    ['决定', '制约'], ['物质', '意识'], ['主要矛盾', '矛盾的主要方面'],
    ['普遍性', '特殊性'], ['共性', '个性'], ['本质', '现象'], ['原因', '结果'],
    ['同一性', '斗争性'], ['物质', '运动'], ['运动', '静止'], ['真理', '谬误'],
    ['生产力', '生产关系'], ['经济基础', '上层建筑'], ['社会存在', '社会意识']
  ]
  const markers = /不|非|未|无|没有|否定|唯一|一切|完全|绝对|仅仅|所有|必然|只|一定/g
  const relations = ['决定', '影响', '反映', '制约', '支配', '依赖于', '创造', '来源于', '作用于', '体现', '是', '对']

  // Compare the terms immediately on either side of a relation, even if the
  // surrounding sentence contains other clauses with the same relation.
  function commonTerm(before, after) {
    if (before === after) return before
    for (let n = Math.min(32, before.length, after.length); n >= 2; --n) {
      if (before.endsWith(after.slice(0, n))) return after.slice(0, n)
    }
    return ''
  }

  function reversed(expected, input) {
    for (const relation of relations) {
      if (!expected.includes(relation) || !input.includes(relation)) continue
      const a = expected.split(relation), b = input.split(relation)
      if (a.length !== b.length) continue
      for (let i = 1; i < a.length; ++i) {
        const subject = commonTerm(a[i - 1], b[i].replace(/^[着了]/, ''))
        const object = commonTerm(b[i - 1], a[i].replace(/^[着了]/, ''))
        if (subject && object && subject !== object) return true
      }
    }
    return false
  }

  function judge(expected, input, aliases = {}) {
    const a = normalize(expected)
    const b = normalize(input)
    if (!b) return 'wrong'
    if (a === b) return 'exact'
    if (/^(不知道|不会|不记得|忘了|未作答|跳过|没背过)$/.test(b)) return 'wrong'
    if (matchesAlias(a, b, aliases)) return 'near'
    if (reversed(a, b)) return 'wrong'

    // Isolate the changed phrase before checking for polarity and term swaps.
    let start = 0, end = 0
    const n = Math.min(a.length, b.length)
    while (start < n && a[start] === b[start]) ++start
    while (end < n - start && a[a.length - end - 1] === b[b.length - end - 1]) ++end
    const from = a.slice(start, a.length - end)
    const to = b.slice(start, b.length - end)
    if ((from === '决定' && to === '取决于') || (from === '取决于' && to === '决定')) return 'wrong'
    if ((a.match(markers) || []).join() !== (b.match(markers) || []).join()) return 'wrong'
    for (const [left, right] of opposites) {
      if ((a === left && b === right) || (a === right && b === left) ||
          (from === left && to === right) || (from === right && to === left) ||
          (a.includes(left) && !b.includes(left) && b.includes(right) && !a.includes(right)) ||
          (b.includes(left) && !a.includes(left) && a.includes(right) && !b.includes(right))) return 'wrong'
    }
    if (/^[\da-z]+$/i.test(b) && /[\u3400-\u9fff]/.test(a)) return 'wrong'
    if (Math.max(from.length, to.length) <= 1 && !/^[的了与和及着是于具]*$/.test(from + to)) return 'wrong'
    if (b.length <= 2 && a.length >= 6) return 'wrong'
    return 'pending'
  }

  // Map normalized character boundaries back into the unmodified raw input.
  // Ignored separators follow the word, including closing quotation marks.
  function tokens(raw) {
    const chars = [], offsets = [0]
    let offset = 0
    for (const char of raw) {
      if (normalize(char)) {
        if (chars.length) offsets.push(offset)
        chars.push(char)
      }
      offset += char.length
    }
    offsets.push(raw.length)
    return { chars, offsets }
  }

  function exclude(raw, skip = [], standard) {
    if (standard !== undefined && normalize(raw) === standard) return raw
    for (const phrase of skip) {
      const key = normalize(phrase)
      if (!key) continue
      raw = raw.split(phrase).join('')
      if (standard === undefined) continue
      // A list typed with other punctuation is optional. Keep any identical
      // character sequence that also appears in the required answer.
      let extra = normalize(raw).split(key).length - standard.split(key).length
      if (extra <= 0) continue
      const { chars, offsets } = tokens(raw)
      const letters = [...key]
      let result = '', cursor = 0
      for (let i = 0; extra && i <= chars.length - letters.length; ++i) {
        if (!letters.every((c, j) => chars[i + j] === c)) continue
        result += raw.slice(cursor, offsets[i])
        cursor = offsets[i + letters.length]
        i += letters.length - 1
        --extra
      }
      raw = result + raw.slice(cursor)
    }
    return raw
  }

  function splitSentences(text) {
    const pieces = text.match(/[\s\S]+?(?:(?:[。！？!?\r\n]|\.(?!\d))+[”’」』）】》]*|$)/gu) || []
    return pieces.map(s => s.trim()).filter(s => normalize(s))
  }

  function sentences(item) {
    return splitSentences(exclude(item.text, item.skip))
  }

  const EQUAL = 1, REPLACE = 2, DELETE = 3, INSERT = 4, OMIT_SENTENCE = 5, MATCH_SENTENCE = 6
  const MAX_CELLS = 4000000

  // Edit distance with a compact backtrace. In long answers a small tie-break
  // for whole matches and omissions prevents a skipped sentence from shifting
  // the inputs of subsequent sentences sharing the same opening words.
  function operations(a, b, boundaries = new Set()) {
    const width = b.length + 1
    if ((a.length + 1) * width > MAX_CELLS) return null
    const trace = new Uint8Array((a.length + 1) * width)
    let prev = Int32Array.from({ length: width }, (_, j) => j * 4)
    let row = new Int32Array(width)
    let begin = 0, base = prev.slice()
    const runs = new Uint32Array(width)
    const sentenceLength = new Map()
    for (let i = 1; i <= a.length; ++i) {
      const boundary = boundaries.has(i)
      const length = i - begin
      row[0] = boundary ? base[0] + length * 3 : prev[0] + 4
      let common = 0
      for (let j = 1; j <= b.length; ++j) {
        const equal = a[i - 1] === b[j - 1]
        let cost = prev[j - 1] + (equal ? 0 : 4)
        let op = equal ? EQUAL : REPLACE
        if (prev[j] + 4 < cost) { cost = prev[j] + 4; op = DELETE }
        if (row[j - 1] + 4 < cost) { cost = row[j - 1] + 4; op = INSERT }
        const run = equal ? common + 1 : 0
        common = runs[j]
        runs[j] = run
        if (boundary) {
          if (run >= length && base[j - length] - 1 < cost) {
            cost = base[j - length] - 1
            op = MATCH_SENTENCE
          }
          const omit = base[j] + length * 3
          if (omit < cost) { cost = omit; op = OMIT_SENTENCE }
        }
        row[j] = cost
        trace[i * width + j] = op
      }
      if (boundary) {
        sentenceLength.set(i, length)
        base = row.slice()
        begin = i
      }
      const swap = prev
      prev = row
      row = swap
    }
    const path = []
    let i = a.length, j = b.length
    while (i || j) {
      const op = i === 0 ? INSERT : j === 0 ? DELETE : trace[i * width + j]
      if (op === OMIT_SENTENCE || op === MATCH_SENTENCE) {
        const length = sentenceLength.get(i)
        for (let k = 0; k < length; ++k) path.push(op === MATCH_SENTENCE ? EQUAL : DELETE)
        if (op === MATCH_SENTENCE) j -= length
        i -= length
      } else {
        path.push(op)
        if (op !== INSERT) --i
        if (op !== DELETE) --j
      }
    }
    return path.reverse()
  }

  function diff(expected, input) {
    if (normalize(expected) === normalize(input)) return [{ kind: 'equal', expected, input }]
    const a = [...normalize(expected)], b = [...normalize(input)]
    const path = operations(a, b)
    if (!path) return [{ kind: 'replace', expected, input }]
    const result = []
    const names = ['', 'equal', 'replace', 'delete', 'insert']
    function emit(kind, x, y) {
      if (!x && !y) return
      if (!result.length || result[result.length - 1].kind !== kind) {
        result.push({ kind, expected: '', input: '' })
      }
      const span = result[result.length - 1]
      span.expected += x
      span.input += y
    }
    let i = 0, j = 0, left = 0, right = 0
    for (const op of path) {
      const x = op === INSERT ? '' : a[i++]
      const y = op === DELETE ? '' : b[j++]
      const at = expected.indexOf(x, left), bt = input.indexOf(y, right)
      emit('equal', expected.slice(left, at), input.slice(right, bt))
      emit(names[op], x, y)
      left = at + x.length
      right = bt + y.length
    }
    emit('equal', expected.slice(left), input.slice(right))
    return result
  }

  function align(item, input) {
    const answers = sentences(item)
    const raw = exclude(input || '', item.skip, normalize(answers.join('')))
    const chunks = splitSentences(raw)
    const grade = parts => answers.map((answer, i) => ({
      answer, input: parts[i] || '', status: judge(answer, parts[i], item.aliases)
    }))
    const count = rows => rows.filter(row => correct(row.status)).length
    if (!answers.length || !chunks.length) return grade([])
    const direct = grade(chunks)
    if (chunks.length === answers.length && count(direct) === answers.length) return direct

    const expected = [], boundaries = new Set()
    for (const answer of answers) {
      for (const char of normalize(answer)) expected.push(char)
      boundaries.add(expected.length)
    }
    const { chars, offsets } = tokens(raw)
    const path = operations(expected, chars, boundaries)
    if (!path) {
      // Keep pasted material intact without allocating an unbounded matrix.
      if (chunks.length > answers.length) chunks.push(chunks.splice(answers.length - 1).join(''))
      return grade(chunks)
    }
    let i = 0, j = 0, start = 0
    const parts = []
    for (const op of path) {
      if (op !== INSERT) {
        if (boundaries.has(i)) {
          parts.push(raw.slice(start, offsets[j]).trim())
          start = offsets[j]
        }
        ++i
      }
      if (op !== DELETE) ++j
    }
    parts.push(raw.slice(start).trim())
    const aligned = grade(parts)
    return chunks.length === answers.length && count(direct) >= count(aligned) ? direct : aligned
  }

  function score({ first, status, hint = false, revealed = false }) {
    if (first === 'pending' || status === 'pending') return null
    if (revealed || !correct(status)) return 0
    return hint || (first && !correct(first)) ? 0.5 : 1
  }

  function updateReview(prev, { id, date, reasons = [] }) {
    const seen = prev?.seen || []
    if (seen.includes(id)) return prev
    const missed = reasons.length > 0
    const streak = missed ? 0 : Math.min(2, (prev?.streak || 0) +
      (prev?.streak && prev.lastDate === date ? 0 : 1))
    return {
      ...prev, active: missed || (!!prev?.active && streak < 2),
      errors: (prev?.errors || 0) + Number(missed),
      streak, lastDate: date, reasons: [...new Set([...(prev?.reasons || []), ...reasons])],
      seen: [...seen, id]
    }
  }

  globalThis.Engine = { generate, normalize, judge, sentences, align, diff, score, updateReview }
})()
