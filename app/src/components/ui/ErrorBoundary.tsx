import { Component, type ErrorInfo, type ReactNode } from 'react'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LoadError, generateErrorRef } from './States'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  error: Error | null
  /** Support reference for this failure, minted when it is caught; empty
   *  while nothing has failed. */
  errorRef: string
}

/** The board's Load error, for a render that threw. The thrown message is
 *  shown when there is one — it is the only specific thing known — under the
 *  reassurance that nothing the user saved was lost by a render failing. */
function DefaultFallback({ error, errorRef, onReset }: { error: Error; errorRef: string; onReset: () => void }) {
  const { t } = usePreferences()
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center p-8">
      <LoadError
        title={t('Something went wrong')}
        description={error.message || t('An unexpected error occurred.')}
        errorRef={errorRef}
        onRetry={onReset}
      />
    </div>
  )
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, errorRef: '' }

  static getDerivedStateFromError(error: Error): State {
    return { error, errorRef: generateErrorRef() }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      // The ref is logged with the error, so the one on screen can be matched
      // to its stack.
      // eslint-disable-next-line no-console
      console.error('[ErrorBoundary]', this.state.errorRef, error, info.componentStack)
    }
  }

  private reset = () => this.setState({ error: null, errorRef: '' })

  render() {
    if (this.state.error) {
      if (this.props.fallback) return this.props.fallback
      return (
<DefaultFallback error={this.state.error} errorRef={this.state.errorRef} onReset={this.reset} />
      )
    }

    return this.props.children
  }
}
