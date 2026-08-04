import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

interface Props {
  templateId: string;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Layer-scoped: a throwing template blacks out its own layer only. Other
 * layers on the channel are unaffected — design doc §16.
 */
export class LayerErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[hydra] template "${this.props.templateId}" threw:`, error, info.componentStack);
  }

  override render() {
    if (this.state.error) return null;
    return this.props.children;
  }
}
