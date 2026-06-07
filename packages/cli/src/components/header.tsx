import { AsciiLogo } from "./ascii-logo";

export function Header() {
  return (
    <box justifyContent="center" alignItems="center" flexDirection="column" paddingY={1}>
      <AsciiLogo />
    </box>
  );
};
