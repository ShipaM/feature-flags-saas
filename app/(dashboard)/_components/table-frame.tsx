import { FC, ReactNode } from "react";

type TableFrameProps = {
  children: ReactNode;
};

// Rounded border around a table, with extra padding on the first and last columns
export const TableFrame: FC<TableFrameProps> = ({ children }) => (
  <div className="overflow-hidden rounded-lg border [&_tr>*:first-child]:pl-4 [&_tr>*:last-child]:pr-4">
    {children}
  </div>
);
