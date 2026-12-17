/**
 * 工作英文廠商官方文件資料庫 (100% 純 Google Sheet 遠端載入 · 原網頁整篇排版模式)
 * 自動讀取「文件段落」分頁，將同份文件的所有 HTML 區塊無縫拼回完整連續網頁，並保留章節標題目錄供快速跳轉。
 */
class WorkDocsManager {
    static SHEET_URL = "https://docs.google.com/spreadsheets/d/1I6QJKCY_cZXfHY62W7fBO9pJ_5RYXiCxe5iD8S6Jeyc/edit?usp=sharing";
    static SHEET_TAB_NAME = "文件段落";

    static DOCS = {};
    static _loaded = false;
    static _lastError = "";

    static VENDOR_TINTS = {
        "oracle": "#fdf2f0",
        "aws": "#fdfaf0",
        "microsoft": "#eef4ff",
        "azure": "#eef4ff",
        "google": "#eef8f1",
        "sap": "#f4effc"
    };

    static extractSheetId(rawUrl) {
        const m = String(rawUrl || "").match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
        return m ? m[1] : "";
    }

    static buildCsvUrl() {
        const sheetId = this.extractSheetId(this.SHEET_URL);
        if (!sheetId) return "";
        return `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(this.SHEET_TAB_NAME)}`;
    }

    static parseCSV(csvText) {
        const rows = [];
        let row = [];
        let field = "";
        let inQuotes = false;
        const text = String(csvText || "").replace(/^\uFEFF/, "");

        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            const next = text[i + 1];
            if (inQuotes) {
                if (ch === '"' && next === '"') {
                    field += '"';
                    i++;
                } else if (ch === '"') {
                    inQuotes = false;
                } else {
                    field += ch;
                }
            } else {
                if (ch === '"') {
                    inQuotes = true;
                } else if (ch === ',') {
                    row.push(field.trim());
                    field = "";
                } else if (ch === '\r' && next === '\n') {
                    row.push(field.trim());
                    rows.push(row);
                    row = [];
                    field = "";
                    i++;
                } else if (ch === '\n' || ch === '\r') {
                    row.push(field.trim());
                    rows.push(row);
                    row = [];
                    field = "";
                } else {
                    field += ch;
                }
            }
        }
        if (field.length > 0 || row.length > 0) {
            row.push(field.trim());
            rows.push(row);
        }
        return rows;
    }

    static escapeHtml(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    static async loadDocs() {
        this.DOCS = {};
        this._lastError = "";
        const csvUrl = this.buildCsvUrl();
        if (!csvUrl) {
            this._lastError = "尚未設定有效的 Google Sheet 網址";
            return this.DOCS;
        }

        try {
            const res = await fetch(csvUrl, { cache: "no-store" });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const text = await res.text();
            const rows = this.parseCSV(text);
            if (rows.length < 2) {
                this._lastError = "Google Sheet「文件段落」分頁目前是空的（請在試算表更新 Code.gs 並執行 syncDocsAndScanVocab）";
                return this.DOCS;
            }

            const hdr = rows[0].map(h => String(h || "").trim().toLowerCase());
            const idxHtml = hdr.indexOf("html_chunk");
            const idxLegacyEn = hdr.indexOf("en_text");

            if (idxHtml === -1 && idxLegacyEn === -1) {
                this._lastError = "找不到「文件段落」分頁或缺少 html_chunk 欄位（請在 Google Sheet 更新 Code.gs 並執行同步）";
                return this.DOCS;
            }

            const col = (name, fallback) => {
                const idx = hdr.indexOf(name);
                return idx >= 0 ? idx : fallback;
            };
            const cDocId = col("doc_id", 0);
            const cVendor = col("vendor", 1);
            const cShort = col("short_name", 2);
            const cTitle = col("doc_title", 3);
            const cUrl = col("source_url", 4);
            const cSecNum = col("sec_num", 5);
            const cSecTitle = col("sec_title", 6);

            const docsMap = {};
            for (let i = 1; i < rows.length; i++) {
                const r = rows[i];
                const docId = String(r[cDocId] || "").trim();
                const rawChunk = idxHtml >= 0
                    ? String(r[idxHtml] || "").trim()
                    : (idxLegacyEn >= 0 && r[idxLegacyEn] ? `<p>${this.escapeHtml(r[idxLegacyEn])}</p>` : "");
                if (!docId || !rawChunk) continue;

                const vendor = String(r[cVendor] || "Vendor").trim();
                const shortName = String(r[cShort] || vendor).trim();
                const docTitle = String(r[cTitle] || shortName).trim();
                const sourceUrl = String(r[cUrl] || "").trim();
                const secNum = String(r[cSecNum] || "1").trim();
                const secTitle = String(r[cSecTitle] || `Section ${secNum}`).trim();

                if (!docsMap[docId]) {
                    docsMap[docId] = {
                        id: docId,
                        vendor,
                        shortName,
                        title: docTitle,
                        bgTint: this.VENDOR_TINTS[vendor.toLowerCase()] || "#eef4ff",
                        sourceUrl,
                        sectionsOrder: [],
                        sectionsMap: {}
                    };
                }
                const docObj = docsMap[docId];
                if (!docObj.sectionsMap[secNum]) {
                    docObj.sectionsMap[secNum] = {
                        secNum,
                        title: secTitle,
                        htmlParts: []
                    };
                    docObj.sectionsOrder.push(secNum);
                }
                docObj.sectionsMap[secNum].htmlParts.push(rawChunk);
            }

            // 將每個章節組裝成帶錨點 id 的區塊，合併為一整頁連續 HTML
            Object.values(docsMap).forEach(doc => {
                doc.toc = [];
                const fullParts = [];
                doc.sectionsOrder.forEach((secNum) => {
                    const sec = doc.sectionsMap[secNum];
                    const anchorId = `doc-sec-${secNum}`;
                    doc.toc.push({ secNum, anchorId, title: sec.title });
                    fullParts.push(`<section id="${anchorId}" class="doc-native-section" data-sec-num="${this.escapeHtml(secNum)}">${sec.htmlParts.join("")}</section>`);
                });
                doc.fullHtml = fullParts.join("\n");
            });

            this.DOCS = docsMap;
            this._loaded = true;
            if (Object.keys(this.DOCS).length === 0) {
                this._lastError = "Google Sheet「文件段落」分頁內尚無任何網頁內容資料。";
            }
            return this.DOCS;
        } catch (err) {
            console.error("[WorkDocsManager] 讀取 Google Sheet 失敗：", err);
            this._lastError = "無法連線讀取 Google Sheet（請確認使用 http://localhost:8000 或 GitHub Pages 開啟，且試算表設為「知道連結的人均可檢視」）。";
            return this.DOCS;
        }
    }

    static getDocList() {
        return Object.values(this.DOCS);
    }

    static getDoc(docId) {
        const keys = Object.keys(this.DOCS);
        if (keys.length === 0) return null;
        return this.DOCS[docId] || this.DOCS[keys[0]];
    }

    static getLastError() {
        return this._lastError;
    }
}
