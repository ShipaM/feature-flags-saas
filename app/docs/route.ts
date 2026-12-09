// GET /docs: interactive API documentation (Swagger UI) for /api/openapi.json.
// A route handler, not a page: Swagger UI is a ready-made HTML app and needs no React layout.
import { renderSwaggerUiHtml } from "@/lib/openapi/swagger-ui";

export const dynamic = "force-static"; // the HTML never changes between requests

export function GET() {
  return new Response(renderSwaggerUiHtml(), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
