import { Component, type ReactNode } from 'react'

/** Ha egy oldal hibára fut, ne üres képernyő legyen, hanem egy újratöltés gomb. */
export default class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="space-y-3 p-6">
        <p className="text-zinc-300">Nem sikerült betölteni ezt az oldalt.</p>
        <p className="text-xs text-zinc-500">{this.state.error.message}</p>
        <button className="btn" onClick={() => location.reload()}>Újratöltés</button>
      </div>
    )
  }
}
