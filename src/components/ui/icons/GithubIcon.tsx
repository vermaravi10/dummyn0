import clsx from "clsx";

type GithubIconProps = {
  size?: number;              // pixel size
  variant?: "filled" | "outline";
  theme?: "light" | "dark" | "muted";
  className?: string;
};

export const GithubIcon = ({
  size = 16,
  variant = "filled",
  theme = "dark",
  className,
}: GithubIconProps) => {
  const fillColor =
    theme === "light"
      ? "#FFFFFF"
      : theme === "muted"
      ? "#6B7280"
      : "#24292F"; // GitHub official dark

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={clsx(className)}
      fill={variant === "filled" ? fillColor : "none"}
      stroke={variant === "outline" ? fillColor : "none"}
      strokeWidth={variant === "outline" ? 1.6 : undefined}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 0C5.37 0 0 5.373 0 12c0 5.302 3.438 9.8 8.205 11.387.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.726-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.757-1.333-1.757-1.09-.744.083-.729.083-.729 1.205.085 1.84 1.236 1.84 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.42-1.306.763-1.606-2.665-.305-5.467-1.333-5.467-5.932 0-1.31.468-2.382 1.235-3.222-.123-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.3 1.23a11.5 11.5 0 0 1 3.005-.404c1.02.005 2.047.138 3.006.404 2.29-1.552 3.296-1.23 3.296-1.23.654 1.653.242 2.873.12 3.176.77.84 1.233 1.913 1.233 3.222 0 4.61-2.807 5.624-5.48 5.921.431.37.815 1.102.815 2.222 0 1.604-.014 2.898-.014 3.293 0 .322.216.694.825.576C20.565 21.795 24 17.297 24 12c0-6.627-5.373-12-12-12Z" />
    </svg>
  );
};
