// GET /api/openapi.json: the OpenAPI 3.1 description of the whole API (rendered at /docs).
import { buildOpenApiDocument } from "@/lib/openapi/document";

export function GET(request: Request) {
  // The first "server" in the spec is the address the docs were opened on,
  // so "Try it out" on a preview deployment calls that preview, not production
  const origin = new URL(request.url).origin;

  return Response.json(buildOpenApiDocument(origin), {
    headers: {
      // Other tools (editor.swagger.io, Postman ...) may load the spec from the browser
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
  });
}
