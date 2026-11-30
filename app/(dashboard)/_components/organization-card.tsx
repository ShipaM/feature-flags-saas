import { format } from "date-fns";
import { FC } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { caller } from "@/lib/trpc/server";

export const OrganizationCard: FC = async () => {
  const org = await caller.organization.current();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{org.name}</CardTitle>
      </CardHeader>
      <CardContent className="text-muted-foreground">
        Created {format(org.createdAt, "dd.MM.yyyy")}
      </CardContent>
    </Card>
  );
};
