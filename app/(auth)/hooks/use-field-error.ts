import { useId } from "react";

export const useFieldError = (error?: string) => {
  const errorId = useId();
  const hasError = Boolean(error);

  return {
    errorId,
    errorProps: {
      "aria-invalid": hasError,
      "aria-describedby": hasError ? errorId : undefined,
    },
  };
};
