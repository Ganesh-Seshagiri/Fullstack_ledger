'use client'

import React from 'react'
import { Button } from './ui/Button'

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            maxWidth: '520px',
            margin: '72px auto',
            padding: '24px',
            border: '1px solid var(--color-hairline)',
            borderRadius: 'var(--radius-card)',
            backgroundColor: 'var(--color-canvas)',
          }}
        >
          <h1 className="type-section-heading">Unable to render this view</h1>
          <p
            className="type-compact"
            style={{ color: 'var(--color-muted)', margin: '8px 0 16px' }}
          >
            {this.state.message}
          </p>
          <Button variant="primary" onClick={() => window.location.assign('/')}>
            Return to overview
          </Button>
        </div>
      )
    }

    return this.props.children
  }
}
