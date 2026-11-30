import { format as formatDate } from "date-fns";
import { FC } from "react";

type DateTimeProps = {
  value: Date | string;
  format: string; // date-fns pattern, e.g. "dd.MM.yyyy HH:mm"
};

// Human-readable date with a machine-readable ISO value for assistive tech
export const DateTime: FC<DateTimeProps> = ({ value, format }) => (
  <time dateTime={new Date(value).toISOString()}>
    {formatDate(value, format)}
  </time>
);
