/**
 * 工作英文單字庫載入引擎 (100% 純 Google Sheet 遠端載入版，零預存內建單字)
 */
class WorkVocabManager {
    static SHEET_URL = "https://docs.google.com/spreadsheets/d/1I6QJKCY_cZXfHY62W7fBO9pJ_5RYXiCxe5iD8S6Jeyc/edit?usp=sharing";
    static SHEET_TAB_NAME = "單字庫";

    static _lastError = "";

    static LEVELS = [
        { key: "基礎", label: "基礎", shortLabel: "基礎" },
        { key: "中級", label: "中級", shortLabel: "中級" },
        { key: "進階", label: "進階", shortLabel: "進階" },
        { key: "原廠專有", label: "原廠專有", shortLabel: "專有" }
    ];

    static extractSheetId(rawUrl) {
        const m = String(rawUrl || "").match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
        return m ? m[1] : "";
    }

    static buildCsvUrl() {
        const sheetId = this.extractSheetId(this.SHEET_URL);
        if (!sheetId) return "";
        return `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(this.SHEET_TAB_NAME)}`;
    }

    static normalizeLevel(rawLevel) {
        const s = String(rawLevel || "").trim().toUpperCase();
        if (!s) return "中級";
        if (/原廠|專有|術語|VENDOR|SPEC/.test(s)) return "原廠專有";
        if (/基礎|初級|入門|BASIC|L1/.test(s)) return "基礎";
        if (/進階|高級|ADV|L3/.test(s)) return "進階";
        return "中級";
    }

    static async loadVocab() {
        this._lastError = "";
        const csvUrl = this.buildCsvUrl();
        if (!csvUrl) {
            this._lastError = "尚未設定 Google Sheet 網址";
            return [];
        }

        try {
            const res = await fetch(csvUrl, { cache: "no-store" });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const text = await res.text();
            const rows = WorkDocsManager.parseCSV(text);
            if (rows.length < 2) return [];

            const firstRow = rows[0].map(c => String(c || "").replace(/\s+/g, "").toLowerCase());
            if (firstRow.includes("doc_id") && firstRow.includes("url")) {
                this._lastError = "找不到「單字庫」分頁（請先在 Google Sheet 執行 Apps Script 初始化）";
                return [];
            }

            let colMap = { word: 0, pos: 1, meaning: 2, level: 3, exampleEn: 4, ref: 5, docId: 6 };
            const looksLikeHeader = firstRow.some(c => /單字|word|中文|解釋|meaning|難易|level/.test(c));
            let startIdx = 0;

            if (looksLikeHeader) {
                startIdx = 1;
                colMap = { word: -1, pos: -1, meaning: -1, level: -1, exampleEn: -1, ref: -1, docId: -1 };
                firstRow.forEach((h, idx) => {
                    if ((/單字|^word$/.test(h)) && colMap.word === -1) colMap.word = idx;
                    else if ((/詞性|^pos$/.test(h)) && colMap.pos === -1) colMap.pos = idx;
                    else if ((/中文解釋|解釋|意思|^meaning$/.test(h)) && colMap.meaning === -1) colMap.meaning = idx;
                    else if ((/難易度|難度|等級|^level$/.test(h)) && colMap.level === -1) colMap.level = idx;
                    else if ((/英文例句|例句|^example/.test(h)) && colMap.exampleEn === -1) colMap.exampleEn = idx;
                    else if ((/文件出處|出處|^ref/.test(h)) && colMap.ref === -1) colMap.ref = idx;
                    else if ((/文件代碼|doc_id|docid/.test(h)) && colMap.docId === -1) colMap.docId = idx;
                });
                if (colMap.word === -1) colMap.word = 0;
                if (colMap.meaning === -1) colMap.meaning = 2;
            }

            const dedup = new Map();
            for (let i = startIdx; i < rows.length; i++) {
                const r = rows[i];
                if (!r || r.every(c => !String(c || "").trim())) continue;
                const word = colMap.word >= 0 ? String(r[colMap.word] || "").trim() : "";
                const meaning = colMap.meaning >= 0 ? String(r[colMap.meaning] || "").trim() : "";
                if (!word || !meaning) continue;

                const pos = colMap.pos >= 0 ? String(r[colMap.pos] || "").trim() : "";
                const level = this.normalizeLevel(colMap.level >= 0 ? r[colMap.level] : "");
                const exampleEn = colMap.exampleEn >= 0 ? String(r[colMap.exampleEn] || "").trim() : "";
                const ref = colMap.ref >= 0 ? String(r[colMap.ref] || "").trim() : "";
                const docId = colMap.docId >= 0 ? String(r[colMap.docId] || "").trim() : "";

                const key = word.toLowerCase();
                dedup.set(key, { word, key, pos, meaning, level, exampleEn, ref, docId });
            }
            return Array.from(dedup.values());
        } catch (err) {
            console.error("[WorkVocabManager] 讀取 Google Sheet 單字庫失敗：", err);
            this._lastError = "無法讀取 Google Sheet「單字庫」分頁";
            return [];
        }
    }

    static getLastError() {
        return this._lastError;
    }
}
