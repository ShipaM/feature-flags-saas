import { FC } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TableFrame } from "./table-frame";

type Row = { key: string; cells: string[] };

type Props = { caption: string; head: string[]; rows: Row[] };

export const UsageTable: FC<Props> = ({ caption, head, rows }) => (
  <section className="flex flex-col gap-2">
    <h2 className="text-lg font-semibold">{caption}</h2>
    {rows.length === 0 ? (
      <p className="text-muted-foreground">No flag reads yet.</p>
    ) : (
      <TableFrame>
        <Table aria-label={caption}>
          <TableHeader>
            <TableRow>
              {head.map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.key}>
                {r.cells.map((c, i) => (
                  <TableCell key={head[i]}>{c}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableFrame>
    )}
  </section>
);
