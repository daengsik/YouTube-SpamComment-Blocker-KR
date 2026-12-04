(() => {
    const { STORAGE_DEFAULTS, compileRules } = globalThis.YTCBlocker;

    document.addEventListener("DOMContentLoaded", () => {
        const versionBadge = document.getElementById("versionBadge");
        const darkModeBtn = document.getElementById("darkModeBtn");
        const toggleEnabled = document.getElementById("toggleEnabled");
        const toggleContentBlock = document.getElementById("toggleContentBlock");
        const statusPill = document.getElementById("statusPill");
        const statusText = document.getElementById("statusText");
        const statusDesc = document.getElementById("statusDesc");
        const pageBlockedCountEl = document.getElementById("pageBlockedCount");
        const totalBlockedCountEl = document.getElementById("totalBlockedCount");
        const rulesSummaryEl = document.getElementById("rulesSummary");
        const openOptionsBtn = document.getElementById("openOptionsBtn");
        const resetStatsBtn = document.getElementById("resetStatsBtn");
        const toastEl = document.getElementById("toast");

        const state = {
            enabled: STORAGE_DEFAULTS.enabled,
            blockCommentContent: STORAGE_DEFAULTS.blockCommentContent,
            darkMode: STORAGE_DEFAULTS.darkMode,
            blockedCount: STORAGE_DEFAULTS.blockedCount,
            customKeywords: [],
            customRegexPatterns: []
        };

        let toastTimer = null;

        if (chrome.runtime && typeof chrome.runtime.getManifest === "function") {
            versionBadge.textContent = `v${chrome.runtime.getManifest().version}`;
        }

        // 라이트/다크 테마 클래스 적용
        function applyTheme(darkMode) {
            document.body.classList.toggle("dark", Boolean(darkMode));
        }

        // 활성화 토글과 상태 배지 UI 갱신
        function renderStatus(enabled) {
            toggleEnabled.checked = enabled;
            statusPill.className = enabled ? "status-pill active" : "status-pill paused";
            statusText.textContent = enabled ? "작동 중" : "일시 중지";
            statusDesc.textContent = enabled
                ? "스팸 댓글을 자동으로 숨깁니다"
                : "댓글 차단이 일시 중지되었습니다";
        }

        // 누적 차단 수와 활성 규칙 개수 표시
        function renderStats() {
            const compiled = compileRules(state.customKeywords, state.customRegexPatterns);
            const totalKeywords = compiled.defaultKeywords.length + compiled.customKeywords.length;
            const totalRegex = compiled.patterns.length;

            totalBlockedCountEl.textContent = (Number(state.blockedCount) || 0).toLocaleString();
            rulesSummaryEl.textContent = "";

            const kwLabel = document.createTextNode("키워드 ");
            const kwStrong = document.createElement("strong");
            kwStrong.textContent = totalKeywords.toLocaleString();
            const sep = document.createTextNode(" · 정규식 ");
            const regexStrong = document.createElement("strong");
            regexStrong.textContent = totalRegex.toLocaleString();

            rulesSummaryEl.append(kwLabel, kwStrong, sep, regexStrong);
        }

        // 현재 활성 유튜브 탭의 페이지 차단 수 조회
        function refreshActiveTabStats() {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                if (chrome.runtime.lastError || !tabs || !tabs[0] || typeof tabs[0].id !== "number") {
                    pageBlockedCountEl.textContent = "-";
                    return;
                }
                const tab = tabs[0];
                if (tab.url && !tab.url.startsWith("https://www.youtube.com/")) {
                    pageBlockedCountEl.textContent = "-";
                    return;
                }
                chrome.tabs.sendMessage(tab.id, { action: "getPageStats" }, (response) => {
                    if (chrome.runtime.lastError || !response || typeof response.pageBlockedCount !== "number") {
                        pageBlockedCountEl.textContent = "-";
                        return;
                    }
                    pageBlockedCountEl.textContent = response.pageBlockedCount.toLocaleString();
                });
            });
        }

        // 하단 안내 토스트 메시지 표시
        function showToast(message) {
            toastEl.textContent = message;
            toastEl.classList.add("visible");
            if (toastTimer) clearTimeout(toastTimer);
            toastTimer = setTimeout(() => {
                toastEl.classList.remove("visible");
                toastTimer = null;
            }, 1800);
        }

        chrome.storage.local.get(
            ["enabled", "blockCommentContent", "darkMode", "blockedCount", "customKeywords", "customRegexPatterns"],
            (data) => {
                state.enabled = data.enabled !== false;
                state.blockCommentContent = data.blockCommentContent !== false;
                state.darkMode = Boolean(data.darkMode);
                state.blockedCount = Number(data.blockedCount) || 0;
                state.customKeywords = Array.isArray(data.customKeywords) ? data.customKeywords : [];
                state.customRegexPatterns = Array.isArray(data.customRegexPatterns) ? data.customRegexPatterns : [];

                applyTheme(state.darkMode);
                renderStatus(state.enabled);
                toggleContentBlock.checked = state.blockCommentContent;
                renderStats();
                refreshActiveTabStats();
            }
        );

        toggleEnabled.addEventListener("change", () => {
            state.enabled = toggleEnabled.checked;
            renderStatus(state.enabled);
            chrome.storage.local.set({ enabled: state.enabled }, () => {
                setTimeout(refreshActiveTabStats, 180);
            });
        });

        toggleContentBlock.addEventListener("change", () => {
            state.blockCommentContent = toggleContentBlock.checked;
            chrome.storage.local.set({ blockCommentContent: state.blockCommentContent }, () => {
                setTimeout(refreshActiveTabStats, 180);
            });
        });

        darkModeBtn.addEventListener("click", () => {
            state.darkMode = !state.darkMode;
            applyTheme(state.darkMode);
            chrome.storage.local.set({ darkMode: state.darkMode });
        });

        openOptionsBtn.addEventListener("click", () => {
            chrome.runtime.openOptionsPage();
        });

        resetStatsBtn.addEventListener("click", () => {
            if (!confirm("누적 차단 통계를 0으로 초기화하시겠습니까?")) return;
            chrome.storage.local.set({ blockedCount: 0 }, () => {
                state.blockedCount = 0;
                renderStats();
                showToast("누적 차단 통계가 초기화되었습니다");
            });
        });

        chrome.storage.onChanged.addListener((changes, namespace) => {
            if (namespace !== "local") return;

            if (changes.enabled) {
                state.enabled = changes.enabled.newValue !== false;
                renderStatus(state.enabled);
                setTimeout(refreshActiveTabStats, 180);
            }
            if (changes.blockCommentContent) {
                state.blockCommentContent = changes.blockCommentContent.newValue !== false;
                toggleContentBlock.checked = state.blockCommentContent;
                setTimeout(refreshActiveTabStats, 180);
            }
            if (changes.darkMode) {
                state.darkMode = Boolean(changes.darkMode.newValue);
                applyTheme(state.darkMode);
            }
            if (changes.blockedCount) {
                state.blockedCount = Number(changes.blockedCount.newValue) || 0;
                renderStats();
                refreshActiveTabStats();
            }
            if (changes.customKeywords) {
                state.customKeywords = Array.isArray(changes.customKeywords.newValue) ? changes.customKeywords.newValue : [];
                renderStats();
            }
            if (changes.customRegexPatterns) {
                state.customRegexPatterns = Array.isArray(changes.customRegexPatterns.newValue) ? changes.customRegexPatterns.newValue : [];
                renderStats();
            }
        });
    });
})();
