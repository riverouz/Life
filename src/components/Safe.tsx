"use client";

import { Component, type ReactNode } from "react";

/**
 * Wraps one optional card. If that card throws, it quietly disappears and the
 * rest of the screen keeps working. The error still reaches the console.
 */
export class Safe extends Component<{ children: ReactNode; name?: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(`card ${this.props.name ?? ""} failed`, error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
