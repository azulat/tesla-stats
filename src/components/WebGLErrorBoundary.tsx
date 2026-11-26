import React from 'react';

interface Props {
  fallbackLabel?: string;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
}

export class WebGLErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            textAlign: 'center',
            color: 'var(--ink-muted)',
            fontSize: '0.84rem',
          }}
        >
          {this.props.fallbackLabel ?? 'Vista 3D no disponible en este dispositivo.'}
        </div>
      );
    }
    return this.props.children;
  }
}
