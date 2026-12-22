import { Component, type ReactNode } from 'react';

/** If a page breaks, say so and offer a way back, instead of going blank. */
export class Oops extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError(): { broken: boolean } {
    return { broken: true };
  }

  override render(): ReactNode {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="wrap page">
        <div className="page-head">
          <h1>This page broke</h1>
          <p className="lede">That’s our fault, not yours. Nothing you typed was sent anywhere.</p>
          <button type="button" className="btn" onClick={() => this.setState({ broken: false })}>Start the page again</button>
        </div>
      </div>
    );
  }
}
