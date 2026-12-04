if (typeof importScripts === "function") {
    importScripts("shared.js");
}

const { STORAGE_DEFAULTS, MAX_STORED_NICKNAMES, DEFAULT_REGEX_SOURCES, validateRegexList } = globalThis.YTCBlocker;

let writeQueue = Promise.resolve();

// 다중 탭 환경에서 스토리지 읽기-수정-쓰기 작업을 순차 직렬화
function enqueueWrite(task) {
    writeQueue = writeQueue.then(task, task);
    return writeQueue;
}

// 지정 탭의 확장 아이콘 배지 숫자 및 색상 갱신
function updateTabBadge(tabId, pageCount) {
    if (typeof tabId !== "number") return;
    const count = Math.max(0, Number(pageCount) || 0);
    const text = count > 0 ? String(count) : "";

    chrome.action.setBadgeText({ tabId, text }).catch(() => {});

    if (count > 0) {
        chrome.action.setBadgeBackgroundColor({ tabId, color: "#e53935" }).catch(() => {});
        if (typeof chrome.action.setBadgeTextColor === "function") {
            chrome.action.setBadgeTextColor({ tabId, color: "#ffffff" }).catch(() => {});
        }
    }
}

// 누락된 기본 설정 초기화 및 구버전 설정 마이그레이션
async function initializeStorage() {
    const existing = await chrome.storage.local.get(null);
    const patch = {};

    for (const [key, defaultValue] of Object.entries(STORAGE_DEFAULTS)) {
        if (existing[key] === undefined) {
            patch[key] = Array.isArray(defaultValue) ? defaultValue.slice() : defaultValue;
        }
    }

    if (existing.darkMode === undefined && typeof existing.darkmode === "boolean") {
        patch.darkMode = existing.darkmode;
    }

    if (Array.isArray(existing.customRegexPatterns)) {
        const defaultSet = new Set(DEFAULT_REGEX_SOURCES);
        const { valid } = validateRegexList(existing.customRegexPatterns.filter((item) => typeof item === "string"));
        const sanitized = valid.filter((pattern) => !defaultSet.has(pattern));
        if (sanitized.length !== existing.customRegexPatterns.length || sanitized.some((item, i) => item !== existing.customRegexPatterns[i])) {
            patch.customRegexPatterns = sanitized;
        }
    } else if (existing.customRegexPatterns !== undefined) {
        patch.customRegexPatterns = [];
    }

    if (Object.keys(patch).length > 0) {
        await chrome.storage.local.set(patch);
    }

    if (existing.darkmode !== undefined) {
        await chrome.storage.local.remove("darkmode");
    }
}

// 차단 횟수 누적 및 고유 차단 닉네임 상한 내 저장
async function persistBlockedBatch(nicknames) {
    const data = await chrome.storage.local.get(["blockedCount", "blockedNicknames", "nicknameCollectionEnabled"]);
    const nextCount = (Number(data.blockedCount) || 0) + nicknames.length;
    const patch = { blockedCount: nextCount };

    if (data.nicknameCollectionEnabled !== false) {
        const current = Array.isArray(data.blockedNicknames)
            ? data.blockedNicknames.filter((item) => typeof item === "string" && item.length > 0)
            : [];
        const seen = new Set(current);
        for (const name of nicknames) {
            if (!seen.has(name)) {
                seen.add(name);
                current.push(name);
            }
        }
        patch.blockedNicknames = current.length > MAX_STORED_NICKNAMES
            ? current.slice(current.length - MAX_STORED_NICKNAMES)
            : current;
    }

    await chrome.storage.local.set(patch);
}

chrome.runtime.onInstalled.addListener(() => {
    enqueueWrite(initializeStorage).catch(() => {});
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || typeof message !== "object") return false;
    const tabId = sender && sender.tab ? sender.tab.id : undefined;

    if (message.action === "updateBadge") {
        updateTabBadge(tabId, message.pageCount);
        sendResponse({ ok: true });
        return false;
    }

    if (message.action === "recordBlocked") {
        const nicknames = Array.isArray(message.nicknames)
            ? message.nicknames.filter((item) => typeof item === "string" && item.length > 0)
            : [];

        updateTabBadge(tabId, message.pageCount);

        if (nicknames.length === 0) {
            sendResponse({ ok: true });
            return false;
        }

        enqueueWrite(() => persistBlockedBatch(nicknames))
            .then(() => sendResponse({ ok: true }))
            .catch(() => sendResponse({ ok: false }));
        return true;
    }

    return false;
});
