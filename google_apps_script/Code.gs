/**
 * 工作英文學習 - 100% 純 Google Sheet + Apps Script 原網頁排版擷取與單字掃描引擎 (Reader View 版)
 *
 * 三個工作表分頁規格：
 * 1. 「文件清單」：doc_id | vendor | short_name | title | url
 * 2. 「文件段落」：doc_id | vendor | short_name | doc_title | source_url | sec_num | sec_title | html_chunk
 *    （每個 html_chunk 保留原網頁的 h1~h4 標題、p 段落、ul/ol 縮排清單、table 表格、pre/code 程式碼與提示框，
 *      前端載入時會無縫拼接回完整的一整頁連續技術文章！）
 * 3. 「單字庫」  ：單字 | 詞性 | 中文解釋 | 難易度 | 英文例句 | 文件出處 | 文件代碼
 */

const TAB_DOC_LIST = "文件清單";
const TAB_DOC_PARAS = "文件段落";
const TAB_VOCAB = "單字庫";

const MAX_NEW_WORDS_PER_RUN = 30;
// Google Sheet 單一儲存格上限為 50,000 字元，超過 32,000 字元時自動換下一列儲存，前端會無縫拼回一整頁
const MAX_CELL_CHARS = 32000;

const STOPWORDS = new Set([
  "the","and","for","that","this","with","from","your","you","are","can",
  "will","not","have","has","had","was","were","been","being","into","onto",
  "upon","about","above","below","under","over","between","among","through",
  "during","before","after","while","where","when","what","which","who","whom",
  "whose","why","how","all","any","both","each","few","more","most","other",
  "some","such","only","own","same","than","too","very","just","also","then",
  "there","here","these","those","they","them","their","theirs","our","ours",
  "its","his","her","hers","she","him","out","off","down","back","used",
  "using","use","uses","make","makes","made","does","did","done","doing",
  "get","gets","got","one","two","three","four","five","first","second",
  "new","old","see","may","must","should","would","could","might","shall",
  "need","needs","like","well","even","still","way","ways","part","parts",
  "page","pages","chapter","section","figure","table","note","notes","example",
  "examples","following","information","system","systems","user","users","data",
  "http","https","www","com","org","pdf","html","htm","copyright","rights","reserved",
  "previous","next","contents","index","library","home","master","book","list"
]);

const VENDOR_TERMS = new Set([
  "flexfield","flexfields","responsibility","responsibilities","concurrent",
  "tablespace","redo","undo","sga","pga","plsql","sqlplus","rman","rac",
  "dataguard","exadata","autonomous","navigator","lov","subinventory",
  "workflow","organization","ledger","payables","receivables","purchasing",
  "cloudformation","lambda","sagemaker","dynamodb","kubectl","kubernetes",
  "microservice","microservices","idempotent","sharding","failover","workload"
]);

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("📘 工作英文同步")
    .addItem("1. 初始化三個分頁與 Oracle R12 測試網址", "initTabsAndTestOracle")
    .addItem("2. 立即抓取原網頁排版 & 掃描翻譯新單字", "syncDocsAndScanVocab")
    .addToUi();
}

function initTabsAndTestOracle() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let listSheet = ss.getSheetByName(TAB_DOC_LIST);
  if (!listSheet) {
    const firstSheet = ss.getSheets()[0];
    if (firstSheet && firstSheet.getName() === "工作表1") {
      firstSheet.setName(TAB_DOC_LIST);
      listSheet = firstSheet;
    } else {
      listSheet = ss.insertSheet(TAB_DOC_LIST);
    }
  }
  listSheet.clearContents();
  listSheet.appendRow(["doc_id", "vendor", "short_name", "title", "url"]);
  listSheet.appendRow([
    "oracle_r12_ui",
    "Oracle",
    "Oracle R12 OAUG",
    "Oracle E-Business Suite User's Guide (R12.1)",
    "https://docs.oracle.com/cd/E18727_01/doc.121/e12896/T27641T391494.htm"
  ]);

  let paraSheet = ss.getSheetByName(TAB_DOC_PARAS);
  if (!paraSheet) paraSheet = ss.insertSheet(TAB_DOC_PARAS);
  paraSheet.clearContents();
  paraSheet.appendRow([
    "doc_id", "vendor", "short_name", "doc_title", "source_url",
    "sec_num", "sec_title", "html_chunk"
  ]);

  let vocabSheet = ss.getSheetByName(TAB_VOCAB);
  if (!vocabSheet) vocabSheet = ss.insertSheet(TAB_VOCAB);
  if (vocabSheet.getLastRow() === 0) {
    vocabSheet.appendRow([
      "單字", "詞性", "中文解釋", "難易度", "英文例句", "文件出處", "文件代碼"
    ]);
  }

  Logger.log("✅ 三個分頁初始化完成！接下來請執行 syncDocsAndScanVocab()");
}

function syncDocsAndScanVocab() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const listSheet = ss.getSheetByName(TAB_DOC_LIST);
  let paraSheet = ss.getSheetByName(TAB_DOC_PARAS);
  let vocabSheet = ss.getSheetByName(TAB_VOCAB);

  if (!listSheet) {
    throw new Error("找不到「" + TAB_DOC_LIST + "」工作表，請先執行 initTabsAndTestOracle()");
  }
  if (!paraSheet) paraSheet = ss.insertSheet(TAB_DOC_PARAS);
  if (!vocabSheet) vocabSheet = ss.insertSheet(TAB_VOCAB);
  if (vocabSheet.getLastRow() === 0) {
    vocabSheet.appendRow(["單字", "詞性", "中文解釋", "難易度", "英文例句", "文件出處", "文件代碼"]);
  }

  const listData = listSheet.getDataRange().getValues();
  if (listData.length < 2) {
    Logger.log("⚠️ 「文件清單」內沒有網址資料列。");
    return;
  }

  const headers = listData[0].map(h => String(h || "").trim().toLowerCase());
  const idxId = headers.indexOf("doc_id");
  const idxVendor = headers.indexOf("vendor");
  const idxShort = headers.indexOf("short_name");
  const idxTitle = headers.indexOf("title");
  const idxUrl = headers.indexOf("url");

  if (idxUrl === -1) {
    throw new Error("「文件清單」第一列必須包含 url 欄位標題");
  }

  const allChunkRows = [];
  const wordFreq = new Map();
  const wordContext = new Map();

  for (let r = 1; r < listData.length; r++) {
    const row = listData[r];
    const url = String(row[idxUrl] || "").trim();
    if (!url) continue;

    const docId = (idxId >= 0 && String(row[idxId] || "").trim()) || ("doc_" + r);
    const vendor = (idxVendor >= 0 && String(row[idxVendor] || "").trim()) || "Vendor";
    const shortName = (idxShort >= 0 && String(row[idxShort] || "").trim()) || vendor;
    const docTitle = (idxTitle >= 0 && String(row[idxTitle] || "").trim()) || shortName;

    try {
      Logger.log("正在抓取原網頁排版：" + docTitle + " (" + url + ")");
      const resp = UrlFetchApp.fetch(url, {
        muteHttpExceptions: true,
        followRedirects: true,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; WorkEnglishGAS/2.0)" }
      });

      if (resp.getResponseCode() !== 200) {
        Logger.log("⚠️ HTTP " + resp.getResponseCode() + " 略過：" + url);
        continue;
      }

      const rawHtml = resp.getContentText("UTF-8");
      const sections = extractStructuredSections_(rawHtml, url, docTitle);
      if (sections.length === 0) {
        Logger.log("⚠️ 未擷取到有效網頁內容：" + url);
        continue;
      }

      for (let sIdx = 0; sIdx < sections.length; sIdx++) {
        const sec = sections[sIdx];
        const secNum = sIdx + 1;

        // 若單一小節 HTML 超過儲存格安全上限，再分段寫入多列（前端會無縫合併）
        const subChunks = splitHtmlSafely_(sec.html, MAX_CELL_CHARS);
        for (let c = 0; c < subChunks.length; c++) {
          allChunkRows.push([
            docId, vendor, shortName, docTitle, url,
            String(secNum), sec.title, subChunks[c]
          ]);
        }

        // 從該小節的純文字句子中掃描單字與原文例句（排除 pre/code 程式碼區塊）
        const sentences = extractSentencesForVocab_(sec.html);
        for (let p = 0; p < sentences.length; p++) {
          const sent = sentences[p];
          const matches = sent.match(/\b[A-Za-z]{4,18}\b/g) || [];
          for (let m = 0; m < matches.length; m++) {
            const low = matches[m].toLowerCase();
            if (STOPWORDS.has(low)) continue;
            const lemma = normalizeLemma_(low);
            if (STOPWORDS.has(lemma) || lemma.length < 4) continue;

            wordFreq.set(low, (wordFreq.get(low) || 0) + 1);
            if (!wordContext.has(low)) {
              wordContext.set(low, {
                exampleEn: sent,
                ref: shortName + " · " + sec.title,
                docId: docId
              });
            }
          }
        }
      }
    } catch (err) {
      Logger.log("❌ 擷取錯誤 (" + url + ")：" + err);
    }
  }

  if (allChunkRows.length === 0) {
    Logger.log("⚠️ 本次未擷取到任何網頁內容，不覆寫「文件段落」。");
    return;
  }

  paraSheet.clearContents();
  const paraHeader = [
    "doc_id", "vendor", "short_name", "doc_title", "source_url",
    "sec_num", "sec_title", "html_chunk"
  ];
  const outputMatrix = [paraHeader].concat(allChunkRows);
  paraSheet.getRange(1, 1, outputMatrix.length, paraHeader.length).setValues(outputMatrix);
  Logger.log("✅ 已保留原網頁 HTML 結構寫入「文件段落」（共 " + allChunkRows.length + " 個區塊）！");

  // 讀取「單字庫」現有單字，避免重複新增
  const existingKeys = new Set();
  const vocabValues = vocabSheet.getDataRange().getValues();
  for (let i = 1; i < vocabValues.length; i++) {
    const w = String(vocabValues[i][0] || "").trim().toLowerCase();
    if (w) {
      existingKeys.add(w);
      existingKeys.add(normalizeLemma_(w));
    }
  }

  const sortedEntries = Array.from(wordFreq.entries()).sort((a, b) => b[1] - a[1]);
  const newVocabRows = [];
  const seenLemmas = new Set();

  for (let i = 0; i < sortedEntries.length; i++) {
    if (newVocabRows.length >= MAX_NEW_WORDS_PER_RUN) break;
    const word = sortedEntries[i][0];
    const freq = sortedEntries[i][1];
    const lemma = normalizeLemma_(word);

    if (existingKeys.has(word) || existingKeys.has(lemma) || seenLemmas.has(lemma)) {
      continue;
    }
    seenLemmas.add(lemma);

    let zhMeaning = "";
    try {
      zhMeaning = String(LanguageApp.translate(word, "en", "zh-TW") || "").trim();
    } catch (e) {
      Logger.log("翻譯失敗略過 (" + word + ")：" + e);
      continue;
    }
    if (!zhMeaning) continue;

    let level = classifyLevel_(word, freq);
    if (zhMeaning.toLowerCase() === word.toLowerCase()) {
      zhMeaning = word + "（專有技術術語）";
      level = "原廠專有";
    }

    const ctx = wordContext.get(word);
    newVocabRows.push([
      word,
      "",
      zhMeaning,
      level,
      ctx.exampleEn,
      ctx.ref,
      ctx.docId
    ]);
    Utilities.sleep(120);
  }

  if (newVocabRows.length > 0) {
    const startRow = vocabSheet.getLastRow() + 1;
    vocabSheet.getRange(startRow, 1, newVocabRows.length, 7).setValues(newVocabRows);
    Logger.log("✅ 已自動翻譯並新增 " + newVocabRows.length + " 個新單字至「單字庫」！");
  } else {
    Logger.log("ℹ️ 本次掃描無尚未收錄的新單字。");
  }
}

/**
 * 清理網頁導覽雜訊、補齊圖片與超連結相對網址，並依原網頁的 h1/h2/h3 標題切出章節結構
 */
function extractStructuredSections_(rawHtml, pageUrl, fallbackTitle) {
  let html = String(rawHtml || "");

  // 優先鎖定 <main>、<article> 或 <body> 內容區
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ||
                    html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i) ||
                    html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (mainMatch) html = mainMatch[1];

  // 移除 script / style / 頂底導覽列 / 表單控制項，以及 Oracle Doc 常見的頂底 Previous/Next 導覽表格
  html = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|iframe|object|embed|form|input|button|select|nav|header|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<a\b[^>]*>\s*Skip Headers\s*<\/a>/gi, "")
    .replace(/<table\b[^>]*summary=["'][^"']*(?:navigation|header|footer)[^"']*["'][^>]*>[\s\S]*?<\/table>/gi, "")
    .replace(/<div\b[^>]*class=["'][^"']*(?:INDnavigation|header|footer|breadcrumb|nav)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, "");

  // 將相對路徑的圖片 src 與連結 href 轉為完整絕對網址，並清除 inline 事件與冗餘 style
  const baseInfo = parseBaseUrl_(pageUrl);
  html = html.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  html = html.replace(/\b(src|href)\s*=\s*(["'])([^"']+)\2/gi, function(full, attr, quote, val) {
    const abs = resolveUrl_(val, baseInfo);
    if (attr.toLowerCase() === "href" && !/^#/.test(val.trim())) {
      return attr + "=" + quote + abs + quote + ' target="_blank" rel="noopener noreferrer"';
    }
    return attr + "=" + quote + abs + quote;
  });

  // 依原網頁的 <h1> / <h2> / <h3> 標題切分錨點區塊（完整保留每個區塊內部的清單、表格、粗體、提示框）
  const headingRegex = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  const matches = [];
  let m;
  while ((m = headingRegex.exec(html)) !== null) {
    const cleanHeading = stripTags_(m[2]);
    if (cleanHeading) {
      matches.push({
        index: m.index,
        title: cleanHeading
      });
    }
  }

  if (matches.length === 0) {
    const trimmed = html.trim();
    return trimmed ? [{ title: fallbackTitle || "Overview", html: trimmed }] : [];
  }

  const sections = [];
  // 若第一個大標題前還有前言內容，一併保留在開頭
  if (matches[0].index > 0) {
    const introHtml = html.slice(0, matches[0].index).trim();
    if (stripTags_(introHtml).length > 40) {
      sections.push({ title: "Introduction", html: introHtml });
    }
  }

  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index;
    const end = (i + 1 < matches.length) ? matches[i + 1].index : html.length;
    const secHtml = html.slice(start, end).trim();
    if (secHtml) {
      sections.push({
        title: matches[i].title.slice(0, 90),
        html: secHtml
      });
    }
  }

  return sections;
}

function splitHtmlSafely_(html, maxLen) {
  if (html.length <= maxLen) return [html];
  const chunks = [];
  let rest = html;
  while (rest.length > maxLen) {
    let cut = rest.lastIndexOf("</p>", maxLen);
    if (cut !== -1) cut += 4;
    else {
      cut = rest.lastIndexOf("</li>", maxLen);
      if (cut !== -1) cut += 5;
      else {
        cut = rest.lastIndexOf(">", maxLen);
        cut = (cut !== -1) ? cut + 1 : maxLen;
      }
    }
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) chunks.push(rest);
  return chunks;
}

function extractSentencesForVocab_(sectionHtml) {
  const noCode = String(sectionHtml || "").replace(/<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  const blockRe = /<(p|li|dd|td|div)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  const out = [];
  const seen = new Set();
  let m;
  while ((m = blockRe.exec(noCode)) !== null) {
    // 若外層 div 裡面還包著子區塊，交給內層擷取避免整頁長字串當成單一句例句
    if (m[1].toLowerCase() === "div" && /<(p|ul|ol|table|div)\b/i.test(m[2])) continue;
    const txt = stripTags_(m[2]);
    if (txt.length < 35 || txt.length > 450) continue;
    if (/Copyright\s*©|All rights reserved|Previous\s+Next/i.test(txt)) continue;
    const letters = (txt.match(/[A-Za-z]/g) || []).length;
    if (letters < txt.length * 0.55) continue;
    if (!seen.has(txt)) {
      seen.add(txt);
      out.push(txt);
    }
  }
  return out;
}

function stripTags_(s) {
  return String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function parseBaseUrl_(url) {
  const m = String(url || "").match(/^(https?:\/\/[^\/]+)(\/.*\/)?/i);
  const origin = m ? m[1] : "";
  const dir = (m && m[2]) ? (m[1] + m[2]) : (origin + "/");
  return { origin: origin, dir: dir };
}

function resolveUrl_(rawVal, baseInfo) {
  const v = String(rawVal || "").trim();
  if (!v || /^(https?:|mailto:|javascript:|data:|#)/i.test(v)) return v;
  if (v.startsWith("//")) return "https:" + v;
  if (v.startsWith("/")) return baseInfo.origin + v;
  let baseDir = baseInfo.dir;
  let rel = v;
  while (rel.startsWith("../")) {
    rel = rel.slice(3);
    baseDir = baseDir.replace(/[^\/]+\/$/, "");
  }
  if (rel.startsWith("./")) rel = rel.slice(2);
  return baseDir + rel;
}

function normalizeLemma_(w) {
  if (w.length <= 4) return w;
  if (w.endsWith("ies") && w.length > 5) return w.slice(0, -3) + "y";
  if (w.endsWith("ing") && w.length > 6) return w.slice(0, -3);
  if (w.endsWith("ed") && w.length > 5) return w.slice(0, -2);
  if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us") && !w.endsWith("is") && w.length > 4) {
    return w.slice(0, -1);
  }
  return w;
}

function classifyLevel_(word, freq) {
  const w = word.toLowerCase();
  if (VENDOR_TERMS.has(w)) return "原廠專有";
  if (w.length <= 6 && freq >= 3) return "基礎";
  if (w.length >= 10 || /(tion|sion|ment|ance|ence|ity|ous|ive|ly)$/.test(w)) {
    return w.length >= 9 ? "進階" : "中級";
  }
  return "中級";
}
