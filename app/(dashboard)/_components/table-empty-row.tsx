import { FC, ReactNode } from "react";
import { TableCell, TableRow } from "@/components/ui/table";

type TableEmptyRowProps = {
  colSpan: number;
  children: ReactNode;
};

// Single full-width row shown when a table has no data
export const TableEmptyRow: FC<TableEmptyRowProps> = ({ colSpan, children }) => (
  <TableRow>
    <TableCell colSpan={colSpan} className="text-center text-muted-foreground">
      <span role="status" aria-live="polite">
        {children}
      </span>
    </TableCell>
  </TableRow>
);
