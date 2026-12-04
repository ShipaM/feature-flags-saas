"use client";
import { FC } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/client";
import { UsageTable } from "./usage-table";

const num = (n: number) => n.toLocaleString("en-US");

const NOTICE = {
  warning: "You have used more than 80% of the monthly limit.",
  exceeded: "The monthly limit is exceeded. Your flags are still being served.",
};

export const UsagePanel: FC = () => {
  const trpc = useTRPC();
  const { data, isPending, isError } = useQuery(
    trpc.usage.summary.queryOptions(),
  );

  if (isPending) return <p role="status">Loading usage…</p>;
  if (isError)
    return <p role="alert">Could not load usage. Try again later.</p>;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2 rounded-lg border p-4">
        <p>
          Plan: <strong>{data.plan}</strong>
        </p>
        <p>
          {data.month}: {num(data.used)} of {num(data.limit)} flag read requests
        </p>
        <div
          role="progressbar"
          aria-label="Monthly limit used"
          aria-valuemin={0}
          aria-valuemax={data.limit}
          aria-valuenow={Math.min(data.used, data.limit)}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full bg-primary"
            style={{
              width: `${Math.min(100, (data.used / data.limit) * 100)}%`,
            }}
          />
        </div>
        {data.status !== "ok" && (
          <p role="alert" className="text-destructive">
            {NOTICE[data.status]}
          </p>
        )}
        {!data.upToDate && (
          <p role="status">The latest requests are not included right now.</p>
        )}
        <p className="text-sm text-muted-foreground">
          Only flag reads are counted. Days and months are in UTC.
        </p>
      </section>
      <UsageTable
        caption="This month by day"
        head={["Day", "Reads"]}
        rows={data.days.map((d) => ({
          key: d.day,
          cells: [d.day, num(d.reads)],
        }))}
      />
      <UsageTable
        caption="Monthly statements"
        head={["Month", "Reads", "Over limit"]}
        rows={data.statements.map((s) => ({
          key: s.month,
          cells: [s.month, num(s.reads), num(s.over)],
        }))}
      />
    </div>
  );
};
