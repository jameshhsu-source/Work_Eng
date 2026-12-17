/**
 * 工作英文廠商官方文件資料庫 (Workplace Vendor Documentation Repository)
 * 負責管理多份可切換的原廠英文官方文件（如 Oracle OAUG、Oracle DB Concepts、AWS Well-Architected 等），
 * 提供文件清單、廠商色系淡色背景、官方 PDF 連結與各章節逐段中英對照內容。
 */
class WorkDocsManager {
    static DOCS = {
        "oracle_oaug": {
            id: "oracle_oaug",
            vendor: "Oracle",
            shortName: "Oracle OAUG",
            title: "Oracle Applications User's Guide (Release 11)",
            bgTint: "#fdf2f0",
            sourceUrl: "https://docs.oracle.com/cd/A60725_05/pdf/oaug.pdf",
            footerNote: "英文原文節錄自 Oracle Applications User's Guide (oaug.pdf)；中文為實務技術對照翻譯。",
            sections: {
                "1": {
                    title: "Signing On & Choosing a Responsibility (登入與選擇職責)",
                    paragraphs: [
                        {
                            en: "To access Oracle Applications, enter your username and password in the sign-on window to authenticate your session.",
                            zh: "若要存取 Oracle 應用程式，請在登入視窗中輸入您的使用者名稱與密碼，以驗證您的連線工作階段。"
                        },
                        {
                            en: "A responsibility determines the data, forms, menus, and concurrent programs you can access according to your job role.",
                            zh: "「職責（Responsibility）」會依據您的工作角色，決定您可以存取的資料、表單、選單以及並行程式。"
                        },
                        {
                            en: "If your account is assigned multiple responsibilities, select the appropriate responsibility from the list of values before navigating to a form.",
                            zh: "若您的帳號被指派多個職責，請在導覽至表單前，先從值清單（LOV）中選取適當的職責。"
                        },
                        {
                            en: "Use the Navigator window to open forms, organize favorite functions, or switch to another responsibility without signing off.",
                            zh: "使用導覽器（Navigator）視窗可開啟表單、整理常用功能，或在不登出的情況下切換至另一個職責。"
                        }
                    ]
                },
                "2": {
                    title: "Querying & Entering Data in Forms (表單查詢與資料輸入)",
                    paragraphs: [
                        {
                            en: "You can retrieve existing records in a block by using either Find windows or Query-by-Example mode.",
                            zh: "您可以透過「尋找（Find）」視窗或「依範例查詢（Query-by-Example）」模式，在資料區塊中檢索既有紀錄。"
                        },
                        {
                            en: "Before executing a query-by-example, enter search criteria and wildcard characters in any queryable field to narrow the results.",
                            zh: "在執行依範例查詢之前，可於任何可查詢欄位輸入搜尋條件與萬用字元，以縮小查詢結果範圍。"
                        },
                        {
                            en: "Mandatory fields are highlighted in yellow; you must populate all required values or select from a list of values before saving.",
                            zh: "必填欄位會以黃色標示；儲存前您必須填入所有必要數值，或從值清單（List of Values）中選取。"
                        },
                        {
                            en: "When you commit your changes, Oracle Applications validates each record and writes the transaction to the database.",
                            zh: "當您提交（Commit）變更時，Oracle 應用程式會驗證每一筆紀錄，並將該筆交易寫入資料庫。"
                        }
                    ]
                },
                "3": {
                    title: "Working with Flexfields (彈性欄位設定與輸入)",
                    paragraphs: [
                        {
                            en: "A flexfield is a flexible data field made up of segments that your organization can customize without programming.",
                            zh: "「彈性欄位（Flexfield）」是由多個區段（Segments）組成的彈性資料欄位，企業無須撰寫程式即可自行客製化。"
                        },
                        {
                            en: "Key flexfields uniquely identify business entities such as general ledger accounts, part numbers, and fixed assets.",
                            zh: "關鍵彈性欄位（Key Flexfields）用於唯一識別商業實體，例如總帳會計科目、料號以及固定資產。"
                        },
                        {
                            en: "Descriptive flexfields capture additional context-sensitive information that is specific to your enterprise workflow.",
                            zh: "描述性彈性欄位（Descriptive Flexfields）用於擷取企業工作流程特有的額外情境相關資訊。"
                        },
                        {
                            en: "Each segment is validated against a value set to enforce data integrity and consistent formatting across modules.",
                            zh: "每個區段皆會對照「值集（Value Set）」進行驗證，以強制執行資料完整性與跨模組的一致格式。"
                        }
                    ]
                },
                "4": {
                    title: "Submitting & Monitoring Concurrent Requests (提交與監控並行請求)",
                    paragraphs: [
                        {
                            en: "A concurrent program is a batch task or report that runs simultaneously in the background while you continue working online.",
                            zh: "「並行程式（Concurrent Program）」是在背景同時執行的批次作業或報表，讓您在執行期間仍可繼續線上操作。"
                        },
                        {
                            en: "In the Submit Request window, specify the program parameters, print options, and execution schedule before submitting the job.",
                            zh: "在「提交請求」視窗中，請於送出作業前指定程式參數、列印選項以及執行排程。"
                        },
                        {
                            en: "When submitted, the concurrent manager assigns a unique request ID and places the job in a queue for processing.",
                            zh: "送出後，並行管理員（Concurrent Manager）會指派唯一的請求識別碼（Request ID），並將作業放入佇列等候處理。"
                        },
                        {
                            en: "Use the Requests window to monitor the execution phase and status, view formatted output, or inspect diagnostic log files.",
                            zh: "使用「請求（Requests）」視窗可監控執行階段與狀態、檢視格式化報表輸出，或檢查診斷日誌檔。"
                        }
                    ]
                }
            }
        },
        "oracle_db": {
            id: "oracle_db",
            vendor: "Oracle",
            shortName: "Oracle DB Concepts",
            title: "Oracle Database Concepts Guide",
            bgTint: "#eef4ff",
            sourceUrl: "https://docs.oracle.com/en/database/oracle/oracle-database/",
            footerNote: "英文原文節錄自 Oracle Database Concepts 官方架構指南；中文為資料庫管理實務對照。",
            sections: {
                "1": {
                    title: "Instance & Memory Architecture (執行個體與記憶體架構)",
                    paragraphs: [
                        {
                            en: "An Oracle database system consists of a database storage structure and at least one database instance.",
                            zh: "Oracle 資料庫系統由底層的資料庫儲存結構，以及至少一個資料庫執行個體（Instance）所組成。"
                        },
                        {
                            en: "The System Global Area is a shared memory region that caches data blocks, redo information, and parsed SQL statements.",
                            zh: "系統全域區（SGA）是一塊共用記憶體區域，用於快取資料區塊、重做（Redo）資訊與已剖析的 SQL 敘述。"
                        },
                        {
                            en: "Background processes asynchronously flush modified buffers to disk and maintain recovery logs to ensure durability.",
                            zh: "背景行程會以非同步方式將已修改的緩衝區寫入磁碟，並維護復原日誌以確保資料持久性（Durability）。"
                        }
                    ]
                },
                "2": {
                    title: "Transactions, Redo & Concurrency (交易一致性與並行控制)",
                    paragraphs: [
                        {
                            en: "A transaction is an atomic logical unit of work comprising one or more SQL statements executed by a user session.",
                            zh: "交易（Transaction）是一個不可分割的邏輯工作單元，由使用者連線執行的一或多條 SQL 敘述組成。"
                        },
                        {
                            en: "Multi-version read consistency ensures that queries see a consistent snapshot of committed data without blocking writers.",
                            zh: "多版本讀取一致性確保查詢能看見已提交資料的一致快照（Snapshot），且不會阻擋寫入作業。"
                        },
                        {
                            en: "If a failure interrupts execution, Oracle performs automatic rollback using undo segments to restore data integrity.",
                            zh: "若異常故障中斷了執行，Oracle 會使用復原區段（Undo Segments）執行自動回滾（Rollback），以恢復資料完整性。"
                        }
                    ]
                }
            }
        },
        "aws_wa": {
            id: "aws_wa",
            vendor: "AWS",
            shortName: "AWS Well-Architected",
            title: "AWS Well-Architected Framework Overview",
            bgTint: "#fdfaf0",
            sourceUrl: "https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html",
            footerNote: "英文原文節錄自 AWS Well-Architected Framework 官方白皮書；中文為雲端架構實務對照。",
            sections: {
                "1": {
                    title: "Operational Excellence & Reliability (營運卓越與可靠性)",
                    paragraphs: [
                        {
                            en: "Define infrastructure as code so you can provision consistent environments and deploy small, reversible changes.",
                            zh: "將基礎設施定義為程式碼（IaC），以便佈建一致的環境，並部署小規模且可逆的變更。"
                        },
                        {
                            en: "Design workloads to recover automatically from service disruptions and scale horizontally to meet fluctuating demand.",
                            zh: "設計具備從服務中斷自動復原能力的工作負載，並能水平擴展以因應波動的流量需求。"
                        },
                        {
                            en: "Enforce least privilege access policies and audit API activity continuously to safeguard cloud resources.",
                            zh: "強制執行最小權限（Least Privilege）存取原則，並持續稽核 API 活動以保護雲端資源安全。"
                        }
                    ]
                }
            }
        }
    };

    static getDocList() {
        return Object.values(this.DOCS);
    }

    static getDoc(docId) {
        return this.DOCS[docId] || this.DOCS["oracle_oaug"];
    }
}
