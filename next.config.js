/** @type {import('next').NextConfig} */
const enableWebContainerIsolation =
  process.env.ENABLE_WEBCONTAINER_ISOLATION === "true";

const nextConfig = {
  reactCompiler: true,
  basePath: "",
  images: {
    unoptimized: true,
  },

  async headers() {
    if (!enableWebContainerIsolation) {
      return [];
    }

    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "require-corp",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
