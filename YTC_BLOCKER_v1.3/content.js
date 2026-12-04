(() => {
    const { STORAGE_DEFAULTS, normalizeText, compileRules, matchComment } = globalThis.YTCBlocker;
    const COMMENT_SELECTOR = "ytd-comment-view-model, ytd-comment-renderer";

    let state = {
        enabled: STORAGE_DEFAULTS.enabled,
        blockCommentContent: STORAGE_DEFAULTS.blockCommentContent,
        customKeywords: [],
        customRegexPatterns: []
    };

    let compiledRules = compileRules();
    let observer = null;
    let scanTimer = null;
    let countedComments = new WeakMap();
    let evaluatedComments = new WeakMap();
    const hiddenTargets = new Map();
    let pageBlockedCount = 0;
    let lastReportedBadgeCount = -1;

    // 백그라운드 서비스 워커로 메시지 전송
    function sendBackgroundMessage(payload) {
        try {
            const result = chrome.runtime.sendMessage(payload);
            if (result && typeof result.catch === "function") {
                result.catch(() => {});
            }
        } catch {
            return;
        }
    }

    // 차단 시 숨길 최상위 댓글 스레드 또는 답글 컨테이너 반환
    function getHideTarget(commentEl) {
        if (commentEl.closest("ytd-comment-replies-renderer")) {
            return commentEl;
        }
        return commentEl.closest("ytd-comment-thread-renderer") || commentEl;
    }

    // 최신 뷰 모델과 중복되는 구형 렌더러 여부 판별
    function isRedundantRenderer(el) {
        if (el.tagName.toLowerCase() !== "ytd-comment-renderer") return false;
        return Boolean(el.querySelector("ytd-comment-view-model") || el.closest("ytd-comment-view-model"));
    }

    // 댓글 요소에서 작성자 표시 이름 추출
    function extractAuthorName(commentEl) {
        const authorEl = commentEl.querySelector("#author-text");
        if (!authorEl) return "";
        const span = authorEl.querySelector("span");
        return (span ? span.textContent : authorEl.textContent) || "";
    }

    // 댓글 요소에서 본문 텍스트 추출
    function extractCommentContent(commentEl) {
        const contentEl = commentEl.querySelector("#content-text");
        return contentEl ? contentEl.textContent || "" : "";
    }

    // DOM에서 분리된 숨김 대상 정리 및 현재 페이지 차단 수 갱신
    function pruneHiddenTargets() {
        for (const el of hiddenTargets.keys()) {
            if (!el.isConnected) {
                hiddenTargets.delete(el);
            }
        }
        pageBlockedCount = hiddenTargets.size;
    }

    // 숨김 처리한 단일 컨테이너 복원
    function restoreTarget(el) {
        el.style.display = "";
        delete el.dataset.ytcBlocked;
        delete el.dataset.ytcBlockReason;
        hiddenTargets.delete(el);
    }

    // 현재 페이지에서 숨긴 모든 댓글 복원
    function restoreAllHidden() {
        for (const el of hiddenTargets.keys()) {
            el.style.display = "";
            delete el.dataset.ytcBlocked;
            delete el.dataset.ytcBlockReason;
        }
        hiddenTargets.clear();
        pageBlockedCount = 0;
    }

    // 변경된 현재 페이지 차단 수를 탭 배지에 동기화
    function syncBadge(count) {
        if (count === lastReportedBadgeCount) return;
        lastReportedBadgeCount = count;
        sendBackgroundMessage({ action: "updateBadge", pageCount: count });
    }

    // 댓글 목록을 검사해 스팸을 숨기고 신규 차단 내역을 일괄 보고
    function scanComments() {
        if (!state.enabled) return;

        pruneHiddenTargets();
        const newNicknames = [];
        const nodes = document.querySelectorAll(COMMENT_SELECTOR);

        for (const commentEl of nodes) {
            if (isRedundantRenderer(commentEl)) continue;

            const rawName = extractAuthorName(commentEl);
            const rawContent = extractCommentContent(commentEl);
            if (!rawName.trim() && !rawContent.trim()) continue;

            const signature = `${rawName}\0${rawContent}`;
            if (evaluatedComments.get(commentEl) === signature) continue;
            evaluatedComments.set(commentEl, signature);

            const target = getHideTarget(commentEl);
            const match = matchComment(
                { author: rawName, content: rawContent },
                compiledRules,
                { blockCommentContent: state.blockCommentContent }
            );
            if (!match) {
                if (hiddenTargets.get(target) === commentEl) {
                    restoreTarget(target);
                }
                continue;
            }

            if (target.dataset.ytcBlocked !== "true") {
                target.style.display = "none";
                target.dataset.ytcBlocked = "true";
                hiddenTargets.set(target, commentEl);
            }
            target.dataset.ytcBlockReason = `${match.target}:${match.sourceType}:${match.rule}`;

            const normalizedAuthor = normalizeText(rawName);
            const countKey = `${normalizedAuthor}\0${match.target}:${match.rule}`;
            if (countedComments.get(commentEl) !== countKey) {
                countedComments.set(commentEl, countKey);
                newNicknames.push(normalizedAuthor || match.rule);
            }
        }

        pageBlockedCount = hiddenTargets.size;

        if (newNicknames.length > 0) {
            lastReportedBadgeCount = pageBlockedCount;
            sendBackgroundMessage({
                action: "recordBlocked",
                nicknames: newNicknames,
                pageCount: pageBlockedCount
            });
        } else {
            syncBadge(pageBlockedCount);
        }
    }

    // DOM 변경 후 디바운스된 댓글 재검사 예약
    function scheduleScan() {
        if (!state.enabled) return;
        if (scanTimer) clearTimeout(scanTimer);
        scanTimer = setTimeout(() => {
            scanTimer = null;
            scanComments();
        }, 100);
    }

    // MutationObserver와 대기 중인 검사 타이머 정리
    function stopObserver() {
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        if (scanTimer) {
            clearTimeout(scanTimer);
            scanTimer = null;
        }
    }

    // 추가된 DOM 노드가 댓글 또는 본문 요소를 포함하는지 판별
    function isRelevantNode(node) {
        if (node.nodeType !== Node.ELEMENT_NODE) return false;
        if (node.matches && (
            node.matches(COMMENT_SELECTOR) ||
            node.matches("ytd-comment-thread-renderer") ||
            node.matches("#author-text") ||
            node.matches("#content-text")
        )) {
            return true;
        }
        return Boolean(node.querySelector && node.querySelector(`${COMMENT_SELECTOR}, #content-text`));
    }

    // 동적 로드 댓글 감지를 위한 MutationObserver 시작
    function startObserver() {
        if (!state.enabled || observer || !document.body) return;

        observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                if (mutation.type !== "childList") continue;
                if (mutation.target && mutation.target.closest && mutation.target.closest("#content-text, #author-text")) {
                    scheduleScan();
                    return;
                }
                for (const node of mutation.addedNodes) {
                    if (isRelevantNode(node)) {
                        scheduleScan();
                        return;
                    }
                }
            }
        });

        observer.observe(document.body, { childList: true, subtree: true });
    }

    // 설정 변경 시 규칙을 재컴파일하고 댓글 표시 및 감시 상태 갱신
    function applySettings() {
        compiledRules = compileRules(state.customKeywords, state.customRegexPatterns);

        if (!state.enabled) {
            stopObserver();
            restoreAllHidden();
            syncBadge(0);
            return;
        }

        restoreAllHidden();
        evaluatedComments = new WeakMap();
        scanComments();
        startObserver();
    }

    // 유튜브 SPA 화면 전환 시 페이지 단위 차단 상태 초기화
    function handleSpaNavigation() {
        restoreAllHidden();
        countedComments = new WeakMap();
        evaluatedComments = new WeakMap();
        lastReportedBadgeCount = -1;
        syncBadge(0);

        if (state.enabled) {
            scheduleScan();
            startObserver();
        }
    }

    chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace !== "local") return;
        let shouldReapply = false;

        if (changes.enabled) {
            state.enabled = changes.enabled.newValue !== false;
            shouldReapply = true;
        }
        if (changes.blockCommentContent) {
            state.blockCommentContent = changes.blockCommentContent.newValue !== false;
            shouldReapply = true;
        }
        if (changes.customKeywords) {
            state.customKeywords = Array.isArray(changes.customKeywords.newValue) ? changes.customKeywords.newValue : [];
            shouldReapply = true;
        }
        if (changes.customRegexPatterns) {
            state.customRegexPatterns = Array.isArray(changes.customRegexPatterns.newValue) ? changes.customRegexPatterns.newValue : [];
            shouldReapply = true;
        }

        if (shouldReapply) {
            applySettings();
        }
    });

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message && message.action === "getPageStats") {
            pruneHiddenTargets();
            sendResponse({ pageBlockedCount });
        }
        return false;
    });

    window.addEventListener("yt-navigate-finish", handleSpaNavigation);
    window.addEventListener("pagehide", stopObserver);
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) applySettings();
    });

    chrome.storage.local.get(["enabled", "blockCommentContent", "customKeywords", "customRegexPatterns"], (data) => {
        state = {
            enabled: data.enabled !== false,
            blockCommentContent: data.blockCommentContent !== false,
            customKeywords: Array.isArray(data.customKeywords) ? data.customKeywords : [],
            customRegexPatterns: Array.isArray(data.customRegexPatterns) ? data.customRegexPatterns : []
        };
        applySettings();
    });
})();
