import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback: (reset: () => void) => ReactNode;
}
interface State {
  error: Error | null;
}

/**
 * Catches a render-time crash in whatever it wraps, instead of letting it unmount the
 * whole app: there is no other safety net, React's default is a blank page. Scoped around
 * the active view in `App.tsx` (not the whole `.app`), so the safety bar and its STOP
 * button, rendered outside this boundary, stay operable no matter what the view's own
 * content does.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    console.error("A view crashed while rendering:", error, info.componentStack);
  }

  render() {
    if (this.state.error) return this.props.fallback(() => this.setState({ error: null }));
    return this.props.children;
  }
}
