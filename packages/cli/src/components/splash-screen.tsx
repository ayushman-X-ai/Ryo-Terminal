import { useEffect, useState } from "react";
import { TextAttributes } from "@opentui/core";
import { useTheme } from "../providers/theme";

const TAGLINE = "your AI coding assistant";

type SplashScreenProps = {
  onFinish: () => void;
};

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const { colors } = useTheme();
  const [showLogo, setShowLogo] = useState(false);
  const [showTagline, setShowTagline] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowLogo(true), 300);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!showLogo) return;
    const t = setTimeout(() => setShowTagline(true), 400);
    return () => clearTimeout(t);
  }, [showLogo]);

  useEffect(() => {
    if (!showTagline) return;
    const t1 = setTimeout(() => setFadeOut(true), 600);
    const t2 = setTimeout(() => onFinish(), 1000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [showTagline, onFinish]);

  return (
    <box
      alignItems="center"
      justifyContent="center"
      flexGrow={1}
      width="100%"
      height="100%"
    >
      {showLogo && (
        <box
          flexDirection="column"
          alignItems="center"
          gap={0}
        >
          <box flexDirection="row" gap={1} alignItems="center">
            <text
              fg={fadeOut ? colors.dimSeparator : colors.primary}
              attributes={fadeOut ? TextAttributes.DIM : TextAttributes.BOLD}
              selectable={false}
            >
              *
            </text>
            <text
              fg={fadeOut ? colors.dimSeparator : colors.primary}
              attributes={fadeOut ? TextAttributes.DIM : TextAttributes.BOLD}
              selectable={false}
            >
              RYO
            </text>
          </box>
          {showTagline && (
            <text
              fg={fadeOut ? colors.dimSeparator : colors.dimSeparator}
              attributes={TextAttributes.DIM}
              selectable={false}
              paddingTop={0}
            >
              {TAGLINE}
            </text>
          )}
        </box>
      )}
    </box>
  );
};
