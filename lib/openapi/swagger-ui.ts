// HTML page that renders Swagger UI for /api/openapi.json.
// Swagger UI is loaded from the jsDelivr CDN, pinned to one version, with Subresource
// Integrity (SRI): the browser refuses the file if even one byte differs from these hashes.
// To upgrade: change SWAGGER_UI_VERSION and recompute the three hashes
// (`openssl dgst -sha384 -binary <file> | openssl base64 -A` on the files of `npm pack swagger-ui-dist@<version>`).

export const SWAGGER_UI_VERSION = "5.36.0";

const CDN = `https://cdn.jsdelivr.net/npm/swagger-ui-dist@${SWAGGER_UI_VERSION}`;

export const SWAGGER_UI_ASSETS = {
  css: {
    url: `${CDN}/swagger-ui.css`,
    integrity:
      "sha384-z/AtSaOHGn5MJ5auAHXUypohywlIWLBZo1jeGmhdpVIbCnFhxAH92cwdV41oyINc",
  },
  bundle: {
    url: `${CDN}/swagger-ui-bundle.js`,
    integrity:
      "sha384-fUpRgC19yPykTqzdrUbdAg8NTiu16NEKf9U12J+IJWCg8/1mEI8f2+PEIz60Wyd+",
  },
  preset: {
    url: `${CDN}/swagger-ui-standalone-preset.js`,
    integrity:
      "sha384-My2aDM4r2Mbm3ybHcubKm9O9U8FEjvF/O5nGvE9YK5dzqOTbWEKa79RPJ1krdMaF",
  },
} as const;

// Every option is documented at
// https://swagger.io/docs/open-source-tools/swagger-ui/usage/configuration/
const SWAGGER_UI_CONFIG = {
  url: "/api/openapi.json", // where the spec comes from
  dom_id: "#swagger-ui", // where to render
  layout: "StandaloneLayout", // top bar + spec selector
  deepLinking: true, // every tag/operation gets its own URL (#/Flags/flag.create)
  displayOperationId: true, // show operationId (= tRPC procedure name) next to each path
  displayRequestDuration: true, // show how long "Try it out" took
  filter: true, // search box that filters by tag
  tryItOutEnabled: false, // the user clicks "Try it out" on purpose (some calls change data)
  persistAuthorization: true, // keep the API key after a page reload (localStorage)
  withCredentials: true, // send the session cookie with "Try it out"
  docExpansion: "list", // tags open, operations closed
  defaultModelsExpandDepth: 1, // "Schemas" section: show names, closed
  defaultModelExpandDepth: 3, // schema trees inside operations: 3 levels open
  defaultModelRendering: "example", // show the example first, the schema on the "Schema" tab
  showExtensions: true, // show x-required-role, x-trpc-procedure ...
  showCommonExtensions: true, // show pattern, maxLength ... of parameters
  showMutatedRequest: true, // show the request AFTER the interceptor
  requestSnippetsEnabled: true, // ready-made curl commands for every request
  requestSnippets: {
    generators: {
      curl_bash: { title: "cURL (bash)", syntax: "bash" },
      curl_powershell: { title: "cURL (PowerShell)", syntax: "powershell" },
      curl_cmd: { title: "cURL (CMD)", syntax: "bash" },
    },
    defaultExpanded: true,
  },
  syntaxHighlight: { activated: true, theme: "monokai" },
  supportedSubmitMethods: ["get", "post", "options"],
  validatorUrl: null, // do not send our spec to the public validator
  queryConfigEnabled: false, // ignore ?url=... in the address bar (no foreign specs on our domain)
};

export function renderSwaggerUiHtml(): string {
  const { css, bundle, preset } = SWAGGER_UI_ASSETS;
  // JSON.stringify + escaping "<" keeps the config safe inside <script>
  const config = JSON.stringify(SWAGGER_UI_CONFIG).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="Interactive API documentation of Feature Flags SaaS" />
    <title>API docs · Feature Flags SaaS</title>
    <link rel="icon" href="/favicon.ico" />
    <link
      rel="stylesheet"
      href="${css.url}"
      integrity="${css.integrity}"
      crossorigin="anonymous"
    />
    <style>
      body {
        margin: 0;
        background: #fafafa;
      }

      /* Hide the spec URL input of the top bar: this page shows only our own spec */
      .swagger-ui .topbar .download-url-wrapper {
        display: none;
      }

      .swagger-ui .topbar {
        background: #18181b;
      }

      .swagger-ui .info .title small.version-stamp {
        background: #16a34a;
      }
    </style>
  </head>

  <body>
    <noscript>
      Swagger UI needs JavaScript. The raw spec is at
      <a href="/api/openapi.json">/api/openapi.json</a>.
    </noscript>

    <div id="swagger-ui"></div>

    <script
      src="${bundle.url}"
      integrity="${bundle.integrity}"
      crossorigin="anonymous"
    ></script>
    <script
      src="${preset.url}"
      integrity="${preset.integrity}"
      crossorigin="anonymous"
    ></script>
    <script>
      window.addEventListener("load", function () {
        var config = ${config};
        config.presets = [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset];
        config.plugins = [SwaggerUIBundle.plugins.DownloadUrl];

        // Runs before every "Try it out" request: same-origin calls carry the session cookie
        config.requestInterceptor = function (request) {
          request.credentials = "same-origin";
          return request;
        };

        window.ui = SwaggerUIBundle(config);
      });
    </script>
  </body>
</html>`;
}
