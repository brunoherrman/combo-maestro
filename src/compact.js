"use strict";

const fs = require("node:fs");
const path = require("node:path");

// Split a WORKLOG into its leading header and its `## ` entries. Each entry keeps
// its full text so archiving is lossless, plus the first YYYY-MM-DD it carries.
function parseWorklog(content) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const header = [];
  const entries = [];
  let cur = null;
  let seenEntry = false;
  for (const line of lines) {
    if (/^## /.test(line)) {
      seenEntry = true;
      if (cur) entries.push(cur);
      const m = line.match(/(\d{4}-\d{2}-\d{2})/u);
      cur = { title: line.slice(3).trim(), date: m ? m[1] : null, lines: [line] };
    } else if (!seenEntry) {
      header.push(line);
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  if (cur) entries.push(cur);
  return { header: header.join("\n").replace(/\s+$/u, ""), entries };
}

// The core's compact-worklog assumes newest-LAST and rewrites HANDOFF from the
// bottom entry. combo authors newest-FIRST, so running the core tool archives the
// wrong entry and mangles HANDOFF. Detect order from the dated entries: newest-
// first when the first dated entry is not older than the last dated entry.
function isNewestFirst(entries) {
  const dated = entries.filter((e) => e.date);
  if (dated.length < 2) return true; // combo's default convention
  return dated[0].date >= dated[dated.length - 1].date;
}

function entryText(entry) {
  return entry.lines.join("\n").replace(/\s+$/u, "");
}

// Pure planner (unit-testable): given the parsed worklog and a keep count, decide
// which entries stay and which are archived, honoring the detected order. Oldest
// entries are at the BOTTOM when newest-first, at the TOP when newest-last.
function planCompaction(entries, keep) {
  if (entries.length <= keep) {
    return { kept: entries, archived: [], newestFirst: isNewestFirst(entries) };
  }
  const newestFirst = isNewestFirst(entries);
  const kept = newestFirst ? entries.slice(0, keep) : entries.slice(entries.length - keep);
  const archived = newestFirst ? entries.slice(keep) : entries.slice(0, entries.length - keep);
  return { kept, archived, newestFirst };
}

// combo-maestro compact-worklog: newest-first-aware trim. Archives the OLDEST
// entries beyond --keep into DEV/HANDOFFS/WORKLOG_ARCHIVE.md and leaves HANDOFF.md
// untouched (rewriting it is exactly what corrupts the record under the core tool).
function compactWorklog(options = {}) {
  const projectRoot = path.resolve(options.projectPath || process.cwd());
  const dev = path.join(projectRoot, "DEV");
  const wlPath = path.join(dev, "WORKLOG.md");
  const archPath = path.join(dev, "HANDOFFS", "WORKLOG_ARCHIVE.md");
  const keep = Number.parseInt(options.keep, 10) > 0 ? Number.parseInt(options.keep, 10) : 12;

  if (!fs.existsSync(wlPath)) {
    throw new Error(`WORKLOG nao encontrado: ${wlPath}`);
  }

  const content = fs.readFileSync(wlPath, "utf8").replace(/\r\n/g, "\n");
  const { header, entries } = parseWorklog(content);
  const { kept, archived, newestFirst } = planCompaction(entries, keep);

  if (archived.length === 0) {
    console.log(`Nada a compactar: ${entries.length} entradas (limite ${keep}). Ordem: ${newestFirst ? "newest-first" : "newest-last"}.`);
    return { archived: 0, kept: entries.length, newestFirst };
  }

  if (options.dryRun) {
    console.log(`[dry-run] ordem=${newestFirst ? "newest-first" : "newest-last"}; manteria ${kept.length}, arquivaria ${archived.length}:`);
    for (const e of archived) console.log(`  - ${e.title}`);
    return { archived: archived.length, kept: kept.length, newestFirst, dryRun: true };
  }

  // Archive stays oldest-first for readability, regardless of worklog order.
  const archivedText = archived
    .slice()
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")))
    .map(entryText)
    .join("\n\n");

  fs.mkdirSync(path.dirname(archPath), { recursive: true });
  if (fs.existsSync(archPath)) {
    const prev = fs.readFileSync(archPath, "utf8").replace(/\r\n/g, "\n").replace(/\s+$/u, "");
    fs.writeFileSync(archPath, `${prev}\n\n${archivedText}\n`, "utf8");
  } else {
    const head = "# Worklog Archive\n\nOlder worklog entries moved out of `DEV/WORKLOG.md` by combo-maestro compact-worklog.";
    fs.writeFileSync(archPath, `${head}\n\n${archivedText}\n`, "utf8");
  }

  const keptText = kept.map(entryText).join("\n\n");
  const nextWorklog = `${header}\n\n${keptText}\n`;
  fs.writeFileSync(wlPath, nextWorklog, "utf8");

  console.log(`compact-worklog: ordem=${newestFirst ? "newest-first" : "newest-last"}; manteve ${kept.length}, arquivou ${archived.length}.`);
  console.log(`Arquivo: ${archPath}`);
  console.log("HANDOFF.md nao foi tocado (evita o clobber do compact do core). Atualize-o a mao se precisar.");
  return { archived: archived.length, kept: kept.length, newestFirst };
}

module.exports = { compactWorklog, parseWorklog, isNewestFirst, planCompaction };
