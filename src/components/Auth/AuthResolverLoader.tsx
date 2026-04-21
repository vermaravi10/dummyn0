"use client";

type AuthResolverLoaderProps = {
  title?: string;
  subtitle?: string;
};

export function AuthResolverLoader({
  title = "Setting things up",
  subtitle = "Preparing your workspace...",
}: AuthResolverLoaderProps) {
  return (
    <div className="auth-resolver-loader fixed inset-0 z-50 flex items-center justify-center">
      <div className="auth-resolver-loader__card">
        <span className="auth-resolver-loader__ring" aria-hidden="true" />
        <div className="auth-resolver-loader__text">
          <p className="auth-resolver-loader__title">{title}</p>
          <p className="auth-resolver-loader__subtitle">{subtitle}</p>
        </div>
        <span className="auth-resolver-loader__bar" aria-hidden="true">
          <span className="auth-resolver-loader__bar-indicator" />
        </span>
      </div>
    </div>
  );
}
