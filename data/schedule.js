/* ==========================================================================
   iPAS AI 應用規劃師 2027 備考進度規劃表 (2026/12/20 -> 2027/03初級 -> 2027/05中級)
   ========================================================================== */
window.IPAS_SCHEDULE = {
  overview: {
    startDate: "2026-12-20",
    primaryTarget: "2027年3月下旬（初級：L11 + L12，雙科平均 ≥ 70 且單科 ≥ 60）",
    interTarget: "2027年5月下旬（中級：L21 必考 + L22 數據分析 / L23 機器學習，各科皆須 ≥ 70）",
    dailyAdvice: "平日建議每日 60～90 分鐘（名詞記憶 20 分 + 刷題與 AI 錯題訂正 40～70 分）；週末安排 1～2 回限時模擬考與錯題本清零。"
  },
  weeks: [
    // ================= 階段一：初級 13 週完勝計畫 =================
    {
      week: 1, phase: 1, track: "ALL",
      dateRange: "2026/12/20 – 12/26",
      title: "初級啟航：AI 基礎概念與治理法規",
      focus: "L111 人工智慧概念（AI分類、歐盟AI法、數發部與金管會AI指引、人在迴圈）",
      tasks: [
        { id: "w01_1", text: "閱讀白話百科【AI基礎與治理法規】分類名詞並畫重點線（約 35 個）", action: { view: "glossary", category: "AI基礎與治理法規" } },
        { id: "w01_2", text: "完成 L11 模擬試題【L111 人工智慧概念】前 75 題練習並訂正錯題", action: { view: "mock", subject: "L11", topic: "L111" } },
        { id: "w01_3", text: "刷完 114年第4梯次 初級科目一（L11）官方考古題 50 題", action: { view: "official", subject: "L11", session: "114年第4梯次" } }
      ]
    },
    {
      week: 2, phase: 1, track: "ALL",
      dateRange: "2026/12/27 – 2027/01/02",
      title: "資料處理、特徵工程與隱私保護",
      focus: "L112 資料處理與分析概念（ETL、離群值、標準化、One-Hot、差分隱私、聯邦學習）",
      tasks: [
        { id: "w02_1", text: "閱讀白話百科【資料處理與大數據架構】L11 相關名詞並標記易混淆項", action: { view: "glossary", subject: "L11", category: "資料處理與大數據架構" } },
        { id: "w02_2", text: "完成 L11 模擬試題【L112 資料處理與分析概念】75 題", action: { view: "mock", subject: "L11", topic: "L112" } },
        { id: "w02_3", text: "刷完 115年第1次 初級科目一（L11）官方考古題 50 題", action: { view: "official", subject: "L11", session: "115年第1次" } }
      ]
    },
    {
      week: 3, phase: 1, track: "ALL",
      dateRange: "2027/01/03 – 01/09",
      title: "機器學習核心模型與評估指標",
      focus: "L113 機器學習概念（四大類學習、過擬合、正則化、混淆矩陣 Precision/Recall/F1/AUC）",
      tasks: [
        { id: "w03_1", text: "精讀白話百科【機器學習與深度學習】及【機率統計與指標評估】基礎詞條", action: { view: "glossary", subject: "L11" } },
        { id: "w03_2", text: "完成 L11 模擬試題【L113 機器學習概念】80 題", action: { view: "mock", subject: "L11", topic: "L113" } },
        { id: "w03_3", text: "刷完 115年第2次 初級科目一（L11）官方考古題 50 題", action: { view: "official", subject: "L11", session: "115年第2次" } }
      ]
    },
    {
      week: 4, phase: 1, track: "ALL",
      dateRange: "2027/01/10 – 01/16",
      title: "鑑別式 vs 生成式 AI 與 L11 階段驗收",
      focus: "L114 鑑別式與生成式AI整合應用 + L11 300 題收尾",
      tasks: [
        { id: "w04_1", text: "完成 L11 模擬試題【L114 鑑別式與生成式AI概念】70 題（L11 300 題達陣！）", action: { view: "mock", subject: "L11", topic: "L114" } },
        { id: "w04_2", text: "刷完 115年第3次、第4次 初級科目一（L11）官方考古題共 100 題", action: { view: "official", subject: "L11" } },
        { id: "w04_3", text: "進行 L11 錯題本全面檢討，目標錯題答對歸零", action: { view: "mistakes", subject: "L11" } }
      ]
    },
    {
      week: 5, phase: 1, track: "ALL",
      dateRange: "2027/01/17 – 01/23",
      title: "初級科目二：No-Code / Low-Code 概念與場域",
      focus: "L121 No-Code / Low-Code 優勢限制、供應商鎖定、企業自動化應用",
      tasks: [
        { id: "w05_1", text: "閱讀白話百科【No-Code與AI導入部署】分類所有名詞並做筆記", action: { view: "glossary", category: "No-Code與AI導入部署" } },
        { id: "w05_2", text: "完成 L12 模擬試題【L121 No Code / Low Code 概念】75 題", action: { view: "mock", subject: "L12", topic: "L121" } },
        { id: "w05_3", text: "刷完 114年第4梯次 初級科目二（L12）官方考古題 50 題", action: { view: "official", subject: "L12", session: "114年第4梯次" } }
      ]
    },
    {
      week: 6, phase: 1, track: "ALL",
      dateRange: "2027/01/24 – 01/30",
      title: "生成式 AI 工具、提示工程與 RAG 實務",
      focus: "L122 Prompt 技巧（CoT/Few-Shot）、RAG vs Fine-Tuning、AI Agent 與 MCP",
      tasks: [
        { id: "w06_1", text: "精讀白話百科【生成式AI與多模態應用】高頻專有名詞（特別標記 RAG、MCP、Temperature）", action: { view: "glossary", category: "生成式AI與多模態應用" } },
        { id: "w06_2", text: "完成 L12 模擬試題【L122 生成式AI應用領域與工具使用】115 題", action: { view: "mock", subject: "L12", topic: "L122" } },
        { id: "w06_3", text: "刷完 115年第1次、第2次 初級科目二（L12）官方考古題共 100 題", action: { view: "official", subject: "L12" } }
      ]
    },
    {
      week: 7, phase: 1, track: "ALL",
      dateRange: "2027/01/31 – 02/06",
      title: "生成式 AI 企業導入評估、ROI 與風險管理",
      focus: "L123 經濟部AI導入指引、PoC/ROI/TCO、幻覺/提示詞注入/資安合規",
      tasks: [
        { id: "w07_1", text: "完成 L12 模擬試題【L123 生成式AI導入評估規劃】110 題（L12 300 題達陣！）", action: { view: "mock", subject: "L12", topic: "L123" } },
        { id: "w07_2", text: "刷完 115年第3次、第4次 初級科目二（L12）官方考古題共 100 題", action: { view: "official", subject: "L12" } },
        { id: "w07_3", text: "檢視【畫線、筆記與收藏】總覽，整理 L12 專屬考前小抄", action: { view: "notes" } }
      ]
    },
    {
      week: 8, phase: 1, track: "ALL",
      dateRange: "2027/02/07 – 02/13",
      title: "春節彈性複習週：高頻名詞總清點＋錯題本第一輪清零",
      focus: "維持每日 30 分鐘刷錯題與白話百科，避免長假遺忘曲線下滑",
      tasks: [
        { id: "w08_1", text: "在白話百科篩選「初級 (L11+L12) 待複習名詞」，將已懂詞條逐一勾選為已熟記", action: { view: "glossary" } },
        { id: "w08_2", text: "進行 L11 + L12 錯題本智慧複習（每題連續答對 2 次自動移出！）", action: { view: "mistakes" } }
      ]
    },
    {
      week: 9, phase: 1, track: "ALL",
      dateRange: "2027/02/14 – 02/20",
      title: "初級限時全真模考（第一週：模擬第 1～3 回）",
      focus: "適應 75 分鐘 50 題電腦測驗節奏，訓練選項隨機重排下的精準判題力",
      tasks: [
        { id: "w09_1", text: "完成 L11 限時模擬考 2 回（50 題 / 75 分鐘），目標 ≥ 78 分", action: { view: "mock", subject: "L11", timed: true } },
        { id: "w09_2", text: "完成 L12 限時模擬考 2 回（50 題 / 75 分鐘），目標 ≥ 78 分", action: { view: "mock", subject: "L12", timed: true } }
      ]
    },
    {
      week: 10, phase: 1, track: "ALL",
      dateRange: "2027/02/21 – 02/27",
      title: "初級歷屆 500 題隨機二刷＋弱項補強",
      focus: "確認所有歷屆官方公告試題均已內化，不靠背選項位置也能答對",
      tasks: [
        { id: "w10_1", text: "隨機重排二刷 L11 全部官方考古題（針對曾答錯與收藏題優先）", action: { view: "official", subject: "L11" } },
        { id: "w10_2", text: "隨機重排二刷 L12 全部官方考古題（針對曾答錯與收藏題優先）", action: { view: "official", subject: "L12" } }
      ]
    },
    {
      week: 11, phase: 1, track: "ALL",
      dateRange: "2027/02/28 – 03/06",
      title: "初級限時全真模考（第二週：模擬第 4～6 回）",
      focus: "雙科並考實戰演練，強化 115 年最新時事考點（MCP、AI Agent、數發部評測）",
      tasks: [
        { id: "w11_1", text: "完成 L11 + L12 限時模擬卷各 2 回，記錄每次分數於學習總覽", action: { view: "mock", subject: "L11", timed: true } },
        { id: "w11_2", text: "重刷錯題本所有未移出題目，並用 AI 解析釐清最後盲點", action: { view: "mistakes" } }
      ]
    },
    {
      week: 12, phase: 1, track: "ALL",
      dateRange: "2027/03/07 – 03/13",
      title: "考前兩週黃金衝刺：錯題本歸零＋畫線重點總複習",
      focus: "只刷錯題、星號標記題與個人畫線筆記，追求穩定 85 分以上把握",
      tasks: [
        { id: "w12_1", text: "將初級 L11 + L12 錯題本數量降至 10 題以內", action: { view: "mistakes" } },
        { id: "w12_2", text: "複習所有⭐重點與🚩易錯標記題及螢光筆畫線片段", action: { view: "notes" } }
      ]
    },
    {
      week: 13, phase: 1, track: "ALL",
      dateRange: "2027/03/14 – 03/20",
      title: "🏆 初級考前終極模擬與上戰場！",
      focus: "保持手感、調整作息、確認准考證與考場規則，一舉拿下初級證書！",
      tasks: [
        { id: "w13_1", text: "以 115年第4次 官方試題進行最後一次雙科 75 分鐘計時總驗收", action: { view: "official", subject: "L11", session: "115年第4次", timed: true } },
        { id: "w13_2", text: "考前一天快速瀏覽白話名詞【歷屆最常考 Top 50】與個人筆記", action: { view: "glossary" } }
      ]
    },

    // ================= 階段二：中級 9 週進階衝刺計畫 =================
    {
      week: 14, phase: 2, track: "ALL",
      dateRange: "2027/03/22 – 03/28",
      title: "中級啟動（L21 必考）：NLP、CV 與多模態進階技術",
      focus: "L211 深入原理（Word2Vec/BERT/CLIP/擴散模型/物件偵測/實例分割/MCP JSON-RPC）",
      tasks: [
        { id: "w14_1", text: "精讀白話百科【L21】所有中級專屬進階專有名詞並畫線", action: { view: "glossary", subject: "L21" } },
        { id: "w14_2", text: "完成 L21 模擬試題【L211 AI相關技術應用】110 題", action: { view: "mock", subject: "L21", topic: "L211" } },
        { id: "w14_3", text: "刷完 114年第2梯次 中級科目一（L21）官方考古題 50 題", action: { view: "official", subject: "L21", session: "114年第2梯次" } }
      ]
    },
    {
      week: 15, phase: 2, track: "ALL",
      dateRange: "2027/03/29 – 04/04",
      title: "中級 L21：AI 導入評估、系統架構與 MLOps 部署",
      focus: "L212 & L213（TCO/語意快取/Model Registry/DVC/量化剪枝蒸餾/漂移監控）",
      tasks: [
        { id: "w15_1", text: "完成 L21 模擬試題【L212 導入評估】與【L213 系統部署】190 題（L21 300 題達陣！）", action: { view: "mock", subject: "L21", topic: "L212" } },
        { id: "w15_2", text: "刷完 115年第1次、第2次 中級科目一（L21）官方考古題共 100 題", action: { view: "official", subject: "L21" } },
        { id: "w15_3", text: "整理 L21 錯題本並善用 AI 錯題解析釐清系統設計決策題", action: { view: "mistakes", subject: "L21" } }
      ]
    },
    {
      week: 16, phase: 2, track: "L22",
      dateRange: "2027/04/05 – 04/11",
      title: "中級選考 L22（數據分析）：機率統計與假設檢定",
      focus: "L221 偏態/中位數與IQR、常態/卜瓦松分佈、Z/t/卡方檢定、Bonferroni 校正、A/B 測試",
      tasks: [
        { id: "w16_l22_1", text: "精讀白話百科【機率統計與指標評估】中級詞條", action: { view: "glossary", subject: "L22", category: "機率統計與指標評估" } },
        { id: "w16_l22_2", text: "完成 L22 模擬試題【L221 機率統計基礎】75 題", action: { view: "mock", subject: "L22", topic: "L221" } },
        { id: "w16_l22_3", text: "刷完 114年第2梯次 中級科目二（L22）官方考古題 50 題（含附圖與程式碼題！）", action: { view: "official", subject: "L22", session: "114年第2梯次" } }
      ]
    },
    {
      week: 16, phase: 2, track: "L23",
      dateRange: "2027/04/05 – 04/11",
      title: "中級選考 L23（機器學習）：基礎數學與優化原理",
      focus: "L231 貝氏定理/MLE/KL散度/SVD/PCA vs LDA/SGD與Adam/學習率Warmup",
      tasks: [
        { id: "w16_l23_1", text: "精讀白話百科【L23】數學與演算法核心名詞", action: { view: "glossary", subject: "L23" } },
        { id: "w16_l23_2", text: "完成 L23 模擬試題【L231 機器學習基礎數學】65 題", action: { view: "mock", subject: "L23", topic: "L231" } },
        { id: "w16_l23_3", text: "刷完 114年第2梯次 中級科目三（L23）官方考古題 50 題（含附圖與程式碼題！）", action: { view: "official", subject: "L23", session: "114年第2梯次" } }
      ]
    },
    {
      week: 17, phase: 2, track: "L22",
      dateRange: "2027/04/12 – 04/18",
      title: "中級 L22：大數據處理架構與 Pandas/SQL 實戰",
      focus: "L222 資料湖倉/Spark/Kafka/NoSQL、Pandas groupby/merge/resample/去重程式碼判讀",
      tasks: [
        { id: "w17_l22_1", text: "完成 L22 模擬試題【L222 大數據處理技術】75 題（重點練習 Python 程式碼題）", action: { view: "mock", subject: "L22", topic: "L222" } },
        { id: "w17_l22_2", text: "刷完 115年第1次 中級科目二（L22）官方考古題 50 題", action: { view: "official", subject: "L22", session: "115年第1次" } }
      ]
    },
    {
      week: 17, phase: 2, track: "L23",
      dateRange: "2027/04/12 – 04/18",
      title: "中級 L23：經典 ML 演算法與深度學習架構",
      focus: "L232 XGBoost/SVM/DBSCAN/CNN/ResNet/VGG16/Transformer/激活函數比較",
      tasks: [
        { id: "w17_l23_1", text: "完成 L23 模擬試題【L232 機器學習與深度學習】85 題", action: { view: "mock", subject: "L23", topic: "L232" } },
        { id: "w17_l23_2", text: "刷完 115年第1次 中級科目三（L23）官方考古題 50 題", action: { view: "official", subject: "L23", session: "115年第1次" } }
      ]
    },
    {
      week: 18, phase: 2, track: "L22",
      dateRange: "2027/04/19 – 04/25",
      title: "中級 L22：大數據分析演算法、視覺化與 AI 應用",
      focus: "L223 & L224（SMOTE/Apriori/ROC/DBSCAN/大數據隱私合規與 OLS 程式碼判讀）",
      tasks: [
        { id: "w18_l22_1", text: "完成 L22 模擬試題【L223】與【L224】共 150 題（L22 300 題達陣！）", action: { view: "mock", subject: "L22", topic: "L223" } },
        { id: "w18_l22_2", text: "刷完 115年第2次 中級科目二（L22）官方考古題 50 題", action: { view: "official", subject: "L22", session: "115年第2次" } }
      ]
    },
    {
      week: 18, phase: 2, track: "L23",
      dateRange: "2027/04/19 – 04/25",
      title: "中級 L23：建模調校、PyTorch 訓練陷阱與 ML 治理",
      focus: "L233 & L234（Data Leakage/Pipeline/梯度累積/zero_grad/L1&L2/SHAP/LIME/公平性）",
      tasks: [
        { id: "w18_l23_1", text: "完成 L23 模擬試題【L233 建模調校】與【L234 治理】共 150 題（L23 300 題達陣！）", action: { view: "mock", subject: "L23", topic: "L233" } },
        { id: "w18_l23_2", text: "刷完 115年第2次 中級科目三（L23）官方考古題 50 題", action: { view: "official", subject: "L23", session: "115年第2次" } }
      ]
    },
    {
      week: 19, phase: 2, track: "ALL",
      dateRange: "2027/04/26 – 05/02",
      title: "中級程式碼題與題組專項特訓",
      focus: "針對中級佔比 25% 的 Python 程式碼閱讀題與題組情境進行精讀與錯題拆解",
      tasks: [
        { id: "w19_1", text: "重刷中級歷屆官方考古題第 38～50 題（題組＋程式碼題集中區），詳讀每一題附圖與 AI 解析", action: { view: "official", subject: "L22" } },
        { id: "w19_2", text: "進行中級所有科目錯題本第一輪清零", action: { view: "mistakes" } }
      ]
    },
    {
      week: 20, phase: 2, track: "ALL",
      dateRange: "2027/05/03 – 05/09",
      title: "中級全真限時模擬考（90 分鐘 / 50 題實戰）",
      focus: "中級兩科皆須單科 ≥ 70 分（不可平均截長補短！），確保弱科穩過門檻",
      tasks: [
        { id: "w20_1", text: "完成 L21 限時模擬考 2 回（50 題 / 90 分鐘），目標單科 ≥ 78 分", action: { view: "mock", subject: "L21", timed: true } },
        { id: "w20_2", text: "完成選考科目（L22 或 L23）限時模擬考 2 回（50 題 / 90 分鐘），目標單科 ≥ 78 分", action: { view: "mock", subject: "L22", timed: true } }
      ]
    },
    {
      week: 21, phase: 2, track: "ALL",
      dateRange: "2027/05/10 – 05/16",
      title: "中級歷屆全套二刷＋易錯名詞與筆記總檢閱",
      focus: "選項隨機重排二刷所有中級歷屆考題，並複習所有畫線與筆記重點",
      tasks: [
        { id: "w21_1", text: "二刷 L21 及選考科全部歷屆官方考古題（目標正確率 ≥ 90%）", action: { view: "official", subject: "L21" } },
        { id: "w21_2", text: "檢視【畫線、筆記與收藏】總覽，徹底消化每個🚩易錯陷阱", action: { view: "notes" } }
      ]
    },
    {
      week: 22, phase: 2, track: "ALL",
      dateRange: "2027/05/17 – 05/22",
      title: "🏆 中級考前最終衝刺：錯題歸零・雙證書到手！",
      focus: "以最新 115年第2次 中級官方試題做總驗收，從容應考！",
      tasks: [
        { id: "w22_1", text: "以 115年第2次 中級官方試題進行最後一次雙科 90 分鐘全真計時測驗", action: { view: "official", subject: "L21", session: "115年第2次", timed: true } },
        { id: "w22_2", text: "清空錯題本並複習高頻白話名詞與一秒速記口訣，輕鬆迎戰 5 月中級考試！", action: { view: "mistakes" } }
      ]
    }
  ]
};
