import * as Sentry from "@sentry/react";

export function reportError(error, context = {}) {
  const status = error?.response?.status;

  // Validation, missing resources, and other client responses are handled by the UI.
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return;
  }

  Sentry.withScope((scope) => {
    scope.setTag("error.source", "frontend");
    if (context.action) {
      scope.setTag("frontend.action", context.action);
    }

    scope.setContext("frontend", {
      ...context,
      route: window.location.pathname,
      ...(error?.config && {
        request: {
          method: error.config.method?.toUpperCase(),
          url: error.config.url,
          status,
        },
      }),
    });

    Sentry.captureException(error);
  });
}
