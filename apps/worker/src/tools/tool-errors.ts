export class ToolCallError extends Error {
  override name = "ToolCallError";
}

export class ToolNotAllowedError extends ToolCallError {
  override name = "ToolNotAllowedError";
}

export class CreditLimitError extends ToolCallError {
  override name = "CreditLimitError";
}

export class ToolResultError extends ToolCallError {
  override name = "ToolResultError";
}

export class ToolFailedError extends ToolCallError {
  override name = "ToolFailedError";
}
