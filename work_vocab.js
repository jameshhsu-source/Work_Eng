/**
 * 工作英文單字庫載入引擎 (Workplace Vendor English Vocabulary Loader)
 * 架構對齊三代經課之 BibleVocabManager：
 * 支援直接讀取 Google Sheet（一般分享連結或發佈為 CSV 連結皆可），
 * 並內建四級初始專業單字庫作為免設定預設資料與離線備援。
 *
 * 試算表欄位建議順序：
 * 單字 | 詞性 | 中文解釋 | 難易度 | 英文例句 | 中文對照 | 文件出處 | 文件代碼
 * （若日後在 Google Sheet 批次新增單字時「英文例句／中文對照／文件出處」留白，前端會自動從目前載入的廠商文件中配對真實段落）
 */
class WorkVocabManager {
    // =========================================================================
    // 【唯一設定處】日後建好「工作英文單字庫」Google Sheet 後，貼上分享網址即可即時同步
    // 提醒：Google Sheet 右上角「共用」請設為「知道連結的人均可檢視」
    // 若維持空白，系統會自動使用下方內建的四級廠商文件初始單字庫。
    // =========================================================================
    static SHEET_URL = "";

    static CACHE_TTL_MS = 5 * 60 * 1000;
    static _vocab = null;
    static _sourceType = "builtin";
    static _fetchPromise = null;

    // 四個難易度等級定義與介面顯示名稱（保留與 bible_english.html 一致的四色膠囊體系）
    static LEVELS = [
        { key: "基礎", label: "基礎", shortLabel: "基礎" },
        { key: "中級", label: "中級", shortLabel: "中級" },
        { key: "進階", label: "進階", shortLabel: "進階" },
        { key: "原廠專有", label: "原廠專有", shortLabel: "專有" }
    ];

    // 內建初始單字庫（格式：[單字, 詞性, 中文解釋, 難易度, 英文例句, 中文對照, 文件出處, 文件代碼]）
    static DEFAULT_RAW_ROWS = [
        // 基礎 (Basic)
        ["access", "verb / noun", "存取；進入權限", "基礎", "To access Oracle Applications, enter your username and password in the sign-on window to authenticate your session.", "若要存取 Oracle 應用程式，請在登入視窗中輸入您的使用者名稱與密碼，以驗證您的連線工作階段。", "Oracle OAUG 1:1", "oracle_oaug"],
        ["session", "noun", "工作階段；連線期間", "基礎", "To access Oracle Applications, enter your username and password in the sign-on window to authenticate your session.", "若要存取 Oracle 應用程式，請在登入視窗中輸入您的使用者名稱與密碼，以驗證您的連線工作階段。", "Oracle OAUG 1:1", "oracle_oaug"],
        ["form", "noun", "表單；畫面", "基礎", "Use the Navigator window to open forms, organize favorite functions, or switch to another responsibility without signing off.", "使用導覽器（Navigator）視窗可開啟表單、整理常用功能，或在不登出的情況下切換至另一個職責。", "Oracle OAUG 1:4", "oracle_oaug"],
        ["record", "noun", "紀錄；資料筆數", "基礎", "You can retrieve existing records in a block by using either Find windows or Query-by-Example mode.", "您可以透過「尋找（Find）」視窗或「依範例查詢（Query-by-Example）」模式，在資料區塊中檢索既有紀錄。", "Oracle OAUG 2:1", "oracle_oaug"],
        ["field", "noun", "欄位", "基礎", "Before executing a query-by-example, enter search criteria and wildcard characters in any queryable field to narrow the results.", "在執行依範例查詢之前，可於任何可查詢欄位輸入搜尋條件與萬用字元，以縮小查詢結果範圍。", "Oracle OAUG 2:2", "oracle_oaug"],
        ["submit", "verb", "提交；送出", "基礎", "In the Submit Request window, specify the program parameters, print options, and execution schedule before submitting the job.", "在「提交請求」視窗中，請於送出作業前指定程式參數、列印選項以及執行排程。", "Oracle OAUG 4:2", "oracle_oaug"],
        ["schedule", "noun / verb", "排程；時間表", "基礎", "In the Submit Request window, specify the program parameters, print options, and execution schedule before submitting the job.", "在「提交請求」視窗中，請於送出作業前指定程式參數、列印選項以及執行排程。", "Oracle OAUG 4:2", "oracle_oaug"],
        ["status", "noun", "狀態", "基礎", "Use the Requests window to monitor the execution phase and status, view formatted output, or inspect diagnostic log files.", "使用「請求（Requests）」視窗可監控執行階段與狀態、檢視格式化報表輸出，或檢查診斷日誌檔。", "Oracle OAUG 4:4", "oracle_oaug"],
        ["output", "noun", "輸出結果；報表產出", "基礎", "Use the Requests window to monitor the execution phase and status, view formatted output, or inspect diagnostic log files.", "使用「請求（Requests）」視窗可監控執行階段與狀態、檢視格式化報表輸出，或檢查診斷日誌檔。", "Oracle OAUG 4:4", "oracle_oaug"],
        ["module", "noun", "模組", "基礎", "Each segment is validated against a value set to enforce data integrity and consistent formatting across modules.", "每個區段皆會對照「值集（Value Set）」進行驗證，以強制執行資料完整性與跨模組的一致格式。", "Oracle OAUG 3:4", "oracle_oaug"],

        // 中級 (Intermediate)
        ["authenticate", "verb", "驗證身分；認證", "中級", "To access Oracle Applications, enter your username and password in the sign-on window to authenticate your session.", "若要存取 Oracle 應用程式，請在登入視窗中輸入您的使用者名稱與密碼，以驗證您的連線工作階段。", "Oracle OAUG 1:1", "oracle_oaug"],
        ["navigate", "verb", "導覽；切換畫面", "中級", "If your account is assigned multiple responsibilities, select the appropriate responsibility from the list of values before navigating to a form.", "若您的帳號被指派多個職責，請在導覽至表單前，先從值清單（LOV）中選取適當的職責。", "Oracle OAUG 1:3", "oracle_oaug"],
        ["retrieve", "verb", "檢索；擷取（資料）", "中級", "You can retrieve existing records in a block by using either Find windows or Query-by-Example mode.", "您可以透過「尋找（Find）」視窗或「依範例查詢（Query-by-Example）」模式，在資料區塊中檢索既有紀錄。", "Oracle OAUG 2:1", "oracle_oaug"],
        ["query", "noun / verb", "查詢", "中級", "Before executing a query-by-example, enter search criteria and wildcard characters in any queryable field to narrow the results.", "在執行依範例查詢之前，可於任何可查詢欄位輸入搜尋條件與萬用字元，以縮小查詢結果範圍。", "Oracle OAUG 2:2", "oracle_oaug"],
        ["criteria", "noun", "條件；準則", "中級", "Before executing a query-by-example, enter search criteria and wildcard characters in any queryable field to narrow the results.", "在執行依範例查詢之前，可於任何可查詢欄位輸入搜尋條件與萬用字元，以縮小查詢結果範圍。", "Oracle OAUG 2:2", "oracle_oaug"],
        ["mandatory", "adjective", "必填的；強制性的", "中級", "Mandatory fields are highlighted in yellow; you must populate all required values or select from a list of values before saving.", "必填欄位會以黃色標示；儲存前您必須填入所有必要數值，或從值清單（List of Values）中選取。", "Oracle OAUG 2:3", "oracle_oaug"],
        ["populate", "verb", "填入（資料）；寫入欄位", "中級", "Mandatory fields are highlighted in yellow; you must populate all required values or select from a list of values before saving.", "必填欄位會以黃色標示；儲存前您必須填入所有必要數值，或從值清單（List of Values）中選取。", "Oracle OAUG 2:3", "oracle_oaug"],
        ["validate", "verb", "檢核；驗證有效性", "中級", "When you commit your changes, Oracle Applications validates each record and writes the transaction to the database.", "當您提交（Commit）變更時，Oracle 應用程式會驗證每一筆紀錄，並將該筆交易寫入資料庫。", "Oracle OAUG 2:4", "oracle_oaug"],
        ["customize", "verb", "客製化；自訂", "中級", "A flexfield is a flexible data field made up of segments that your organization can customize without programming.", "「彈性欄位（Flexfield）」是由多個區段（Segments）組成的彈性資料欄位，企業無須撰寫程式即可自行客製化。", "Oracle OAUG 3:1", "oracle_oaug"],
        ["parameter", "noun", "參數", "中級", "In the Submit Request window, specify the program parameters, print options, and execution schedule before submitting the job.", "在「提交請求」視窗中，請於送出作業前指定程式參數、列印選項以及執行排程。", "Oracle OAUG 4:2", "oracle_oaug"],
        ["queue", "noun", "佇列；排隊等候區", "中級", "When submitted, the concurrent manager assigns a unique request ID and places the job in a queue for processing.", "送出後，並行管理員（Concurrent Manager）會指派唯一的請求識別碼（Request ID），並將作業放入佇列等候處理。", "Oracle OAUG 4:3", "oracle_oaug"],
        ["monitor", "verb", "監控；追蹤", "中級", "Use the Requests window to monitor the execution phase and status, view formatted output, or inspect diagnostic log files.", "使用「請求（Requests）」視窗可監控執行階段與狀態、檢視格式化報表輸出，或檢查診斷日誌檔。", "Oracle OAUG 4:4", "oracle_oaug"],
        ["deploy", "verb", "部署", "中級", "Define infrastructure as code so you can provision consistent environments and deploy small, reversible changes.", "將基礎設施定義為程式碼（IaC），以便佈建一致的環境，並部署小規模且可逆的變更。", "AWS Well-Architected 1:1", "aws_wa"],

        // 進階 (Advanced)
        ["wildcard", "noun", "萬用字元（如 % 或 _）", "進階", "Before executing a query-by-example, enter search criteria and wildcard characters in any queryable field to narrow the results.", "在執行依範例查詢之前，可於任何可查詢欄位輸入搜尋條件與萬用字元，以縮小查詢結果範圍。", "Oracle OAUG 2:2", "oracle_oaug"],
        ["commit", "verb / noun", "提交（資料庫交易確認）", "進階", "When you commit your changes, Oracle Applications validates each record and writes the transaction to the database.", "當您提交（Commit）變更時，Oracle 應用程式會驗證每一筆紀錄，並將該筆交易寫入資料庫。", "Oracle OAUG 2:4", "oracle_oaug"],
        ["transaction", "noun", "交易；異動作業", "進階", "A transaction is an atomic logical unit of work comprising one or more SQL statements executed by a user session.", "交易（Transaction）是一個不可分割的邏輯工作單元，由使用者連線執行的一或多條 SQL 敘述組成。", "Oracle DB Concepts 2:1", "oracle_db"],
        ["entity", "noun", "實體；商業主體", "進階", "Key flexfields uniquely identify business entities such as general ledger accounts, part numbers, and fixed assets.", "關鍵彈性欄位（Key Flexfields）用於唯一識別商業實體，例如總帳會計科目、料號以及固定資產。", "Oracle OAUG 3:2", "oracle_oaug"],
        ["ledger", "noun", "總帳；分類帳", "進階", "Key flexfields uniquely identify business entities such as general ledger accounts, part numbers, and fixed assets.", "關鍵彈性欄位（Key Flexfields）用於唯一識別商業實體，例如總帳會計科目、料號以及固定資產。", "Oracle OAUG 3:2", "oracle_oaug"],
        ["integrity", "noun", "（資料）完整性；一致性", "進階", "Each segment is validated against a value set to enforce data integrity and consistent formatting across modules.", "每個區段皆會對照「值集（Value Set）」進行驗證，以強制執行資料完整性與跨模組的一致格式。", "Oracle OAUG 3:4", "oracle_oaug"],
        ["simultaneously", "adverb", "同時地；同步並行地", "進階", "A concurrent program is a batch task or report that runs simultaneously in the background while you continue working online.", "「並行程式（Concurrent Program）」是在背景同時執行的批次作業或報表，讓您在執行期間仍可繼續線上操作。", "Oracle OAUG 4:1", "oracle_oaug"],
        ["diagnostic", "adjective", "診斷的；除錯分析的", "進階", "Use the Requests window to monitor the execution phase and status, view formatted output, or inspect diagnostic log files.", "使用「請求（Requests）」視窗可監控執行階段與狀態、檢視格式化報表輸出，或檢查診斷日誌檔。", "Oracle OAUG 4:4", "oracle_oaug"],
        ["asynchronously", "adverb", "非同步地", "進階", "Background processes asynchronously flush modified buffers to disk and maintain recovery logs to ensure durability.", "背景行程會以非同步方式將已修改的緩衝區寫入磁碟，並維護復原日誌以確保資料持久性（Durability）。", "Oracle DB Concepts 1:3", "oracle_db"],
        ["durability", "noun", "持久性（ACID 特性之一）", "進階", "Background processes asynchronously flush modified buffers to disk and maintain recovery logs to ensure durability.", "背景行程會以非同步方式將已修改的緩衝區寫入磁碟，並維護復原日誌以確保資料持久性（Durability）。", "Oracle DB Concepts 1:3", "oracle_db"],
        ["snapshot", "noun", "快照；時間點資料視圖", "進階", "Multi-version read consistency ensures that queries see a consistent snapshot of committed data without blocking writers.", "多版本讀取一致性確保查詢能看見已提交資料的一致快照（Snapshot），且不會阻擋寫入作業。", "Oracle DB Concepts 2:2", "oracle_db"],
        ["rollback", "noun / verb", "回滾；撤銷未提交交易", "進階", "If a failure interrupts execution, Oracle performs automatic rollback using undo segments to restore data integrity.", "若異常故障中斷了執行，Oracle 會使用復原區段（Undo Segments）執行自動回滾（Rollback），以恢復資料完整性。", "Oracle DB Concepts 2:3", "oracle_db"],
        ["provision", "verb", "佈建；配置（系統資源）", "進階", "Define infrastructure as code so you can provision consistent environments and deploy small, reversible changes.", "將基礎設施定義為程式碼（IaC），以便佈建一致的環境，並部署小規模且可逆的變更。", "AWS Well-Architected 1:1", "aws_wa"],
        ["privilege", "noun", "權限；特權", "進階", "Enforce least privilege access policies and audit API activity continuously to safeguard cloud resources.", "強制執行最小權限（Least Privilege）存取原則，並持續稽核 API 活動以保護雲端資源安全。", "AWS Well-Architected 1:3", "aws_wa"],
        ["audit", "verb / noun", "稽核；審計追蹤", "進階", "Enforce least privilege access policies and audit API activity continuously to safeguard cloud resources.", "強制執行最小權限（Least Privilege）存取原則，並持續稽核 API 活動以保護雲端資源安全。", "AWS Well-Architected 1:3", "aws_wa"],

        // 原廠專有 (Vendor-Specific)
        ["responsibility", "noun", "職責（Oracle EBS 權限與選單角色單位）", "原廠專有", "A responsibility determines the data, forms, menus, and concurrent programs you can access according to your job role.", "「職責（Responsibility）」會依據您的工作角色，決定您可以存取的資料、表單、選單以及並行程式。", "Oracle OAUG 1:2", "oracle_oaug"],
        ["navigator", "noun", "導覽器（Oracle EBS 主功能選單視窗）", "原廠專有", "Use the Navigator window to open forms, organize favorite functions, or switch to another responsibility without signing off.", "使用導覽器（Navigator）視窗可開啟表單、整理常用功能，或在不登出的情況下切換至另一個職責。", "Oracle OAUG 1:4", "oracle_oaug"],
        ["block", "noun", "資料區塊（Oracle Forms 對應資料表之畫面區塊；或 DB 資料塊）", "原廠專有", "You can retrieve existing records in a block by using either Find windows or Query-by-Example mode.", "您可以透過「尋找（Find）」視窗或「依範例查詢（Query-by-Example）」模式，在資料區塊中檢索既有紀錄。", "Oracle OAUG 2:1", "oracle_oaug"],
        ["flexfield", "noun", "彈性欄位（Oracle EBS 免寫程式之可客製化區段欄位）", "原廠專有", "A flexfield is a flexible data field made up of segments that your organization can customize without programming.", "「彈性欄位（Flexfield）」是由多個區段（Segments）組成的彈性資料欄位，企業無須撰寫程式即可自行客製化。", "Oracle OAUG 3:1", "oracle_oaug"],
        ["segment", "noun", "區段（Oracle 彈性欄位子欄位，或 DB 儲存區段）", "原廠專有", "Each segment is validated against a value set to enforce data integrity and consistent formatting across modules.", "每個區段皆會對照「值集（Value Set）」進行驗證，以強制執行資料完整性與跨模組的一致格式。", "Oracle OAUG 3:4", "oracle_oaug"],
        ["concurrent", "adjective", "並行的（Oracle EBS 背景批次作業處理機制）", "原廠專有", "A concurrent program is a batch task or report that runs simultaneously in the background while you continue working online.", "「並行程式（Concurrent Program）」是在背景同時執行的批次作業或報表，讓您在執行期間仍可繼續線上操作。", "Oracle OAUG 4:1", "oracle_oaug"],
        ["instance", "noun", "執行個體（Oracle SGA 記憶體加背景行程，或雲端虛擬主機）", "原廠專有", "An Oracle database system consists of a database storage structure and at least one database instance.", "Oracle 資料庫系統由底層的資料庫儲存結構，以及至少一個資料庫執行個體（Instance）所組成。", "Oracle DB Concepts 1:1", "oracle_db"],
        ["redo", "noun", "重做日誌（Oracle 記錄資料變更以供崩潰復原之機制）", "原廠專有", "The System Global Area is a shared memory region that caches data blocks, redo information, and parsed SQL statements.", "系統全域區（SGA）是一塊共用記憶體區域，用於快取資料區塊、重做（Redo）資訊與已剖析的 SQL 敘述。", "Oracle DB Concepts 1:2", "oracle_db"],
        ["undo", "noun", "復原資料（Oracle 用於回滾交易與維持讀取一致性之紀錄）", "原廠專有", "If a failure interrupts execution, Oracle performs automatic rollback using undo segments to restore data integrity.", "若異常故障中斷了執行，Oracle 會使用復原區段（Undo Segments）執行自動回滾（Rollback），以恢復資料完整性。", "Oracle DB Concepts 2:3", "oracle_db"],
        ["workload", "noun", "工作負載（AWS Well-Architected 指一組創造商業價值的資源與程式碼）", "原廠專有", "Design workloads to recover automatically from service disruptions and scale horizontally to meet fluctuating demand.", "設計具備從服務中斷自動復原能力的工作負載，並能水平擴展以因應波動的流量需求。", "AWS Well-Architected 1:2", "aws_wa"]
    ];

    static hasSheetUrl() {
        return Boolean((this.SHEET_URL || "").trim());
    }

    static getSourceType() {
        return this._sourceType;
    }

    static normalizeLevel(rawLevel) {
        const s = String(rawLevel || "").trim().toUpperCase();
        if (!s) return "中級";
        if (/原廠|專有|術語|架構|VENDOR|SPEC|PROPRIETARY/.test(s)) return "原廠專有";
        if (/基礎|初級|簡易|入門|A1|A2|BASIC|L1/.test(s)) return "基礎";
        if (/進階|高級|優級|C1|C2|ADV|L3/.test(s)) return "進階";
        if (/中級|中高級|B1|B2|INTER|L2/.test(s)) return "中級";
        return "中級";
    }

    static resolveFetchConfig(rawUrl) {
        const url = (rawUrl || "").trim();
        if (!url) return null;

        if (/output=csv|format=csv/i.test(url)) {
            return { type: "csv", url };
        }

        const idMatch = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
        if (idMatch) {
            const sheetId = idMatch[1];
            const gidMatch = url.match(/[#&?]gid=(\d+)/);
            const gidParam = gidMatch ? `&gid=${gidMatch[1]}` : "";
            return {
                type: "csv",
                url: `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv${gidParam}`
            };
        }

        return { type: "csv", url };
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

    static normalizeRows(rows) {
        if (!rows || rows.length === 0) return [];

        let headerIdx = -1;
        let colMap = { word: 0, pos: 1, meaning: 2, level: 3, exampleEn: 4, exampleZh: 5, ref: 6, docId: 7 };

        const firstRow = rows[0].map(c => String(c || "").replace(/\s+/g, "").toLowerCase());
        const looksLikeHeader = firstRow.some(c =>
            /單字|word|詞性|pos|中文|解釋|meaning|難易|等級|level|例句|example|出處|ref|文件|doc/.test(c)
        );

        if (looksLikeHeader) {
            headerIdx = 0;
            colMap = { word: -1, pos: -1, meaning: -1, level: -1, exampleEn: -1, exampleZh: -1, ref: -1, docId: -1 };
            firstRow.forEach((h, idx) => {
                if ((/單字|英文單字|^word$/.test(h)) && colMap.word === -1) colMap.word = idx;
                else if ((/詞性|^pos$|partofspeech/.test(h)) && colMap.pos === -1) colMap.pos = idx;
                else if ((/中文解釋|解釋|詞義|意思|^meaning$/.test(h)) && colMap.meaning === -1) colMap.meaning = idx;
                else if ((/難易度|難度|等級|級別|分類|^level$/.test(h)) && colMap.level === -1) colMap.level = idx;
                else if ((/英文例句|例句|^example$|example_en/.test(h)) && colMap.exampleEn === -1) colMap.exampleEn = idx;
                else if ((/中文對照|中文例句|譯文|example_zh/.test(h)) && colMap.exampleZh === -1) colMap.exampleZh = idx;
                else if ((/文件出處|出處|來源|章節|ref/.test(h)) && colMap.ref === -1) colMap.ref = idx;
                else if ((/文件代碼|廠商代碼|docid|doc_id|source_id/.test(h)) && colMap.docId === -1) colMap.docId = idx;
            });
            if (colMap.word === -1) colMap.word = 0;
            if (colMap.meaning === -1) colMap.meaning = 2;
        }

        const dedupMap = new Map();

        for (let i = headerIdx + 1; i < rows.length; i++) {
            const r = rows[i];
            if (!r || r.every(c => !String(c || "").trim())) continue;

            const word = colMap.word >= 0 ? String(r[colMap.word] || "").trim() : "";
            const meaning = colMap.meaning >= 0 ? String(r[colMap.meaning] || "").trim() : "";
            if (!word || !meaning) continue;

            const pos = colMap.pos >= 0 ? String(r[colMap.pos] || "").trim() : "";
            const rawLevel = colMap.level >= 0 ? String(r[colMap.level] || "").trim() : "";
            const level = this.normalizeLevel(rawLevel);
            const exampleEn = colMap.exampleEn >= 0 ? String(r[colMap.exampleEn] || "").trim() : "";
            const exampleZh = colMap.exampleZh >= 0 ? String(r[colMap.exampleZh] || "").trim() : "";
            const ref = colMap.ref >= 0 ? String(r[colMap.ref] || "").trim() : "";
            const docId = colMap.docId >= 0 ? String(r[colMap.docId] || "").trim() : "";

            const key = word.toLowerCase();
            if (dedupMap.has(key)) {
                const prev = dedupMap.get(key);
                prev.meaning = meaning || prev.meaning;
                prev.pos = pos || prev.pos;
                if (rawLevel) prev.level = level;
                if (exampleEn) prev.exampleEn = exampleEn;
                if (exampleZh) prev.exampleZh = exampleZh;
                if (ref) prev.ref = ref;
                if (docId) prev.docId = docId;
            } else {
                dedupMap.set(key, {
                    word,
                    key,
                    pos,
                    meaning,
                    level,
                    exampleEn,
                    exampleZh,
                    ref,
                    docId
                });
            }
        }

        return Array.from(dedupMap.values());
    }

    static getBuiltinVocab() {
        return this.normalizeRows(this.DEFAULT_RAW_ROWS);
    }

    static async loadVocab(forceRefresh = false) {
        if (!forceRefresh && this._vocab) {
            return this._vocab;
        }

        if (!this.hasSheetUrl()) {
            this._vocab = this.getBuiltinVocab();
            this._sourceType = "builtin";
            return this._vocab;
        }

        const cacheKey = `work_vocab_cache_v1_${this.SHEET_URL}`;
        if (!forceRefresh) {
            try {
                const cachedRaw = sessionStorage.getItem(cacheKey);
                if (cachedRaw) {
                    const parsedCache = JSON.parse(cachedRaw);
                    if (Date.now() - parsedCache.ts < this.CACHE_TTL_MS && Array.isArray(parsedCache.items) && parsedCache.items.length > 0) {
                        this._vocab = parsedCache.items;
                        this._sourceType = "sheet";
                        return this._vocab;
                    }
                }
            } catch (_) {}
        }

        if (this._fetchPromise) return this._fetchPromise;

        const cfg = this.resolveFetchConfig(this.SHEET_URL);
        if (!cfg) {
            this._vocab = this.getBuiltinVocab();
            this._sourceType = "builtin";
            return this._vocab;
        }

        this._fetchPromise = (async () => {
            try {
                const res = await fetch(cfg.url, { cache: "no-store" });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const text = await res.text();
                const rows = this.parseCSV(text);
                const items = this.normalizeRows(rows);
                if (items.length === 0) throw new Error("試算表無有效單字資料");
                this._vocab = items;
                this._sourceType = "sheet";
                try {
                    sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), items }));
                } catch (_) {}
                return items;
            } catch (err) {
                console.warn("[WorkVocab] 讀取 Google Sheet 失敗，改用內建單字庫：", err);
                this._vocab = this.getBuiltinVocab();
                this._sourceType = "builtin";
                return this._vocab;
            } finally {
                this._fetchPromise = null;
            }
        })();

        return this._fetchPromise;
    }
}
