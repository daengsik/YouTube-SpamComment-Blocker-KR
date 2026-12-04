(() => {
    const STORAGE_DEFAULTS = Object.freeze({
        enabled: true,
        blockCommentContent: true,
        darkMode: false,
        nicknameCollectionEnabled: true,
        customKeywords: [],
        customRegexPatterns: [],
        blockedCount: 0,
        blockedNicknames: []
    });

    const MAX_STORED_NICKNAMES = 2000;

    const CORE_SPAM_KEYWORDS = Object.freeze([
        "i9", "l9", "19", "ㅣ9", "|9",
        "i_9", "l_9", "1_9", "ㅣ_9", "|_9",
        "i-9", "l-9", "1-9", "ㅣ-9", "|-9",
        "췌널", "챼널", "체널", "채널", "쳬널"
    ]);

    const DEFAULT_REGEX_SOURCES = Object.freeze(["_{6,}"]);

    // 텍스트의 앞뒤 공백과 보이지 않는 제어 문자 제거
    function normalizeText(text) {
        if (typeof text !== "string") return "";
        return text.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
    }

    // 줄바꿈 텍스트를 공백 제거 및 중복 제거된 배열로 변환
    function parseLines(text) {
        if (typeof text !== "string") return [];
        const seen = new Set();
        const result = [];
        for (const rawLine of text.split(/\r?\n/)) {
            const line = rawLine.trim();
            if (!line || seen.has(line)) continue;
            seen.add(line);
            result.push(line);
        }
        return result;
    }

    // 정규식 문자열 목록의 유효성을 검사해 정상/오류 항목 분리
    function validateRegexList(sources) {
        const valid = [];
        const invalid = [];
        const seenValid = new Set();
        const seenInvalid = new Set();
        const list = Array.isArray(sources) ? sources : [];

        for (const entry of list) {
            if (typeof entry !== "string") {
                const label = String(entry);
                if (!seenInvalid.has(label)) {
                    seenInvalid.add(label);
                    invalid.push(label);
                }
                continue;
            }
            const source = entry.trim();
            if (!source || seenValid.has(source)) continue;
            try {
                new RegExp(source, "i");
                seenValid.add(source);
                valid.push(source);
            } catch {
                if (!seenInvalid.has(source)) {
                    seenInvalid.add(source);
                    invalid.push(source);
                }
            }
        }

        return { valid, invalid };
    }

    // 기본 및 사용자 키워드와 정규식을 매칭용 규칙 객체로 컴파일
    function compileRules(customKeywords = [], customRegexPatterns = []) {
        const defaultKeywords = CORE_SPAM_KEYWORDS.slice();
        const sanitizedCustomKeywords = [];
        const seenKeywords = new Set();

        if (Array.isArray(customKeywords)) {
            for (const entry of customKeywords) {
                if (typeof entry !== "string") continue;
                const keyword = entry.trim();
                if (!keyword || seenKeywords.has(keyword)) continue;
                seenKeywords.add(keyword);
                sanitizedCustomKeywords.push(keyword);
            }
        }

        const patterns = [];
        const seenPatterns = new Set();

        for (const source of DEFAULT_REGEX_SOURCES) {
            seenPatterns.add(source);
            patterns.push({ source, regex: new RegExp(source, "i"), isDefault: true });
        }

        if (Array.isArray(customRegexPatterns)) {
            for (const entry of customRegexPatterns) {
                if (typeof entry !== "string") continue;
                const source = entry.trim();
                if (!source || seenPatterns.has(source)) continue;
                try {
                    const regex = new RegExp(source, "i");
                    seenPatterns.add(source);
                    patterns.push({ source, regex, isDefault: false });
                } catch {
                    continue;
                }
            }
        }

        return {
            defaultKeywords,
            customKeywords: sanitizedCustomKeywords,
            patterns
        };
    }

    // 작성자 이름이 활성 키워드 또는 정규식 규칙과 일치하는지 판별
    function matchAuthor(rawName, compiledRules) {
        const normalizedName = normalizeText(rawName);
        if (normalizedName.length < 2) return null;

        const rules = compiledRules || compileRules();
        const lowerName = normalizedName.toLowerCase();

        for (const keyword of rules.defaultKeywords) {
            if (lowerName.includes(keyword.toLowerCase())) {
                return { sourceType: "defaultKeyword", rule: keyword, normalizedName };
            }
        }

        for (const keyword of rules.customKeywords) {
            if (lowerName.includes(keyword.toLowerCase())) {
                return { sourceType: "customKeyword", rule: keyword, normalizedName };
            }
        }

        for (const pattern of rules.patterns) {
            if (pattern.regex.test(normalizedName)) {
                return {
                    sourceType: pattern.isDefault ? "defaultRegex" : "customRegex",
                    rule: pattern.source,
                    normalizedName
                };
            }
        }

        return null;
    }

    // 작성자 이름과 댓글 본문을 규칙에 대조해 차단 대상과 사유 판별
    function matchComment({ author = "", content = "" } = {}, compiledRules, options = {}) {
        const rules = compiledRules || compileRules();
        const authorMatch = matchAuthor(author, rules);
        if (authorMatch) {
            return {
                target: "author",
                sourceType: authorMatch.sourceType,
                rule: authorMatch.rule,
                normalizedText: authorMatch.normalizedName
            };
        }

        if (options.blockCommentContent !== false) {
            const normalizedText = normalizeText(content);
            if (normalizedText) {
                const lowerContent = normalizedText.toLowerCase();

                for (const keyword of rules.customKeywords) {
                    if (lowerContent.includes(keyword.toLowerCase())) {
                        return {
                            target: "content",
                            sourceType: "customKeyword",
                            rule: keyword,
                            normalizedText
                        };
                    }
                }

                for (const pattern of rules.patterns) {
                    if (!pattern.isDefault && pattern.regex.test(normalizedText)) {
                        return {
                            target: "content",
                            sourceType: "customRegex",
                            rule: pattern.source,
                            normalizedText
                        };
                    }
                }
            }
        }

        return null;
    }

    // 텍스트에서 빠른 차단 칩으로 사용할 대표 토큰 추출
    function extractQuickTokens(text, limit = 6) {
        const normalized = normalizeText(text);
        if (!normalized || limit <= 0) return [];
        const tokens = [];
        const seen = new Set();
        for (const raw of normalized.split(/[\s,.;:!?()[\]{}<>"'`~]+/)) {
            const token = raw.trim();
            if (token.length < 2 || token.length > 32) continue;
            const key = token.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            tokens.push(token);
            if (tokens.length >= limit) break;
        }
        return tokens;
    }

    // 매칭 결과를 사용자 표시용 차단 사유 문자열로 변환
    function formatBlockReason(match) {
        if (!match || typeof match !== "object") return "";
        const targetLabel = match.target === "author"
            ? "닉네임"
            : match.target === "content"
                ? "댓글 내용"
                : String(match.target || "");
        const rule = typeof match.rule === "string" ? match.rule.trim() : "";
        if (targetLabel && rule) return `${targetLabel} · ${rule}`;
        return targetLabel || rule;
    }

    const api = Object.freeze({
        STORAGE_DEFAULTS,
        MAX_STORED_NICKNAMES,
        CORE_SPAM_KEYWORDS,
        DEFAULT_REGEX_SOURCES,
        normalizeText,
        parseLines,
        validateRegexList,
        compileRules,
        matchAuthor,
        matchComment,
        extractQuickTokens,
        formatBlockReason
    });

    globalThis.YTCBlocker = api;

    if (typeof module !== "undefined" && module.exports) {
        module.exports = api;
    }
})();
