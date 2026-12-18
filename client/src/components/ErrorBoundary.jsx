import { Component } from "react";
import * as Sentry from "@sentry/react";

class ErrorBoundary extends Component {
  state = { hasError: false, eventId: null };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    const eventId = Sentry.captureException(error, {
      tags: { error_boundary: "root" },
      extra: {
        route: window.location.pathname,
        componentStack: errorInfo.componentStack,
      },
    });

    this.setState({ eventId });
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main
        role="alert"
        className="grid min-h-screen place-items-center bg-background px-6 text-white"
      >
        <section className="max-w-lg rounded-2xl border border-white/10 bg-surface p-8 text-center shadow-xl">
          <p className="mb-2 text-sm font-semibold text-purple-400">MSANII WANGU</p>
          <h1 className="text-2xl font-semibold">Something went wrong</h1>
          <p className="mt-3 text-gray-400">
            The app hit an unexpected problem. Reload the page to try again.
          </p>
          {this.state.eventId && (
            <p className="mt-4 text-sm text-gray-500">
              Reference: <code>{this.state.eventId}</code>
            </p>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-lg bg-primary px-5 py-3 font-semibold text-white transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
          >
            Reload app
          </button>
        </section>
      </main>
    );
  }
}

export default ErrorBoundary;
