import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const source = resolve("docs/MONTHLY_PREPARATION_USER_GUIDE_DRAFT.md");
const output = resolve("apps/pogonski-izvestaj/public/monthly-preparation-guide/index.html");
const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const inline = text => escape(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
  .replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>").replace(/\*([^*]+)\*/g, "<em>$1</em>")
  .replace(/\[([^\]]+)\]\((#[^\)]+)\)/g, '<a href="$2">$1</a>');
const lines = readFileSync(source, "utf8").trim().split(/\r?\n/);
const html = [];
let list = null;
let table = false;
function closeList() {
  if (list) html.push("</" + list + ">");
  list = null;
}
function closeTable() {
  if (table) html.push("</tbody></table></div>");
  table = false;
}
for (let index = 0; index < lines.length; index++) {
  const line = lines[index];
  if (!line.startsWith("|")) closeTable();
  const item = /^(\d+\.|-) (.+)$/.exec(line);
  if (!item) closeList();
  if (!line.trim()) continue;
  const heading = /^(#{1,3}) (.+)$/.exec(line);
  const image = /^!\[([^\]]+)\]\(([^)]+)\)$/.exec(line);
  if (heading) {
    const n = heading[1].length;
    const id = heading[2].toLowerCase().replaceAll(".", "").replace(/\s+/g, "-");
    html.push('<h' + n + ' id="' + escape(id) + '">' + inline(heading[2]) + '</h' + n + '>');
  } else if (image) {
    const bytes = readFileSync(resolve("docs", image[2]));
    let captionIndex = index + 1;
    while (captionIndex < lines.length && !lines[captionIndex].trim()) captionIndex++;
    const caption = /^\*(Илустрација \d+ — .+)\*$/.exec(lines[captionIndex] ?? "");
    if (!caption) throw new Error("Missing illustration caption: " + image[2]);
    html.push('<figure><img alt="' + escape(image[1]) + '" src="data:image/png;base64,' + bytes.toString("base64") + '"><figcaption>' +
      inline(caption[1]) + '</figcaption></figure>');
    index = captionIndex;
  } else if (line.startsWith("|")) {
    if (/^\|[\s:|\-]+$/.test(line)) continue;
    const cells = line.slice(1, -1).split("|").map(x => inline(x.trim()));
    const tag = table ? "td" : "th";
    if (!table) html.push('<div class="table"><table><thead>');
    html.push("<tr>" + cells.map(x => "<" + tag + ">" + x + "</" + tag + ">").join("") + "</tr>");
    if (!table) html.push("</thead><tbody>");
    table = true;
  } else if (item) {
    const kind = item[1] === "-" ? "ul" : "ol";
    if (list !== kind) { closeList(); list = kind; html.push("<" + kind + ">"); }
    html.push("<li>" + inline(item[2]) + "</li>");
  } else if (line === "---") html.push('<hr>');
  else if (line.startsWith("> ")) html.push("<blockquote>" + inline(line.slice(2)) + "</blockquote>");
  else html.push("<p>" + inline(line) + "</p>");
}
closeList();
closeTable();
writeFileSync(output, '<!doctype html><html lang="sr-Cyrl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Корисничко упутство — месечна припрема</title><style>' +
  'html{color-scheme:light dark}body{font:16px/1.55 system-ui,sans-serif;max-width:1000px;margin:auto;padding:24px;color:#1e293b;background:#fff}h1,h2,h3{line-height:1.25}h1{font-size:34px}h2{color:#1e40af;border-bottom:1px solid #cbd5e1;padding-bottom:8px}h3{font-size:20px}a{color:#1d4ed8}img{max-width:100%;height:auto;border:1px solid #cbd5e1}figure{margin:16px 0}figure img{display:block;margin:auto}figcaption{font-size:14px;text-align:center;margin-top:6px}blockquote{border-left:4px solid #d97706;margin:16px 0;padding:12px;background:#fff7ed}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left}th{background:#e2e8f0}.table{overflow:auto}nav{display:flex;justify-content:flex-end;gap:12px}nav a{padding:8px 14px;border:1px solid currentColor;border-radius:6px} @media(prefers-color-scheme:dark){body{background:#111827;color:#e2e8f0}h2,a{color:#93c5fd}th{background:#334155}blockquote{background:#422006}} @page{size:A4;margin:16mm;@bottom-center{content:counter(page) " / " counter(pages);font:9pt system-ui;color:#475569}} @media print{html{color-scheme:light}body{background:white;color:#111;font-size:10pt;padding:0;max-width:none}nav{display:none}h2{color:#111}h2,h3{break-after:avoid}figure,img,tr,blockquote{break-inside:avoid}figure{margin:8pt 0}figcaption{font-size:9pt}th{background:#eee}blockquote{background:#fff}a{color:#111}hr:first-of-type{break-after:page}table{font-size:9pt}}</style><body><nav><a href="guide.pdf" download>Преузми PDF</a></nav><main>' +
  html.join("\n") + "</main></body></html>");
