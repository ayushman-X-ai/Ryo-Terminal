import { useEffect, useState, type ReactNode } from "react";

type AnimatedMessageProps = {
  children: ReactNode;
  animate?: boolean;
  delay?: number;
};

/**
 * Wraps a message with a mount-triggered appear animation.
 * New messages start hidden (zero height) and after a short delay
 * they become visible, creating a natural slide-in effect as the
 * scrollbox auto-scrolls to the bottom.
 */
export function AnimatedMessage({
  children,
  animate = true,
  delay = 0,
}: AnimatedMessageProps) {
  const [visible, setVisible] = useState(!animate);

  useEffect(() => {
    if (!animate) return;

    const timer = setTimeout(() => {
      setVisible(true);
    }, delay);

    return () => clearTimeout(timer);
  }, [animate, delay]);

  if (!visible) {
    return (
      <box height={0} overflow="hidden">
        {children}
      </box>
    );
  }

  return <>{children}</>;
};
