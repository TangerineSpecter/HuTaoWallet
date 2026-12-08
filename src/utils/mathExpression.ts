export interface ExpressionResult {
  valid: boolean;
  value: number;
  hasOperator: boolean;
}

/**
 * 安全四则表达式求值（支持 + - * / × ÷ 与括号，不使用 eval / Function）。
 * 用于「记一笔」金额框快速计算如 38+12、180/3、(45+15)*2。
 */
export function evaluateAmountExpression(raw: string): ExpressionResult {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, value: NaN, hasOperator: false };

  const normalized = trimmed
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−－]/g, "-")
    .replace(/＋/g, "+")
    .replace(/＊/g, "*")
    .replace(/／/g, "/")
    .replace(/．/g, ".")
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/，/g, ",")
    .replace(/,/g, "")
    .replace(/\s+/g, "");

  if (!/^[0-9+\-*/().]+$/.test(normalized)) {
    return { valid: false, value: NaN, hasOperator: false };
  }

  const hasOperator = /[+\-*/()]/.test(normalized);
  if (!hasOperator) {
    const num = Number(normalized);
    if (!Number.isFinite(num) || num <= 0 || num > 1e12) {
      return { valid: false, value: NaN, hasOperator: false };
    }
    return { valid: true, value: Number(num.toFixed(2)), hasOperator: false };
  }

  let index = 0;

  function parseExpression(): number {
    let left = parseTerm();
    while (index < normalized.length && (normalized[index] === "+" || normalized[index] === "-")) {
      const op = normalized[index++];
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (index < normalized.length && (normalized[index] === "*" || normalized[index] === "/")) {
      const op = normalized[index++];
      const right = parseFactor();
      if (op === "/") {
        if (right === 0) return NaN;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor(): number {
    if (index >= normalized.length) return NaN;
    const ch = normalized[index];
    if (ch === "+") {
      index++;
      return parseFactor();
    }
    if (ch === "-") {
      index++;
      return -parseFactor();
    }
    if (ch === "(") {
      index++;
      const inner = parseExpression();
      if (normalized[index] !== ")") return NaN;
      index++;
      return inner;
    }
    const start = index;
    let dotCount = 0;
    while (index < normalized.length && (/[0-9]/.test(normalized[index]) || normalized[index] === ".")) {
      if (normalized[index] === ".") dotCount++;
      if (dotCount > 1) return NaN;
      index++;
    }
    if (index === start || (index === start + 1 && normalized[start] === ".")) return NaN;
    return Number(normalized.slice(start, index));
  }

  const result = parseExpression();
  if (index !== normalized.length || !Number.isFinite(result) || result <= 0 || result > 1e12) {
    return { valid: false, value: NaN, hasOperator };
  }
  const rounded = Number(result.toFixed(2));
  if (rounded <= 0) return { valid: false, value: NaN, hasOperator };
  return { valid: true, value: rounded, hasOperator };
}
