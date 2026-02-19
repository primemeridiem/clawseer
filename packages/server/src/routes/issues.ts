import { Elysia, t } from "elysia";
import { queryIssues } from "../db.js";

export const issuesRoute = new Elysia().get(
  "/issues",
  ({ query }) => {
    const limit = Math.min(Number(query.limit ?? 50), 200);
    return queryIssues.all(limit);
  },
  {
    query: t.Object({
      limit: t.Optional(t.Numeric()),
    }),
  }
);
