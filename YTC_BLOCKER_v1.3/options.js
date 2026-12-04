(() => {
    const {
        STORAGE_DEFAULTS,
        CORE_SPAM_KEYWORDS,
        DEFAULT_REGEX_SOURCES,
        normalizeText,
        parseLines,
        validateRegexList,
        compileRules,
        matchComment
    } = globalThis.YTCBlocker;

    const SOURCE_LABELS = Object.freeze({
        defaultKeyword: "기본 키워드",
        customKeyword: "추가 키워드",
        defaultRegex: "기본 정규식",
        customRegex: "추가 정규식"
    });

    const TARGET_LABELS = Object.freeze({
        author: "닉네임",
        content: "댓글 내용"
    });

    document.addEventListener("DOMContentLoaded", () => {
        const versionBadge = document.getElementById("versionBadge");
        const darkToggle = document.getElementById("darkToggle");
        const statBlockedCount = document.getElementById("statBlockedCount");
        const statKeywordCount = document.getElementById("statKeywordCount");
        const statRegexCount = document.getElementById("statRegexCount");

        const testAuthorInput = document.getElementById("testAuthorInput");
        const testContentInput = document.getElementById("testContentInput");
        const testResult = document.getElementById("testResult");

        const contentBlockToggle = document.getElementById("contentBlockToggle");
        const keywordInput = document.getElementById("keywordInput");
        const addKeywordBtn = document.getElementById("addKeywordBtn");
        const customKeywordCount = document.getElementById("customKeywordCount");
        const customKeywordList = document.getElementById("customKeywordList");
        const toggleBulkEditBtn = document.getElementById("toggleBulkEdit");
        const bulkEditPanel = document.getElementById("bulkEditPanel");
        const bulkKeywordTextarea = document.getElementById("bulkKeywordTextarea");
        const applyBulkBtn = document.getElementById("applyBulkBtn");
        const clearCustomBtn = document.getElementById("clearCustomBtn");

        const defaultKeywordCount = document.getElementById("defaultKeywordCount");
        const defaultKeywordList = document.getElementById("defaultKeywordList");

        const regexBadgeCount = document.getElementById("regexBadgeCount");
        const defaultRegexBox = document.getElementById("defaultRegexBox");
        const regexInput = document.getElementById("regexInput");
        const addRegexBtn = document.getElementById("addRegexBtn");
        const regexValidation = document.getElementById("regexValidation");
        const customRegexList = document.getElementById("customRegexList");
        const resetRegexBtn = document.getElementById("resetRegexBtn");

        const nicknameCount = document.getElementById("nicknameCount");
        const collectionToggle = document.getElementById("collectionToggle");
        const nicknameSearch = document.getElementById("nicknameSearch");
        const exportJsonBtn = document.getElementById("exportJsonBtn");
        const exportTxtBtn = document.getElementById("exportTxtBtn");
        const clearNicknamesBtn = document.getElementById("clearNicknamesBtn");
        const nicknameList = document.getElementById("nicknameList");
        const toastEl = document.getElementById("toast");

        const manifestVersion = chrome.runtime && typeof chrome.runtime.getManifest === "function"
            ? chrome.runtime.getManifest().version
            : "1.3";
        versionBadge.textContent = `v${manifestVersion}`;

        const state = {
            darkMode: STORAGE_DEFAULTS.darkMode,
            blockCommentContent: STORAGE_DEFAULTS.blockCommentContent,
            nicknameCollectionEnabled: STORAGE_DEFAULTS.nicknameCollectionEnabled,
            customKeywords: [],
            customRegexPatterns: [],
            blockedCount: STORAGE_DEFAULTS.blockedCount,
            blockedNicknames: []
        };

        let toastTimer = null;

        // 칩과 행 삭제 버튼용 닫기 SVG 아이콘 생성
        function createCloseIcon() {
            const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svg.setAttribute("width", "12");
            svg.setAttribute("height", "12");
            svg.setAttribute("viewBox", "0 0 24 24");
            svg.setAttribute("fill", "none");
            svg.setAttribute("stroke", "currentColor");
            svg.setAttribute("stroke-width", "2.5");
            svg.setAttribute("stroke-linecap", "round");
            svg.setAttribute("aria-hidden", "true");

            const line1 = document.createElementNS("http://www.w3.org/2000/svg", "line");
            line1.setAttribute("x1", "18");
            line1.setAttribute("y1", "6");
            line1.setAttribute("x2", "6");
            line1.setAttribute("y2", "18");

            const line2 = document.createElementNS("http://www.w3.org/2000/svg", "line");
            line2.setAttribute("x1", "6");
            line2.setAttribute("y1", "6");
            line2.setAttribute("x2", "18");
            line2.setAttribute("y2", "18");

            svg.append(line1, line2);
            return svg;
        }

        // 목록이 비어 있을 때 안내 문구 표시
        function renderEmpty(container, message) {
            container.textContent = "";
            const empty = document.createElement("div");
            empty.className = "empty-state";
            empty.textContent = message;
            container.appendChild(empty);
        }

        // 자동 사라짐 토스트 알림 표시
        function showToast(message, type = "info") {
            toastEl.textContent = message;
            toastEl.className = `toast toast-${type} visible`;
            if (toastTimer) clearTimeout(toastTimer);
            toastTimer = setTimeout(() => {
                toastEl.classList.remove("visible");
                toastTimer = null;
            }, 2400);
        }

        // 다크 모드 클래스와 토글 상태 동기화
        function renderTheme() {
            document.body.classList.toggle("dark", state.darkMode);
            darkToggle.checked = state.darkMode;
        }

        // 상단 3개 통계 카드 수치 갱신
        function renderKpis() {
            const compiled = compileRules(state.customKeywords, state.customRegexPatterns);
            statBlockedCount.textContent = (Number(state.blockedCount) || 0).toLocaleString();
            statKeywordCount.textContent = (compiled.defaultKeywords.length + compiled.customKeywords.length).toLocaleString();
            statRegexCount.textContent = compiled.patterns.length.toLocaleString();
        }

        // 읽기 전용 기본 차단 키워드 칩 렌더링
        function renderDefaultKeywords() {
            defaultKeywordCount.textContent = CORE_SPAM_KEYWORDS.length.toLocaleString();
            defaultKeywordList.textContent = "";
            for (const keyword of CORE_SPAM_KEYWORDS) {
                const chip = document.createElement("span");
                chip.className = "chip";
                chip.textContent = keyword;
                defaultKeywordList.appendChild(chip);
            }
        }

        // 읽기 전용 기본 정규식 배지 렌더링
        function renderDefaultRegexes() {
            defaultRegexBox.textContent = "";
            const label = document.createElement("span");
            label.textContent = "기본 정규식 (읽기 전용):";
            defaultRegexBox.appendChild(label);

            for (const source of DEFAULT_REGEX_SOURCES) {
                const code = document.createElement("code");
                code.className = "code-pill";
                code.textContent = source;
                defaultRegexBox.appendChild(code);
            }
        }

        // 추가 키워드 저장 및 연관 UI 갱신
        function saveCustomKeywords(nextKeywords, toastMessage, toastType = "success") {
            state.customKeywords = nextKeywords;
            chrome.storage.local.set({ customKeywords: nextKeywords }, () => {
                renderCustomKeywords();
                renderKpis();
                renderTestResult();
                if (toastMessage) showToast(toastMessage, toastType);
            });
        }

        // 추가 키워드 칩 목록 및 일괄 편집 입력창 동기화
        function renderCustomKeywords() {
            customKeywordCount.textContent = state.customKeywords.length.toLocaleString();
            bulkKeywordTextarea.value = state.customKeywords.join("\n");

            if (state.customKeywords.length === 0) {
                renderEmpty(customKeywordList, "추가된 키워드가 없습니다.");
                return;
            }

            customKeywordList.textContent = "";
            for (const keyword of state.customKeywords) {
                const chip = document.createElement("span");
                chip.className = "chip";

                const text = document.createElement("span");
                text.textContent = keyword;

                const removeBtn = document.createElement("button");
                removeBtn.type = "button";
                removeBtn.className = "chip-remove";
                removeBtn.setAttribute("aria-label", `${keyword} 삭제`);
                removeBtn.title = "삭제";
                removeBtn.appendChild(createCloseIcon());
                removeBtn.addEventListener("click", () => {
                    const updated = state.customKeywords.filter((item) => item !== keyword);
                    saveCustomKeywords(updated, `"${keyword}" 키워드를 삭제했습니다.`, "info");
                });

                chip.append(text, removeBtn);
                customKeywordList.appendChild(chip);
            }
        }

        // 입력 중인 정규식의 문법 및 중복 여부 실시간 검증
        function validateRegexDraft() {
            const raw = regexInput.value.trim();
            if (!raw) {
                regexValidation.className = "validation-msg";
                regexValidation.textContent = "대소문자를 구분하지 않고(i 플래그) 적용됩니다.";
                return { ok: false, empty: true, source: "" };
            }

            if (DEFAULT_REGEX_SOURCES.includes(raw) || state.customRegexPatterns.includes(raw)) {
                regexValidation.className = "validation-msg warning";
                regexValidation.textContent = "이미 등록된 정규식 패턴입니다.";
                return { ok: false, duplicate: true, source: raw };
            }

            const { valid } = validateRegexList([raw]);
            if (valid.length === 0) {
                regexValidation.className = "validation-msg error";
                regexValidation.textContent = "올바르지 않은 정규식 문법입니다.";
                return { ok: false, invalid: true, source: raw };
            }

            regexValidation.className = "validation-msg valid";
            regexValidation.textContent = "유효한 정규식입니다.";
            return { ok: true, source: valid[0] };
        }

        // 추가 정규식 패턴 저장 및 연관 UI 갱신
        function saveCustomRegexes(nextPatterns, toastMessage, toastType = "success") {
            state.customRegexPatterns = nextPatterns;
            chrome.storage.local.set({ customRegexPatterns: nextPatterns }, () => {
                renderCustomRegexes();
                renderKpis();
                renderTestResult();
                validateRegexDraft();
                if (toastMessage) showToast(toastMessage, toastType);
            });
        }

        // 삭제 가능한 사용자 정규식 목록 렌더링
        function renderCustomRegexes() {
            const totalCount = DEFAULT_REGEX_SOURCES.length + state.customRegexPatterns.length;
            regexBadgeCount.textContent = totalCount.toLocaleString();

            if (state.customRegexPatterns.length === 0) {
                renderEmpty(customRegexList, "추가된 사용자 정규식이 없습니다.");
                return;
            }

            customRegexList.textContent = "";
            for (const pattern of state.customRegexPatterns) {
                const row = document.createElement("div");
                row.className = "regex-row";

                const code = document.createElement("code");
                code.className = "regex-code";
                code.textContent = pattern;

                const removeBtn = document.createElement("button");
                removeBtn.type = "button";
                removeBtn.className = "chip-remove";
                removeBtn.setAttribute("aria-label", `${pattern} 삭제`);
                removeBtn.title = "삭제";
                removeBtn.appendChild(createCloseIcon());
                removeBtn.addEventListener("click", () => {
                    const updated = state.customRegexPatterns.filter((item) => item !== pattern);
                    saveCustomRegexes(updated, "정규식 패턴을 삭제했습니다.", "info");
                });

                row.append(code, removeBtn);
                customRegexList.appendChild(row);
            }
        }

        // 테스트 입력 닉네임과 댓글 내용의 차단 여부 및 일치 규칙 표시
        function renderTestResult() {
            const author = testAuthorInput.value;
            const content = testContentInput.value;
            const normalizedAuthor = normalizeText(author);
            const normalizedContent = normalizeText(content);

            testResult.textContent = "";
            if (!normalizedAuthor && !normalizedContent) {
                testResult.className = "test-result";
                testResult.textContent = "테스트할 닉네임이나 댓글 내용을 입력하면 차단 여부와 일치 규칙이 표시됩니다.";
                return;
            }

            const compiled = compileRules(state.customKeywords, state.customRegexPatterns);
            const result = matchComment(
                { author, content },
                compiled,
                { blockCommentContent: state.blockCommentContent }
            );

            const detail = document.createElement("div");
            detail.className = "result-detail";

            if (result) {
                testResult.className = "test-result matched";

                const pill = document.createElement("span");
                pill.className = "result-pill blocked";
                pill.textContent = "차단됨";

                const targetBadge = document.createElement("span");
                targetBadge.className = "badge badge-accent";
                targetBadge.textContent = TARGET_LABELS[result.target] || result.target;

                const sourceText = document.createElement("span");
                sourceText.textContent = SOURCE_LABELS[result.sourceType] || result.sourceType;

                const ruleCode = document.createElement("code");
                ruleCode.className = "code-pill";
                ruleCode.textContent = result.rule;

                detail.append(pill, targetBadge, sourceText, ruleCode);
                testResult.appendChild(detail);
                return;
            }

            testResult.className = "test-result safe";

            const pill = document.createElement("span");
            pill.className = "result-pill allowed";
            pill.textContent = "허용됨";

            const msg = document.createElement("span");
            if (!normalizedContent && normalizedAuthor.length < 2) {
                msg.textContent = "2자 미만 닉네임은 차단하지 않습니다.";
            } else if (!normalizedAuthor && !state.blockCommentContent) {
                msg.textContent = "댓글 내용 차단이 꺼져 있습니다.";
            } else {
                msg.textContent = "일치하는 차단 규칙이 없습니다.";
            }

            detail.append(pill, msg);
            testResult.appendChild(detail);
        }

        // 수집된 차단 닉네임 검색 및 목록 렌더링
        function renderNicknames() {
            nicknameCount.textContent = state.blockedNicknames.length.toLocaleString();
            collectionToggle.checked = state.nicknameCollectionEnabled;

            if (state.blockedNicknames.length === 0) {
                renderEmpty(nicknameList, "수집된 차단 닉네임이 없습니다.");
                return;
            }

            const query = nicknameSearch.value.trim().toLowerCase();
            const filtered = state.blockedNicknames
                .slice()
                .reverse()
                .filter((name) => !query || name.toLowerCase().includes(query));

            if (filtered.length === 0) {
                renderEmpty(nicknameList, "검색 조건에 맞는 닉네임이 없습니다.");
                return;
            }

            nicknameList.textContent = "";
            for (const name of filtered) {
                const row = document.createElement("div");
                row.className = "nickname-row";
                row.textContent = name;
                nicknameList.appendChild(row);
            }
        }

        // 내보내기 문자열을 파일 다운로드로 저장
        function downloadFile(content, filename, mimeType) {
            const blob = new Blob([content], { type: mimeType });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = filename;
            link.click();
            URL.revokeObjectURL(url);
        }

        // 단일 키워드 중복 검사 후 추가
        function handleAddKeyword() {
            const keyword = keywordInput.value.trim();
            if (!keyword) return;

            const lower = keyword.toLowerCase();
            if (state.customKeywords.some((item) => item.toLowerCase() === lower)) {
                showToast("이미 추가된 키워드입니다.", "warning");
                return;
            }

            keywordInput.value = "";
            saveCustomKeywords([...state.customKeywords, keyword], `"${keyword}" 키워드를 추가했습니다.`);
        }

        // 검증된 단일 정규식 패턴 추가
        function handleAddRegex() {
            const check = validateRegexDraft();
            if (!check.ok) {
                if (check.invalid) showToast("올바르지 않은 정규식 문법입니다.", "error");
                if (check.duplicate) showToast("이미 등록된 정규식 패턴입니다.", "warning");
                return;
            }

            regexInput.value = "";
            saveCustomRegexes([...state.customRegexPatterns, check.source], "정규식 패턴을 추가했습니다.");
        }

        darkToggle.addEventListener("change", () => {
            state.darkMode = darkToggle.checked;
            renderTheme();
            chrome.storage.local.set({ darkMode: state.darkMode });
        });

        testAuthorInput.addEventListener("input", renderTestResult);
        testContentInput.addEventListener("input", renderTestResult);

        contentBlockToggle.addEventListener("change", () => {
            state.blockCommentContent = contentBlockToggle.checked;
            chrome.storage.local.set({ blockCommentContent: state.blockCommentContent }, () => {
                renderTestResult();
                showToast(
                    state.blockCommentContent ? "댓글 내용 차단을 활성화했습니다." : "댓글 내용 차단을 비활성화했습니다.",
                    state.blockCommentContent ? "success" : "warning"
                );
            });
        });

        addKeywordBtn.addEventListener("click", handleAddKeyword);
        keywordInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                handleAddKeyword();
            }
        });

        toggleBulkEditBtn.addEventListener("click", () => {
            const isHidden = bulkEditPanel.classList.toggle("is-hidden");
            toggleBulkEditBtn.setAttribute("aria-expanded", String(!isHidden));
            toggleBulkEditBtn.textContent = isHidden ? "일괄 편집" : "일괄 편집 닫기";
        });

        applyBulkBtn.addEventListener("click", () => {
            const parsed = parseLines(bulkKeywordTextarea.value);
            saveCustomKeywords(parsed, `${parsed.length}개의 추가 키워드를 적용했습니다.`);
        });

        clearCustomBtn.addEventListener("click", () => {
            if (state.customKeywords.length === 0) return;
            if (!confirm("추가 키워드를 모두 삭제하시겠습니까?")) return;
            saveCustomKeywords([], "추가 키워드를 모두 삭제했습니다.", "warning");
        });

        regexInput.addEventListener("input", validateRegexDraft);
        addRegexBtn.addEventListener("click", handleAddRegex);
        regexInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                handleAddRegex();
            }
        });

        resetRegexBtn.addEventListener("click", () => {
            if (state.customRegexPatterns.length === 0) {
                showToast("초기화할 사용자 정규식이 없습니다.", "info");
                return;
            }
            if (!confirm("추가한 정규식 패턴을 모두 삭제하고 기본 패턴만 유지하시겠습니까?")) return;
            saveCustomRegexes([], "사용자 정규식 패턴이 초기화되었습니다.", "warning");
        });

        collectionToggle.addEventListener("change", () => {
            state.nicknameCollectionEnabled = collectionToggle.checked;
            chrome.storage.local.set({ nicknameCollectionEnabled: state.nicknameCollectionEnabled }, () => {
                showToast(
                    state.nicknameCollectionEnabled ? "닉네임 자동 수집을 활성화했습니다." : "닉네임 자동 수집을 중지했습니다.",
                    state.nicknameCollectionEnabled ? "success" : "warning"
                );
            });
        });

        nicknameSearch.addEventListener("input", renderNicknames);

        exportJsonBtn.addEventListener("click", () => {
            if (state.blockedNicknames.length === 0) {
                showToast("내보낼 차단 닉네임이 없습니다.", "warning");
                return;
            }
            const dateStamp = new Date().toISOString().split("T")[0];
            const sorted = state.blockedNicknames.slice().sort();
            const payload = {
                exportDate: new Date().toISOString(),
                version: manifestVersion,
                totalBlocked: state.blockedCount,
                uniqueNicknames: sorted.length,
                blockedNicknames: sorted
            };
            downloadFile(JSON.stringify(payload, null, 2), `blocked_nicknames_${dateStamp}.json`, "application/json");
            showToast(`${sorted.length}개의 닉네임을 JSON으로 내보냈습니다.`, "success");
        });

        exportTxtBtn.addEventListener("click", () => {
            if (state.blockedNicknames.length === 0) {
                showToast("내보낼 차단 닉네임이 없습니다.", "warning");
                return;
            }
            const dateStamp = new Date().toISOString().split("T")[0];
            const sorted = state.blockedNicknames.slice().sort();
            const content = [
                "차단된 닉네임 목록",
                `버전: ${manifestVersion}`,
                `내보내기 날짜: ${new Date().toLocaleString("ko-KR")}`,
                `누적 차단 수: ${state.blockedCount}`,
                `고유 닉네임 수: ${sorted.length}`,
                "",
                ...sorted
            ].join("\n");
            downloadFile(content, `blocked_nicknames_${dateStamp}.txt`, "text/plain;charset=utf-8");
            showToast(`${sorted.length}개의 닉네임을 TXT로 내보냈습니다.`, "success");
        });

        clearNicknamesBtn.addEventListener("click", () => {
            if (state.blockedNicknames.length === 0) {
                showToast("초기화할 닉네임 기록이 없습니다.", "info");
                return;
            }
            if (!confirm("수집된 차단 닉네임 기록을 모두 삭제하시겠습니까?")) return;
            chrome.storage.local.set({ blockedNicknames: [] }, () => {
                state.blockedNicknames = [];
                renderNicknames();
                showToast("차단된 닉네임 기록을 초기화했습니다.", "warning");
            });
        });

        chrome.storage.onChanged.addListener((changes, namespace) => {
            if (namespace !== "local") return;

            if (changes.darkMode) {
                state.darkMode = Boolean(changes.darkMode.newValue);
                renderTheme();
            }
            if (changes.blockCommentContent) {
                state.blockCommentContent = changes.blockCommentContent.newValue !== false;
                contentBlockToggle.checked = state.blockCommentContent;
                renderTestResult();
            }
            if (changes.nicknameCollectionEnabled) {
                state.nicknameCollectionEnabled = changes.nicknameCollectionEnabled.newValue !== false;
                collectionToggle.checked = state.nicknameCollectionEnabled;
            }
            if (changes.customKeywords) {
                state.customKeywords = Array.isArray(changes.customKeywords.newValue) ? changes.customKeywords.newValue : [];
                renderCustomKeywords();
                renderKpis();
                renderTestResult();
            }
            if (changes.customRegexPatterns) {
                const raw = Array.isArray(changes.customRegexPatterns.newValue) ? changes.customRegexPatterns.newValue : [];
                state.customRegexPatterns = validateRegexList(raw).valid.filter((p) => !DEFAULT_REGEX_SOURCES.includes(p));
                renderCustomRegexes();
                renderKpis();
                renderTestResult();
                validateRegexDraft();
            }
            if (changes.blockedCount) {
                state.blockedCount = Number(changes.blockedCount.newValue) || 0;
                renderKpis();
            }
            if (changes.blockedNicknames) {
                state.blockedNicknames = Array.isArray(changes.blockedNicknames.newValue) ? changes.blockedNicknames.newValue : [];
                renderNicknames();
            }
        });

        renderDefaultKeywords();
        renderDefaultRegexes();

        chrome.storage.local.get(
            ["darkMode", "blockCommentContent", "nicknameCollectionEnabled", "customKeywords", "customRegexPatterns", "blockedCount", "blockedNicknames"],
            (data) => {
                state.darkMode = Boolean(data.darkMode);
                state.blockCommentContent = data.blockCommentContent !== false;
                state.nicknameCollectionEnabled = data.nicknameCollectionEnabled !== false;
                state.customKeywords = Array.isArray(data.customKeywords) ? data.customKeywords : [];
                const rawRegex = Array.isArray(data.customRegexPatterns) ? data.customRegexPatterns : [];
                state.customRegexPatterns = validateRegexList(rawRegex).valid.filter((p) => !DEFAULT_REGEX_SOURCES.includes(p));
                state.blockedCount = Number(data.blockedCount) || 0;
                state.blockedNicknames = Array.isArray(data.blockedNicknames) ? data.blockedNicknames : [];

                renderTheme();
                contentBlockToggle.checked = state.blockCommentContent;
                renderCustomKeywords();
                renderCustomRegexes();
                renderKpis();
                renderTestResult();
                renderNicknames();
            }
        );
    });
})();
