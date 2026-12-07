import { describe, expect, it } from "vitest";
import {
  renderSwaggerUiHtml,
  SWAGGER_UI_ASSETS,
  SWAGGER_UI_VERSION,
} from "./swagger-ui";

describe("Swagger UI page", () => {
  const html = renderSwaggerUiHtml();

  it("loads the pinned Swagger UI version with SRI hashes", () => {
    for (const asset of Object.values(SWAGGER_UI_ASSETS)) {
      expect(asset.url).toContain(`swagger-ui-dist@${SWAGGER_UI_VERSION}/`);
      expect(html).toContain(`integrity="${asset.integrity}"`);
    }
  });

  it("points Swagger UI at our own spec", () => {
    expect(html).toContain('"url":"/api/openapi.json"');
    expect(html).toContain('"queryConfigEnabled":false');
  });
});
