import { z } from "zod";
import { userRoleEnum } from "@/server/db/schema";
import { id } from "./common";

export const updateMemberRoleInput = z.object({
  id,
  role: z
    .enum(userRoleEnum.enumValues)
    .meta({ description: "New role of the member", examples: ["admin"] }),
});
