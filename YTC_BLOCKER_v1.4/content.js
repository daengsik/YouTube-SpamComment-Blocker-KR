(() => {
    const {
        STORAGE_DEFAULTS,
        normalizeText,
        validateRegexList,
        compileRules,
        matchComment,
        extractQuickTokens,
        formatBlockReason
    } = globalThis.YTCBlocker;

    const COMMENT_SELECTOR = "ytd-comment-view-model, ytd-comment-renderer";
    const MENU_TRIGGER_SELECTOR = "#action-menu, ytd-menu-renderer";
    const MENU_LIST_SELECTOR = "ytd-menu-popup-renderer tp-yt-paper-listbox#items, ytd-menu-popup-renderer #items, yt-sheet-view-model yt-list-view-model, tp-yt-iron-dropdown yt-list-view-model, ytd-popup-container yt-list-view-model";
    const STYLE_ID = "ytc-blocker-styles";
    const MODAL_BACKDROP_ID = "ytc-pattern-modal-backdrop";
    const MENU_CONTEXT_TTL_MS = 2500;
    const SVG_NS = "http://www.w3.org/2000/svg";

    const INJECTED_STYLES = `
        .ytc-blocked-placeholder {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            margin: 6px 0 12px;
            padding: 8px 12px;
            border-radius: 10px;
            background: var(--yt-spec-badge-chip-background, rgba(0, 0, 0, 0.05));
            border: 1px solid var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.1));
            color: var(--yt-spec-text-secondary, #606060);
            font-family: "Roboto", "Arial", sans-serif;
            font-size: 13px;
            line-height: 1.4;
            box-sizing: border-box;
        }
        html[dark] .ytc-blocked-placeholder {
            background: var(--yt-spec-badge-chip-background, rgba(255, 255, 255, 0.08));
            border-color: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.12));
            color: var(--yt-spec-text-secondary, #aaaaaa);
        }
        .ytc-blocked-placeholder.ytc-revealed {
            margin-bottom: 6px;
            border-style: dashed;
        }
        .ytc-placeholder-info {
            display: flex;
            align-items: center;
            gap: 8px;
            min-width: 0;
            flex: 1;
            flex-wrap: wrap;
        }
        .ytc-placeholder-icon {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            color: var(--yt-spec-text-secondary, #606060);
            flex-shrink: 0;
        }
        html[dark] .ytc-placeholder-icon {
            color: var(--yt-spec-text-secondary, #aaaaaa);
        }
        .ytc-placeholder-label {
            font-weight: 500;
            color: var(--yt-spec-text-primary, #0f0f0f);
            white-space: nowrap;
        }
        html[dark] .ytc-placeholder-label {
            color: var(--yt-spec-text-primary, #f1f1f1);
        }
        .ytc-placeholder-reason {
            font-size: 12px;
            color: var(--yt-spec-text-secondary, #606060);
            background: var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.06));
            padding: 2px 8px;
            border-radius: 999px;
            max-width: 320px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        html[dark] .ytc-placeholder-reason {
            color: var(--yt-spec-text-secondary, #aaaaaa);
            background: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.1));
        }
        .ytc-eye-btn {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            border: none;
            background: transparent;
            color: var(--yt-spec-text-secondary, #606060);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            flex-shrink: 0;
            padding: 0;
            transition: background-color 0.15s ease, color 0.15s ease;
        }
        html[dark] .ytc-eye-btn {
            color: var(--yt-spec-text-secondary, #aaaaaa);
        }
        .ytc-eye-btn:hover {
            background: var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.1));
            color: var(--yt-spec-text-primary, #0f0f0f);
        }
        html[dark] .ytc-eye-btn:hover {
            background: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.14));
            color: var(--yt-spec-text-primary, #f1f1f1);
        }
        .ytc-eye-btn:focus-visible {
            outline: 2px solid var(--yt-spec-call-to-action, #065fd4);
            outline-offset: 2px;
        }
        .ytc-menu-expanded {
            max-height: calc(100vh - 24px) !important;
            max-width: calc(100vw - 24px) !important;
            height: auto !important;
            width: auto !important;
            overflow: visible !important;
            overflow-x: visible !important;
            overflow-y: visible !important;
        }
        .ytc-menu-popup-expanded {
            min-width: 196px !important;
        }
        .ytc-menu-item {
            display: flex;
            align-items: center;
            gap: 12px;
            min-height: 36px;
            padding: 0 16px;
            font-family: "Roboto", "Arial", sans-serif;
            font-size: 14px;
            line-height: 20px;
            font-weight: 400;
            color: var(--yt-spec-text-primary, #0f0f0f);
            background: transparent;
            cursor: pointer;
            user-select: none;
            box-sizing: border-box;
            white-space: nowrap;
            border-top: 1px solid var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.1));
        }
        html[dark] .ytc-menu-item {
            color: var(--yt-spec-text-primary, #f1f1f1);
            border-top-color: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.12));
        }
        .ytc-menu-item:hover,
        .ytc-menu-item:focus-visible {
            background: var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.08));
            outline: none;
        }
        html[dark] .ytc-menu-item:hover,
        html[dark] .ytc-menu-item:focus-visible {
            background: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.1));
        }
        .ytc-menu-item-icon {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 24px;
            height: 24px;
            flex-shrink: 0;
            color: var(--yt-spec-text-primary, #0f0f0f);
        }
        html[dark] .ytc-menu-item-icon {
            color: var(--yt-spec-text-primary, #f1f1f1);
        }
        #ytc-pattern-modal-backdrop {
            position: fixed;
            inset: 0;
            z-index: 2147483000;
            background: rgba(0, 0, 0, 0.56);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
            box-sizing: border-box;
        }
        .ytc-modal {
            width: 100%;
            max-width: 560px;
            max-height: 92vh;
            overflow-y: auto;
            background: var(--yt-spec-menu-background, #ffffff);
            color: var(--yt-spec-text-primary, #0f0f0f);
            border: 1px solid var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.12));
            border-radius: 14px;
            box-shadow: 0 16px 40px rgba(0, 0, 0, 0.28);
            padding: 16px 20px;
            display: flex;
            flex-direction: column;
            gap: 10px;
            font-family: "Roboto", "Arial", sans-serif;
            font-size: 13px;
            line-height: 1.45;
            box-sizing: border-box;
        }
        .ytc-source-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px;
        }
        @media (max-width: 520px) {
            .ytc-source-grid {
                grid-template-columns: 1fr;
            }
        }
        html[dark] .ytc-modal {
            background: var(--yt-spec-menu-background, #212121);
            color: var(--yt-spec-text-primary, #f1f1f1);
            border-color: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.14));
        }
        .ytc-modal-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
        }
        .ytc-modal-title {
            margin: 0;
            font-size: 16px;
            font-weight: 700;
            color: var(--yt-spec-text-primary, #0f0f0f);
        }
        html[dark] .ytc-modal-title {
            color: var(--yt-spec-text-primary, #f1f1f1);
        }
        .ytc-modal-close {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            border: none;
            background: transparent;
            color: var(--yt-spec-text-secondary, #606060);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            padding: 0;
        }
        html[dark] .ytc-modal-close {
            color: var(--yt-spec-text-secondary, #aaaaaa);
        }
        .ytc-modal-close:hover {
            background: var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.08));
            color: var(--yt-spec-text-primary, #0f0f0f);
        }
        html[dark] .ytc-modal-close:hover {
            background: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.12));
            color: var(--yt-spec-text-primary, #f1f1f1);
        }
        .ytc-source-box {
            background: var(--yt-spec-badge-chip-background, rgba(0, 0, 0, 0.04));
            border: 1px solid var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.1));
            border-radius: 10px;
            padding: 10px 12px;
            display: flex;
            flex-direction: column;
            gap: 6px;
        }
        html[dark] .ytc-source-box {
            background: var(--yt-spec-badge-chip-background, rgba(255, 255, 255, 0.06));
            border-color: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.12));
        }
        .ytc-source-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }
        .ytc-source-label {
            font-size: 12px;
            font-weight: 600;
            color: var(--yt-spec-text-secondary, #606060);
        }
        html[dark] .ytc-source-label {
            color: var(--yt-spec-text-secondary, #aaaaaa);
        }
        .ytc-mini-btn {
            padding: 3px 10px;
            border-radius: 999px;
            border: 1px solid var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.14));
            background: transparent;
            color: var(--yt-spec-call-to-action, #065fd4);
            font-size: 11.5px;
            font-weight: 600;
            cursor: pointer;
            font-family: inherit;
        }
        html[dark] .ytc-mini-btn {
            border-color: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.16));
            color: var(--yt-spec-call-to-action, #3ea6ff);
        }
        .ytc-mini-btn:hover:not(:disabled) {
            background: var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.06));
        }
        .ytc-mini-btn:disabled {
            opacity: 0.45;
            cursor: not-allowed;
        }
        .ytc-source-text {
            user-select: text;
            -webkit-user-select: text;
            cursor: text;
            font-size: 13px;
            word-break: break-word;
            white-space: pre-wrap;
            max-height: 88px;
            overflow-y: auto;
            color: var(--yt-spec-text-primary, #0f0f0f);
        }
        html[dark] .ytc-source-text {
            color: var(--yt-spec-text-primary, #f1f1f1);
        }
        .ytc-token-section {
            display: flex;
            flex-direction: column;
            gap: 6px;
        }
        .ytc-token-row {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
        }
        .ytc-token-chip {
            padding: 4px 10px;
            border-radius: 999px;
            border: 1px solid var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.14));
            background: var(--yt-spec-badge-chip-background, rgba(0, 0, 0, 0.04));
            color: var(--yt-spec-text-primary, #0f0f0f);
            font-size: 12px;
            font-family: inherit;
            cursor: pointer;
            max-width: 180px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        html[dark] .ytc-token-chip {
            border-color: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.16));
            background: var(--yt-spec-badge-chip-background, rgba(255, 255, 255, 0.08));
            color: var(--yt-spec-text-primary, #f1f1f1);
        }
        .ytc-token-chip:hover {
            background: var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.1));
        }
        html[dark] .ytc-token-chip:hover {
            background: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.16));
        }
        .ytc-mode-group {
            display: inline-flex;
            gap: 6px;
        }
        .ytc-mode-btn {
            padding: 6px 14px;
            border-radius: 999px;
            border: 1px solid var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.16));
            background: transparent;
            color: var(--yt-spec-text-secondary, #606060);
            font-size: 12.5px;
            font-weight: 600;
            font-family: inherit;
            cursor: pointer;
        }
        html[dark] .ytc-mode-btn {
            border-color: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.18));
            color: var(--yt-spec-text-secondary, #aaaaaa);
        }
        .ytc-mode-btn.ytc-active {
            background: var(--yt-spec-call-to-action, #065fd4);
            border-color: transparent;
            color: #ffffff;
        }
        html[dark] .ytc-mode-btn.ytc-active {
            background: var(--yt-spec-call-to-action, #3ea6ff);
            color: #0f0f0f;
        }
        .ytc-input {
            width: 100%;
            padding: 9px 12px;
            border-radius: 8px;
            border: 1px solid var(--yt-spec-outline, rgba(0, 0, 0, 0.22));
            background: transparent;
            color: var(--yt-spec-text-primary, #0f0f0f);
            font-size: 13.5px;
            font-family: inherit;
            box-sizing: border-box;
        }
        html[dark] .ytc-input {
            border-color: var(--yt-spec-outline, rgba(255, 255, 255, 0.22));
            color: var(--yt-spec-text-primary, #f1f1f1);
        }
        .ytc-input:focus {
            outline: none;
            border-color: var(--yt-spec-call-to-action, #065fd4);
        }
        html[dark] .ytc-input:focus {
            border-color: var(--yt-spec-call-to-action, #3ea6ff);
        }
        .ytc-hint-group {
            display: flex;
            flex-direction: column;
            gap: 2px;
        }
        .ytc-selection-hint {
            font-size: 12px;
            color: var(--yt-spec-call-to-action, #065fd4);
            display: none;
        }
        html[dark] .ytc-selection-hint {
            color: var(--yt-spec-call-to-action, #3ea6ff);
        }
        .ytc-selection-hint.ytc-visible {
            display: block;
        }
        .ytc-hint {
            font-size: 12px;
            color: var(--yt-spec-text-secondary, #606060);
            min-height: 18px;
        }
        html[dark] .ytc-hint {
            color: var(--yt-spec-text-secondary, #aaaaaa);
        }
        .ytc-hint.ytc-hint-match {
            color: #16a34a;
        }
        html[dark] .ytc-hint.ytc-hint-match {
            color: #4ade80;
        }
        .ytc-hint.ytc-hint-error {
            color: #dc2626;
        }
        html[dark] .ytc-hint.ytc-hint-error {
            color: #f87171;
        }
        .ytc-checkbox-row {
            display: none;
            align-items: center;
            gap: 8px;
            font-size: 12.5px;
            color: var(--yt-spec-text-primary, #0f0f0f);
            cursor: pointer;
            user-select: none;
        }
        html[dark] .ytc-checkbox-row {
            color: var(--yt-spec-text-primary, #f1f1f1);
        }
        .ytc-checkbox-row.ytc-visible {
            display: flex;
        }
        .ytc-modal-footer {
            display: flex;
            justify-content: flex-end;
            gap: 8px;
            margin-top: 2px;
        }
        .ytc-btn {
            height: 36px;
            padding: 0 16px;
            border-radius: 999px;
            font-size: 13px;
            font-weight: 600;
            font-family: inherit;
            cursor: pointer;
            border: 1px solid transparent;
        }
        .ytc-btn-secondary {
            background: transparent;
            color: var(--yt-spec-text-primary, #0f0f0f);
            border-color: var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.16));
        }
        html[dark] .ytc-btn-secondary {
            color: var(--yt-spec-text-primary, #f1f1f1);
            border-color: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.18));
        }
        .ytc-btn-secondary:hover {
            background: var(--yt-spec-10-percent-layer, rgba(0, 0, 0, 0.08));
        }
        html[dark] .ytc-btn-secondary:hover {
            background: var(--yt-spec-10-percent-layer, rgba(255, 255, 255, 0.1));
        }
        .ytc-btn-primary {
            background: var(--yt-spec-call-to-action, #065fd4);
            color: #ffffff;
        }
        html[dark] .ytc-btn-primary {
            background: var(--yt-spec-call-to-action, #3ea6ff);
            color: #0f0f0f;
        }
        .ytc-btn-primary:disabled {
            opacity: 0.45;
            cursor: not-allowed;
        }
    `;

    let state = {
        enabled: STORAGE_DEFAULTS.enabled,
        blockCommentContent: STORAGE_DEFAULTS.blockCommentContent,
        customKeywords: [],
        customRegexPatterns: []
    };

    let compiledRules = compileRules();
    let observer = null;
    let popupObserver = null;
    let observedPopupContainer = null;
    let scanTimer = null;
    let menuInjectTimers = [];
    let menuContextSeq = 0;
    let activeMenuContext = null;
    let activeModalCleanup = null;
    let countedComments = new WeakMap();
    let evaluatedComments = new WeakMap();
    const hiddenTargets = new Map();
    const expandedShadowWrappers = new Set();
    let pageBlockedCount = 0;
    let lastReportedBadgeCount = -1;

    // 페이지에 확장 UI용 스타일시트를 한 번만 삽입
    function ensureStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const styleEl = document.createElement("style");
        styleEl.id = STYLE_ID;
        styleEl.textContent = INJECTED_STYLES;
        const mountPoint = document.head || document.documentElement;
        if (mountPoint) {
            mountPoint.appendChild(styleEl);
        }
    }

    // 지정된 태그와 속성으로 SVG 하위 요소 생성
    function createSvgNode(tag, attrs) {
        const node = document.createElementNS(SVG_NS, tag);
        for (const [key, value] of Object.entries(attrs)) {
            node.setAttribute(key, value);
        }
        return node;
    }

    // 차단 자리 표시와 메뉴 및 모달에 사용할 SVG 아이콘 생성
    function createSvgIcon(kind, size = 18) {
        const svg = createSvgNode("svg", {
            width: String(size),
            height: String(size),
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "2",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "aria-hidden": "true"
        });

        if (kind === "shield") {
            svg.append(
                createSvgNode("path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" }),
                createSvgNode("line", { x1: "9", y1: "9", x2: "15", y2: "15" }),
                createSvgNode("line", { x1: "15", y1: "9", x2: "9", y2: "15" })
            );
            return svg;
        }

        if (kind === "eye") {
            svg.append(
                createSvgNode("path", { d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" }),
                createSvgNode("circle", { cx: "12", cy: "12", r: "3" })
            );
            return svg;
        }

        if (kind === "eye-off") {
            svg.append(
                createSvgNode("path", { d: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" }),
                createSvgNode("path", { d: "M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" }),
                createSvgNode("path", { d: "M14.12 14.12a3 3 0 1 1-4.24-4.24" }),
                createSvgNode("line", { x1: "1", y1: "1", x2: "23", y2: "23" })
            );
            return svg;
        }

        svg.append(
            createSvgNode("line", { x1: "18", y1: "6", x2: "6", y2: "18" }),
            createSvgNode("line", { x1: "6", y1: "6", x2: "18", y2: "18" })
        );
        return svg;
    }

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

    // 차단 자리 표시의 사유 배지 텍스트 갱신
    function updatePlaceholderReason(placeholder, match) {
        const reasonEl = placeholder.querySelector(".ytc-placeholder-reason");
        if (!reasonEl) return;
        const reasonText = formatBlockReason(match);
        reasonEl.textContent = reasonText;
        reasonEl.style.display = reasonText ? "" : "none";
    }

    // 차단된 댓글의 원문 표시 및 다시 숨기기 상태 전환
    function setPlaceholderRevealed(target, entry, revealed) {
        entry.revealed = Boolean(revealed);
        target.style.display = entry.revealed ? "" : "none";
        entry.placeholder.classList.toggle("ytc-revealed", entry.revealed);

        const labelEl = entry.placeholder.querySelector(".ytc-placeholder-label");
        if (labelEl) {
            labelEl.textContent = entry.revealed ? "차단된 댓글 (표시 중)" : "차단된 댓글";
        }

        const eyeBtn = entry.placeholder.querySelector(".ytc-eye-btn");
        if (eyeBtn) {
            eyeBtn.textContent = "";
            eyeBtn.appendChild(createSvgIcon(entry.revealed ? "eye-off" : "eye", 18));
            eyeBtn.setAttribute("aria-label", entry.revealed ? "차단된 댓글 다시 숨기기" : "차단된 댓글 보기");
            eyeBtn.setAttribute("aria-pressed", String(entry.revealed));
            eyeBtn.title = entry.revealed ? "다시 숨기기" : "댓글 보기";
        }
    }

    // 차단된 댓글 자리에 표시할 자리 표시 요소와 눈 토글 버튼 생성
    function createBlockedPlaceholder(target, match) {
        const placeholder = document.createElement("div");
        placeholder.className = "ytc-blocked-placeholder";
        placeholder.dataset.ytcPlaceholder = "true";

        const info = document.createElement("div");
        info.className = "ytc-placeholder-info";

        const iconWrap = document.createElement("span");
        iconWrap.className = "ytc-placeholder-icon";
        iconWrap.appendChild(createSvgIcon("shield", 14));

        const label = document.createElement("span");
        label.className = "ytc-placeholder-label";
        label.textContent = "차단된 댓글";

        const reason = document.createElement("span");
        reason.className = "ytc-placeholder-reason";
        const reasonText = formatBlockReason(match);
        reason.textContent = reasonText;
        if (!reasonText) {
            reason.style.display = "none";
        }

        info.append(iconWrap, label, reason);

        const eyeBtn = document.createElement("button");
        eyeBtn.type = "button";
        eyeBtn.className = "ytc-eye-btn";
        eyeBtn.setAttribute("aria-label", "차단된 댓글 보기");
        eyeBtn.setAttribute("aria-pressed", "false");
        eyeBtn.title = "댓글 보기";
        eyeBtn.appendChild(createSvgIcon("eye", 18));
        eyeBtn.addEventListener("click", () => {
            const entry = hiddenTargets.get(target);
            if (!entry) return;
            setPlaceholderRevealed(target, entry, !entry.revealed);
        });

        placeholder.append(info, eyeBtn);
        return placeholder;
    }

    // DOM에서 분리된 숨김 대상과 자리 표시를 정리하고 페이지 차단 수 갱신
    function pruneHiddenTargets() {
        for (const [target, entry] of hiddenTargets.entries()) {
            if (!target.isConnected) {
                if (entry.placeholder) {
                    entry.placeholder.remove();
                }
                hiddenTargets.delete(target);
            }
        }
        pageBlockedCount = hiddenTargets.size;
    }

    // 숨김 처리한 단일 컨테이너와 자리 표시 복원
    function restoreTarget(target) {
        const entry = hiddenTargets.get(target);
        if (entry && entry.placeholder) {
            entry.placeholder.remove();
        }
        target.style.display = "";
        delete target.dataset.ytcBlocked;
        delete target.dataset.ytcBlockReason;
        hiddenTargets.delete(target);
    }

    // 현재 페이지에서 숨긴 모든 댓글과 자리 표시 복원
    function restoreAllHidden() {
        for (const [target, entry] of hiddenTargets.entries()) {
            if (entry && entry.placeholder) {
                entry.placeholder.remove();
            }
            target.style.display = "";
            delete target.dataset.ytcBlocked;
            delete target.dataset.ytcBlockReason;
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

    // 댓글 목록을 검사해 스팸을 자리 표시로 숨기고 신규 차단 내역을 일괄 보고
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
                const existing = hiddenTargets.get(target);
                if (existing && existing.commentEl === commentEl) {
                    restoreTarget(target);
                }
                continue;
            }

            const existing = hiddenTargets.get(target);
            if (!existing) {
                ensureStyles();
                target.style.display = "none";
                target.dataset.ytcBlocked = "true";
                const placeholder = createBlockedPlaceholder(target, match);
                if (target.parentNode) {
                    target.parentNode.insertBefore(placeholder, target);
                }
                hiddenTargets.set(target, { commentEl, placeholder, revealed: false, match });
            } else {
                existing.match = match;
                updatePlaceholderReason(existing.placeholder, match);
                if (!existing.placeholder.isConnected && target.parentNode) {
                    target.parentNode.insertBefore(existing.placeholder, target);
                }
                if (!existing.revealed) {
                    target.style.display = "none";
                }
                target.dataset.ytcBlocked = "true";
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

    // 예약된 메뉴 주입 타이머 전체 취소
    function clearMenuInjectTimers() {
        for (const timer of menuInjectTimers) {
            clearTimeout(timer);
        }
        menuInjectTimers = [];
    }

    // 팝업 메뉴에 주입한 확장 메뉴 항목과 크기 확장 스타일 제거
    function removeInjectedMenuItems(root = document) {
        for (const item of root.querySelectorAll(".ytc-menu-item")) {
            item.remove();
        }
        for (const el of root.querySelectorAll(".ytc-menu-expanded, .ytc-menu-popup-expanded")) {
            el.classList.remove("ytc-menu-expanded", "ytc-menu-popup-expanded");
        }
        for (const wrapper of expandedShadowWrappers) {
            if (typeof wrapper.style.removeProperty === "function") {
                wrapper.style.removeProperty("max-height");
                wrapper.style.removeProperty("max-width");
                wrapper.style.removeProperty("height");
                wrapper.style.removeProperty("width");
                wrapper.style.removeProperty("overflow");
                wrapper.style.removeProperty("overflow-x");
                wrapper.style.removeProperty("overflow-y");
            } else {
                wrapper.style.maxHeight = "";
                wrapper.style.maxWidth = "";
                wrapper.style.height = "";
                wrapper.style.width = "";
                wrapper.style.overflow = "";
            }
        }
        expandedShadowWrappers.clear();
    }

    // Shadow DOM 내부 래퍼의 크기와 스크롤 제약을 우선순위 높게 해제
    function expandShadowWrapper(wrapper) {
        if (!wrapper) return;
        if (typeof wrapper.style.setProperty === "function") {
            wrapper.style.setProperty("max-height", "none", "important");
            wrapper.style.setProperty("max-width", "none", "important");
            wrapper.style.setProperty("height", "auto", "important");
            wrapper.style.setProperty("width", "auto", "important");
            wrapper.style.setProperty("overflow", "visible", "important");
            wrapper.style.setProperty("overflow-x", "visible", "important");
            wrapper.style.setProperty("overflow-y", "visible", "important");
        } else {
            wrapper.style.maxHeight = "none";
            wrapper.style.maxWidth = "none";
            wrapper.style.height = "auto";
            wrapper.style.width = "auto";
            wrapper.style.overflow = "visible";
        }
        expandedShadowWrappers.add(wrapper);
    }

    // 확장된 드롭다운이 화면 밖으로 벗어나지 않도록 위치 보정
    function clampDropdownToViewport(dropdown) {
        if (!dropdown || typeof dropdown.getBoundingClientRect !== "function") return;
        const rect = dropdown.getBoundingClientRect();
        if (!rect || (rect.width === 0 && rect.height === 0)) return;
        const margin = 12;
        if (typeof window.innerWidth === "number" && rect.right > window.innerWidth - margin) {
            const currentLeft = parseFloat(dropdown.style.left);
            if (!Number.isNaN(currentLeft)) {
                const shift = rect.right - (window.innerWidth - margin);
                dropdown.style.left = `${Math.max(margin, currentLeft - shift)}px`;
            }
        }
        if (typeof window.innerHeight === "number" && rect.bottom > window.innerHeight - margin) {
            const currentTop = parseFloat(dropdown.style.top);
            if (!Number.isNaN(currentTop)) {
                const shift = rect.bottom - (window.innerHeight - margin);
                dropdown.style.top = `${Math.max(margin, currentTop - shift)}px`;
            }
        }
    }

    // 메뉴 목록부터 팝업 루트까지 모든 상위 래퍼의 크기·스크롤 제약 해제
    function expandMenuContainer(container) {
        const popupContainer = document.querySelector("ytd-popup-container");
        let cur = container;
        let dropdown = null;

        while (cur && cur !== popupContainer && cur !== document.body && cur !== document.documentElement) {
            if (!cur.classList.contains("ytc-menu-expanded")) {
                cur.classList.add("ytc-menu-expanded");
            }
            if (cur.matches && cur.matches("ytd-menu-popup-renderer, yt-sheet-view-model, tp-yt-paper-listbox")) {
                if (!cur.classList.contains("ytc-menu-popup-expanded")) {
                    cur.classList.add("ytc-menu-popup-expanded");
                }
            }
            if (cur.style.maxHeight) cur.style.maxHeight = "";
            if (cur.style.height) cur.style.height = "";
            if (cur.style.maxWidth) cur.style.maxWidth = "";
            if (cur.style.width) cur.style.width = "";

            if (cur.shadowRoot) {
                for (const wrapper of cur.shadowRoot.querySelectorAll("#contentWrapper, .dropdown-content")) {
                    expandShadowWrapper(wrapper);
                }
            }

            if (cur.matches && cur.matches("tp-yt-iron-dropdown")) {
                dropdown = cur;
            }
            cur = cur.parentElement;
        }

        if (dropdown) {
            clampDropdownToViewport(dropdown);
        }
    }

    // 활성 댓글 메뉴 컨텍스트와 예약 타이머 및 주입 항목 초기화
    function clearActiveMenuContext() {
        activeMenuContext = null;
        clearMenuInjectTimers();
        removeInjectedMenuItems();
    }

    // 열려 있는 패턴 추가 모달과 이벤트 리스너 정리
    function closePatternModal() {
        if (activeModalCleanup) {
            const cleanup = activeModalCleanup;
            activeModalCleanup = null;
            cleanup();
        }
        const stale = document.getElementById(MODAL_BACKDROP_ID);
        if (stale) {
            stale.remove();
        }
    }

    // 요소와 상위 팝업 체인이 화면에 실제로 표시되는지 판별
    function isMenuElementVisible(el, stopAt) {
        let cur = el;
        while (cur && cur !== stopAt && cur !== document.body && cur !== document.documentElement) {
            if (cur.hidden) return false;
            if (cur.style && cur.style.display === "none") return false;
            if (cur.getAttribute && cur.getAttribute("aria-hidden") === "true") return false;
            if (typeof window.getComputedStyle === "function") {
                const computed = window.getComputedStyle(cur);
                if (computed && (computed.display === "none" || computed.visibility === "hidden")) {
                    return false;
                }
            }
            cur = cur.parentElement;
        }
        if (typeof el.getBoundingClientRect === "function") {
            const rect = el.getBoundingClientRect();
            if (rect && rect.width === 0 && rect.height === 0) {
                return false;
            }
        }
        return true;
    }

    // 현재 표시 중인 유튜브 댓글 액션 메뉴 목록 컨테이너 탐색
    function findVisibleMenuContainer() {
        const popupContainer = document.querySelector("ytd-popup-container");
        const scopes = popupContainer ? [popupContainer, document] : [document];

        for (const scope of scopes) {
            const candidates = scope.querySelectorAll(MENU_LIST_SELECTOR);
            let fallback = null;

            for (const candidate of candidates) {
                if (!isMenuElementVisible(candidate, popupContainer)) continue;
                if (candidate.children && candidate.children.length > 0) {
                    return candidate;
                }
                if (!fallback) {
                    fallback = candidate;
                }
            }
            if (fallback) return fallback;
        }
        return null;
    }

    // 댓글 정보로 키워드 또는 정규식을 입력해 즉시 차단하는 모달 표시
    function openPatternModal({ author = "", content = "" }) {
        closePatternModal();
        ensureStyles();

        let mode = "keyword";
        let selectionHintTimer = null;

        const backdrop = document.createElement("div");
        backdrop.id = MODAL_BACKDROP_ID;

        const dialog = document.createElement("div");
        dialog.className = "ytc-modal";
        dialog.setAttribute("role", "dialog");
        dialog.setAttribute("aria-modal", "true");
        dialog.setAttribute("aria-labelledby", "ytcPatternModalTitle");

        const header = document.createElement("div");
        header.className = "ytc-modal-header";

        const title = document.createElement("h2");
        title.id = "ytcPatternModalTitle";
        title.className = "ytc-modal-title";
        title.textContent = "차단 패턴 추가";

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "ytc-modal-close";
        closeBtn.setAttribute("aria-label", "닫기");
        closeBtn.title = "닫기";
        closeBtn.appendChild(createSvgIcon("close", 16));
        closeBtn.addEventListener("click", closePatternModal);

        header.append(title, closeBtn);

        const authorBox = document.createElement("div");
        authorBox.className = "ytc-source-box";

        const authorHead = document.createElement("div");
        authorHead.className = "ytc-source-head";

        const authorLabel = document.createElement("span");
        authorLabel.className = "ytc-source-label";
        authorLabel.textContent = "작성자 닉네임";

        const useAuthorBtn = document.createElement("button");
        useAuthorBtn.type = "button";
        useAuthorBtn.className = "ytc-mini-btn";
        useAuthorBtn.textContent = "닉네임 사용";
        useAuthorBtn.disabled = !author;

        authorHead.append(authorLabel, useAuthorBtn);

        const authorText = document.createElement("div");
        authorText.className = "ytc-source-text";
        authorText.textContent = author || "(없음)";

        authorBox.append(authorHead, authorText);

        const contentBox = document.createElement("div");
        contentBox.className = "ytc-source-box";

        const contentHead = document.createElement("div");
        contentHead.className = "ytc-source-head";

        const contentLabel = document.createElement("span");
        contentLabel.className = "ytc-source-label";
        contentLabel.textContent = "댓글 내용";

        const useContentBtn = document.createElement("button");
        useContentBtn.type = "button";
        useContentBtn.className = "ytc-mini-btn";
        useContentBtn.textContent = "본문 전체";
        useContentBtn.disabled = !content;

        contentHead.append(contentLabel, useContentBtn);

        const contentText = document.createElement("div");
        contentText.className = "ytc-source-text";
        contentText.textContent = content || "(없음)";

        contentBox.append(contentHead, contentText);

        const tokens = extractQuickTokens(content, 6);
        let tokenSection = null;
        if (tokens.length > 0) {
            tokenSection = document.createElement("div");
            tokenSection.className = "ytc-token-section";

            const tokenLabel = document.createElement("span");
            tokenLabel.className = "ytc-source-label";
            tokenLabel.textContent = "빠른 단어 선택";

            const tokenRow = document.createElement("div");
            tokenRow.className = "ytc-token-row";

            for (const token of tokens) {
                const chip = document.createElement("button");
                chip.type = "button";
                chip.className = "ytc-token-chip";
                chip.textContent = token;
                chip.addEventListener("click", () => {
                    patternInput.value = token;
                    patternInput.focus();
                    updatePreview();
                });
                tokenRow.appendChild(chip);
            }

            tokenSection.append(tokenLabel, tokenRow);
        }

        const modeGroup = document.createElement("div");
        modeGroup.className = "ytc-mode-group";
        modeGroup.setAttribute("role", "radiogroup");
        modeGroup.setAttribute("aria-label", "차단 규칙 유형");

        const keywordModeBtn = document.createElement("button");
        keywordModeBtn.type = "button";
        keywordModeBtn.className = "ytc-mode-btn ytc-active";
        keywordModeBtn.setAttribute("role", "radio");
        keywordModeBtn.setAttribute("aria-checked", "true");
        keywordModeBtn.textContent = "키워드";

        const regexModeBtn = document.createElement("button");
        regexModeBtn.type = "button";
        regexModeBtn.className = "ytc-mode-btn";
        regexModeBtn.setAttribute("role", "radio");
        regexModeBtn.setAttribute("aria-checked", "false");
        regexModeBtn.textContent = "정규식";

        modeGroup.append(keywordModeBtn, regexModeBtn);

        const patternInput = document.createElement("input");
        patternInput.type = "text";
        patternInput.id = "ytcPatternInput";
        patternInput.className = "ytc-input";
        patternInput.autocomplete = "off";
        patternInput.placeholder = "차단할 키워드를 입력하거나 위 텍스트를 선택하세요";

        const hintGroup = document.createElement("div");
        hintGroup.className = "ytc-hint-group";

        const selectionHint = document.createElement("div");
        selectionHint.className = "ytc-selection-hint";
        selectionHint.textContent = "선택한 텍스트를 패턴에 입력했습니다";

        const matchHint = document.createElement("div");
        matchHint.className = "ytc-hint";

        hintGroup.append(selectionHint, matchHint);

        const checkboxRow = document.createElement("label");
        checkboxRow.className = "ytc-checkbox-row";

        const enableContentCheckbox = document.createElement("input");
        enableContentCheckbox.type = "checkbox";
        enableContentCheckbox.checked = true;

        const checkboxText = document.createElement("span");
        checkboxText.textContent = "댓글 내용 차단도 함께 활성화";

        checkboxRow.append(enableContentCheckbox, checkboxText);

        const footer = document.createElement("div");
        footer.className = "ytc-modal-footer";

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "ytc-btn ytc-btn-secondary";
        cancelBtn.textContent = "취소";
        cancelBtn.addEventListener("click", closePatternModal);

        const submitBtn = document.createElement("button");
        submitBtn.type = "button";
        submitBtn.className = "ytc-btn ytc-btn-primary";
        submitBtn.textContent = "패턴 추가 및 차단";
        submitBtn.disabled = true;

        footer.append(cancelBtn, submitBtn);

        // 현재 입력된 패턴의 유효성과 댓글 일치 여부 계산
        function evaluateDraft() {
            const raw = patternInput.value.trim();
            if (!raw) {
                return { valid: false, empty: true, raw: "", matchesAuthor: false, matchesContent: false };
            }

            if (mode === "regex") {
                const checked = validateRegexList([raw]);
                if (checked.valid.length === 0) {
                    return { valid: false, invalidRegex: true, raw, matchesAuthor: false, matchesContent: false };
                }
                const regex = new RegExp(raw, "i");
                return {
                    valid: true,
                    raw,
                    matchesAuthor: author.length >= 2 && regex.test(author),
                    matchesContent: Boolean(content) && regex.test(content)
                };
            }

            const lower = raw.toLowerCase();
            return {
                valid: true,
                raw,
                matchesAuthor: author.length >= 2 && author.toLowerCase().includes(lower),
                matchesContent: Boolean(content) && content.toLowerCase().includes(lower)
            };
        }

        // 실시간 패턴 일치 안내와 제출 버튼 및 내용 차단 체크박스 상태 갱신
        function updatePreview() {
            const result = evaluateDraft();
            submitBtn.disabled = !result.valid;
            checkboxRow.classList.toggle("ytc-visible", Boolean(result.valid && !state.blockCommentContent && result.matchesContent));

            if (result.empty) {
                matchHint.className = "ytc-hint";
                matchHint.textContent = "위 닉네임이나 본문을 드래그해 선택하거나 직접 패턴을 입력하세요.";
                return;
            }

            if (result.invalidRegex) {
                matchHint.className = "ytc-hint ytc-hint-error";
                matchHint.textContent = "올바르지 않은 정규식 문법입니다.";
                return;
            }

            const matchedTargets = [];
            if (result.matchesAuthor) matchedTargets.push("닉네임");
            if (result.matchesContent) matchedTargets.push("댓글 내용");

            if (matchedTargets.length > 0) {
                matchHint.className = "ytc-hint ytc-hint-match";
                matchHint.textContent = `일치 미리보기: ${matchedTargets.join(", ")}`;
                return;
            }

            matchHint.className = "ytc-hint";
            matchHint.textContent = "현재 댓글과 일치하지 않지만 규칙으로 추가할 수 있습니다.";
        }

        // 미리보기 박스 내 드래그 선택 텍스트를 패턴 입력창에 복사
        function handlePreviewSelection(boxEl) {
            const selection = window.getSelection();
            if (!selection || selection.rangeCount === 0) return;
            if (!boxEl.contains(selection.anchorNode) || !boxEl.contains(selection.focusNode)) return;
            const picked = normalizeText(selection.toString());
            if (!picked) return;

            patternInput.value = picked;
            selectionHint.classList.add("ytc-visible");
            if (selectionHintTimer) clearTimeout(selectionHintTimer);
            selectionHintTimer = setTimeout(() => {
                selectionHint.classList.remove("ytc-visible");
                selectionHintTimer = null;
            }, 2200);
            updatePreview();
        }

        // 키워드와 정규식 규칙 유형 전환
        function setMode(nextMode) {
            mode = nextMode;
            const isKeyword = mode === "keyword";
            keywordModeBtn.classList.toggle("ytc-active", isKeyword);
            keywordModeBtn.setAttribute("aria-checked", String(isKeyword));
            regexModeBtn.classList.toggle("ytc-active", !isKeyword);
            regexModeBtn.setAttribute("aria-checked", String(!isKeyword));
            patternInput.placeholder = isKeyword
                ? "차단할 키워드를 입력하거나 위 텍스트를 선택하세요"
                : "정규식 패턴 입력 (예: 텔레그램|카톡)";
            updatePreview();
        }

        // 검증된 패턴을 스토리지에 추가해 즉시 차단 반영
        function handleSubmit() {
            const result = evaluateDraft();
            if (!result.valid) return;
            submitBtn.disabled = true;

            chrome.storage.local.get(["customKeywords", "customRegexPatterns"], (data) => {
                const patch = {};

                if (mode === "keyword") {
                    const current = Array.isArray(data.customKeywords) ? data.customKeywords : [];
                    const lower = result.raw.toLowerCase();
                    const exists = current.some((item) => typeof item === "string" && item.toLowerCase() === lower);
                    if (!exists) {
                        patch.customKeywords = [...current, result.raw];
                    }
                } else {
                    const current = Array.isArray(data.customRegexPatterns) ? data.customRegexPatterns : [];
                    if (!current.includes(result.raw)) {
                        patch.customRegexPatterns = [...current, result.raw];
                    }
                }

                if (!state.blockCommentContent && result.matchesContent && enableContentCheckbox.checked) {
                    patch.blockCommentContent = true;
                }

                if (Object.keys(patch).length === 0) {
                    closePatternModal();
                    return;
                }

                chrome.storage.local.set(patch, () => {
                    closePatternModal();
                });
            });
        }

        useAuthorBtn.addEventListener("click", () => {
            if (!author) return;
            patternInput.value = author;
            patternInput.focus();
            updatePreview();
        });

        useContentBtn.addEventListener("click", () => {
            if (!content) return;
            patternInput.value = content;
            patternInput.focus();
            updatePreview();
        });

        authorText.addEventListener("mouseup", () => handlePreviewSelection(authorText));
        authorText.addEventListener("keyup", () => handlePreviewSelection(authorText));
        contentText.addEventListener("mouseup", () => handlePreviewSelection(contentText));
        contentText.addEventListener("keyup", () => handlePreviewSelection(contentText));

        keywordModeBtn.addEventListener("click", () => setMode("keyword"));
        regexModeBtn.addEventListener("click", () => setMode("regex"));
        patternInput.addEventListener("input", updatePreview);
        patternInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                handleSubmit();
            }
        });
        submitBtn.addEventListener("click", handleSubmit);

        backdrop.addEventListener("click", (event) => {
            if (event.target === backdrop) {
                closePatternModal();
            }
        });

        // 모달이 열린 상태에서 Escape 키 입력 시 닫기 처리
        function handleEscape(event) {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            closePatternModal();
        }

        document.addEventListener("keydown", handleEscape, true);

        const sourceGrid = document.createElement("div");
        sourceGrid.className = "ytc-source-grid";
        sourceGrid.append(authorBox, contentBox);

        dialog.append(header, sourceGrid);
        if (tokenSection) {
            dialog.appendChild(tokenSection);
        }
        dialog.append(modeGroup, patternInput, hintGroup, checkboxRow, footer);
        backdrop.appendChild(dialog);
        (document.body || document.documentElement).appendChild(backdrop);

        activeModalCleanup = () => {
            document.removeEventListener("keydown", handleEscape, true);
            if (selectionHintTimer) {
                clearTimeout(selectionHintTimer);
                selectionHintTimer = null;
            }
            backdrop.remove();
        };

        updatePreview();
        patternInput.focus();
    }

    // 댓글 액션 메뉴 팝업에 차단 패턴 추가 메뉴 항목 주입
    function tryInjectMenuItem() {
        if (!activeMenuContext) return false;
        if (Date.now() - activeMenuContext.openedAt >= MENU_CONTEXT_TTL_MS) {
            activeMenuContext = null;
            return false;
        }

        const container = findVisibleMenuContainer();
        if (!container) return false;

        const existing = container.querySelector(".ytc-menu-item");
        if (existing && existing.dataset.ytcContextId === activeMenuContext.id) {
            if (container.lastElementChild !== existing) {
                container.appendChild(existing);
            }
            expandMenuContainer(container);
            return true;
        }

        ensureStyles();
        removeInjectedMenuItems();

        const menuItem = document.createElement("div");
        menuItem.className = "ytc-menu-item";
        menuItem.setAttribute("role", "menuitem");
        menuItem.tabIndex = 0;
        menuItem.dataset.ytcContextId = activeMenuContext.id;

        const iconWrap = document.createElement("span");
        iconWrap.className = "ytc-menu-item-icon";
        iconWrap.appendChild(createSvgIcon("shield", 18));

        const label = document.createElement("span");
        label.textContent = "차단 패턴 추가";

        menuItem.append(iconWrap, label);

        // 메뉴 항목 선택 시 팝업을 닫고 패턴 추가 모달 열기
        function activateMenuItem(event) {
            event.preventDefault();
            event.stopPropagation();

            const dropdown = menuItem.closest("tp-yt-iron-dropdown");
            if (dropdown && typeof dropdown.close === "function") {
                try {
                    dropdown.close();
                } catch {}
            }
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true }));

            const snapshot = activeMenuContext
                ? { author: activeMenuContext.author, content: activeMenuContext.content }
                : { author: "", content: "" };
            clearActiveMenuContext();
            openPatternModal(snapshot);
        }

        menuItem.addEventListener("click", activateMenuItem);
        menuItem.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                activateMenuItem(event);
            }
        });

        container.appendChild(menuItem);
        expandMenuContainer(container);
        return true;
    }

    // 유튜브 팝업 컨테이너의 속성 및 자식 변경 감시 시작
    function ensurePopupObserver() {
        const popupContainer = document.querySelector("ytd-popup-container");
        if (!popupContainer) return;
        if (popupObserver && observedPopupContainer === popupContainer) return;

        if (popupObserver) {
            popupObserver.disconnect();
        }
        observedPopupContainer = popupContainer;
        popupObserver = new MutationObserver(() => {
            if (activeMenuContext) {
                tryInjectMenuItem();
            }
        });
        popupObserver.observe(popupContainer, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["style", "aria-hidden", "hidden", "class", "opened"]
        });
    }

    // 메뉴 클릭 직후 팝업 렌더링 시점에 맞춰 메뉴 항목 주입 예약
    function scheduleMenuInjection() {
        clearMenuInjectTimers();
        ensurePopupObserver();
        tryInjectMenuItem();
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => {
                ensurePopupObserver();
                tryInjectMenuItem();
            });
        }
        for (const delay of [60, 180, 360]) {
            const timer = setTimeout(() => {
                menuInjectTimers = menuInjectTimers.filter((id) => id !== timer);
                ensurePopupObserver();
                tryInjectMenuItem();
            }, delay);
            menuInjectTimers.push(timer);
        }
    }

    // 이벤트 경로에서 댓글 액션 메뉴 트리거와 소속 댓글 요소 탐색
    function resolveCommentMenuClick(event) {
        const rawTarget = event && event.target;
        const fallbackEl = rawTarget && rawTarget.nodeType === Node.ELEMENT_NODE
            ? rawTarget
            : rawTarget && rawTarget.parentElement
                ? rawTarget.parentElement
                : null;
        const path = event && typeof event.composedPath === "function"
            ? event.composedPath()
            : fallbackEl
                ? [fallbackEl]
                : [];
        let trigger = null;
        let commentEl = null;

        for (const node of path) {
            if (!node || node.nodeType !== Node.ELEMENT_NODE) continue;
            if (node.id === MODAL_BACKDROP_ID || (node.classList && node.classList.contains("ytc-menu-item"))) {
                return { ignored: true, commentEl: null };
            }
            if (!trigger && node.matches && node.matches(MENU_TRIGGER_SELECTOR)) {
                trigger = node;
            }
            if (!commentEl && node.matches && node.matches(COMMENT_SELECTOR)) {
                commentEl = node;
            }
        }

        if (fallbackEl && typeof fallbackEl.closest === "function") {
            if (fallbackEl.closest(".ytc-menu-item") || fallbackEl.closest(`#${MODAL_BACKDROP_ID}`)) {
                return { ignored: true, commentEl: null };
            }
            if (!trigger) {
                trigger = fallbackEl.closest(MENU_TRIGGER_SELECTOR);
            }
            if (!commentEl) {
                commentEl = fallbackEl.closest(COMMENT_SELECTOR);
            }
        }

        if (!trigger && commentEl) {
            for (const node of path) {
                if (!node || node.nodeType !== Node.ELEMENT_NODE) continue;
                if (node.matches && node.matches("button, yt-icon-button")) {
                    const label = (node.getAttribute && node.getAttribute("aria-label")) || "";
                    if (/작업|메뉴|더보기|action|more|menu/i.test(label)) {
                        trigger = node;
                        break;
                    }
                }
            }
        }

        if (!commentEl && trigger && typeof trigger.closest === "function") {
            commentEl = trigger.closest(COMMENT_SELECTOR);
        }

        return { ignored: false, commentEl: trigger && commentEl ? commentEl : null };
    }

    // 댓글과 비댓글 메뉴 버튼 클릭을 구분해 메뉴 컨텍스트 기록
    function handleDocumentClick(event) {
        const resolved = resolveCommentMenuClick(event);
        if (resolved.ignored) return;

        if (resolved.commentEl) {
            menuContextSeq += 1;
            activeMenuContext = {
                id: String(menuContextSeq),
                commentEl: resolved.commentEl,
                author: normalizeText(extractAuthorName(resolved.commentEl)),
                content: normalizeText(extractCommentContent(resolved.commentEl)),
                openedAt: Date.now()
            };
            scheduleMenuInjection();
            return;
        }

        clearActiveMenuContext();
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

    // MutationObserver와 팝업 감시기 및 대기 타이머 정리
    function stopObserver() {
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        if (popupObserver) {
            popupObserver.disconnect();
            popupObserver = null;
            observedPopupContainer = null;
        }
        if (scanTimer) {
            clearTimeout(scanTimer);
            scanTimer = null;
        }
        clearMenuInjectTimers();
    }

    // 추가된 DOM 노드가 댓글 또는 본문 요소를 포함하는지 판별
    function isRelevantNode(node) {
        if (node.nodeType !== Node.ELEMENT_NODE) return false;
        if (node.dataset && node.dataset.ytcPlaceholder === "true") return false;
        if (node.id === MODAL_BACKDROP_ID || node.classList.contains("ytc-menu-item")) return false;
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

    // 동적 로드 댓글과 팝업 메뉴 감지를 위한 MutationObserver 시작
    function startObserver() {
        ensurePopupObserver();
        if (!state.enabled || observer || !document.body) return;

        observer = new MutationObserver((mutations) => {
            let shouldScan = false;
            let shouldCheckMenu = false;

            for (const mutation of mutations) {
                if (activeMenuContext && mutation.target && mutation.target.closest && mutation.target.closest("ytd-popup-container")) {
                    shouldCheckMenu = true;
                }
                if (mutation.type !== "childList") continue;
                if (mutation.target && mutation.target.closest && mutation.target.closest("#content-text, #author-text")) {
                    shouldScan = true;
                    continue;
                }
                for (const node of mutation.addedNodes) {
                    if (activeMenuContext && node.nodeType === Node.ELEMENT_NODE && node.matches && node.matches("ytd-popup-container")) {
                        ensurePopupObserver();
                        shouldCheckMenu = true;
                    }
                    if (!shouldScan && isRelevantNode(node)) {
                        shouldScan = true;
                    }
                }
            }

            if (shouldCheckMenu) {
                tryInjectMenuItem();
            }
            if (shouldScan) {
                scheduleScan();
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

    // 유튜브 SPA 화면 전환 시 페이지 단위 차단 상태와 열린 모달 초기화
    function handleSpaNavigation() {
        closePatternModal();
        clearActiveMenuContext();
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

    document.addEventListener("click", handleDocumentClick, true);
    window.addEventListener("yt-navigate-finish", handleSpaNavigation);
    window.addEventListener("pagehide", () => {
        stopObserver();
        closePatternModal();
        clearActiveMenuContext();
    });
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
