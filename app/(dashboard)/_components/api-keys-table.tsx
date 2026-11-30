"use client";
import { FC } from "react";
import {
  Table,
  TableBody,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ApiKey, KeyAction } from "../_types";
import { ApiKeyRow } from "./api-key-row";
import { TableEmptyRow } from "./table-empty-row";
import { TableFrame } from "./table-frame";
import { TableSkeleton } from "./table-skeleton";

const COLUMNS = 6;

type ApiKeysTableProps = {
  keys: ApiKey[] | undefined; // undefined while the list is loading
  rotate: KeyAction;
  revoke: KeyAction;
};

export const ApiKeysTable: FC<ApiKeysTableProps> = ({
  keys,
  rotate,
  revoke,
}) => (
  <TableFrame>
    <Table aria-busy={!keys}>
      <TableCaption className="sr-only">API keys</TableCaption>
      <TableHeader className="bg-muted/50">
        <TableRow className="hover:bg-transparent">
          <TableHead scope="col">Name</TableHead>
          <TableHead scope="col">Environment</TableHead>
          <TableHead scope="col">Key</TableHead>
          <TableHead scope="col">Created</TableHead>
          <TableHead scope="col">Status</TableHead>
          <TableHead scope="col">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {!keys && <TableSkeleton columns={COLUMNS} />}
        {keys?.length === 0 && (
          <TableEmptyRow colSpan={COLUMNS}>No API keys yet</TableEmptyRow>
        )}
        {keys?.map((k) => (
          <ApiKeyRow key={k.id} apiKey={k} rotate={rotate} revoke={revoke} />
        ))}
      </TableBody>
    </Table>
    {/* Always rendered so the live region exists before its text changes; aria-busy alone is rarely announced */}
    <p role="status" className="sr-only">
      {keys ? "" : "Loading API keys…"}
    </p>
  </TableFrame>
);
