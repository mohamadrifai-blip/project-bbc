export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

type DbError = { code?: string; message?: string } | null | undefined;

/** Turns a database or Auth error into a message a user can act on. */
export function toUserMessage(error: DbError): string {
  switch (error?.code) {
    case "23505":
      return "This already exists. Use a different code or name.";
    case "42501":
      return "You don't have permission to do this.";
    case "23503":
      return "This refers to a record that doesn't exist or is still in use.";
    // Raised by our own database rules: their messages are written for users.
    case "23514":
    case "P0001":
    case "P0002":
    case "22023":
      return error.message ?? "This change is not allowed.";
    default:
      return "Something went wrong. Please try again.";
  }
}

export function fail(error: DbError | string): ActionResult {
  return { ok: false, error: typeof error === "string" ? error : toUserMessage(error) };
}
