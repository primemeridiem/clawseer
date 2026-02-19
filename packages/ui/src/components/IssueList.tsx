import React from "react";
import type { Issue } from "../api.js";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Props {
  issues: Issue[];
  onSelect: (issue: Issue) => void;
}

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

const TYPE_VARIANT: Record<string, string> = {
  "webhook.error": "bg-red-500/15 text-red-400 border-red-500/30",
  "session.stuck": "bg-orange-500/15 text-orange-400 border-orange-500/30",
  "message.processed": "bg-blue-500/15 text-blue-400 border-blue-500/30",
};

function typeClass(type: string) {
  return TYPE_VARIANT[type] ?? "bg-muted text-muted-foreground border-border";
}

export function IssueList({ issues, onSelect }: Props) {
  if (issues.length === 0) {
    return (
      <div className="flex items-center justify-center mt-16 text-muted-foreground text-sm">
        No issues detected. System looks healthy.
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="border-border hover:bg-transparent">
          <TableHead className="text-muted-foreground font-medium">Type</TableHead>
          <TableHead className="text-muted-foreground font-medium">Message</TableHead>
          <TableHead className="text-muted-foreground font-medium">Channel</TableHead>
          <TableHead className="text-muted-foreground font-medium text-right">Count</TableHead>
          <TableHead className="text-muted-foreground font-medium">Last seen</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {issues.map((issue) => (
          <TableRow
            key={issue.id}
            className="border-border cursor-pointer hover:bg-muted/50 transition-colors"
            onClick={() => onSelect(issue)}
          >
            <TableCell>
              <Badge
                variant="outline"
                className={`text-[11px] font-semibold ${typeClass(issue.type)}`}
              >
                {issue.type}
              </Badge>
            </TableCell>
            <TableCell className="max-w-xs break-words text-sm">{issue.message}</TableCell>
            <TableCell className="text-muted-foreground text-sm">{issue.channel ?? "—"}</TableCell>
            <TableCell className="text-right font-bold text-pink-400 text-sm">{issue.count}</TableCell>
            <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
              {relativeTime(issue.last_seen)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
